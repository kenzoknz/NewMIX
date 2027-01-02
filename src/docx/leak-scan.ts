import type { AnswerKey } from '../engine/model';
import { openDocxPackage } from './package';
import { isTeacherPart } from './prune-parts';
import {
  W_NS,
  findDirectWChild,
  getDocumentBody,
  getWAttr,
  isElement,
  isWElement,
  parseXml,
  serializeXml,
  type XmlElement,
} from './xml';

export type LeakType =
  | 'UNDERLINED_LABEL'
  | 'RED_LABEL'
  | 'MARKER_IN_LABEL'
  | 'INCONSISTENT_LABEL_RPR'
  | 'GROUP_TAG_REMAINING'
  | 'EXPLANATION_REMAINING'
  | 'COMMENT_REMAINING'
  | 'HIDDEN_TEXT_REMAINING'
  | 'TRACK_CHANGES_REMAINING'
  | 'UNDERLINED_CORRECT_CONTENT'
  | 'RED_CORRECT_CONTENT'
  | 'HIGHLIGHTED_CORRECT_CONTENT'
  | 'MARKED_SEPARATOR'
  | 'TEACHER_PART_REMAINING';

export interface LeakFinding {
  readonly type: LeakType;
  readonly questionNumber?: number;
  readonly detail: string;
}

const QUESTION_RE = /^\s*C(?:â|a\u0302)u\s+(\d+)\s*[.:]/i;
const GROUP_TAG_RE = /<#?g[0-3](?:#\d+)?>/i;
const EXPLANATION_RE = /-{2,}\s*gi(?:ả|a\u0309)i\s+th(?:í|i\u0301)ch\s*-{2,}/i;
const LABEL_RE = /^([*#]{0,2})([A-D])\./;
const REVISION_RE = /^(?:ins|del|move(?:From|To)\w*|\w+Change|cell(?:Ins|Del|Merge))$/;
type OptionLetter = 'A' | 'B' | 'C' | 'D';

interface ScanChar {
  char: string;
  run: XmlElement | null;
}

function scanFlatParagraph(p: XmlElement): { text: string; chars: ScanChar[] } {
  const chars: ScanChar[] = [];
  let text = '';
  for (let child = p.firstChild; child; child = child.nextSibling) {
    if (!isElement(child)) continue;
    if (isWElement(child, 'r')) {
      for (let rc = child.firstChild; rc; rc = rc.nextSibling) {
        if (!isElement(rc)) continue;
        if (isWElement(rc, 't')) {
          const s = rc.textContent ?? '';
          for (let i = 0; i < s.length; i++) {
            text += s[i]!;
            chars.push({ char: s[i]!, run: child });
          }
        } else if (isWElement(rc, 'tab')) {
          text += '\t';
          chars.push({ char: '\t', run: child });
        } else if (isWElement(rc, 'object') || isWElement(rc, 'drawing') || isWElement(rc, 'pict')) {
          text += '\uFFFC';
          chars.push({ char: '\uFFFC', run: child });
        }
      }
    } else if (!isWElement(child, 'pPr')) {
      // Equations, links, smart tags: one placeholder per nested run, keeping its formatting
      const nested = [child];
      while (nested.length > 0) {
        const el = nested.pop()!;
        if (el.localName === 'r') {
          if (!(el.textContent ?? '').trim()) continue;
          text += '\uFFFC';
          chars.push({ char: '\uFFFC', run: el });
          continue;
        }
        for (let c = el.firstChild; c; c = c.nextSibling) {
          if (isElement(c)) nested.push(c);
        }
      }
    }
  }
  return { text, chars };
}

function hasUnderline(run: XmlElement | null): boolean {
  if (!run) return false;
  const rPr = findDirectWChild(run, 'rPr');
  if (!rPr) return false;
  const u = findDirectWChild(rPr, 'u');
  if (!u) return false;
  const val = getWAttr(u, 'val');
  return val === null || val.toLowerCase() !== 'none';
}

function hasRed(run: XmlElement | null): boolean {
  if (!run) return false;
  const rPr = findDirectWChild(run, 'rPr');
  if (!rPr) return false;
  const color = findDirectWChild(rPr, 'color');
  if (!color) return false;
  const hex = (getWAttr(color, 'val') ?? '').trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return false;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return r >= 180 && g <= 80 && b <= 80;
}

function hasHighlight(run: XmlElement | null): boolean {
  const rPr = run ? findDirectWChild(run, 'rPr') : null;
  if (!rPr) return false;
  const highlight = findDirectWChild(rPr, 'highlight');
  const shd = findDirectWChild(rPr, 'shd');
  const fill = ((shd && getWAttr(shd, 'fill')) ?? 'auto').toLowerCase();
  return (
    (highlight !== null && getWAttr(highlight, 'val')?.toLowerCase() !== 'none') ||
    (fill !== 'auto' && fill !== 'ffffff')
  );
}

function serializeRPr(run: XmlElement | null): string {
  if (!run) return '';
  const rPr = findDirectWChild(run, 'rPr');
  if (!rPr) return '';
  // Use XMLSerializer directly on rPr via ownerDocument
  return serializeXml(rPr as unknown as Parameters<typeof serializeXml>[0]);
}

/** Marked when every visible character carries the mark; unmarked equations are ignored. */
function isRangeAllMarked(
  chars: readonly ScanChar[],
  start: number,
  end: number,
  has: (run: XmlElement | null) => boolean,
): boolean {
  let saw = false;
  for (let i = start; i < end; i++) {
    const ch = chars[i]!;
    if (ch.char.trim() === '') continue;
    if (has(ch.run)) saw = true;
    else if (ch.run && isWElement(ch.run, 'r')) return false;
  }
  return saw;
}

/**
 * Independent leak scanner: opens the packaged DOCX bytes from scratch
 * and verifies no answer markers, group tags, explanations, comments,
 * track changes, or hidden text remain.
 */
export function scanForLeaks(docxBytes: Uint8Array, answerKey: AnswerKey): LeakFinding[] {
  const { body, entryNames } = openForScan(docxBytes);
  return scanOpenedDocx(body, entryNames, answerKey);
}

export function openForScan(docxBytes: Uint8Array): { body: XmlElement; entryNames: readonly string[] } {
  const pkg = openDocxPackage(docxBytes);
  return { body: getDocumentBody(parseXml(pkg.documentXmlText)), entryNames: pkg.entryOrder };
}

export function scanOpenedDocx(
  body: XmlElement,
  entryNames: readonly string[],
  answerKey: AnswerKey,
): LeakFinding[] {
  const findings: LeakFinding[] = [];

  if (entryNames.some(isTeacherPart)) {
    findings.push({
      type: 'TEACHER_PART_REMAINING',
      detail: 'Gói DOCX còn bình luận hoặc ảnh xem trước của đề gốc.',
    });
  }

  // 1. Tree-wide scan for comments, track changes, hidden text
  const stack: XmlElement[] = [body];
  let foundComment = false;
  let foundTrack = false;
  let foundHidden = false;
  while (stack.length > 0) {
    const el = stack.pop()!;
    if (
      isWElement(el, 'commentRangeStart') ||
      isWElement(el, 'commentRangeEnd') ||
      isWElement(el, 'commentReference')
    ) {
      foundComment = true;
    } else if (el.namespaceURI === W_NS && REVISION_RE.test(el.localName ?? '')) {
      foundTrack = true;
    } else if (isWElement(el, 'vanish')) {
      const val = (getWAttr(el, 'val') ?? '').toLowerCase();
      if (val !== '0' && val !== 'false') {
        foundHidden = true;
      }
    }
    for (let child = el.firstChild; child; child = child.nextSibling) {
      if (isElement(child)) stack.push(child);
    }
  }
  if (foundComment) {
    findings.push({ type: 'COMMENT_REMAINING', detail: 'Còn bình luận trong đề xuất ra.' });
  }
  if (foundTrack) {
    findings.push({ type: 'TRACK_CHANGES_REMAINING', detail: 'Còn thay đổi chưa chấp nhận (w:ins/w:del).' });
  }
  if (foundHidden) {
    findings.push({ type: 'HIDDEN_TEXT_REMAINING', detail: 'Còn chữ ẩn (w:vanish).' });
  }

  // 2. Paragraph-level scan for group tags, explanation, and per-question options
  const answerByNumber = new Map(answerKey.answers.map((a) => [a.number, a.letter]));

  interface ScannedOpt {
    letter: 'A' | 'B' | 'C' | 'D';
    prefix: string;
    labelRun: XmlElement | null;
    contentAllUnderlined: boolean;
    contentAllRed: boolean;
    contentAllHighlighted: boolean;
  }

  let currentQNum: number | null = null;
  let currentOpts: ScannedOpt[] = [];

  function flushQuestion(): void {
    // Outside a question a lone letter is a heading such as "A. TRẮC NGHIỆM"
    if (currentOpts.length === 0 || (currentQNum === null && currentOpts.length < 2)) {
      currentOpts = [];
      return;
    }
    const where = currentQNum === null ? {} : { questionNumber: currentQNum };

    const rPrSet = new Set<string>();
    for (const opt of currentOpts) {
      if (opt.prefix.length > 0) {
        findings.push({
          type: 'MARKER_IN_LABEL',
          ...where,
          detail: `Nhãn ${opt.letter}. còn ký hiệu ${opt.prefix}.`,
        });
      }
      if (hasUnderline(opt.labelRun)) {
        findings.push({
          type: 'UNDERLINED_LABEL',
          ...where,
          detail: `Nhãn ${opt.letter}. vẫn còn gạch chân.`,
        });
      }
      if (hasRed(opt.labelRun)) {
        findings.push({
          type: 'RED_LABEL',
          ...where,
          detail: `Nhãn ${opt.letter}. vẫn còn màu đỏ.`,
        });
      }
      rPrSet.add(serializeRPr(opt.labelRun));
    }

    if (currentOpts.length === 4 && rPrSet.size > 1) {
      findings.push({
        type: 'INCONSISTENT_LABEL_RPR',
        ...where,
        detail: 'Bốn nhãn A, B, C, D không có cùng định dạng rPr.',
      });
    }

    const correctLetter = currentQNum === null ? undefined : answerByNumber.get(currentQNum);
    if (correctLetter && currentOpts.length === 4) {
      const correctOpt = currentOpts.find((o) => o.letter === correctLetter);
      const others = currentOpts.filter((o) => o.letter !== correctLetter);
      if (correctOpt) {
        if (correctOpt.contentAllUnderlined && others.every((o) => !o.contentAllUnderlined)) {
          findings.push({
            type: 'UNDERLINED_CORRECT_CONTENT',
            ...where,
            detail: `Toàn bộ nội dung đáp án đúng ${correctLetter} bị gạch chân trong khi ba đáp án kia thì không.`,
          });
        }
        if (correctOpt.contentAllRed && others.every((o) => !o.contentAllRed)) {
          findings.push({
            type: 'RED_CORRECT_CONTENT',
            ...where,
            detail: `Toàn bộ nội dung đáp án đúng ${correctLetter} bị tô đỏ trong khi ba đáp án kia thì không.`,
          });
        }
        if (correctOpt.contentAllHighlighted && others.every((o) => !o.contentAllHighlighted)) {
          findings.push({
            type: 'HIGHLIGHTED_CORRECT_CONTENT',
            ...where,
            detail: `Toàn bộ nội dung đáp án đúng ${correctLetter} bị tô nền trong khi ba đáp án kia thì không.`,
          });
        }
      }
    }

    currentOpts = [];
  }

  for (let child = body.firstChild; child; child = child.nextSibling) {
    if (!isElement(child) || !isWElement(child, 'p')) continue;
    const flat = scanFlatParagraph(child);
    const trimmed = flat.text.trim();

    if (GROUP_TAG_RE.test(trimmed)) {
      findings.push({
        type: 'GROUP_TAG_REMAINING',
        detail: `Còn ký hiệu nhóm trong đề: ${trimmed.slice(0, 20)}`,
      });
    }
    if (EXPLANATION_RE.test(trimmed)) {
      findings.push({
        type: 'EXPLANATION_REMAINING',
        detail: 'Còn dòng ---Giải thích--- trong đề.',
      });
    }

    const qMatch = QUESTION_RE.exec(flat.text);
    if (qMatch) {
      flushQuestion();
      currentQNum = parseInt(qMatch[1] ?? '0', 10);
      continue;
    }

    // Split by tab and check option labels
    let segStart = 0;
    for (let i = 0; i <= flat.text.length; i++) {
      if (i === flat.text.length || flat.text[i] === '\t') {
        if (i > segStart) {
          const rawSeg = flat.text.slice(segStart, i);
          const lead = rawSeg.length - rawSeg.trimStart().length;
          const startIdx = segStart + lead;
          const seg = flat.text.slice(startIdx, i);
          const m = LABEL_RE.exec(seg);
          if (m) {
            const prefix = m[1] ?? '';
            const letter = m[2] as OptionLetter;
            const letterIdx = startIdx + prefix.length;
            let contentStart = letterIdx + 2;
            while (contentStart < i && flat.text[contentStart] === ' ') contentStart += 1;
            let contentEnd = i;
            while (contentEnd > contentStart && flat.text[contentEnd - 1] === ' ') contentEnd -= 1;
            if (contentEnd > contentStart && flat.text[contentEnd - 1] === '.') {
              contentEnd -= 1;
            }
            // The period and the tab belong to the slot, not to the option
            const slotRuns = flat.chars.slice(contentEnd, i + 1).map((ch) => ch.run);
            if (slotRuns.some((run) => hasUnderline(run) || hasRed(run) || hasHighlight(run))) {
              findings.push({
                type: 'MARKED_SEPARATOR',
                ...(currentQNum === null ? {} : { questionNumber: currentQNum }),
                detail: `Dấu chấm hoặc tab sau đáp án ${letter} còn bị đánh dấu.`,
              });
            }
            currentOpts.push({
              letter,
              prefix,
              labelRun: flat.chars[letterIdx]?.run ?? null,
              contentAllUnderlined: isRangeAllMarked(flat.chars, contentStart, contentEnd, hasUnderline),
              contentAllRed: isRangeAllMarked(flat.chars, contentStart, contentEnd, hasRed),
              contentAllHighlighted: isRangeAllMarked(
                flat.chars,
                contentStart,
                contentEnd,
                hasHighlight,
              ),
            });
          }
        }
        segStart = i + 1;
      }
    }
  }
  flushQuestion();

  return findings;
}
