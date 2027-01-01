/**
 * Independent answer-key oracle.
 * Intentionally does NOT import anything from src/.
 * Verifies that for every question in a shuffled DOCX, the option at the letter
 * listed in Dap-an.xlsx has the exact same content (text + formula/image r:id)
 * as the underlined correct option of that question in the original DOCX.
 */
import { unzipSync } from 'fflate';
import { DOMParser } from '@xmldom/xmldom';
import type { Element, Node } from '@xmldom/xmldom';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

interface OracleOption {
  letter: string;
  signature: string;
  underlined: boolean;
}

interface OracleQuestion {
  number: number;
  stemSignature: string;
  options: OracleOption[];
}

function isEl(n: Node | null | undefined): n is Element {
  return n != null && n.nodeType === 1;
}

function extractRIds(node: Node): string[] {
  const ids: string[] = [];
  const stack: Node[] = [node];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (isEl(cur)) {
      const rid = cur.getAttributeNS(R_NS, 'id') || cur.getAttribute('r:id') || cur.getAttribute('r:embed');
      if (rid) ids.push(rid);
    }
    for (let c = cur.firstChild; c; c = c.nextSibling) {
      stack.push(c);
    }
  }
  return ids;
}

function normalizeText(s: string): string {
  return s.replace(/\s+/g, ' ').replace(/\.+$/, '').trim();
}

function parseDocxQuestions(docxBytes: Uint8Array): OracleQuestion[] {
  const unzipped = unzipSync(docxBytes);
  const docBytes = unzipped['word/document.xml'];
  if (!docBytes) throw new Error('Missing word/document.xml');
  const xml = new TextDecoder('utf-8').decode(docBytes);
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const body = doc.getElementsByTagNameNS(W_NS, 'body')[0];
  if (!body) throw new Error('Missing w:body');

  const questions: OracleQuestion[] = [];
  let current: { number: number; stemParts: string[]; options: OracleOption[] } | null = null;

  for (let child = body.firstChild; child; child = child.nextSibling) {
    if (!isEl(child) || child.localName !== 'p') continue;

    // Build flat representation with runs
    let text = '';
    const charRuns: (Element | null)[] = [];
    const charRIds: string[][] = [];

    for (let rc = child.firstChild; rc; rc = rc.nextSibling) {
      if (!isEl(rc)) continue;
      if (rc.localName === 'r') {
        for (let inner = rc.firstChild; inner; inner = inner.nextSibling) {
          if (!isEl(inner)) continue;
          if (inner.localName === 't') {
            const s = inner.textContent ?? '';
            for (let i = 0; i < s.length; i++) {
              text += s[i]!;
              charRuns.push(rc);
              charRIds.push([]);
            }
          } else if (inner.localName === 'tab') {
            text += '\t';
            charRuns.push(rc);
            charRIds.push([]);
          } else if (inner.localName === 'object' || inner.localName === 'drawing' || inner.localName === 'pict') {
            text += '\uFFFC';
            charRuns.push(rc);
            charRIds.push(extractRIds(inner));
          }
        }
      }
    }

    const trimmed = text.trim();
    if (/^-{2,}\s*gi(?:ả|a\u0309)i\s+th(?:í|i\u0301)ch\s*-{2,}$/i.test(trimmed)) {
      break;
    }

    const qMatch = /^\s*C(?:â|a\u0302)u\s+(\d+)\s*[.:](.*)$/i.exec(text);
    if (qMatch) {
      if (current) {
        questions.push({
          number: current.number,
          stemSignature: current.stemParts.join('|'),
          options: current.options,
        });
      }
      const restStart = text.indexOf(qMatch[2] ?? '');
      const stemRIds = charRIds.slice(Math.max(0, restStart)).flat();
      current = {
        number: parseInt(qMatch[1] ?? '0', 10),
        stemParts: [normalizeText(qMatch[2] ?? ''), ...stemRIds],
        options: [],
      };
      continue;
    }

    if (!current) continue;

    // Check if paragraph has options
    const segs: { start: number; end: number }[] = [];
    let sStart = 0;
    for (let i = 0; i <= text.length; i++) {
      if (i === text.length || text[i] === '\t') {
        if (i > sStart) segs.push({ start: sStart, end: i });
        sStart = i + 1;
      }
    }

    let matchedAny = false;
    for (const seg of segs) {
      const raw = text.slice(seg.start, seg.end);
      const lead = raw.length - raw.trimStart().length;
      const start = seg.start + lead;
      const m = /^([A-D])\./.exec(text.slice(start, seg.end));
      if (!m) continue;
      matchedAny = true;
      const letter = m[1]!;
      const run = charRuns[start];
      let underlined = false;
      if (run) {
        const uNodes = run.getElementsByTagNameNS(W_NS, 'u');
        if (uNodes.length > 0) {
          const val = uNodes[0]!.getAttributeNS(W_NS, 'val') || uNodes[0]!.getAttribute('w:val');
          underlined = !val || val.toLowerCase() !== 'none';
        }
      }
      const contentStart = start + 2;
      const contentText = normalizeText(text.slice(contentStart, seg.end));
      const rids = charRIds.slice(contentStart, seg.end).flat();
      current.options.push({
        letter,
        signature: `${contentText}::${rids.join(',')}`,
        underlined,
      });
    }

    if (!matchedAny && current.options.length === 0) {
      const extraRIds = charRIds.flat();
      const t = normalizeText(text);
      if (t || extraRIds.length > 0) {
        current.stemParts.push(t, ...extraRIds);
      }
    }
  }

  if (current) {
    questions.push({
      number: current.number,
      stemSignature: current.stemParts.join('|'),
      options: current.options,
    });
  }

  return questions;
}

export function parseXlsxAnswerSheet(xlsxBytes: Uint8Array): Map<string, Map<number, string>> {
  const unzipped = unzipSync(xlsxBytes);
  const sheetBytes = unzipped['xl/worksheets/sheet1.xml'];
  if (!sheetBytes) throw new Error('Missing xl/worksheets/sheet1.xml');
  const xml = new TextDecoder('utf-8').decode(sheetBytes);
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const rows = doc.getElementsByTagName('row');

  const codes: string[] = [];
  const result = new Map<string, Map<number, string>>();

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]!;
    const cells = row.getElementsByTagName('c');
    const values: string[] = [];
    for (let c = 0; c < cells.length; c++) {
      const cell = cells[c]!;
      const tNodes = cell.getElementsByTagName('t');
      const vNodes = cell.getElementsByTagName('v');
      const val = (tNodes[0]?.textContent ?? vNodes[0]?.textContent ?? '').trim();
      values.push(val);
    }

    if (r === 0) {
      for (let i = 1; i < values.length; i++) {
        const code = values[i]!;
        codes.push(code);
        result.set(code, new Map());
      }
    } else {
      const qNum = parseInt(values[0] ?? '0', 10);
      for (let i = 1; i < values.length; i++) {
        const code = codes[i - 1];
        if (code) {
          result.get(code)!.set(qNum, values[i] ?? '');
        }
      }
    }
  }

  return result;
}

export function verifyVariantAgainstSource(
  sourceDocx: Uint8Array,
  variantDocx: Uint8Array,
  excelAnswersForCode: Map<number, string>,
): { verifiedCount: number; errors: string[] } {
  const sourceQs = parseDocxQuestions(sourceDocx);
  const variantQs = parseDocxQuestions(variantDocx);
  const errors: string[] = [];

  if (sourceQs.length !== variantQs.length) {
    errors.push(`Số câu không khớp: gốc ${sourceQs.length}, trộn ${variantQs.length}`);
  }

  // Map source questions by stemSignature -> list of correct option signatures
  const sourceByStem = new Map<string, string[]>();
  for (const sq of sourceQs) {
    const correct = sq.options.find((o) => o.underlined);
    if (!correct) {
      errors.push(`Đề gốc câu ${sq.number} không có đáp án gạch chân.`);
      continue;
    }
    const list = sourceByStem.get(sq.stemSignature) ?? [];
    list.push(correct.signature);
    sourceByStem.set(sq.stemSignature, list);
  }

  let verifiedCount = 0;
  for (const vq of variantQs) {
    const letter = excelAnswersForCode.get(vq.number);
    if (!letter) {
      errors.push(`Excel thiếu đáp án cho câu ${vq.number}.`);
      continue;
    }
    const chosen = vq.options.find((o) => o.letter === letter);
    if (!chosen) {
      errors.push(`Đề trộn câu ${vq.number} không có lựa chọn ${letter}.`);
      continue;
    }
    const expectedSigs = sourceByStem.get(vq.stemSignature);
    if (!expectedSigs || !expectedSigs.includes(chosen.signature)) {
      errors.push(
        `Câu ${vq.number} (chọn ${letter}) không khớp đáp án đúng trong đề gốc. Nhận: ${chosen.signature}`,
      );
      continue;
    }
    verifiedCount += 1;
  }

  return { verifiedCount, errors };
}
