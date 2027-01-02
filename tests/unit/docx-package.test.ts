import { describe, expect, it } from 'vitest';
import { zipSync } from 'fflate';
import { DocxError, openDocxPackage, saveDocxPackage } from '../../src/docx/package';
import { parseXml, serializeXml } from '../../src/docx/xml';
import { buildRawDocxFromBodyXml } from '../support/build-docx';

describe('DOCX package & XML security checks', () => {
  it('opens and saves a valid DOCX preserving entry order and untouched entries', () => {
    const dummyMedia = new Uint8Array([1, 2, 3, 4, 5]);
    const docx = buildRawDocxFromBodyXml('<w:p><w:r><w:t>Hello</w:t></w:r></w:p>', {
      'word/media/image1.wmf': dummyMedia,
    });

    const pkg = openDocxPackage(docx);
    expect(pkg.entryOrder).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'word/document.xml',
      'word/media/image1.wmf',
    ]);

    const xmlDoc = parseXml(pkg.documentXmlText);
    const outBytes = saveDocxPackage(pkg, serializeXml(xmlDoc));
    const reopened = openDocxPackage(outBytes);
    expect(reopened.entryOrder).toEqual(pkg.entryOrder);
    expect(reopened.entries.get('word/media/image1.wmf')).toEqual(dummyMedia);
  });

  it('rejects legacy .doc or encrypted OLE2 files', () => {
    const ole2 = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00, 0x00]);
    expect(() => openDocxPackage(ole2)).toThrowError(DocxError);
    try {
      openDocxPackage(ole2);
    } catch (err) {
      expect((err as DocxError).code).toBe('LEGACY_DOC_OR_ENCRYPTED');
    }
  });

  it('rejects non-ZIP garbage', () => {
    const garbage = new TextEncoder().encode('not a zip file');
    try {
      openDocxPackage(garbage);
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(DocxError);
      expect((err as DocxError).code).toBe('INVALID_ZIP');
    }
  });

  it('rejects DOCX containing vbaProject.bin macro', () => {
    const docx = buildRawDocxFromBodyXml('<w:p/>', {
      'word/vbaProject.bin': new Uint8Array([0, 1, 2]),
    });
    try {
      openDocxPackage(docx);
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(DocxError);
      expect((err as DocxError).code).toBe('MACRO_NOT_ALLOWED');
    }
  });

  it('rejects ZIP missing word/document.xml', () => {
    const enc = new TextEncoder();
    const bytes = zipSync({ '[Content_Types].xml': enc.encode('<Types/>') });
    try {
      openDocxPackage(bytes);
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(DocxError);
      expect((err as DocxError).code).toBe('MISSING_DOCUMENT_XML');
    }
  });

  it('rejects DOCTYPE in any XML or rels entry', () => {
    const docx = buildRawDocxFromBodyXml('<w:p/>', {
      'word/styles.xml': '<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe "bad">]><w:styles/>',
    });
    try {
      openDocxPackage(docx);
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(DocxError);
      expect((err as DocxError).code).toBe('DOCTYPE_NOT_ALLOWED');
    }
  });

  it('throws XML_PARSE_ERROR on malformed XML via onError', () => {
    try {
      parseXml('<w:document><w:body><w:p></w:document>');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(DocxError);
      expect((err as DocxError).code).toBe('XML_PARSE_ERROR');
    }
  });
});
