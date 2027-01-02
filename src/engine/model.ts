export type ShuffleRule = 'g0' | 'g1' | 'g2' | 'g3';

export type AnswerLetter = 'A' | 'B' | 'C' | 'D';

export interface Option {
  readonly id: string;
  readonly correct: boolean;
}

export interface Question {
  readonly id: string;
  readonly sourceNumber: number;
  readonly options: readonly Option[];
}

export interface Group {
  readonly id: string;
  readonly rule: ShuffleRule;
  readonly questions: readonly Question[];
}

export interface Part {
  readonly id: string;
  readonly groups: readonly Group[];
}

export interface Exam {
  readonly parts: readonly Part[];
}

export interface PlacedQuestion {
  readonly questionId: string;
  readonly number: number;
  readonly optionIds: readonly string[];
}

export interface PlacedGroup {
  readonly groupId: string;
  readonly questions: readonly PlacedQuestion[];
}

export interface Variant {
  readonly code: string;
  readonly groups: readonly PlacedGroup[];
}

export interface AnswerEntry {
  readonly number: number;
  readonly letter: AnswerLetter;
}

export interface AnswerKey {
  readonly code: string;
  readonly answers: readonly AnswerEntry[];
}

export type IssueSeverity = 'error' | 'warning';

export type IssueCode =
  | 'EMPTY_EXAM'
  | 'MISSING_OPTIONS'
  | 'NO_CORRECT_ANSWER'
  | 'MULTIPLE_CORRECT_ANSWERS'
  | 'UNSUPPORTED_GROUP_RULE'
  | 'UNSUPPORTED_PINNED_GROUP'
  | 'UNSUPPORTED_PART'
  | 'UNSUPPORTED_OPTION_MARKER'
  | 'UNSUPPORTED_RED_OPTION'
  | 'UNSUPPORTED_MULTILINE_OPTION'
  | 'UNSUPPORTED_SPACE_SEPARATED_OPTIONS'
  | 'UNSUPPORTED_SECTION_BREAK'
  | 'UNSUPPORTED_COMMENTS'
  | 'UNSUPPORTED_HIDDEN_TEXT'
  | 'UNSUPPORTED_TRACK_CHANGES'
  | 'TRAILING_CONTENT_AFTER_OPTIONS'
  | 'UNSUPPORTED_TAB_IN_OPTION'
  | 'UNSUPPORTED_FIELD_ACROSS_OPTIONS'
  | 'UNSUPPORTED_EXPLANATION_NOTE'
  | 'UNRECOGNIZED_QUESTION'
  | 'CONTENT_ON_MARKER_LINE'
  | 'CONTENT_MISMATCH'
  | 'INVALID_OPTION_ORDER'
  | 'INVALID_VARIANT_COUNT'
  | 'EMPTY_VARIANT_CODE'
  | 'INVALID_VARIANT_CODE'
  | 'DUPLICATE_VARIANT_CODE'
  | 'LEAK_DETECTED';

export interface Issue {
  readonly severity: IssueSeverity;
  readonly code: IssueCode;
  readonly questionNumber?: number;
}

export interface RandomSource {
  int(maxExclusive: number): number;
}
