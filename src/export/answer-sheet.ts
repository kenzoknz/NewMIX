import type { AnswerKey } from '../engine/model';
import { buildSimpleXlsx, type CellValue } from './xlsx';

export function buildAnswerSheetXlsx(answerKeys: readonly AnswerKey[]): Uint8Array {
  const header: CellValue[] = [
    { type: 'string', value: 'Câu' },
    ...answerKeys.map((k): CellValue => ({ type: 'string', value: k.code })),
  ];

  const maxQuestions = answerKeys.reduce((max, k) => Math.max(max, k.answers.length), 0);
  const rows: CellValue[][] = [header];

  for (let i = 0; i < maxQuestions; i++) {
    const qNumber = answerKeys[0]?.answers[i]?.number ?? i + 1;
    const row: CellValue[] = [{ type: 'number', value: qNumber }];
    for (const key of answerKeys) {
      const entry = key.answers[i];
      row.push({ type: 'string', value: entry ? entry.letter : '' });
    }
    rows.push(row);
  }

  return buildSimpleXlsx('Đáp án', rows);
}
