import type { AnswerEntry, AnswerKey, AnswerLetter, Exam, Question, Variant } from './model';

const LETTERS: readonly AnswerLetter[] = ['A', 'B', 'C', 'D'];

export function buildAnswerKey(exam: Exam, variant: Variant): AnswerKey {
  const questionMap = new Map<string, Question>();
  for (const part of exam.parts) {
    for (const group of part.groups) {
      for (const question of group.questions) {
        questionMap.set(question.id, question);
      }
    }
  }

  const answers: AnswerEntry[] = [];
  for (const placedGroup of variant.groups) {
    for (const placed of placedGroup.questions) {
      const question = questionMap.get(placed.questionId);
      if (!question) {
        throw new Error(`Không tìm thấy câu hỏi ${placed.questionId} trong đề gốc.`);
      }
      const correctOpt = question.options.find((o) => o.correct);
      if (!correctOpt) {
        throw new Error(`Câu ${question.sourceNumber} không có đáp án đúng.`);
      }
      const index = placed.optionIds.indexOf(correctOpt.id);
      const letter = LETTERS[index];
      if (!letter) {
        throw new Error(`Không xác định được vị trí đáp án đúng của câu ${placed.number}.`);
      }
      answers.push({ number: placed.number, letter });
    }
  }

  return {
    code: variant.code,
    answers,
  };
}
