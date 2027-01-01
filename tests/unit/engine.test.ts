import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { Exam, Group, Question, ShuffleRule } from '../../src/engine/model';
import { createSeededRandom } from '../../src/engine/random';
import { createVariant } from '../../src/engine/shuffle';
import { buildAnswerKey } from '../../src/engine/answer-key';
import { validateExam } from '../../src/engine/validate';
import { suggestVariantCodes, validateVariantCodes } from '../../src/engine/variant-codes';

function makeQuestion(id: string, sourceNumber: number, correctIndex: number): Question {
  return {
    id,
    sourceNumber,
    options: [0, 1, 2, 3].map((i) => ({
      id: `${id}-opt-${i}`,
      correct: i === correctIndex,
    })),
  };
}

const examArbitrary = fc
  .array(
    fc.record({
      rule: fc.constantFrom<ShuffleRule>('g0', 'g1', 'g2', 'g3'),
      correctIndices: fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 1, maxLength: 10 }),
    }),
    { minLength: 1, maxLength: 5 },
  )
  .map((groupSpecs): Exam => {
    let qNum = 1;
    const groups: Group[] = groupSpecs.map((spec, gIdx) => ({
      id: `g-${gIdx}`,
      rule: spec.rule,
      questions: spec.correctIndices.map((correctIdx) => {
        const q = makeQuestion(`q-${qNum}`, qNum, correctIdx);
        qNum += 1;
        return q;
      }),
    }));
    return { parts: [{ id: 'p-1', groups }] };
  });

describe('engine', () => {
  it('preserves all questions, options, group boundaries, and answer keys across random exams', () => {
    fc.assert(
      fc.property(
        examArbitrary,
        fc.array(fc.integer({ min: 0, max: 0xffffffff }), { minLength: 1, maxLength: 4 }),
        (exam, seed) => {
          const v1 = createVariant(exam, '101', createSeededRandom(seed));
          const v2 = createVariant(exam, '101', createSeededRandom(seed));
          // Deterministic for same seed
          expect(v1).toEqual(v2);

          const origGroups = exam.parts.flatMap((p) => p.groups);
          expect(v1.groups.length).toBe(origGroups.length);

          const allPlacedIds = new Set<string>();
          let expectedNumber = 1;

          for (let i = 0; i < origGroups.length; i++) {
            const origGroup = origGroups[i]!;
            const placedGroup = v1.groups[i]!;
            expect(placedGroup.groupId).toBe(origGroup.id);

            const origQIds = origGroup.questions.map((q) => q.id);
            const placedQIds = placedGroup.questions.map((q) => q.questionId);
            expect([...placedQIds].sort()).toEqual([...origQIds].sort());

            if (origGroup.rule === 'g0' || origGroup.rule === 'g2') {
              expect(placedQIds).toEqual(origQIds);
            }

            const qMap = new Map(origGroup.questions.map((q) => [q.id, q]));
            for (const placedQ of placedGroup.questions) {
              expect(placedQ.number).toBe(expectedNumber);
              expectedNumber += 1;
              expect(allPlacedIds.has(placedQ.questionId)).toBe(false);
              allPlacedIds.add(placedQ.questionId);

              const origQ = qMap.get(placedQ.questionId)!;
              const origOptIds = origQ.options.map((o) => o.id);
              expect([...placedQ.optionIds].sort()).toEqual([...origOptIds].sort());

              if (origGroup.rule === 'g0' || origGroup.rule === 'g1') {
                expect(placedQ.optionIds).toEqual(origOptIds);
              }
            }
          }

          // Answer key points to the exact correct option in every placed question
          const key = buildAnswerKey(exam, v1);
          expect(key.code).toBe('101');
          const flatQuestions = origGroups.flatMap((g) => g.questions);
          const qById = new Map(flatQuestions.map((q) => [q.id, q]));
          const flatPlaced = v1.groups.flatMap((g) => g.questions);
          expect(key.answers.length).toBe(flatPlaced.length);

          const letters = ['A', 'B', 'C', 'D'] as const;
          for (let i = 0; i < flatPlaced.length; i++) {
            const placed = flatPlaced[i]!;
            const ans = key.answers[i]!;
            expect(ans.number).toBe(placed.number);
            const origQ = qById.get(placed.questionId)!;
            const optIndex = letters.indexOf(ans.letter);
            const chosenOptId = placed.optionIds[optIndex];
            const chosenOpt = origQ.options.find((o) => o.id === chosenOptId);
            expect(chosenOpt?.correct).toBe(true);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('validates exams with missing or multiple correct answers', () => {
    const empty: Exam = { parts: [] };
    expect(validateExam(empty)).toEqual([{ severity: 'error', code: 'EMPTY_EXAM' }]);

    const badExam: Exam = {
      parts: [
        {
          id: 'p1',
          groups: [
            {
              id: 'g1',
              rule: 'g3',
              questions: [
                {
                  id: 'q1',
                  sourceNumber: 1,
                  options: [
                    { id: 'a', correct: false },
                    { id: 'b', correct: false },
                    { id: 'c', correct: false },
                    { id: 'd', correct: false },
                  ],
                },
                {
                  id: 'q2',
                  sourceNumber: 2,
                  options: [
                    { id: 'a', correct: true },
                    { id: 'b', correct: true },
                    { id: 'c', correct: false },
                    { id: 'd', correct: false },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    expect(validateExam(badExam)).toEqual([
      { severity: 'error', code: 'NO_CORRECT_ANSWER', questionNumber: 1 },
      { severity: 'error', code: 'MULTIPLE_CORRECT_ANSWERS', questionNumber: 2 },
    ]);
  });

  it('suggests unique 3-digit variant codes and validates user-edited codes', () => {
    const rng = createSeededRandom([42, 99, 7, 13]);
    const codes = suggestVariantCodes(8, rng);
    expect(codes.length).toBe(8);
    expect(new Set(codes).size).toBe(8);
    for (const c of codes) {
      expect(c).toMatch(/^\d{3}$/);
    }
    expect(validateVariantCodes(codes)).toEqual([]);

    expect(validateVariantCodes([]).map((i) => i.code)).toContain('INVALID_VARIANT_COUNT');
    expect(validateVariantCodes(['101', '101']).map((i) => i.code)).toContain('DUPLICATE_VARIANT_CODE');
    expect(validateVariantCodes(['101', '']).map((i) => i.code)).toContain('EMPTY_VARIANT_CODE');
    for (const bad of ['a1', '12', '12345']) {
      expect(validateVariantCodes(['101', bad]).map((i) => i.code)).toContain('INVALID_VARIANT_CODE');
    }
    expect(validateVariantCodes(['101', 'a/b']).map((i) => i.code)).toContain('INVALID_VARIANT_CODE');
  });
});
