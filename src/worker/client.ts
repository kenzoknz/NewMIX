import type { Issue } from '../engine/model';
import type { WorkerRequest, WorkerResponse } from './protocol';

export interface LoadResult {
  readonly questionCount: number;
  readonly issues: readonly Issue[];
}

export class WorkerClientError extends Error {
  readonly code: string;
  readonly issues: readonly Issue[];

  constructor(code: string, issues: readonly Issue[] = []) {
    super(code);
    this.name = 'WorkerClientError';
    this.code = code;
    this.issues = issues;
  }
}

interface PendingRequest {
  resolve: (value: WorkerResponse) => void;
  reject: (err: Error) => void;
  onProgress?: ((done: number, total: number) => void) | undefined;
}

export class ExamWorkerClient {
  private worker: Worker;
  private nextId = 1;
  private pending = new Map<number, PendingRequest>();

  constructor() {
    this.worker = this.spawnWorker();
  }

  private spawnWorker(): Worker {
    const worker = new Worker(new URL('./main.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const res = event.data;
      const entry = this.pending.get(res.id);
      if (!entry) return;

      if (res.type === 'progress') {
        entry.onProgress?.(res.done, res.total);
        return;
      }

      this.pending.delete(res.id);
      if (res.type === 'failed') {
        entry.reject(new WorkerClientError(res.code, res.issues));
      } else {
        entry.resolve(res);
      }
    };
    worker.onerror = () => {
      for (const entry of this.pending.values()) {
        entry.reject(new WorkerClientError('WORKER_CRASHED'));
      }
      this.pending.clear();
    };
    return worker;
  }

  private send(
    request:
      | { readonly type: 'load'; readonly file: ArrayBuffer }
      | { readonly type: 'suggestCodes'; readonly count: number }
      | { readonly type: 'mix'; readonly codes: readonly string[] },
    transfer?: Transferable[],
    onProgress?: (done: number, total: number) => void,
  ): Promise<WorkerResponse> {
    const id = this.nextId++;
    const fullReq: WorkerRequest = { ...request, id };
    return new Promise<WorkerResponse>((resolve, reject) => {
      this.pending.set(id, { resolve, reject, onProgress });
      if (transfer && transfer.length > 0) {
        this.worker.postMessage(fullReq, transfer);
      } else {
        this.worker.postMessage(fullReq);
      }
    });
  }

  async load(fileBuffer: ArrayBuffer): Promise<LoadResult> {
    const res = await this.send({ type: 'load', file: fileBuffer }, [fileBuffer]);
    if (res.type !== 'loaded') {
      throw new WorkerClientError('UNEXPECTED_RESPONSE');
    }
    return { questionCount: res.questionCount, issues: res.issues };
  }

  async suggestCodes(count: number): Promise<readonly string[]> {
    const res = await this.send({ type: 'suggestCodes', count });
    if (res.type !== 'codes') {
      throw new WorkerClientError('UNEXPECTED_RESPONSE');
    }
    return res.codes;
  }

  async mix(
    codes: readonly string[],
    onProgress?: (done: number, total: number) => void,
  ): Promise<ArrayBuffer> {
    const res = await this.send({ type: 'mix', codes }, undefined, onProgress);
    if (res.type !== 'mixed') {
      throw new WorkerClientError('UNEXPECTED_RESPONSE');
    }
    return res.zip;
  }

  /**
   * Cancels any in-flight work by terminating and recreating the Worker.
   */
  cancel(): void {
    this.worker.terminate();
    for (const entry of this.pending.values()) {
      entry.reject(new WorkerClientError('CANCELLED'));
    }
    this.pending.clear();
    this.worker = this.spawnWorker();
  }

  dispose(): void {
    this.worker.terminate();
    this.pending.clear();
  }
}
