import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import type { Document, Element, Node } from '@xmldom/xmldom';
import { DocxError } from './package';

export const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
export const XML_NS = 'http://www.w3.org/XML/1998/namespace';

export type XmlDocument = Document;
export type XmlElement = Element;
export type XmlNode = Node;

export function parseXml(xmlText: string): XmlDocument {
  if (/<!DOCTYPE\b/i.test(xmlText)) {
    throw new DocxError('DOCTYPE_NOT_ALLOWED', 'XML chứa DOCTYPE không được phép.');
  }

  const parser = new DOMParser({
    onError(level, message) {
      throw new DocxError('XML_PARSE_ERROR', `Lỗi phân tích XML (${level}): ${message}`);
    },
  });

  try {
    return parser.parseFromString(xmlText, 'text/xml');
  } catch (err) {
    if (err instanceof DocxError) throw err;
    throw new DocxError(
      'XML_PARSE_ERROR',
      err instanceof Error ? err.message : 'Không thể phân tích XML.',
    );
  }
}

export function serializeXml(doc: XmlDocument): string {
  const serializer = new XMLSerializer();
  return serializer.serializeToString(doc);
}

export function isElement(node: XmlNode | null | undefined): node is XmlElement {
  return node != null && node.nodeType === 1;
}

export function isWElement(node: XmlNode | null | undefined, localName: string): boolean {
  return isElement(node) && node.localName === localName && node.namespaceURI === W_NS;
}

export function getChildElements(parent: XmlNode): XmlElement[] {
  const result: XmlElement[] = [];
  for (let child = parent.firstChild; child; child = child.nextSibling) {
    if (isElement(child)) {
      result.push(child);
    }
  }
  return result;
}

export function getDirectWChildren(parent: XmlNode, localName: string): XmlElement[] {
  const result: XmlElement[] = [];
  for (let child = parent.firstChild; child; child = child.nextSibling) {
    if (isElement(child) && isWElement(child, localName)) {
      result.push(child);
    }
  }
  return result;
}

export function findDirectWChild(parent: XmlNode, localName: string): XmlElement | null {
  for (let child = parent.firstChild; child; child = child.nextSibling) {
    if (isElement(child) && isWElement(child, localName)) {
      return child;
    }
  }
  return null;
}

export function getWAttr(el: XmlElement, localName: string): string | null {
  const nsVal = el.getAttributeNS(W_NS, localName);
  if (nsVal) return nsVal;
  const prefixed = el.getAttribute(`w:${localName}`);
  if (prefixed) return prefixed;
  const plain = el.getAttribute(localName);
  return plain || null;
}

export function getDocumentBody(doc: XmlDocument): XmlElement {
  const root = doc.documentElement;
  if (!root) {
    throw new DocxError('XML_PARSE_ERROR', 'word/document.xml thiếu phần tử gốc.');
  }
  const body = findDirectWChild(root, 'body');
  if (!body) {
    throw new DocxError('XML_PARSE_ERROR', 'word/document.xml thiếu phần tử w:body.');
  }
  return body;
}
