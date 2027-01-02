import { zipSync, type Zippable } from 'fflate';

export interface VariantFile {
  readonly code: string;
  readonly bytes: Uint8Array;
}

/**
 * Bundles variant DOCX files (stored at level 0 since DOCX is already compressed)
 * and Dap-an.xlsx into a single ZIP archive.
 */
export function bundleOutputZip(
  variants: readonly VariantFile[],
  answerSheetXlsx: Uint8Array,
): Uint8Array {
  const files: Zippable = {};

  for (const v of variants) {
    files[`De-${v.code}.docx`] = [v.bytes, { level: 0 }];
  }
  files['Dap-an.xlsx'] = [answerSheetXlsx, { level: 0 }];

  return zipSync(files);
}
