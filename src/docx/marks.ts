import { W_NS, findDirectWChild, getWAttr, isElement, isWElement, type XmlElement } from './xml';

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

const REVISION_RE = /^(?:ins|del|move(?:From|To)\w*|\w+Change|cell(?:Ins|Del|Merge))$/;

/** Unaccepted tracked change of any kind, including moves and formatting changes. */
export function isRevisionElement(el: XmlElement): boolean {
  return el.namespaceURI === W_NS && REVISION_RE.test(el.localName ?? '');
}

interface AnswerMark {
  readonly has: (rPr: XmlElement | null) => boolean;
  readonly strip: (rPr: XmlElement | null) => void;
}

function isRPrHighlighted(rPr: XmlElement | null): boolean {
  if (!rPr) return false;
  const highlight = findDirectWChild(rPr, 'highlight');
  if (highlight && getWAttr(highlight, 'val')?.toLowerCase() !== 'none') return true;
  const shd = findDirectWChild(rPr, 'shd');
  const fill = shd ? (getWAttr(shd, 'fill') ?? 'auto').toLowerCase() : 'auto';
  return fill !== 'auto' && fill !== 'ffffff';
}

function stripHighlightFromRPr(rPr: XmlElement | null): void {
  if (!rPr) return;
  for (const name of ['highlight', 'shd']) {
    const el = findDirectWChild(rPr, name);
    if (el) rPr.removeChild(el);
  }
}

/** Every way a teacher may have marked a whole answer. */
export const ANSWER_MARKS: readonly AnswerMark[] = [
  { has: isRPrUnderlined, strip: stripUnderlineFromRPr },
  { has: isRPrRed, strip: stripRedFromRPr },
  { has: isRPrHighlighted, strip: stripHighlightFromRPr },
];

/** Strips a mark from a run and drops `w:rPr` if nothing is left, so no trace remains. */
export function stripMarkFromRun(run: XmlElement, mark: AnswerMark): void {
  const rPr = findDirectWChild(run, 'rPr');
  if (!rPr || !mark.has(rPr)) return;
  mark.strip(rPr);
  if (!rPr.firstChild) run.removeChild(rPr);
}

/** Runs directly in `nodes`, plus text and equation runs nested in equations, links, tags... */
export function collectRuns(nodes: readonly XmlElement[]): XmlElement[] {
  const runs: XmlElement[] = [];
  const visit = (el: XmlElement): void => {
    if (el.localName === 'r') {
      runs.push(el);
      return;
    }
    for (let child = el.firstChild; child; child = child.nextSibling) {
      if (isElement(child)) visit(child);
    }
  };
  nodes.forEach(visit);
  return runs;
}

/** True when the mark covers all visible content. Equations may lack it: Word often skips them. */
export function isFullyMarked(nodes: readonly XmlElement[], mark: AnswerMark): boolean {
  let marked = false;
  for (const run of collectRuns(nodes)) {
    const hasObject = ['object', 'drawing', 'pict'].some((name) => findDirectWChild(run, name));
    if (!hasObject && !(run.textContent ?? '').trim()) continue;
    if (mark.has(findDirectWChild(run, 'rPr'))) marked = true;
    else if (isWElement(run, 'r')) return false;
  }
  return marked;
}

export function stripMarksFromParagraphMark(paragraph: XmlElement): void {
  const pPr = findDirectWChild(paragraph, 'pPr');
  const rPr = pPr ? findDirectWChild(pPr, 'rPr') : null;
  for (const mark of ANSWER_MARKS) mark.strip(rPr);
}
