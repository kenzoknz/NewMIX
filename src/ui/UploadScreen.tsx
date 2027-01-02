import { Guide } from './Guide';
import { AlertIcon, FileIcon, LockIcon } from './Icons';

interface Props {
  readonly isLoading: boolean;
  readonly isDragging: boolean;
  readonly errorMessage: string | null;
  readonly onPick: () => void;
}

export function UploadScreen({ isLoading, isDragging, errorMessage, onPick }: Props) {
  return (
    <main className="upload">
      <h1>Trộn đề trắc nghiệm từ file Word</h1>

      <div className={`dropzone${isDragging ? ' is-dragging' : ''}`} aria-busy={isLoading}>
        <span className="dropzone-icon">
          <FileIcon size={36} />
        </span>
        <p className="dropzone-title" aria-live="polite">
          {isLoading ? 'Đang đọc đề…' : isDragging ? 'Thả file để tải đề lên' : 'Kéo file đề vào đây'}
        </p>
        <button type="button" className="btn btn-primary" disabled={isLoading} onClick={onPick}>
          Chọn file Word
        </button>
        <p className="dropzone-hint">File .docx, tối đa 30 MB</p>
      </div>

      {errorMessage && (
        <div className="alert" role="alert">
          <AlertIcon />
          <p>{errorMessage}</p>
        </div>
      )}

      <p className="privacy">
        <LockIcon />
        Đề được xử lý ngay trên máy bạn, không gửi đi đâu.
      </p>

      <Guide />
    </main>
  );
}
