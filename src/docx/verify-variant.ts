import type { AnswerKey, Exam, Variant } from '../engine/model';
import { getDocumentBody, isElement, isWElement, parseXml, type XmlElement } from './xml';

const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const QUESTION_RE = /^\s*C(?:â|a\u0302)u\s+\d+\s*[.:]/i;
const LABEL_RE = /(?:^|\t)[ ]*([A-D])\./g;
const LETTERS = ['A', 'B', 'C', 'D'] as const;

interface QuestionContent {
  stem: string;
  options: string[];
}

/** All text, field codes and object references in a node, independent of how runs are split. */
function contentOf(node: XmlElement): string {
  let out = '';
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (!isElement(child)) {
      if (node.localName === 't' || node.localName === 'instrText') out += child.nodeValue ?? '';
      continue;
    }
    if (isWElement(child, 'pPr') || isWElement(child, 'rPr')) continue;
    if (isWElement(child, 'tab')) out += '\t';
    for (let i = 0; i < child.attributes.length; i++) {
      const attr = child.attributes.item(i);
      if (attr && attr.namespaceURI === R_NS) out += `{${attr.value}}`;
    }
    out += contentOf(child);
  }
  return out;
}

const normalizeOption = (text: string): string => text.trim().replace(/[.\s]+$/, '');

function extractQuestions(body: XmlElement): QuestionContent[] {
  const questions: QuestionContent[] = [];
  let current: QuestionContent | null = null;
  for (let child = body.firstChild; child; child = child.nextSibling) {
    if (!isElement(child)) continue;
    const text = contentOf(child);
    if (isWElement(child, 'p')) {
      const q = QUESTION_RE.exec(text);
      if (q) {
        current = { stem: text.slice(q[0].length), options: [] };
        questions.push(current);
        continue;
      }
    }
    if (!current || current.options.length >= 4) continue;
    const labels = isWElement(child, 'p') ? [...text.matchAll(LABEL_RE)] : [];
    if (labels.length === 0) {
      current.stem += `\n${text}`;
      continue;
    }
    labels.forEach((m, i) => {
      current!.options.push(
        normalizeOption(text.slice(m.index + m[0].length, labels[i + 1]?.index ?? text.length)),
      );
    });
  }
  return questions;
}

/**
 * Last line of defence against a wrong answer key: re-reads the source and the finished
 * variant with its own extractor and compares stems, all options and the keyed answer.
 * Returns the source numbers of questions that do not match.
 */
export function verifyVariantContent(
  sourceXml: string,
  variantBody: XmlElement,
  exam: Exam,
  variant: Variant,
  key: AnswerKey,
): number[] {
  const sourceQuestions = exam.parts.flatMap((p) => p.groups.flatMap((g) => g.questions));
  const source = extractQuestions(getDocumentBody(parseXml(sourceXml)));
  const output = extractQuestions(variantBody);
  const indexById = new Map(sourceQuestions.map((q, i) => [q.id, i]));
  const letterByNumber = new Map(key.answers.map((a) => [a.number, a.letter]));

  const mismatched: number[] = [];
  const placed = variant.groups.flatMap((g) => g.questions);
  placed.forEach((item, position) => {
    const index = indexById.get(item.questionId)!;
    const question = sourceQuestions[index]!;
    const from = source[index];
    const to = output[position];
    const correct = question.options.findIndex((o) => o.correct);
    const keyed = LETTERS.indexOf(letterByNumber.get(item.number) ?? 'A');
    const ok =
      from !== undefined &&
      to !== undefined &&
      from.options.length === 4 &&
      to.options.length === 4 &&
      from.stem === to.stem &&
      item.optionIds.every(
        (id, slot) => from.options[question.options.findIndex((o) => o.id === id)] === to.options[slot],
      ) &&
      from.options[correct] === to.options[keyed];
    if (!ok) mismatched.push(question.sourceNumber);
  });
  if (output.length !== placed.length && mismatched.length === 0) {
    mismatched.push(sourceQuestions[0]?.sourceNumber ?? 1);
  }
  return mismatched;
}
