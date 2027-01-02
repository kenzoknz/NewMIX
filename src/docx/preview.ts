import type { PreviewQuestion, PreviewSegment } from '../engine/model';
import { flattenParagraph, type FlatChar, type FlattenedParagraph } from './inline';
import { isRunUnderlined } from './marks';
import type { ExamDocument, QuestionRecord } from './read-exam';
import { findDirectWChild, getWAttr, isElement, isWElement, type XmlElement } from './xml';

/** Run children with nothing for the teacher to see */
const INVISIBLE = ['fldChar', 'instrText', 'softHyphen', 'footnoteReference', 'endnoteReference'];

function scriptOf(run: XmlElement | null): 'sub' | 'super' | undefined {
  const rPr = run && findDirectWChild(run, 'rPr');
  const align = rPr && findDirectWChild(rPr, 'vertAlign');
  const value = align ? getWAttr(align, 'val') : null;
  if (value === 'subscript') return 'sub';
  if (value === 'superscript') return 'super';
  return undefined;
}

function textInside(el: XmlElement): string {
  if (isWElement(el, 't')) return el.textContent ?? '';
  let text = '';
  for (let child = el.firstChild; child; child = child.nextSibling) {
    if (isElement(child)) text += textInside(child);
  }
  return text;
}

function isEquationObject(el: XmlElement): boolean {
  for (let child = el.firstChild; child; child = child.nextSibling) {
    if (!isElement(child)) continue;
    if (child.localName === 'OLEObject') {
      return /equation|mathtype/i.test(child.getAttribute('ProgID') ?? '');
    }
  }
  return false;
}

function objectSegment({ innerNode, topNode }: FlatChar): PreviewSegment | null {
  if (!innerNode) {
    if (topNode.localName === 'oMath' || topNode.localName === 'oMathPara') {
      return { kind: 'formula' };
    }
    const text = textInside(topNode);
    return text ? { kind: 'text', text } : null;
  }
  if (INVISIBLE.some((name) => isWElement(innerNode, name))) return null;
  if (isWElement(innerNode, 'noBreakHyphen')) return { kind: 'text', text: '-' };
  if (isWElement(innerNode, 'object')) {
    return { kind: isEquationObject(innerNode) ? 'formula' : 'image' };
  }
  if (isWElement(innerNode, 'sym')) return { kind: 'symbol' };
  return { kind: 'image' };
}

function segmentsOf(flat: FlattenedParagraph, start: number, end: number): PreviewSegment[] {
  const segments: PreviewSegment[] = [];

  for (const ch of flat.chars.slice(start, end)) {
    const isObject = ch.innerNode === null || !['t', 'tab', 'br', 'cr'].some((n) => isWElement(ch.innerNode!, n));
    if (isObject) {
      const segment = objectSegment(ch);
      if (segment) segments.push(segment);
      continue;
    }

    const underline = isRunUnderlined(ch.run);
    const script = scriptOf(ch.run);
    const last = segments.at(-1);
    if (last?.kind === 'text' && !!last.underline === underline && last.script === script) {
      segments[segments.length - 1] = { ...last, text: last.text + ch.char };
    } else {
      segments.push({
        kind: 'text',
        text: ch.char,
        ...(underline && { underline }),
        ...(script && { script }),
      });
    }
  }

  const first = segments[0];
  if (first?.kind === 'text') segments[0] = { ...first, text: first.text.trimStart() };
  return segments.filter((s) => s.kind !== 'text' || s.text !== '');
}

function previewQuestion(record: QuestionRecord): PreviewQuestion {
  const optionParagraphs = new Set(record.options.map((o) => o.paragraph));
  const stem: PreviewSegment[][] = [];

  for (const block of record.blocks) {
    if (optionParagraphs.has(block)) continue;
    if (isWElement(block, 'tbl')) {
      stem.push([{ kind: 'table' }]);
    } else if (isWElement(block, 'p')) {
      const flat = flattenParagraph(block);
      // Skip the number and the "." or ":" after it
      const start =
        block === record.stemParagraph ? flat.text.slice(record.numberEnd).search(/[.:]/) + record.numberEnd + 1 : 0;
      const segments = segmentsOf(flat, start, flat.chars.length);
      if (segments.length > 0) stem.push(segments);
    }
  }

  return {
    id: record.id,
    number: record.sourceNumber,
    stem,
    options: record.options.map((o) => ({
      letter: o.letter,
      correct: o.isCorrect,
      content: segmentsOf(flattenParagraph(o.paragraph), o.contentStart, o.contentEnd),
    })),
  };
}

/**
 * Read-only view of the original exam for the teacher's screen.
 * Must run before mixing, which splits runs inside the document.
 */
export function buildPreview(document: ExamDocument): PreviewQuestion[] {
  return document.groups.flatMap((g) =>
    g.questionIds.flatMap((id) => {
      const record = document.questions.get(id);
      return record ? [previewQuestion(record)] : [];
    }),
  );
}
