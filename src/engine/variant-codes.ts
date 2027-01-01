import type { Issue, RandomSource } from './model';

export const MIN_VARIANT_COUNT = 1;
export const MAX_VARIANT_COUNT = 24;

export function suggestVariantCodes(count: number, random: RandomSource): string[] {
  if (!Number.isInteger(count) || count < MIN_VARIANT_COUNT || count > MAX_VARIANT_COUNT) {
    throw new RangeError(`Số lượng đề phải từ ${MIN_VARIANT_COUNT} đến ${MAX_VARIANT_COUNT}.`);
  }

  const used = new Set<string>();
  const codes: string[] = [];
  while (codes.length < count) {
    const num = 101 + random.int(899); // 101..999
    const code = String(num);
    if (!used.has(code)) {
      used.add(code);
      codes.push(code);
    }
  }
  codes.sort();
  return codes;
}

export function validateVariantCodes(codes: readonly string[]): Issue[] {
  const issues: Issue[] = [];
  if (codes.length < MIN_VARIANT_COUNT || codes.length > MAX_VARIANT_COUNT) {
    issues.push({ severity: 'error', code: 'INVALID_VARIANT_COUNT' });
    return issues;
  }

  const seen = new Set<string>();
  let hasEmpty = false;
  let hasInvalid = false;
  let hasDuplicate = false;

  for (const raw of codes) {
    const trimmed = raw.trim();
    if (!trimmed) {
      hasEmpty = true;
      continue;
    }
    if (!/^[A-Za-z0-9_-]{1,16}$/.test(trimmed)) {
      hasInvalid = true;
      continue;
    }
    if (seen.has(trimmed)) {
      hasDuplicate = true;
    }
    seen.add(trimmed);
  }

  if (hasEmpty) {
    issues.push({ severity: 'error', code: 'EMPTY_VARIANT_CODE' });
  }
  if (hasInvalid) {
    issues.push({ severity: 'error', code: 'INVALID_VARIANT_CODE' });
  }
  if (hasDuplicate) {
    issues.push({ severity: 'error', code: 'DUPLICATE_VARIANT_CODE' });
  }

  return issues;
}
