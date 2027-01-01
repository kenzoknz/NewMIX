import { unzipSync, zipSync, type UnzipFileInfo, type Zippable } from 'fflate';

export const MAX_FILE_BYTES = 30 * 1024 * 1024; // 30 MB
export const MAX_UNCOMPRESSED_BYTES = 200 * 1024 * 1024; // 200 MB
export const MAX_ZIP_ENTRIES = 5_000;

export type DocxErrorCode =
  | 'FILE_TOO_LARGE'
  | 'LEGACY_DOC_OR_ENCRYPTED'
  | 'INVALID_ZIP'
  | 'TOO_MANY_ENTRIES'
  | 'UNCOMPRESSED_TOO_LARGE'
  | 'MACRO_NOT_ALLOWED'
  | 'MISSING_DOCUMENT_XML'
  | 'DOCTYPE_NOT_ALLOWED'
  | 'XML_PARSE_ERROR';

export class DocxError extends Error {
  readonly code: DocxErrorCode;

  constructor(code: DocxErrorCode, message: string) {
    super(message);
    this.name = 'DocxError';
    this.code = code;
  }
}

export interface DocxPackage {
  readonly entryOrder: readonly string[];
  readonly entries: ReadonlyMap<string, Uint8Array>;
  readonly documentXmlText: string;
}

const OLE2_MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] as const;

function hasOle2Magic(bytes: Uint8Array): boolean {
  if (bytes.length < OLE2_MAGIC.length) return false;
  for (let i = 0; i < OLE2_MAGIC.length; i++) {
    if (bytes[i] !== OLE2_MAGIC[i]) return false;
  }
  return true;
}

const utf8Decoder = new TextDecoder('utf-8', { fatal: false });
const utf8Encoder = new TextEncoder();

export function openDocxPackage(fileBytes: Uint8Array): DocxPackage {
  if (fileBytes.byteLength > MAX_FILE_BYTES) {
    throw new DocxError('FILE_TOO_LARGE', 'File vượt quá giới hạn 30 MB.');
  }

  if (hasOle2Magic(fileBytes)) {
    throw new DocxError(
      'LEGACY_DOC_OR_ENCRYPTED',
      'File là định dạng .doc cũ hoặc có đặt mật khẩu.',
    );
  }

  if (fileBytes.byteLength < 4 || fileBytes[0] !== 0x50 || fileBytes[1] !== 0x4b) {
    throw new DocxError('INVALID_ZIP', 'File không phải định dạng DOCX hợp lệ.');
  }

  const entryOrder: string[] = [];
  let totalDeclaredSize = 0;
  let filterError: DocxError | null = null;

  let unzipped: Record<string, Uint8Array>;
  try {
    unzipped = unzipSync(fileBytes, {
      filter(file: UnzipFileInfo): boolean {
        if (filterError) return false;

        entryOrder.push(file.name);
        if (entryOrder.length > MAX_ZIP_ENTRIES) {
          filterError = new DocxError('TOO_MANY_ENTRIES', 'File chứa quá 5.000 mục.');
          return false;
        }

        if (/(?:^|\/)vbaProject\.bin$/i.test(file.name)) {
          filterError = new DocxError('MACRO_NOT_ALLOWED', 'Không hỗ trợ file chứa macro.');
          return false;
        }

        totalDeclaredSize += file.originalSize;
        if (totalDeclaredSize > MAX_UNCOMPRESSED_BYTES) {
          filterError = new DocxError(
            'UNCOMPRESSED_TOO_LARGE',
            'Dung lượng giải nén vượt quá 200 MB.',
          );
          return false;
        }

        return true;
      },
    });
  } catch (err) {
    if (filterError) throw filterError;
    throw new DocxError(
      'INVALID_ZIP',
      err instanceof Error ? err.message : 'Không thể giải nén file DOCX.',
    );
  }

  if (filterError) {
    throw filterError;
  }

  const entries = new Map<string, Uint8Array>();
  let totalActualSize = 0;

  for (const name of entryOrder) {
    const data = unzipped[name];
    if (!data) continue;
    totalActualSize += data.byteLength;
    if (totalActualSize > MAX_UNCOMPRESSED_BYTES) {
      throw new DocxError('UNCOMPRESSED_TOO_LARGE', 'Dung lượng giải nén vượt quá 200 MB.');
    }

    if (/\.(xml|rels)$/i.test(name)) {
      const text = utf8Decoder.decode(data);
      if (/<!DOCTYPE\b/i.test(text)) {
        throw new DocxError(
          'DOCTYPE_NOT_ALLOWED',
          `File chứa khai báo DOCTYPE không được phép (${name}).`,
        );
      }
    }

    entries.set(name, data);
  }

  const documentBytes = entries.get('word/document.xml');
  if (!documentBytes) {
    throw new DocxError('MISSING_DOCUMENT_XML', 'File DOCX thiếu word/document.xml.');
  }

  return {
    entryOrder,
    entries,
    documentXmlText: utf8Decoder.decode(documentBytes),
  };
}

export function saveDocxPackage(pkg: DocxPackage, updatedDocumentXml: string): Uint8Array {
  const files: Zippable = {};
  const encodedDoc = utf8Encoder.encode(updatedDocumentXml);

  for (const name of pkg.entryOrder) {
    if (name === 'word/document.xml') {
      files[name] = encodedDoc;
    } else {
      const original = pkg.entries.get(name);
      if (original !== undefined) {
        files[name] = original;
      }
    }
  }

  return zipSync(files, { level: 6 });
}
