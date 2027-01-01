import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { unzipSync } from 'fflate';
import { readExam } from '../../src/docx/read-exam';
import { scanForLeaks } from '../../src/docx/leak-scan';
import { createSeededRandom } from '../../src/engine/random';
import { mixExam } from '../../src/worker/mix-exam';
import { parseXlsxAnswerSheet, verifyVariantAgainstSource } from '../support/oracle';

const ROOT = resolve(import.meta.dirname, '../..');
const SAMPLE_PATH = resolve(ROOT, 'samples-local/de-toan.docx');
const EXPECTED_PATH = resolve(ROOT, 'samples-local/de-toan.expected.json');
const OUTPUT_DIR = resolve(ROOT, 'output');

const hasSamples = existsSync(SAMPLE_PATH) && existsSync(EXPECTED_PATH);

if (!hasSamples) {
  console.log('[samples] Bỏ qua kiểm thử đề thật vì không có samples-local/de-toan.docx.');
}

describe.skipIf(!hasSamples)('samples-local/de-toan.docx (M1 acceptance)', () => {
  it('reads 50 questions matching expected answer key, mixes 4 variants, passes oracle & leak scan', () => {
    const expected = JSON.parse(readFileSync(EXPECTED_PATH, 'utf8')) as {
      questionCount: number;
      xmlFormulaCount: number;
      answers: string[];
    };
    const sourceBytes = new Uint8Array(readFileSync(SAMPLE_PATH));

    const read = readExam(sourceBytes);
    expect(read.issues).toEqual([]);

    const allQuestions = read.exam.parts.flatMap((p) => p.groups.flatMap((g) => g.questions));
    expect(allQuestions.length).toBe(expected.questionCount);

    const letters = ['A', 'B', 'C', 'D'] as const;
    const actualAnswers = allQuestions.map((q) => {
      const idx = q.options.findIndex((o) => o.correct);
      return letters[idx] ?? '?';
    });
    expect(actualAnswers).toEqual(expected.answers);

    const codes = ['101', '102', '103', '104'];
    const zipBytes = mixExam(read, codes, createSeededRandom([2027, 1, 1, 42]));
    const entries = unzipSync(zipBytes);

    mkdirSync(OUTPUT_DIR, { recursive: true });
    writeFileSync(resolve(OUTPUT_DIR, 'Dap-an.xlsx'), entries['Dap-an.xlsx']!);

    const excelAnswers = parseXlsxAnswerSheet(entries['Dap-an.xlsx']!);

    for (const code of codes) {
      const variantBytes = entries[`De-${code}.docx`]!;
      writeFileSync(resolve(OUTPUT_DIR, `De-${code}.docx`), variantBytes);

      // 1. Verify XML formula count (w:object count == 422)
      const docXml = new TextDecoder('utf-8').decode(unzipSync(variantBytes)['word/document.xml']!);
      const objectMatches = docXml.match(/<w:object\b/g) ?? [];
      expect(objectMatches.length).toBe(expected.xmlFormulaCount);

      // 2. Verify independent leak scan
      const answerMap = excelAnswers.get(code)!;
      const keyForScan = {
        code,
        answers: [...answerMap.entries()].map(([number, letter]) => ({
          number,
          letter: letter as 'A' | 'B' | 'C' | 'D',
        })),
      };
      expect(scanForLeaks(variantBytes, keyForScan)).toEqual([]);

      // 3. Verify independent answer-key oracle
      const oracleResult = verifyVariantAgainstSource(sourceBytes, variantBytes, answerMap);
      expect(oracleResult.errors).toEqual([]);
      expect(oracleResult.verifiedCount).toBe(expected.questionCount);
    }
  });
});
