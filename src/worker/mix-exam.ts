import { buildAnswerKey } from '../engine/answer-key';
import type { AnswerKey, Exam, Issue, RandomSource, Variant } from '../engine/model';
import { createVariant } from '../engine/shuffle';
import { validateVariantCodes } from '../engine/variant-codes';
import { openForScan, scanOpenedDocx } from '../docx/leak-scan';
import type { ReadExamResult } from '../docx/read-exam';
import { verifyVariantContent } from '../docx/verify-variant';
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

function sourceNumberByVariantNumber(exam: Exam, variant: Variant): Map<number, number> {
  const sourceById = new Map(
    exam.parts.flatMap((p) => p.groups.flatMap((g) => g.questions.map((q) => [q.id, q.sourceNumber]))),
  );
  return new Map(
    variant.groups.flatMap((g) =>
      g.questions.map((q): [number, number] => [q.number, sourceById.get(q.questionId) ?? q.number]),
    ),
  );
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

    // Mandatory checks on the finished file, before anything is bundled.
    // Report source numbers: the teacher fixes the source exam, not the shuffled one.
    const { body, entryNames } = openForScan(docxBytes);
    const sourceNumbers = sourceNumberByVariantNumber(read.exam, variant);
    const leaks = scanOpenedDocx(body, entryNames, answerKey);
    if (leaks.length > 0) {
      const leakIssues = leaks.map((l): Issue => {
        const source = l.questionNumber === undefined ? undefined : sourceNumbers.get(l.questionNumber);
        return {
          severity: 'error',
          code: 'LEAK_DETECTED',
          ...(source === undefined ? {} : { questionNumber: source }),
        };
      });
      throw new MixError(
        'LEAK_DETECTED',
        `Phát hiện dấu lộ đáp án ở mã đề ${code}. Đã dừng xuất file.`,
        leakIssues,
      );
    }

    const mismatched = verifyVariantContent(
      read.document.pkg.documentXmlText,
      body,
      read.exam,
      variant,
      answerKey,
    );
    if (mismatched.length > 0) {
      throw new MixError(
        'CONTENT_MISMATCH',
        `Nội dung mã đề ${code} không khớp đề gốc. Đã dừng xuất file.`,
        mismatched.map((questionNumber) => ({
          severity: 'error',
          code: 'CONTENT_MISMATCH',
          questionNumber,
        })),
      );
    }

    variantFiles.push({ code, bytes: docxBytes });
    answerKeys.push(answerKey);
    onProgress?.(i + 1, total);
  }

  const answerSheetXlsx = buildAnswerSheetXlsx(answerKeys);
  return bundleOutputZip(variantFiles, answerSheetXlsx);
}
