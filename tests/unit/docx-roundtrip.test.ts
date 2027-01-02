import { describe, expect, it } from 'vitest';
import { readExam } from '../../src/docx/read-exam';
import { writeVariant } from '../../src/docx/write-variant';
import { scanForLeaks } from '../../src/docx/leak-scan';
import { createSeededRandom } from '../../src/engine/random';
import { createVariant } from '../../src/engine/shuffle';
import { buildAnswerKey } from '../../src/engine/answer-key';
import { buildRawDocxFromBodyXml, buildSyntheticExamDocx } from '../support/build-docx';

describe('readExam & writeVariant', () => {
  it('reads multi-group synthetic exam with split labels, 2-per-line, double tabs, OLE, and explanation', () => {
    const docx = buildSyntheticExamDocx({
      groups: [
        {
          tag: '<g3>',
          questions: [
            {
              number: 1,
              stem: 'Tính giá trị biểu thức:',
              layout: '4-per-line',
              options: [
                { content: '10', trailingDot: true, oleId: 'rId10' },
                { content: '20', correct: true, splitLabel: true, trailingDot: true, oleId: 'rId11' },
                { content: '30', trailingDot: true, oleId: 'rId12' },
                { content: '40', oleId: 'rId13' },
              ],
            },
            {
              number: 2,
              stem: 'Chọn đáp án đúng (gạch thừa nội dung):',
              layout: '2-per-line',
              doubleTab: true,
              options: [
                { content: 'Alpha', correct: true, underlineContent: true, trailingDot: true },
                { content: 'Beta', trailingDot: true },
                { content: 'Gamma', trailingDot: true },
                { content: 'Delta', trailingDot: true },
              ],
            },
          ],
        },
        {
          tag: '<g3>',
          questions: [
            {
              number: 3,
              stem: 'Câu nhóm 2:',
              separator: ':',
              layout: '1-per-line',
              options: [
                { content: 'Một' },
                { content: 'Hai' },
                { content: 'Ba', correct: true },
                { content: 'Bốn' },
              ],
            },
          ],
        },
      ],
      explanation: ['Câu 1 chọn B vì 10 + 10 = 20.', 'Câu 2 chọn A.'],
    });

    const { exam, document, issues } = readExam(docx);
    expect(issues).toEqual([]);
    expect(exam.parts.length).toBe(1);
    expect(exam.parts[0]!.groups.length).toBe(2);
    expect(exam.parts[0]!.groups[0]!.questions.length).toBe(2);
    expect(exam.parts[0]!.groups[1]!.questions.length).toBe(1);

    // Check idempotence: write A, write B, write A -> A1 and A2 must be byte-for-byte identical
    const variantA = createVariant(exam, '101', createSeededRandom([1, 2, 3, 4]));
    const variantB = createVariant(exam, '102', createSeededRandom([5, 6, 7, 8]));

    const bytesA1 = writeVariant(document, variantA);
    const bytesB = writeVariant(document, variantB);
    const bytesA2 = writeVariant(document, variantA);

    expect(bytesA1).toEqual(bytesA2);
    expect(bytesA1).not.toEqual(bytesB);

    // Both A and B must pass independent leak scan with 0 findings
    expect(scanForLeaks(bytesA1, buildAnswerKey(exam, variantA))).toEqual([]);
    expect(scanForLeaks(bytesB, buildAnswerKey(exam, variantB))).toEqual([]);
  });

  it('blocks unsupported M1 constructs with specific error codes', () => {
    const docx = buildSyntheticExamDocx({
      groups: [
        {
          tag: '<g1>',
          questions: [
            {
              number: 1,
              stem: 'Câu lỗi:',
              options: [
                { content: 'A1', prefix: '*', correct: true },
                { content: 'B1', redLabel: true },
                { content: 'C1' },
                { content: 'D1' },
              ],
            },
          ],
        },
      ],
    });

    const { issues } = readExam(docx);
    const codes = issues.map((i) => i.code);
    expect(codes).toContain('UNSUPPORTED_GROUP_RULE');
    expect(codes).toContain('UNSUPPORTED_OPTION_MARKER');
    expect(codes).toContain('UNSUPPORTED_RED_OPTION');
  });

  it('blocks comments, track changes, hidden text, and PHẦN II', () => {
    const body =
      `<w:p><w:r><w:t>PHẦN II. Trắc nghiệm đúng sai</w:t></w:r></w:p>` +
      `<w:p><w:commentRangeStart w:id="1"/><w:r><w:rPr><w:vanish/></w:rPr><w:t>hidden</w:t></w:r>` +
      `<w:ins w:id="2"><w:r><w:t>added</w:t></w:r></w:ins></w:p>`;
    const { issues } = readExam(buildRawDocxFromBodyXml(body));
    const codes = issues.map((i) => i.code);
    expect(codes).toContain('UNSUPPORTED_PART');
    expect(codes).toContain('UNSUPPORTED_COMMENTS');
    expect(codes).toContain('UNSUPPORTED_HIDDEN_TEXT');
    expect(codes).toContain('UNSUPPORTED_TRACK_CHANGES');
  });
});
