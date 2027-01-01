import { findDirectWChild, getWAttr, isElement, isWElement, type XmlElement } from './xml';

export function isRPrUnderlined(rPr: XmlElement | null): boolean {
  if (!rPr) return false;
  const u = findDirectWChild(rPr, 'u');
  if (!u) return false;
  const val = getWAttr(u, 'val');
  return val === null || val.toLowerCase() !== 'none';
}

export function isRunUnderlined(run: XmlElement | null): boolean {
  if (!run || !isWElement(run, 'r')) return false;
  return isRPrUnderlined(findDirectWChild(run, 'rPr'));
}

export function isRedHex(val: string | null): boolean {
  if (!val) return false;
  const hex = val.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return false;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return r >= 180 && g <= 80 && b <= 80;
}

export function isRPrRed(rPr: XmlElement | null): boolean {
  if (!rPr) return false;
  const color = findDirectWChild(rPr, 'color');
  if (!color) return false;
  return isRedHex(getWAttr(color, 'val'));
}

export function isRunRed(run: XmlElement | null): boolean {
  if (!run || !isWElement(run, 'r')) return false;
  return isRPrRed(findDirectWChild(run, 'rPr'));
}

export function isRPrHidden(rPr: XmlElement | null): boolean {
  if (!rPr) return false;
  const vanish = findDirectWChild(rPr, 'vanish');
  if (!vanish) return false;
  const val = getWAttr(vanish, 'val');
  if (!val) return true;
  const lower = val.toLowerCase();
  return lower !== '0' && lower !== 'false';
}

export function stripUnderlineFromRPr(rPr: XmlElement | null): void {
  if (!rPr) return;
  let child = rPr.firstChild;
  while (child) {
    const next = child.nextSibling;
    if (isWElement(child, 'u')) {
      rPr.removeChild(child);
    }
    child = next;
  }
}

export function stripRedFromRPr(rPr: XmlElement | null): void {
  if (!rPr) return;
  let child = rPr.firstChild;
  while (child) {
    const next = child.nextSibling;
    if (isElement(child) && isWElement(child, 'color') && isRedHex(getWAttr(child, 'val'))) {
      rPr.removeChild(child);
    }
    child = next;
  }
}

export function stripUnderlineFromParagraphMark(paragraph: XmlElement): void {
  const pPr = findDirectWChild(paragraph, 'pPr');
  if (!pPr) return;
  const rPr = findDirectWChild(pPr, 'rPr');
  stripUnderlineFromRPr(rPr);
}
