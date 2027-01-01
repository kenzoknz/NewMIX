import { describe, expect, it } from 'vitest';
import type { AnswerKey } from '../../src/engine/model';
import { scanForLeaks } from '../../src/docx/leak-scan';
import { buildRawDocxFromBodyXml, buildSyntheticExamDocx } from '../support/build-docx';

const KEY_1_B: AnswerKey = {
  code: '101',
  answers: [{ number: 1, letter: 'B' }],
};

describe('scanForLeaks (reverse/injection tests)', () => {
  it('detects underlined option label', () => {
    const docx = buildSyntheticExamDocx({
      groups: [
        {
          questions: [
            {
              number: 1,
              stem: 'Q1',
              options: [
                { content: '1' },
                { content: '2', correct: true },
                { content: '3' },
                { content: '4' },
              ],
            },
          ],
        },
      ],
    });
    const findings = scanForLeaks(docx, KEY_1_B);
    expect(findings.map((f) => f.type)).toContain('UNDERLINED_LABEL');
  });

  it('detects red option label', () => {
    const docx = buildSyntheticExamDocx({
      groups: [
        {
          questions: [
            {
              number: 1,
              stem: 'Q1',
              options: [
                { content: '1' },
                { content: '2', redLabel: true },
                { content: '3' },
                { content: '4' },
              ],
            },
          ],
        },
      ],
    });
    const findings = scanForLeaks(docx, KEY_1_B);
    expect(findings.map((f) => f.type)).toContain('RED_LABEL');
  });

  it('detects * or # marker in label', () => {
    const docx = buildSyntheticExamDocx({
      groups: [
        {
          questions: [
            {
              number: 1,
              stem: 'Q1',
              options: [
                { content: '1' },
                { content: '2', prefix: '*' },
                { content: '3' },
                { content: '4' },
              ],
            },
          ],
        },
      ],
    });
    const findings = scanForLeaks(docx, KEY_1_B);
    expect(findings.map((f) => f.type)).toContain('MARKER_IN_LABEL');
  });

  it('detects remaining group tag and explanation line', () => {
    const docx = buildSyntheticExamDocx({
      groups: [
        {
          tag: '<g3>',
          questions: [
            {
              number: 1,
              stem: 'Q1',
              options: [
                { content: '1' },
                { content: '2' },
                { content: '3' },
                { content: '4' },
              ],
            },
          ],
        },
      ],
      explanation: ['Giải thích chi tiết'],
    });
    const findings = scanForLeaks(docx, KEY_1_B);
    const types = findings.map((f) => f.type);
    expect(types).toContain('GROUP_TAG_REMAINING');
    expect(types).toContain('EXPLANATION_REMAINING');
  });

  it('detects comments, hidden text, and track changes', () => {
    const docx = buildRawDocxFromBodyXml(
      `<w:p><w:commentRangeStart w:id="1"/><w:r><w:rPr><w:vanish/></w:rPr><w:t>x</w:t></w:r>` +
        `<w:del w:id="2"><w:r><w:t>y</w:t></w:r></w:del></w:p>`,
    );
    const findings = scanForLeaks(docx, { code: '101', answers: [] });
    const types = findings.map((f) => f.type);
    expect(types).toContain('COMMENT_REMAINING');
    expect(types).toContain('HIDDEN_TEXT_REMAINING');
    expect(types).toContain('TRACK_CHANGES_REMAINING');
  });

  it('detects whole-content underline on correct option when other 3 are not underlined', () => {
    const docx = buildSyntheticExamDocx({
      groups: [
        {
          questions: [
            {
              number: 1,
              stem: 'Q1',
              options: [
                { content: 'Alpha' },
                { content: 'Beta', underlineContent: true },
                { content: 'Gamma' },
                { content: 'Delta' },
              ],
            },
          ],
        },
      ],
    });
    const findings = scanForLeaks(docx, KEY_1_B);
    expect(findings.map((f) => f.type)).toContain('UNDERLINED_CORRECT_CONTENT');
  });
});
