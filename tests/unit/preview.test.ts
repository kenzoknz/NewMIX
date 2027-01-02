import { describe, expect, it } from 'vitest';
import type { PreviewSegment } from '../../src/engine/model';
import { buildPreview } from '../../src/docx/preview';
import { readExam } from '../../src/docx/read-exam';
import { buildRawDocxFromBodyXml, buildSyntheticExamDocx } from '../support/build-docx';

const plain = (segments: readonly PreviewSegment[]) =>
  segments.map((s) => (s.kind === 'text' ? s.text : `[${s.kind}]`)).join('');

const r = (text: string, rPr = '') =>
  `<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ''}<w:t xml:space="preserve">${text}</w:t></w:r>`;
const p = (...runs: string[]) => `<w:p>${runs.join('')}</w:p>`;
const OPTIONS =
  p(r('A.', '<w:u w:val="single"/>'), r(' a'), '<w:r><w:tab/></w:r>', r('B. b')) +
  p(r('C. c'), '<w:r><w:tab/></w:r>', r('D. d'));

function previewOfBody(xml: string) {
  return buildPreview(readExam(buildRawDocxFromBodyXml(xml)).document);
}

describe('exam preview', () => {
  it('lists each question with its stem, four options and the marked answer', () => {
    const docx = buildSyntheticExamDocx({
      groups: [
        {
          tag: '<g3>',
          questions: [
            {
              number: 7,
              stem: '2 + 2 bằng mấy?',
              layout: '2-per-line',
              extraBodyParagraphs: ['Chọn một đáp án.'],
              options: [
                { content: '3' },
                { content: '4', correct: true },
                { content: '', oleId: 'rId9' },
                { content: '6', trailingDot: true },
              ],
            },
          ],
        },
      ],
      explanation: ['Lời giải bí mật'],
    });
    const preview = buildPreview(readExam(docx).document);

    expect(preview).toHaveLength(1);
    const [question] = preview;
    expect(question!.number).toBe(7);
    expect(question!.stem.map(plain)).toEqual(['2 + 2 bằng mấy?', 'Chọn một đáp án.']);
    expect(question!.options.map((o) => [o.letter, plain(o.content), o.correct])).toEqual([
      ['A', '3', false],
      ['B', '4', true],
      ['C', '[formula]', false],
      ['D', '6', false],
    ]);
    expect(JSON.stringify(preview)).not.toContain('bí mật');
  });

  it('keeps underline, subscript and superscript that change the meaning', () => {
    const [question] = previewOfBody(
      p(
        r('Câu 1. H'),
        r('2', '<w:vertAlign w:val="subscript"/>'),
        r('O và x'),
        r('2', '<w:vertAlign w:val="superscript"/>'),
        r(' h'),
        r('ea', '<w:u w:val="single"/>'),
        r('t'),
      ) + OPTIONS,
    );
    expect(question!.stem[0]).toEqual([
      { kind: 'text', text: 'H' },
      { kind: 'text', text: '2', script: 'sub' },
      { kind: 'text', text: 'O và x' },
      { kind: 'text', text: '2', script: 'super' },
      { kind: 'text', text: ' h' },
      { kind: 'text', text: 'ea', underline: true },
      { kind: 'text', text: 't' },
    ]);
  });

  it('names pictures and tables, reads links as text and skips field codes', () => {
    const [question] = previewOfBody(
      p(
        r('Câu 1. Xem '),
        '<w:hyperlink><w:r><w:t>nguồn</w:t></w:r></w:hyperlink>',
        '<w:r><w:pict/></w:r>',
        '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText>SEQ x</w:instrText></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>',
      ) +
        '<w:tbl><w:tr><w:tc><w:p/></w:tc></w:tr></w:tbl>' +
        OPTIONS,
    );
    expect(question!.stem.map(plain)).toEqual(['Xem nguồn[image]', '[table]']);
  });

  it('shows incomplete questions so the teacher can find them', () => {
    const [question] = previewOfBody(p(r('Câu 3. Thiếu')) + p(r('A. một')));
    expect(question!.number).toBe(3);
    expect(question!.options).toHaveLength(1);
    expect(question!.options[0]!.correct).toBe(false);
  });
});
