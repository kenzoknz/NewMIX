import { buildAnswerKey } from '../engine/answer-key';
import type { AnswerKey, Issue, RandomSource } from '../engine/model';
import { createVariant } from '../engine/shuffle';
import { validateVariantCodes } from '../engine/variant-codes';
import { scanForLeaks } from '../docx/leak-scan';
import type { ReadExamResult } from '../docx/read-exam';
import { writeVariant } from '../docx/write-variant';
import { buildAnswerSheetXlsx } from '../export/answer-sheet';
import { bundleOutputZip, type VariantFile } from '../export/bundle';

export class MixError extends Error {
  readonly code: string;
  readonly issues: readonly Issue[];

  constructor(code: string, message: string, issues: readonly Issue[] = []) {
    super(message);
    this.name = 'MixError';
    this.code = code;
    this.issues = issues;
  }
}

export function mixExam(
  read: ReadExamResult,
  codes: readonly string[],
  random: RandomSource,
  onProgress?: (done: number, total: number) => void,
): Uint8Array {
  const blockingIssues = read.issues.filter((i) => i.severity === 'error');
  if (blockingIssues.length > 0) {
    throw new MixError('EXAM_HAS_ERRORS', 'Đề gốc còn lỗi cần sửa trước khi trộn.', blockingIssues);
  }

  const codeIssues = validateVariantCodes(codes);
  if (codeIssues.length > 0) {
    throw new MixError('INVALID_VARIANT_CODES', 'Danh sách mã đề không hợp lệ.', codeIssues);
  }

  const normalizedCodes = codes.map((c) => c.trim());
  const total = normalizedCodes.length;
  const variantFiles: VariantFile[] = [];
  const answerKeys: AnswerKey[] = [];

  for (let i = 0; i < total; i++) {
    const code = normalizedCodes[i]!;
    const variant = createVariant(read.exam, code, random);
    const answerKey = buildAnswerKey(read.exam, variant);
    const docxBytes = writeVariant(read.document, variant);

    // Mandatory leak scan on every student variant before bundling
    const leaks = scanForLeaks(docxBytes, answerKey);
    if (leaks.length > 0) {
      const leakIssues: Issue[] = leaks.map((l) =>
        l.questionNumber !== undefined
          ? { severity: 'error', code: 'LEAK_DETECTED', questionNumber: l.questionNumber }
          : { severity: 'error', code: 'LEAK_DETECTED' },
      );
      throw new MixError(
        'LEAK_DETECTED',
        `Phát hiện dấu lộ đáp án ở mã đề ${code}. Đã dừng xuất file.`,
        leakIssues,
      );
    }

    variantFiles.push({ code, bytes: docxBytes });
    answerKeys.push(answerKey);
    onProgress?.(i + 1, total);
  }

  const answerSheetXlsx = buildAnswerSheetXlsx(answerKeys);
  return bundleOutputZip(variantFiles, answerSheetXlsx);
}
