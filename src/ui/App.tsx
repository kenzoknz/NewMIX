import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import type { Issue, PreviewQuestion } from '../engine/model';
import { ExamWorkerClient, WorkerClientError } from '../worker/client';
import { ExamSheet } from './ExamSheet';
import { GuidePopover } from './Guide';
import { formatErrorCode } from './messages';
import { SettingsPanel } from './SettingsPanel';
import { UploadScreen } from './UploadScreen';

const DEFAULT_VARIANT_COUNT = 4;
const MIN_VARIANTS = 1;
const MAX_VARIANTS = 24;
/** A fixed name would make the browser save a second mix as "… (1).zip", so the page would point at the old file */
function makeZipName(now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const date = `${two(now.getDate())}-${two(now.getMonth() + 1)}-${now.getFullYear()}`;
  return `NewMIX-${date}-${two(now.getHours())}h${two(now.getMinutes())}m${two(now.getSeconds())}.zip`;
}

const INITIAL_CODES: readonly string[] = ['101', '102', '103', '104'];

interface CodeError {
  readonly message: string;
  readonly index: number;
}

function findCodeError(codes: readonly string[]): CodeError | null {
  const seen = new Set<string>();
  for (const [index, raw] of codes.entries()) {
    const code = raw.trim();
    if (!code) return { index, message: `Mã của đề ${index + 1} đang để trống.` };
    if (!/^\d{3,4}$/.test(code)) return { index, message: `Mã "${code}" phải gồm 3 hoặc 4 chữ số.` };
    if (seen.has(code)) return { index, message: `Mã đề "${code}" bị trùng nhau.` };
    seen.add(code);
  }
  return null;
}

export function App() {
  const clientRef = useRef<ExamWorkerClient | null>(null);
  const fileRef = useRef<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'mixing' | 'done'>('idle');
  /** The exam on screen; null shows the upload page */
  const [exam, setExam] = useState<{ fileName: string; questions: readonly PreviewQuestion[] } | null>(null);
  const [issues, setIssues] = useState<readonly Issue[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [count, setCount] = useState(DEFAULT_VARIANT_COUNT);
  /** May be longer than `count`: lowering the count keeps the codes already typed */
  const [allCodes, setCodes] = useState<readonly string[]>(INITIAL_CODES);
  const codePoolRef = useRef<readonly string[]>([]);
  const codes = allCodes.slice(0, count);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [zipUrl, setZipUrl] = useState<string | null>(null);
  const [zipName, setZipName] = useState('');

  useEffect(() => {
    const client = new ExamWorkerClient();
    clientRef.current = client;
    void client
      .suggestCodes(DEFAULT_VARIANT_COUNT)
      .then((suggested) => {
        // Suggestions may arrive after the teacher has started typing
        setCodes((prev) => (prev === INITIAL_CODES ? suggested : prev));
        return client.suggestCodes(MAX_VARIANTS);
      })
      .then((pool) => {
        codePoolRef.current = pool;
      })
      .catch(() => {
        // Keep fallback default codes
      });
    return () => {
      client.dispose();
      clientRef.current = null;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (zipUrl) URL.revokeObjectURL(zipUrl);
    };
  }, [zipUrl]);

  const blockingIssues = issues.filter((i) => i.severity === 'error');
  const codeError = findCodeError(codes);
  const canMix =
    (status === 'ready' || status === 'done') &&
    (exam?.questions.length ?? 0) > 0 &&
    blockingIssues.length === 0 &&
    codeError === null;

  async function handleFile(file: File): Promise<void> {
    const client = clientRef.current;
    if (!client || status === 'mixing' || status === 'loading') return;
    fileRef.current = file;

    if (zipUrl) {
      URL.revokeObjectURL(zipUrl);
      setZipUrl(null);
    }

    await loadFile(client, file);
  }

  async function loadFile(client: ExamWorkerClient, file: File): Promise<void> {
    setStatus('loading');
    setErrorMessage(null);
    setProgress(null);

    try {
      const buffer = await file.arrayBuffer();
      const result = await client.load(buffer);
      setExam({ fileName: file.name, questions: result.questions });
      setIssues(result.issues);
      setStatus('ready');
    } catch (err) {
      setStatus('idle');
      setExam(null);
      setIssues([]);
      if (err instanceof WorkerClientError) {
        setErrorMessage(formatErrorCode(err.code));
      } else {
        setErrorMessage(formatErrorCode('UNKNOWN_ERROR'));
      }
    }
  }

  function onFileInputChange(e: ChangeEvent<HTMLInputElement>): void {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
    e.target.value = '';
  }

  function onDrop(e: DragEvent<HTMLDivElement>): void {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  }

  /** The finished ZIP no longer matches once a setting changes */
  function discardResult(): void {
    if (status !== 'done') return;
    setStatus('ready');
    setProgress(null);
    setZipUrl(null);
  }

  function handleCountChange(nextCount: number): void {
    if (nextCount === count) return;
    discardResult();
    setCount(nextCount);
    const sequential = Array.from({ length: 2 * MAX_VARIANTS }, (_, i) => String(101 + i));
    setCodes((prev) => {
      const next = [...prev];
      const used = new Set(next.map((c) => c.trim()));
      for (const candidate of [...codePoolRef.current, ...sequential]) {
        if (next.length >= nextCount) break;
        if (!used.has(candidate)) {
          used.add(candidate);
          next.push(candidate);
        }
      }
      return next;
    });
  }

  function handleCodeChange(index: number, value: string): void {
    discardResult();
    setCodes((prev) => prev.map((c, i) => (i === index ? value : c)));
  }

  function triggerDownload(url: string, name: string): void {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function handleMix(): Promise<void> {
    const client = clientRef.current;
    if (!client || !canMix) return;

    if (zipUrl) {
      URL.revokeObjectURL(zipUrl);
      setZipUrl(null);
    }

    setStatus('mixing');
    setErrorMessage(null);
    setProgress({ done: 0, total: codes.length });

    try {
      const zipBuffer = await client.mix(codes, (done, total) => {
        setProgress({ done, total });
      });
      const blob = new Blob([zipBuffer], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const name = makeZipName(new Date());
      setZipUrl(url);
      setZipName(name);
      setStatus('done');
      triggerDownload(url, name);
    } catch (err) {
      // handleCancel already decides what the page shows next
      if (err instanceof WorkerClientError && err.code === 'CANCELLED') return;
      setProgress(null);
      if (err instanceof WorkerClientError && err.code === 'WORKER_CRASHED') {
        // The new worker has no exam loaded: make the teacher pick the file again
        setStatus('idle');
        setExam(null);
        setIssues([]);
      } else {
        setStatus('ready');
      }
      if (err instanceof WorkerClientError) {
        setErrorMessage(formatErrorCode(err.code));
        if (err.issues.length > 0) setIssues(err.issues);
      } else {
        setErrorMessage(formatErrorCode('UNKNOWN_ERROR'));
      }
    }
  }

  function handleCancel(): void {
    const client = clientRef.current;
    if (!client) return;
    client.cancel();
    // Cancelling replaces the worker, so give the new one the same exam
    const file = fileRef.current;
    if (file) void loadFile(client, file);
  }

  const pickFile = () => fileInputRef.current?.click();

  return (
    <div
      className="app"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDragging(false);
      }}
      onDrop={onDrop}
    >
      <header className="topbar">
        <p className="brand">NewMIX</p>
        {exam !== null && status !== 'idle' && <GuidePopover />}
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        hidden
        aria-label="Chọn file DOCX"
        onChange={onFileInputChange}
      />

      {exam === null || status === 'idle' ? (
        <UploadScreen
          isLoading={status === 'loading'}
          isDragging={isDragging}
          errorMessage={errorMessage}
          onPick={pickFile}
        />
      ) : (
        <main className="workspace">
          <h1 className="sr-only">Trộn đề {exam.fileName}</h1>
          <SettingsPanel
            fileName={exam.fileName}
            status={status}
            issueCount={blockingIssues.length}
            min={MIN_VARIANTS}
            max={MAX_VARIANTS}
            codes={codes}
            codeError={codeError}
            errorMessage={errorMessage}
            canMix={canMix}
            progress={progress}
            onPick={pickFile}
            zipName={zipName}
            onCountChange={handleCountChange}
            onCodeChange={handleCodeChange}
            onMix={() => void handleMix()}
            onCancel={handleCancel}
            onDownload={() => zipUrl && triggerDownload(zipUrl, zipName)}
          />
          <ExamSheet questions={exam.questions} issues={issues} />
          {isDragging && (
            <div className="drop-overlay">
              <p>{status === 'mixing' ? 'Đang trộn đề, chưa thay file được' : 'Thả file để thay đề'}</p>
            </div>
          )}
        </main>
      )}
    </div>
  );
}
