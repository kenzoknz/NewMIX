import { createSeededRandom } from '../engine/random';
import { suggestVariantCodes } from '../engine/variant-codes';
import { DocxError } from '../docx/package';
import { readExam, type ReadExamResult } from '../docx/read-exam';
import { MixError, mixExam } from './mix-exam';
import type { WorkerRequest, WorkerResponse } from './protocol';

let currentRead: ReadExamResult | null = null;

function createCryptoRandom() {
  const seed = new Uint32Array(4);
  self.crypto.getRandomValues(seed);
  return createSeededRandom(Array.from(seed));
}

function post(message: WorkerResponse, transfer?: Transferable[]): void {
  if (transfer && transfer.length > 0) {
    self.postMessage(message, transfer);
  } else {
    self.postMessage(message);
  }
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;

  try {
    if (req.type === 'load') {
      currentRead = null;
      const bytes = new Uint8Array(req.file);
      const read = readExam(bytes);
      currentRead = read;
      const questionCount = read.exam.parts.reduce(
        (sum, p) => sum + p.groups.reduce((gSum, g) => gSum + g.questions.length, 0),
        0,
      );
      post({
        id: req.id,
        type: 'loaded',
        questionCount,
        issues: read.issues,
      });
      return;
    }

    if (req.type === 'suggestCodes') {
      const codes = suggestVariantCodes(req.count, createCryptoRandom());
      post({ id: req.id, type: 'codes', codes });
      return;
    }

    if (req.type === 'mix') {
      if (!currentRead) {
        post({ id: req.id, type: 'failed', code: 'NO_EXAM_LOADED', issues: [] });
        return;
      }
      const zipBytes = mixExam(currentRead, req.codes, createCryptoRandom(), (done, total) => {
        post({ id: req.id, type: 'progress', done, total });
      });
      const copy = new Uint8Array(zipBytes.byteLength);
      copy.set(zipBytes);
      post({ id: req.id, type: 'mixed', zip: copy.buffer }, [copy.buffer]);
      return;
    }
  } catch (err) {
    if (err instanceof DocxError) {
      post({ id: req.id, type: 'failed', code: err.code, issues: [] });
      return;
    }
    if (err instanceof MixError) {
      post({ id: req.id, type: 'failed', code: err.code, issues: err.issues });
      return;
    }
    post({ id: req.id, type: 'failed', code: 'UNKNOWN_ERROR', issues: [] });
  }
};
