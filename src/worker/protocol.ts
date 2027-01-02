import type { Issue, PreviewQuestion } from '../engine/model';

export type WorkerRequest = { readonly id: number } & (
  | { readonly type: 'load'; readonly file: ArrayBuffer }
  | { readonly type: 'suggestCodes'; readonly count: number }
  | { readonly type: 'mix'; readonly codes: readonly string[] }
);

export type WorkerResponse = { readonly id: number } & (
  | { readonly type: 'loaded'; readonly questions: readonly PreviewQuestion[]; readonly issues: readonly Issue[] }
  | { readonly type: 'codes'; readonly codes: readonly string[] }
  | { readonly type: 'progress'; readonly done: number; readonly total: number }
  | { readonly type: 'mixed'; readonly zip: ArrayBuffer }
  | { readonly type: 'failed'; readonly code: string; readonly issues: readonly Issue[] }
);
