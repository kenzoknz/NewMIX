import type { Exam, Group, Issue, Option, Question } from '../engine/model';
import { validateExam } from '../engine/validate';
import { flattenParagraph, type FlattenedParagraph } from './inline';
import { isRPrHidden, isRunRed, isRunUnderlined } from './marks';
import { openDocxPackage, type DocxPackage } from './package';
import {
  findDirectWChild,
  getDocumentBody,
  isElement,
  isWElement,
  parseXml,
  type XmlDocument,
  type XmlElement,
} from './xml';

export interface OptionSpan {
  readonly optionId: string;
  readonly letter: 'A' | 'B' | 'C' | 'D';
  readonly paragraph: XmlElement;
  readonly labelStart: number;
  readonly labelEnd: number;
  readonly contentStart: number;
  readonly contentEnd: number;
  readonly isCorrect: boolean;
}

export interface QuestionRecord {
  readonly id: string;
  readonly sourceNumber: number;
  readonly blocks: readonly XmlElement[];
  readonly stemParagraph: XmlElement;
  readonly numberStart: number;
  readonly numberEnd: number;
  readonly options: readonly OptionSpan[];
}

export interface GroupRecord {
  readonly id: string;
  readonly questionIds: readonly string[];
  /** First non-moved sibling after this group in w:body, or null */
  staticAfterNode: XmlElement | null;
}

export interface ExamDocument {
  readonly pkg: DocxPackage;
  readonly xmlDoc: XmlDocument;
  readonly body: XmlElement;
  readonly groups: readonly GroupRecord[];
  readonly questions: ReadonlyMap<string, QuestionRecord>;
  readonly groupMarkerNodes: readonly XmlElement[];
  readonly explanationNodes: readonly XmlElement[];
  prepared: boolean;
}

export interface ReadExamResult {
  readonly exam: Exam;
  readonly document: ExamDocument;
  readonly issues: readonly Issue[];
}

const QUESTION_RE = /^(\s*C(?:â|a\u0302)u\s+)(\d+)(\s*[.:])/i;
const GROUP_TAG_RE = /^<(#)?(g[0-3])(?:#\d+)?>/i;
const PART_RE = /^PH(?:Ầ|A\u0302\u0300|Â\u0300)N\s+(IV|III|II|I)\b/i;
const EXPLANATION_RE = /^-{2,}\s*gi(?:ả|a\u0309)i\s+th(?:í|i\u0301)ch\s*-{2,}$/i;
const OPTION_START_RE = /^([*#]{0,2})([A-D])\./;
const INLINE_SPACE_OPTION_RE = /\s{2,}([*#]{0,2})([A-D])\.(?:\s|\uFFFC|$)/;

const EXPECTED_LETTERS = ['A', 'B', 'C', 'D'] as const;

interface RawOptionMatch {
  readonly letter: 'A' | 'B' | 'C' | 'D';
  readonly prefix: string;
  readonly paragraph: XmlElement;
  readonly flat: FlattenedParagraph;
  readonly labelStart: number;
  readonly letterIndex: number;
  readonly labelEnd: number;
  readonly contentStart: number;
  readonly contentEnd: number;
}

function scanUnsupportedDocFeatures(nodes: readonly XmlElement[], issues: Issue[]): void {
  let hasComments = false;
  let hasTrackChanges = false;
  let hasHiddenText = false;

  const stack: XmlElement[] = [...nodes];
  while (stack.length > 0) {
    const el = stack.pop()!;
    if (
      isWElement(el, 'commentRangeStart') ||
      isWElement(el, 'commentRangeEnd') ||
      isWElement(el, 'commentReference')
    ) {
      hasComments = true;
    } else if (isWElement(el, 'ins') || isWElement(el, 'del')) {
      hasTrackChanges = true;
    } else if (isWElement(el, 'rPr') && isRPrHidden(el)) {
      hasHiddenText = true;
    }

    for (let child = el.firstChild; child; child = child.nextSibling) {
      if (isElement(child)) {
        stack.push(child);
      }
    }
  }

  if (hasComments) {
    issues.push({ severity: 'error', code: 'UNSUPPORTED_COMMENTS' });
  }
  if (hasTrackChanges) {
    issues.push({ severity: 'error', code: 'UNSUPPORTED_TRACK_CHANGES' });
  }
  if (hasHiddenText) {
    issues.push({ severity: 'error', code: 'UNSUPPORTED_HIDDEN_TEXT' });
  }
}

function scanParagraphOptions(
  paragraph: XmlElement,
  flat: FlattenedParagraph,
  questionNumber: number,
  issues: Issue[],
): RawOptionMatch[] {
  const text = flat.text;
  if (!text.trim()) return [];

  // Split into tab-delimited segments while preserving exact character offsets
  const segments: { start: number; end: number }[] = [];
  let segStart = 0;
  for (let i = 0; i <= text.length; i++) {
    if (i === text.length || text[i] === '\t') {
      if (i > segStart) {
        segments.push({ start: segStart, end: i });
      }
      segStart = i + 1;
    }
  }

  const matches: RawOptionMatch[] = [];
  let flaggedSpaceSeparated = false;

  for (const seg of segments) {
    const rawSeg = text.slice(seg.start, seg.end);
    const leadingSpaces = rawSeg.length - rawSeg.trimStart().length;
    const trimmedStart = seg.start + leadingSpaces;
    const trimmedSeg = text.slice(trimmedStart, seg.end);
    if (!trimmedSeg) continue;

    const m = OPTION_START_RE.exec(trimmedSeg);
    if (!m) continue;

    const prefix = m[1] ?? '';
    const letter = m[2] as 'A' | 'B' | 'C' | 'D';
    const labelStart = trimmedStart;
    const letterIndex = trimmedStart + prefix.length;
    const dotIndex = letterIndex + 1;

    // Include immediate ASCII spaces after '.' in the label slot
    let labelEnd = dotIndex + 1;
    while (labelEnd < seg.end && text[labelEnd] === ' ') {
      labelEnd += 1;
    }

    const restText = text.slice(labelEnd, seg.end);
    if (!flaggedSpaceSeparated && INLINE_SPACE_OPTION_RE.test(restText)) {
      flaggedSpaceSeparated = true;
      issues.push({
        severity: 'error',
        code: 'UNSUPPORTED_SPACE_SEPARATED_OPTIONS',
        questionNumber,
      });
    }

    // Trim trailing spaces from content
    let contentEnd = seg.end;
    while (contentEnd > labelEnd && text[contentEnd - 1] === ' ') {
      contentEnd -= 1;
    }

    // Trailing single period belongs to the slot, not the content (avoid stripping "...")
    if (
      contentEnd > labelEnd &&
      text[contentEnd - 1] === '.' &&
      (contentEnd - 2 < labelEnd || text[contentEnd - 2] !== '.')
    ) {
      contentEnd -= 1;
      while (contentEnd > labelEnd && text[contentEnd - 1] === ' ') {
        contentEnd -= 1;
      }
    }

    matches.push({
      letter,
      prefix,
      paragraph,
      flat,
      labelStart,
      letterIndex,
      labelEnd,
      contentStart: labelEnd,
      contentEnd,
    });
  }

  return matches;
}

export function readExam(file: Uint8Array): ReadExamResult {
  const pkg = openDocxPackage(file);
  const xmlDoc = parseXml(pkg.documentXmlText);
  const body = getDocumentBody(xmlDoc);

  const issues: Issue[] = [];
  const bodyChildren: XmlElement[] = [];
  let trailingSectPr: XmlElement | null = null;

  for (let child = body.firstChild; child; child = child.nextSibling) {
    if (!isElement(child)) continue;
    if (isWElement(child, 'sectPr')) {
      trailingSectPr = child;
      continue;
    }
    bodyChildren.push(child);
  }

  // Locate ---Giải thích--- cutoff
  let examBlockCount = bodyChildren.length;
  const explanationNodes: XmlElement[] = [];
  for (let i = 0; i < bodyChildren.length; i++) {
    const el = bodyChildren[i]!;
    if (isWElement(el, 'p')) {
      const flat = flattenParagraph(el);
      if (EXPLANATION_RE.test(flat.text.trim())) {
        examBlockCount = i;
        for (let j = i; j < bodyChildren.length; j++) {
          explanationNodes.push(bodyChildren[j]!);
        }
        break;
      }
    }
  }

  const examBlocks = bodyChildren.slice(0, examBlockCount);
  scanUnsupportedDocFeatures(examBlocks, issues);

  // Partition examBlocks into groups and questions
  interface RawGroup {
    id: string;
    questions: {
      id: string;
      sourceNumber: number;
      blocks: XmlElement[];
      stemParagraph: XmlElement;
      numberStart: number;
      numberEnd: number;
    }[];
    lastBlockIndex: number;
  }

  const rawGroups: RawGroup[] = [];
  const groupMarkerNodes: XmlElement[] = [];
  const movedBlocks = new Set<XmlElement>();

  let currentGroup: RawGroup | null = null;
  let currentQuestion: RawGroup['questions'][number] | null = null;
  let groupSeq = 0;
  let questionSeq = 0;

  function ensureGroup(): RawGroup {
    if (!currentGroup) {
      groupSeq += 1;
      currentGroup = { id: `g-${groupSeq}`, questions: [], lastBlockIndex: -1 };
      rawGroups.push(currentGroup);
    }
    return currentGroup;
  }

  for (let idx = 0; idx < examBlocks.length; idx++) {
    const block = examBlocks[idx]!;
    if (isWElement(block, 'p')) {
      const flat = flattenParagraph(block);
      const trimmed = flat.text.trim();

      const partMatch = PART_RE.exec(trimmed);
      if (partMatch) {
        currentQuestion = null;
        const partNum = (partMatch[1] ?? '').toUpperCase();
        if (partNum !== 'I') {
          issues.push({ severity: 'error', code: 'UNSUPPORTED_PART' });
        }
        continue;
      }

      const groupMatch = GROUP_TAG_RE.exec(trimmed);
      if (groupMatch) {
        currentQuestion = null;
        groupMarkerNodes.push(block);
        const pinned = groupMatch[1] === '#';
        const rule = (groupMatch[2] ?? 'g3').toLowerCase();
        if (pinned) {
          issues.push({ severity: 'error', code: 'UNSUPPORTED_PINNED_GROUP' });
        }
        if (rule !== 'g3') {
          issues.push({ severity: 'error', code: 'UNSUPPORTED_GROUP_RULE' });
        }
        groupSeq += 1;
        currentGroup = { id: `g-${groupSeq}`, questions: [], lastBlockIndex: idx };
        rawGroups.push(currentGroup);
        continue;
      }

      const qMatch = QUESTION_RE.exec(flat.text);
      if (qMatch) {
        const grp = ensureGroup();
        questionSeq += 1;
        const prefixLen = (qMatch[1] ?? '').length;
        const numStr = qMatch[2] ?? '0';
        currentQuestion = {
          id: `q-${questionSeq}`,
          sourceNumber: parseInt(numStr, 10),
          blocks: [block],
          stemParagraph: block,
          numberStart: prefixLen,
          numberEnd: prefixLen + numStr.length,
        };
        grp.questions.push(currentQuestion);
        grp.lastBlockIndex = idx;
        movedBlocks.add(block);
        continue;
      }
    }

    if (currentQuestion && currentGroup) {
      currentQuestion.blocks.push(block);
      currentGroup.lastBlockIndex = idx;
      movedBlocks.add(block);
    }
  }

  // Parse each question's options
  const questionRecords = new Map<string, QuestionRecord>();
  const groupRecords: GroupRecord[] = [];
  const engineGroups: Group[] = [];

  for (const rawGroup of rawGroups) {
    if (rawGroup.questions.length === 0) continue;

    const engineQuestions: Question[] = [];
    const groupQuestionIds: string[] = [];

    for (const rawQ of rawGroup.questions) {
      // Check for section breaks inside question
      for (const blk of rawQ.blocks) {
        if (isWElement(blk, 'p')) {
          const pPr = findDirectWChild(blk, 'pPr');
          if (pPr && findDirectWChild(pPr, 'sectPr')) {
            issues.push({
              severity: 'error',
              code: 'UNSUPPORTED_SECTION_BREAK',
              questionNumber: rawQ.sourceNumber,
            });
          }
        }
      }

      const foundOptions: RawOptionMatch[] = [];
      let optionsStarted = false;
      let optionsCompleted = false;

      for (let bIdx = 1; bIdx < rawQ.blocks.length; bIdx++) {
        const blk = rawQ.blocks[bIdx]!;
        if (!isWElement(blk, 'p')) {
          if (optionsStarted && !optionsCompleted) {
            issues.push({
              severity: 'error',
              code: 'UNSUPPORTED_MULTILINE_OPTION',
              questionNumber: rawQ.sourceNumber,
            });
          } else if (optionsCompleted) {
            issues.push({
              severity: 'error',
              code: 'TRAILING_CONTENT_AFTER_OPTIONS',
              questionNumber: rawQ.sourceNumber,
            });
          }
          continue;
        }

        const flat = flattenParagraph(blk);
        const matches = scanParagraphOptions(blk, flat, rawQ.sourceNumber, issues);
        if (matches.length > 0) {
          optionsStarted = true;
          foundOptions.push(...matches);
          if (foundOptions.length >= 4) {
            optionsCompleted = true;
          }
        } else if (flat.text.trim().length > 0) {
          if (optionsCompleted) {
            issues.push({
              severity: 'error',
              code: 'TRAILING_CONTENT_AFTER_OPTIONS',
              questionNumber: rawQ.sourceNumber,
            });
          } else if (optionsStarted) {
            issues.push({
              severity: 'error',
              code: 'UNSUPPORTED_MULTILINE_OPTION',
              questionNumber: rawQ.sourceNumber,
            });
          }
        }
      }

      // Validate option markers, order, and red color
      let orderValid = foundOptions.length === 4;
      const optionSpans: OptionSpan[] = [];
      const engineOptions: Option[] = [];

      for (let oIdx = 0; oIdx < foundOptions.length; oIdx++) {
        const match = foundOptions[oIdx]!;
        if (match.letter !== EXPECTED_LETTERS[oIdx]) {
          orderValid = false;
        }
        if (match.prefix.length > 0) {
          issues.push({
            severity: 'error',
            code: 'UNSUPPORTED_OPTION_MARKER',
            questionNumber: rawQ.sourceNumber,
          });
        }

        const letterChar = match.flat.chars[match.letterIndex];
        const letterRun = letterChar?.run ?? null;
        if (isRunRed(letterRun)) {
          issues.push({
            severity: 'error',
            code: 'UNSUPPORTED_RED_OPTION',
            questionNumber: rawQ.sourceNumber,
          });
        }

        const isCorrect = isRunUnderlined(letterRun);
        const optionId = `${rawQ.id}-opt-${oIdx}`;
        optionSpans.push({
          optionId,
          letter: match.letter,
          paragraph: match.paragraph,
          labelStart: match.labelStart,
          labelEnd: match.labelEnd,
          contentStart: match.contentStart,
          contentEnd: match.contentEnd,
          isCorrect,
        });
        engineOptions.push({ id: optionId, correct: isCorrect });
      }

      if (foundOptions.length === 4 && !orderValid) {
        issues.push({
          severity: 'error',
          code: 'INVALID_OPTION_ORDER',
          questionNumber: rawQ.sourceNumber,
        });
      }

      questionRecords.set(rawQ.id, {
        id: rawQ.id,
        sourceNumber: rawQ.sourceNumber,
        blocks: rawQ.blocks,
        stemParagraph: rawQ.stemParagraph,
        numberStart: rawQ.numberStart,
        numberEnd: rawQ.numberEnd,
        options: optionSpans,
      });

      groupQuestionIds.push(rawQ.id);
      engineQuestions.push({
        id: rawQ.id,
        sourceNumber: rawQ.sourceNumber,
        options: engineOptions,
      });
    }

    // Find first static (non-moved, non-deleted) sibling after this group
    const markerSet = new Set(groupMarkerNodes);
    let staticAfterNode: XmlElement | null = trailingSectPr;
    for (let k = rawGroup.lastBlockIndex + 1; k < examBlocks.length; k++) {
      const candidate = examBlocks[k]!;
      if (!movedBlocks.has(candidate) && !markerSet.has(candidate)) {
        staticAfterNode = candidate;
        break;
      }
    }

    groupRecords.push({
      id: rawGroup.id,
      questionIds: groupQuestionIds,
      staticAfterNode,
    });
    engineGroups.push({
      id: rawGroup.id,
      rule: 'g3',
      questions: engineQuestions,
    });
  }

  const exam: Exam = {
    parts: engineGroups.length > 0 ? [{ id: 'part-1', groups: engineGroups }] : [],
  };

  issues.push(...validateExam(exam));

  const document: ExamDocument = {
    pkg,
    xmlDoc,
    body,
    groups: groupRecords,
    questions: questionRecords,
    groupMarkerNodes,
    explanationNodes,
    prepared: false,
  };

  return { exam, document, issues };
}
