import {
  W_NS,
  XML_NS,
  findDirectWChild,
  isElement,
  isWElement,
  type XmlDocument,
  type XmlElement,
  type XmlNode,
} from './xml';

export interface FlatChar {
  readonly char: string;
  /** Direct child of w:p (usually w:r, or m:oMath / m:oMathPara / etc.) */
  readonly topNode: XmlElement;
  /** The w:r element if inside a run, otherwise null */
  readonly run: XmlElement | null;
  /** Specific child inside w:r (e.g. w:t, w:tab, w:object, w:drawing, w:pict) */
  readonly innerNode: XmlElement | null;
  /** Character offset inside innerNode.textContent if innerNode is w:t */
  readonly textOffset: number;
}

export interface FlattenedParagraph {
  readonly paragraph: XmlElement;
  readonly text: string;
  readonly chars: readonly FlatChar[];
}

const IGNORED_P_CHILDREN = new Set([
  'pPr',
  'bookmarkStart',
  'bookmarkEnd',
  'proofErr',
  'commentRangeStart',
  'commentRangeEnd',
  'permStart',
  'permEnd',
]);

const IGNORED_R_CHILDREN = new Set([
  'rPr',
  'lastRenderedPageBreak',
  'fldChar',
  'instrText',
  'commentReference',
]);

const OBJECT_R_CHILDREN = new Set(['object', 'drawing', 'pict', 'sym', 'noBreakHyphen']);

export function flattenParagraph(paragraph: XmlElement): FlattenedParagraph {
  const chars: FlatChar[] = [];
  let text = '';

  for (let child = paragraph.firstChild; child; child = child.nextSibling) {
    if (!isElement(child)) continue;

    if (child.namespaceURI === W_NS && IGNORED_P_CHILDREN.has(child.localName ?? '')) {
      continue;
    }

    if (isWElement(child, 'r')) {
      for (let rChild = child.firstChild; rChild; rChild = rChild.nextSibling) {
        if (!isElement(rChild)) continue;
        const local = rChild.localName ?? '';
        if (rChild.namespaceURI === W_NS && IGNORED_R_CHILDREN.has(local)) {
          continue;
        }

        if (isWElement(rChild, 't')) {
          const content = rChild.textContent ?? '';
          for (let i = 0; i < content.length; i++) {
            const ch = content[i]!;
            text += ch;
            chars.push({
              char: ch,
              topNode: child,
              run: child,
              innerNode: rChild,
              textOffset: i,
            });
          }
        } else if (isWElement(rChild, 'tab')) {
          text += '\t';
          chars.push({
            char: '\t',
            topNode: child,
            run: child,
            innerNode: rChild,
            textOffset: -1,
          });
        } else if (isWElement(rChild, 'br') || isWElement(rChild, 'cr')) {
          text += '\n';
          chars.push({
            char: '\n',
            topNode: child,
            run: child,
            innerNode: rChild,
            textOffset: -1,
          });
        } else if (
          (rChild.namespaceURI === W_NS && OBJECT_R_CHILDREN.has(local)) ||
          rChild.namespaceURI !== W_NS
        ) {
          text += '\uFFFC';
          chars.push({
            char: '\uFFFC',
            topNode: child,
            run: child,
            innerNode: rChild,
            textOffset: -1,
          });
        }
      }
    } else if (child.localName === 'oMath' || child.localName === 'oMathPara') {
      text += '\uFFFC';
      chars.push({
        char: '\uFFFC',
        topNode: child,
        run: null,
        innerNode: null,
        textOffset: -1,
      });
    } else if (isWElement(child, 'hyperlink') || isWElement(child, 'sdt')) {
      // Treat inline wrapper as opaque object for M1
      text += '\uFFFC';
      chars.push({
        char: '\uFFFC',
        topNode: child,
        run: null,
        innerNode: null,
        textOffset: -1,
      });
    }
  }

  return { paragraph, text, chars };
}

/**
 * Splits runs inside `paragraph` so that every boundary index in `indices`
 * falls cleanly between direct child nodes of `paragraph`.
 * Returns the re-flattened paragraph after splitting.
 */
export function splitParagraphAtBoundaries(
  doc: XmlDocument,
  paragraph: XmlElement,
  indices: readonly number[],
): FlattenedParagraph {
  const uniqueSorted = [...new Set(indices)].sort((a, b) => b - a);
  let flat = flattenParagraph(paragraph);

  for (const idx of uniqueSorted) {
    if (idx <= 0 || idx >= flat.chars.length) continue;
    const prev = flat.chars[idx - 1]!;
    const curr = flat.chars[idx]!;
    if (prev.topNode !== curr.topNode) continue;
    if (!curr.run || !curr.innerNode) continue;

    splitRunBeforeChar(doc, paragraph, curr.run, curr.innerNode, curr.textOffset);
    flat = flattenParagraph(paragraph);
  }

  return flat;
}

function splitRunBeforeChar(
  doc: XmlDocument,
  paragraph: XmlElement,
  run: XmlElement,
  innerNode: XmlElement,
  textOffset: number,
): void {
  const newRun = doc.createElementNS(W_NS, 'w:r');
  const rPr = findDirectWChild(run, 'rPr');
  if (rPr) {
    newRun.appendChild(rPr.cloneNode(true));
  }

  if (isWElement(innerNode, 't') && textOffset > 0) {
    const fullText = innerNode.textContent ?? '';
    const leftText = fullText.slice(0, textOffset);
    const rightText = fullText.slice(textOffset);

    innerNode.textContent = leftText;
    innerNode.setAttributeNS(XML_NS, 'xml:space', 'preserve');

    const newT = doc.createElementNS(W_NS, 'w:t');
    newT.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    newT.textContent = rightText;
    newRun.appendChild(newT);

    // Move all siblings after innerNode into newRun
    let next: XmlNode | null = innerNode.nextSibling;
    while (next) {
      const toMove = next;
      next = next.nextSibling;
      newRun.appendChild(toMove);
    }
  } else {
    // Split starts at the beginning of innerNode: move innerNode and all following siblings
    let next: XmlNode | null = innerNode;
    while (next) {
      const toMove = next;
      next = next.nextSibling;
      newRun.appendChild(toMove);
    }
  }

  paragraph.insertBefore(newRun, run.nextSibling);
}

/**
 * Extracts direct child nodes of `paragraph` covering flat range [start, end).
 * Assumes `splitParagraphAtBoundaries` has already been called for `start` and `end`.
 */
export function getDirectNodesForRange(
  flat: FlattenedParagraph,
  start: number,
  end: number,
): XmlElement[] {
  if (start >= end || start < 0 || end > flat.chars.length) return [];
  const seen = new Set<XmlElement>();
  const nodes: XmlElement[] = [];
  for (let i = start; i < end; i++) {
    const top = flat.chars[i]!.topNode;
    if (!seen.has(top)) {
      seen.add(top);
      nodes.push(top);
    }
  }
  return nodes;
}
