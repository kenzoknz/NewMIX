import type { Exam, Issue } from './model';

export function validateExam(exam: Exam): Issue[] {
  const issues: Issue[] = [];
  let totalQuestions = 0;

  for (const part of exam.parts) {
    for (const group of part.groups) {
      for (const question of group.questions) {
        totalQuestions += 1;
        if (question.options.length !== 4) {
          issues.push({
            severity: 'error',
            code: 'MISSING_OPTIONS',
            questionNumber: question.sourceNumber,
          });
          continue;
        }
        const correctCount = question.options.filter((o) => o.correct).length;
        if (correctCount === 0) {
          issues.push({
            severity: 'error',
            code: 'NO_CORRECT_ANSWER',
            questionNumber: question.sourceNumber,
          });
        } else if (correctCount > 1) {
          issues.push({
            severity: 'error',
            code: 'MULTIPLE_CORRECT_ANSWERS',
            questionNumber: question.sourceNumber,
          });
        }
      }
    }
  }

  if (totalQuestions === 0) {
    issues.push({ severity: 'error', code: 'EMPTY_EXAM' });
  }

  return issues;
}
