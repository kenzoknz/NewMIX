import { describe, expect, it } from 'vitest';
import { unzipSync } from 'fflate';
import { readExam } from '../../src/docx/read-exam';
import { createSeededRandom } from '../../src/engine/random';
import { mixExam } from '../../src/worker/mix-exam';
import { buildSyntheticExamDocx } from '../support/build-docx';
import { parseXlsxAnswerSheet, verifyVariantAgainstSource } from '../support/oracle';

describe('mixExam + Excel + ZIP + independent oracle', () => {
  it('mixes a synthetic exam into ZIP with DOCX variants and Dap-an.xlsx verified by oracle', () => {
    const sourceDocx = buildSyntheticExamDocx({
      groups: [
        {
          tag: '<g3>',
          questions: [
            {
              number: 1,
              stem: 'Câu hỏi thứ nhất:',
              layout: '4-per-line',
              options: [
                { content: 'Đáp án A1', trailingDot: true, oleId: 'rId101' },
                { content: 'Đáp án B1', correct: true, trailingDot: true, oleId: 'rId102' },
                { content: 'Đáp án C1', trailingDot: true, oleId: 'rId103' },
                { content: 'Đáp án D1', trailingDot: true, oleId: 'rId104' },
              ],
            },
            {
              number: 2,
              stem: 'Câu hỏi thứ hai:',
              layout: '2-per-line',
              options: [
                { content: 'Đáp án A2', correct: true, underlineContent: true },
                { content: 'Đáp án B2' },
                { content: 'Đáp án C2' },
                { content: 'Đáp án D2' },
              ],
            },
          ],
        },
        {
          tag: '<g3>',
          questions: [
            {
              number: 3,
              stem: 'Câu hỏi thứ ba:',
              layout: '1-per-line',
              options: [
                { content: 'X' },
                { content: 'Y' },
                { content: 'Z' },
                { content: 'W', correct: true },
              ],
            },
          ],
        },
      ],
      explanation: ['Giải thích chi tiết cho giáo viên.'],
    });

    const read = readExam(sourceDocx);
    expect(read.issues).toEqual([]);

    const progressEvents: [number, number][] = [];
    const codes = ['001', '102', '203'];
    const zipBytes = mixExam(read, codes, createSeededRandom([11, 22, 33, 44]), (done, total) => {
      progressEvents.push([done, total]);
    });

    expect(progressEvents).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);

    const entries = unzipSync(zipBytes);
    expect(Object.keys(entries).sort()).toEqual([
      'Dap-an.xlsx',
      'De-001.docx',
      'De-102.docx',
      'De-203.docx',
    ]);

    const excelAnswers = parseXlsxAnswerSheet(entries['Dap-an.xlsx']!);
    // Leading zero in '001' must be preserved!
    expect([...excelAnswers.keys()]).toEqual(['001', '102', '203']);

    for (const code of codes) {
      const variantBytes = entries[`De-${code}.docx`]!;
      const result = verifyVariantAgainstSource(sourceDocx, variantBytes, excelAnswers.get(code)!);
      expect(result.errors).toEqual([]);
      expect(result.verifiedCount).toBe(3);
    }
  });
});
