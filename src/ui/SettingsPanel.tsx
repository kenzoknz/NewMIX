import { useRef, useState } from 'react';
import { AlertIcon, CheckIcon, FileIcon, MinusIcon, PlusIcon } from './Icons';

export type MixStatus = 'loading' | 'ready' | 'mixing' | 'done';

interface Props {
  readonly fileName: string;
  readonly status: MixStatus;
  readonly issueCount: number;
  readonly min: number;
  readonly max: number;
  readonly codes: readonly string[];
  readonly codeError: { readonly message: string; readonly index: number } | null;
  readonly zipName: string;
  readonly errorMessage: string | null;
  readonly canMix: boolean;
  readonly progress: { readonly done: number; readonly total: number } | null;
  readonly onPick: () => void;
  readonly onCountChange: (count: number) => void;
  readonly onCodeChange: (index: number, value: string) => void;
  readonly onMix: () => void;
  readonly onCancel: () => void;
  readonly onDownload: () => void;
}

export function SettingsPanel(props: Props) {
  const { status, codes, codeError, min, max, issueCount, progress } = props;
  const codesRef = useRef<HTMLDivElement | null>(null);
  const countRef = useRef<HTMLInputElement | null>(null);
  const count = codes.length;
  const busy = status === 'mixing' || status === 'loading';
  // While typing, the field may hold an empty or out-of-range value
  const [draft, setDraft] = useState<string | null>(null);
  const inRange = (text: string) => /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max;
  const draftError = draft !== null && draft !== '' && !inRange(draft);
  const canMix = props.canMix && !draftError;

  function showCodeError(): void {
    if (codeError) codesRef.current?.querySelectorAll('input')[codeError.index]?.focus();
  }

  function step(delta: number): void {
    setDraft(null);
    props.onCountChange(count + delta);
  }

  return (
    <aside className="settings" aria-label="Cài đặt trộn đề">
      <div className="settings-body">
        <div className="file">
          <FileIcon size={24} />
          <div>
            <p className="file-name">{props.fileName}</p>
            <p className={`file-state${status === 'loading' ? '' : issueCount > 0 ? ' is-error' : ' is-ok'}`} aria-live="polite">
              {status === 'loading'
                ? 'Đang đọc đề…'
                : issueCount > 0
                  ? `${issueCount} lỗi cần sửa`
                  : 'Hợp lệ, sẵn sàng trộn'}
            </p>
          </div>
        </div>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={props.onPick}>
          Chọn đề khác
        </button>

        <div className="field">
          <label htmlFor="variant-count">Số lượng đề</label>
          <div className={draftError ? 'stepper is-invalid' : 'stepper'}>
            <button type="button" aria-label="Bớt một đề" disabled={busy || count <= min} onClick={() => step(-1)}>
              <MinusIcon />
            </button>
            <input
              id="variant-count"
              ref={countRef}
              type="text"
              inputMode="numeric"
              maxLength={2}
              aria-describedby="variant-count-hint"
              aria-invalid={draftError}
              value={draft ?? String(count)}
              disabled={busy}
              onChange={(e) => {
                setDraft(e.target.value);
                if (inRange(e.target.value)) props.onCountChange(Number(e.target.value));
              }}
              onBlur={() => {
                // Keep a wrong number on screen: falling back to the last valid one would mix a count nobody asked for
                if (!draftError) setDraft(null);
              }}
            />
            <button type="button" aria-label="Thêm một đề" disabled={busy || count >= max} onClick={() => step(1)}>
              <PlusIcon />
            </button>
          </div>
          <p id="variant-count-hint" className={draftError ? 'hint is-error' : 'hint'}>
            {draftError ? `Chỉ nhập số từ ${min} đến ${max}` : `Từ ${min} đến ${max} đề`}
          </p>
        </div>

        <fieldset className="field" disabled={busy}>
          <legend>Mã đề</legend>
          <div className="codes" ref={codesRef}>
            {codes.map((code, i) => (
              <input
                key={i}
                type="text"
                value={code}
                inputMode="numeric"
                maxLength={4}
                aria-label={`Mã đề ${i + 1}`}
                aria-describedby="codes-hint"
                aria-invalid={codeError?.index === i}
                onChange={(e) => props.onCodeChange(i, e.target.value)}
              />
            ))}
          </div>
          {codeError ? (
            <p id="codes-hint" className="hint is-error">
              {codeError.message}
            </p>
          ) : (
            <p id="codes-hint" className="hint">
              3 hoặc 4 chữ số, không trùng nhau
            </p>
          )}
        </fieldset>
      </div>

      <div className="settings-action">
        {props.errorMessage && (
          <div className="alert" role="alert">
            <AlertIcon />
            <p>{props.errorMessage}</p>
          </div>
        )}

        {status === 'mixing' && progress ? (
          <>
            <div className="progress" aria-live="polite">
              <p>
                Đã trộn {progress.done}/{progress.total} đề
              </p>
              <progress value={progress.done} max={progress.total} aria-label="Tiến độ trộn đề" />
            </div>
            <button type="button" className="btn btn-secondary" onClick={props.onCancel}>
              Hủy
            </button>
          </>
        ) : status === 'done' ? (
          <>
            <div className="done" role="status">
              <CheckIcon />
              <p>
                <strong>Đã trộn xong {count} đề.</strong> Mở file <span className="file-ref">{props.zipName}</span> trong
                thư mục tải về, rồi in từ Word.
              </p>
            </div>
            <button type="button" className="btn btn-primary" onClick={props.onDownload}>
              Tải lại file ZIP
            </button>
            <button type="button" className="btn btn-secondary" disabled={!canMix} onClick={props.onMix}>
              Trộn lại với thứ tự mới
            </button>
          </>
        ) : issueCount > 0 ? (
          <>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={props.onPick}>
              Tải lại file đã sửa
            </button>
            <p className="hint">Sửa hết lỗi trong Word rồi tải lại thì mới trộn được.</p>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-primary" disabled={!canMix} onClick={props.onMix}>
              Trộn đề và tải ZIP
            </button>
            {draftError ? (
              <p className="hint is-error" role="alert">
                Số lượng đề phải từ {min} đến {max}.{' '}
                <button type="button" className="link" onClick={() => countRef.current?.focus()}>
                  Sửa số lượng đề
                </button>
              </p>
            ) : codeError ? (
              <p className="hint is-error" role="alert">
                {codeError.message}{' '}
                <button type="button" className="link" onClick={showCodeError}>
                  Sửa mã đề
                </button>
              </p>
            ) : (
              <p className="hint">File ZIP gồm {count} đề Word và 1 file Excel đáp án.</p>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
