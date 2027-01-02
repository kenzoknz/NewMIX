import type { DocxPackage } from './package';
import { isElement, parseXml, serializeXml, type XmlElement } from './xml';

const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const DOCUMENT_PART = 'word/document.xml';
const CONTENT_TYPES = '[Content_Types].xml';
/** Parts that only ever serve the teacher: comments (and their authors) and the page preview. */
const TEACHER_REL_TYPE_RE = /\/(?:comments\w*|people|thumbnail)$/i;
const TEACHER_PART_RE = /(?:^|\/)(?:comments\w*\.xml|people\.xml|thumbnail\.\w+)$/i;

export function isTeacherPart(name: string): boolean {
  return TEACHER_PART_RE.test(name);
}

/** Every relationship id used anywhere inside the given nodes. */
export function collectRelationshipIds(roots: readonly XmlElement[]): Set<string> {
  const ids = new Set<string>();
  const stack = [...roots];
  while (stack.length > 0) {
    const el = stack.pop()!;
    for (let i = 0; i < el.attributes.length; i++) {
      const attr = el.attributes.item(i);
      if (attr && attr.namespaceURI === R_NS) ids.add(attr.value);
    }
    for (let child = el.firstChild; child; child = child.nextSibling) {
      if (isElement(child)) stack.push(child);
    }
  }
  return ids;
}

function relsNameOf(part: string): string {
  const slash = part.lastIndexOf('/');
  return `${part.slice(0, slash + 1)}_rels/${part.slice(slash + 1)}.rels`;
}

function resolveTarget(ownerPart: string, target: string): string {
  let decoded = target;
  try {
    decoded = decodeURI(target);
  } catch {
    // Keep the raw target
  }
  const path = decoded.startsWith('/')
    ? decoded
    : `${ownerPart.slice(0, ownerPart.lastIndexOf('/') + 1)}${decoded}`;
  const out: string[] = [];
  for (const seg of path.split('/')) {
    if (seg === '..') out.pop();
    else if (seg && seg !== '.') out.push(seg);
  }
  return out.join('/');
}

function childElements(xml: string): { root: XmlElement | null; items: XmlElement[]; text: () => string } {
  const doc = parseXml(xml);
  const root = doc.documentElement;
  const items: XmlElement[] = [];
  for (let child = root?.firstChild ?? null; child; child = child.nextSibling) {
    if (isElement(child)) items.push(child);
  }
  return { root, items, text: () => serializeXml(doc) };
}

function reachableParts(entries: ReadonlyMap<string, Uint8Array>): Set<string> {
  const decoder = new TextDecoder();
  const seen = new Set<string>();
  const queue = [''];
  while (queue.length > 0) {
    const part = queue.pop()!;
    const rels = entries.get(relsNameOf(part));
    if (!rels) continue;
    for (const rel of childElements(decoder.decode(rels)).items) {
      if (rel.getAttribute('TargetMode') === 'External') continue;
      const target = resolveTarget(part, rel.getAttribute('Target') ?? '');
      if (!seen.has(target)) {
        seen.add(target);
        queue.push(target);
      }
    }
  }
  return seen;
}

/**
 * Removes package parts a student must not receive: comments, the page preview, and
 * whatever was referenced only by nodes cut from the body (`orphanRelIds`).
 */
export function pruneTeacherParts(pkg: DocxPackage, orphanRelIds: ReadonlySet<string>): DocxPackage {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const entries = new Map(pkg.entries);
  const before = reachableParts(entries);

  for (const [name, bytes] of pkg.entries) {
    if (!/(?:^|\/)_rels\/[^/]*\.rels$/.test(name)) continue;
    const { items, text } = childElements(decoder.decode(bytes));
    let changed = false;
    for (const rel of items) {
      const orphan =
        name === relsNameOf(DOCUMENT_PART) && orphanRelIds.has(rel.getAttribute('Id') ?? '');
      if (orphan || TEACHER_REL_TYPE_RE.test(rel.getAttribute('Type') ?? '')) {
        rel.parentNode?.removeChild(rel);
        changed = true;
      }
    }
    if (changed) entries.set(name, encoder.encode(text()));
  }

  const after = reachableParts(entries);
  const removed = new Set<string>();
  for (const name of pkg.entries.keys()) {
    if ((before.has(name) && !after.has(name)) || isTeacherPart(name)) {
      removed.add(name);
      removed.add(relsNameOf(name));
    }
  }
  for (const name of removed) entries.delete(name);

  const contentTypes = entries.get(CONTENT_TYPES);
  if (contentTypes && removed.size > 0) {
    const { items, text } = childElements(decoder.decode(contentTypes));
    for (const item of items) {
      const part = item.getAttribute('PartName');
      if (part && removed.has(part.replace(/^\//, ''))) item.parentNode?.removeChild(item);
    }
    entries.set(CONTENT_TYPES, encoder.encode(text()));
  }

  return { ...pkg, entries };
}
