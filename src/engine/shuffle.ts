import type { Exam, PlacedGroup, PlacedQuestion, RandomSource, Variant } from './model';

function shuffleCopy<T>(items: readonly T[], random: RandomSource): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = random.int(i + 1);
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

export function createVariant(exam: Exam, code: string, random: RandomSource): Variant {
  const placedGroups: PlacedGroup[] = [];
  let currentNumber = 1;

  for (const part of exam.parts) {
    for (const group of part.groups) {
      const shuffleQuestions = group.rule === 'g1' || group.rule === 'g3';
      const shuffleOptions = group.rule === 'g2' || group.rule === 'g3';

      const orderedQuestions = shuffleQuestions
        ? shuffleCopy(group.questions, random)
        : [...group.questions];

      const placedQuestions: PlacedQuestion[] = orderedQuestions.map((question) => {
        const optionIds = question.options.map((opt) => opt.id);
        const orderedOptionIds = shuffleOptions ? shuffleCopy(optionIds, random) : optionIds;
        const placed: PlacedQuestion = {
          questionId: question.id,
          number: currentNumber,
          optionIds: orderedOptionIds,
        };
        currentNumber += 1;
        return placed;
      });

      placedGroups.push({
        groupId: group.id,
        questions: placedQuestions,
      });
    }
  }

  return {
    code,
    groups: placedGroups,
  };
}
