import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import type { Issue } from '../engine/model';
import { ExamWorkerClient, WorkerClientError } from '../worker/client';
import { formatErrorCode, formatIssue } from './messages';

const DEFAULT_VARIANT_COUNT = 4;
const MIN_VARIANTS = 1;
const MAX_VARIANTS = 24;

function validateCodesLocally(codes: readonly string[]): string | null {
  if (codes.length < MIN_VARIANTS || codes.length > MAX_VARIANTS) {
    return formatErrorCode('INVALID_VARIANT_CODES');
  }
  const seen = new Set<string>();
  for (const raw of codes) {
    const trimmed = raw.trim();
    if (!trimmed) return 'Vui lòng nhập đầy đủ tất cả các mã đề.';
    if (!/^[A-Za-z0-9_-]{1,16}$/.test(trimmed)) {
      return 'Mã đề chỉ gồm chữ cái, chữ số, dấu gạch ngang hoặc gạch dưới.';
    }
    if (seen.has(trimmed)) {
      return `Mã đề "${trimmed}" bị trùng nhau.`;
    }
    seen.add(trimmed);
  }
  return null;
}

export function App() {
  const clientRef = useRef<ExamWorkerClient | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'mixing' | 'done'>('idle');
  const [questionCount, setQuestionCount] = useState<number>(0);
  const [issues, setIssues] = useState<readonly Issue[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [variantCount, setVariantCount] = useState<number>(DEFAULT_VARIANT_COUNT);
  const [codes, setCodes] = useState<string[]>(['101', '102', '103', '104']);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [zipUrl, setZipUrl] = useState<string | null>(null);

  useEffect(() => {
    const client = new ExamWorkerClient();
    clientRef.current = client;
    void client
      .suggestCodes(DEFAULT_VARIANT_COUNT)
      .then((suggested) => setCodes([...suggested]))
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
  const codeError = validateCodesLocally(codes);
  const canMix =
    (status === 'ready' || status === 'done') &&
    questionCount > 0 &&
    blockingIssues.length === 0 &&
    codeError === null;

  async function handleFile(file: File): Promise<void> {
    const client = clientRef.current;
    if (!client) return;

    if (zipUrl) {
      URL.revokeObjectURL(zipUrl);
      setZipUrl(null);
    }

    setStatus('loading');
    setErrorMessage(null);
    setIssues([]);
    setQuestionCount(0);
    setProgress(null);

    try {
      const buffer = await file.arrayBuffer();
      const result = await client.load(buffer);
      setQuestionCount(result.questionCount);
      setIssues(result.issues);
      setStatus('ready');
    } catch (err) {
      setStatus('idle');
      if (err instanceof WorkerClientError) {
        setErrorMessage(formatErrorCode(err.code));
        if (err.issues.length > 0) setIssues(err.issues);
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

  async function handleVariantCountChange(nextCount: number): Promise<void> {
    const clamped = Math.max(MIN_VARIANTS, Math.min(MAX_VARIANTS, nextCount));
    setVariantCount(clamped);
    const client = clientRef.current;
    if (!client) return;
    try {
      const suggested = await client.suggestCodes(clamped);
      setCodes([...suggested]);
    } catch {
      // Fallback: resize existing list
      setCodes((prev) => {
        if (prev.length >= clamped) return prev.slice(0, clamped);
        const next = [...prev];
        let seed = 101 + next.length;
        while (next.length < clamped) {
          const candidate = String(seed++);
          if (!next.includes(candidate)) next.push(candidate);
        }
        return next;
      });
    }
  }

  function handleCodeChange(index: number, value: string): void {
    setCodes((prev) => prev.map((c, i) => (i === index ? value : c)));
  }

  function triggerDownload(url: string): void {
    const a = document.createElement('a');
    a.href = url;
    a.download = 'NewMIX-de-da-tron.zip';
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
      setZipUrl(url);
      setStatus('done');
      triggerDownload(url);
    } catch (err) {
      setStatus('ready');
      setProgress(null);
      if (err instanceof WorkerClientError) {
        if (err.code !== 'CANCELLED') {
          setErrorMessage(formatErrorCode(err.code));
          if (err.issues.length > 0) setIssues(err.issues);
        }
      } else {
        setErrorMessage(formatErrorCode('UNKNOWN_ERROR'));
      }
    }
  }

  function handleCancel(): void {
    const client = clientRef.current;
    if (!client) return;
    client.cancel();
    setStatus('idle');
    setProgress(null);
    setQuestionCount(0);
    setIssues([]);
    setErrorMessage(formatErrorCode('CANCELLED'));
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1>NewMIX</h1>
        <p>
          Trộn đề trắc nghiệm từ file DOCX ngay trong trình duyệt. Đề thi và đáp án không bao giờ
          rời khỏi máy của bạn.
        </p>
      </header>

      <section className="card">
        <h2>1. Chọn file đề gốc (.docx)</h2>
        <div
          className={`dropzone${isDragging ? ' dropzone-active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="sr-only"
            aria-label="Chọn file DOCX"
            onChange={onFileInputChange}
          />
          <p className="dropzone-title">
            {status === 'loading' ? 'Đang đọc đề...' : 'Kéo thả file DOCX vào đây hoặc bấm để chọn'}
          </p>
          <p className="dropzone-hint">Hỗ trợ Phần I, nhóm &lt;g3&gt;, đánh dấu đáp án bằng gạch chân ở nhãn A., B., C., D.</p>
        </div>

        {errorMessage && (
          <div className="alert alert-error" role="alert">
            {errorMessage}
          </div>
        )}

        {(status === 'ready' || status === 'mixing' || status === 'done') && (
          <div className="summary">
            <span>
              Đã đọc <strong>{questionCount}</strong> câu hỏi.
            </span>
            {blockingIssues.length === 0 ? (
              <span className="badge badge-ok">Hợp lệ, sẵn sàng trộn</span>
            ) : (
              <span className="badge badge-err">{blockingIssues.length} lỗi cần sửa</span>
            )}
          </div>
        )}

        {issues.length > 0 && (
          <ul className="issue-list" aria-label="Danh sách lỗi">
            {issues.map((issue, idx) => (
              <li key={`${issue.code}-${issue.questionNumber ?? 'doc'}-${idx}`} className="issue-item">
                {formatIssue(issue)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>2. Thiết lập mã đề</h2>
        <div className="field-row">
          <label htmlFor="variant-count">Số lượng đề (1–24):</label>
          <input
            id="variant-count"
            type="number"
            min={MIN_VARIANTS}
            max={MAX_VARIANTS}
            value={variantCount}
            disabled={status === 'mixing'}
            onChange={(e) => {
              const parsed = parseInt(e.target.value, 10);
              if (!Number.isNaN(parsed)) {
                void handleVariantCountChange(parsed);
              }
            }}
          />
        </div>

        <div className="codes-grid">
          {codes.map((code, idx) => (
            <label key={idx} className="code-field">
              <span>Đề {idx + 1}</span>
              <input
                type="text"
                value={code}
                maxLength={16}
                disabled={status === 'mixing'}
                aria-label={`Mã đề ${idx + 1}`}
                onChange={(e) => handleCodeChange(idx, e.target.value)}
              />
            </label>
          ))}
        </div>

        {codeError && (
          <div className="alert alert-error" role="alert">
            {codeError}
          </div>
        )}
      </section>

      <section className="actions">
        <button type="button" className="btn btn-primary" disabled={!canMix} onClick={() => void handleMix()}>
          {status === 'mixing' ? 'Đang trộn đề...' : 'Trộn đề và tải ZIP'}
        </button>

        {status === 'mixing' && (
          <button type="button" className="btn btn-secondary" onClick={handleCancel}>
            Hủy
          </button>
        )}

        {status === 'done' && zipUrl && (
          <button type="button" className="btn btn-secondary" onClick={() => triggerDownload(zipUrl)}>
            Tải lại file ZIP
          </button>
        )}
      </section>

      {progress && (
        <div className="progress-box" aria-live="polite">
          <progress value={progress.done} max={progress.total} />
          <span>
            Đã xử lý {progress.done}/{progress.total} mã đề
          </span>
        </div>
      )}
    </main>
  );
}
