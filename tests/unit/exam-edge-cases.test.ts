import { describe, expect, it } from 'vitest';
import { unzipSync } from 'fflate';
import { readExam } from '../../src/docx/read-exam';
import { scanForLeaks } from '../../src/docx/leak-scan';
import { verifyVariantContent } from '../../src/docx/verify-variant';
import { getDocumentBody, parseXml } from '../../src/docx/xml';
import { createSeededRandom } from '../../src/engine/random';
import { createVariant } from '../../src/engine/shuffle';
import { buildAnswerKey } from '../../src/engine/answer-key';
import { mixExam } from '../../src/worker/mix-exam';
import { buildRawDocxFromBodyXml } from '../support/build-docx';
import { parseXlsxAnswerSheet } from '../support/oracle';

const M = 'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"';
const U = '<w:u w:val="single"/>';
const TAB = '<w:r><w:tab/></w:r>';
const t = (text: string, rPr = '') =>
  `<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ''}<w:t xml:space="preserve">${text}</w:t></w:r>`;
const p = (inner: string) => `<w:p>${inner}</w:p>`;
/** One-line options; B is the answer. `contents` are raw XML. */
const options = (contents: readonly string[], sep = TAB) =>
  p(contents.map((c, i) => t('ABCD'[i]!, i === 1 ? U : '') + t('. ') + c).join(sep));
const plain = (tag = '') => options(['mot', 'hai', 'ba', 'bon'].map((s) => t(s + tag)));
const Q1 = p(t('Câu 1. Hỏi?'));
const G3 = p(t('&lt;g3&gt;'));

const codesOf = (body: string) => readExam(buildRawDocxFromBodyXml(body)).issues.map((i) => i.code);

function mix(body: string, extra?: Record<string, string | Uint8Array>, seed = 5) {
  const read = readExam(buildRawDocxFromBodyXml(body, extra));
  expect(read.issues).toEqual([]);
  const zip = unzipSync(mixExam(read, ['101'], createSeededRandom([seed, 6, 7, 8])));
  const entries = unzipSync(zip['De-101.docx']!);
  const xml = new TextDecoder().decode(entries['word/document.xml']!);
  return { entries, xml, answers: parseXlsxAnswerSheet(zip['Dap-an.xlsx']!).get('101')! };
}

/** Raw XML of the option sitting at `letter` in the (single-question) variant. */
function optionXml(xml: string, letter: string): string {
  const line = xml.match(/<w:p>(?:(?!<\/w:p>).)*?A\. .*?<\/w:p>/s)![0];
  const start = line.indexOf(`${letter}. `);
  const next = line.indexOf('<w:tab/>', start);
  return line.slice(start, next === -1 ? undefined : next);
}

describe('option content always travels with its option', () => {
  const field = (kind: string) => `<w:r><w:fldChar w:fldCharType="${kind}"/></w:r>`;
  const wrappers: Record<string, (s: string) => string> = {
    smartTag: (s) => `<w:smartTag w:element="place">${t(s)}</w:smartTag>`,
    fldSimple: (s) => `<w:fldSimple w:instr="X">${t(s)}</w:fldSimple>`,
    'EQ field': (s) =>
      field('begin') + `<w:r><w:instrText>EQ ${s}</w:instrText></w:r>` + field('separate') + field('end'),
    oMath: (s) => `<m:oMath ${M}><m:r><m:t>${s}</m:t></m:r></m:oMath>`,
  };
  for (const [name, wrap] of Object.entries(wrappers)) {
    it(name, () => {
      for (let seed = 1; seed <= 6; seed++) {
        const { xml, answers } = mix(Q1 + options(['k1', 'DUNG', 'k3', 'k4'].map(wrap)), undefined, seed);
        expect(optionXml(xml, answers.get(1)!)).toContain('DUNG');
      }
    });
  }

  it('blocks a tab inside an option', () => {
    const two = (n: number) => t(`x=${n},`) + TAB + t(`y=${n}`);
    expect(codesOf(Q1 + options([two(1), two(2), two(3), two(4)]))).toContain('UNSUPPORTED_TAB_IN_OPTION');
  });

  it('blocks a field that spans two options', () => {
    expect(
      codesOf(Q1 + options([t('1') + field('begin'), field('end') + t('2'), t('3'), t('4')])),
    ).toContain('UNSUPPORTED_FIELD_ACROSS_OPTIONS');
  });

  it('final check catches a variant whose content does not match the source', () => {
    const read = readExam(buildRawDocxFromBodyXml(Q1 + plain()));
    const variant = createVariant(read.exam, '101', createSeededRandom([1, 2, 3, 4]));
    const key = buildAnswerKey(read.exam, variant);
    const good = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>`;
    const bad = getDocumentBody(parseXml(`${good}${Q1}${plain(' sai')}</w:body></w:document>`));
    expect(verifyVariantContent(read.document.pkg.documentXmlText, bad, read.exam, variant, key)).toEqual([1]);
  });
});

describe('nothing is silently dropped or exported unshuffled', () => {
  for (const stem of ['Câu 1) Hỏi?', 'Câu 1 (NB). Hỏi?', 'Bài 1. Hỏi?']) {
    it(`blocks unrecognised first question "${stem}"`, () => {
      const body = G3 + p(t(stem)) + plain() + p(t('Câu 2. Hỏi?')) + plain();
      expect(codesOf(body)).toContain('UNRECOGNIZED_QUESTION');
    });
  }

  it('scanner flags marked labels outside any recognised question', () => {
    const docx = buildRawDocxFromBodyXml(p(t('Bài 1. Hỏi?')) + plain());
    expect(scanForLeaks(docx, { code: '1', answers: [] }).map((f) => f.type)).toContain('UNDERLINED_LABEL');
  });

  it('blocks a question typed on the group-tag paragraph, but allows a note', () => {
    const br = '<w:r><w:br/></w:r>';
    expect(codesOf(p(t('&lt;g3&gt;') + br + t('Câu 1. Hỏi?')) + plain() + p(t('Câu 2. ?')) + plain())).toContain(
      'CONTENT_ON_MARKER_LINE',
    );
    expect(codesOf(p(t('&lt;g3&gt; (Nhóm nhận biết)')) + Q1 + plain())).toEqual([]);
  });

  it('allows a section heading such as "A. TRẮC NGHIỆM"', () => {
    expect(codesOf(p(t('A. TRẮC NGHIỆM')) + Q1 + plain())).toEqual([]);
  });

  it('renumbers when digits are split across w:t in one run', () => {
    const stem = p('<w:r><w:t xml:space="preserve">Câu </w:t><w:t>1</w:t><w:t>2</w:t><w:t>. Hỏi?</w:t></w:r>');
    expect(mix(stem + plain()).xml.replace(/<[^>]+>/g, '')).toContain('Câu 1. Hỏi?');
  });
});

describe('bookmarks placed directly under w:body', () => {
  const start = '<w:bookmarkStart w:id="1" w:name="_Hlk1"/>';
  const end = '<w:bookmarkEnd w:id="1"/>';
  it('after the option line', () => {
    mix(p(start + t('Câu 1. Hỏi?')) + plain() + end + p(t('Câu 2. Hỏi?')) + plain());
  });
  it('after the next group tag', () => {
    const { xml } = mix(
      G3 + p(start + t('Câu 1. Một?')) + plain() + G3 + end + p(t('Câu 2. Hai?')) + plain(),
    );
    expect(xml.indexOf('Một?')).toBeLessThan(xml.indexOf('Hai?'));
    expect(xml).not.toContain('w:bookmark');
  });
});

describe('answer marks', () => {
  const marks: Record<string, string> = {
    underline: U,
    red: '<w:color w:val="FF0000"/>',
    highlight: '<w:highlight w:val="yellow"/>',
    shading: '<w:shd w:val="clear" w:color="auto" w:fill="FFFF00"/>',
  };
  for (const [name, mark] of Object.entries(marks)) {
    it(`removes ${name} over the whole correct option, its period and tab`, () => {
      const sep = (marked: boolean) => t('.', marked ? mark : '') + `<w:r>${marked ? `<w:rPr>${mark}</w:rPr>` : ''}<w:tab/></w:r>`;
      const line = p(
        t('A. ') + t('1') + sep(false) + t('B. ', name === 'red' ? U : U + mark) + t('2', mark) + sep(true) +
          t('C. ') + t('3') + sep(false) + t('D. ') + t('4') + t('.'),
      );
      const { xml } = mix(Q1 + line);
      expect(xml).not.toContain(mark);
      expect(xml).not.toContain('<w:rPr/>');
    });
  }

  it('removes the mark inside an equation of the correct option', () => {
    const eq = (s: string, mark = '') =>
      t('x=', mark) + `<m:oMath ${M}><m:r><w:rPr><w:i/>${mark}</w:rPr><m:t>${s}</m:t></m:r></m:oMath>`;
    expect(mix(Q1 + options([eq('1'), eq('2', U), eq('3'), eq('4')])).xml).not.toContain('<w:u ');
  });

  it('keeps partial underline and underline shared by all four options', () => {
    const partial = ['a', 'b', 'c', 'd'].map((s) => t(s) + t('nd', U));
    expect(mix(Q1 + options(partial)).xml.match(/<w:u /g)).toHaveLength(4);
    expect(mix(Q1 + options(['a', 'b', 'c', 'd'].map((s) => t(s, U)))).xml.match(/<w:u /g)).toHaveLength(4);
  });

  for (const change of [
    t('x', '<w:rPrChange w:id="1" w:author="a"><w:rPr><w:u w:val="single"/></w:rPr></w:rPrChange>'),
    `<w:moveFrom w:id="1">${t('x')}</w:moveFrom>`,
  ]) {
    it(`blocks and flags ${/w:(rPrChange|moveFrom)/.exec(change)![1]}`, () => {
      const body = p(t('Câu 1. Hỏi?') + change) + plain();
      expect(codesOf(body)).toContain('UNSUPPORTED_TRACK_CHANGES');
      expect(
        scanForLeaks(buildRawDocxFromBodyXml(body), { code: '1', answers: [] }).map((f) => f.type),
      ).toContain('TRACK_CHANGES_REMAINING');
    });
  }
});

describe('teacher-only package parts', () => {
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const rels = (items: string) =>
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items}</Relationships>`;
  const img = (id: string) =>
    `<w:r><w:pict><v:shape><v:imagedata r:id="${id}"/></v:shape></w:pict></w:r>`;
  const extra = {
    '_rels/.rels': rels(
      `<Relationship Id="r1" Type="${REL}/officeDocument" Target="word/document.xml"/>` +
        `<Relationship Id="r2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail" Target="docProps/thumbnail.jpeg"/>`,
    ),
    'word/_rels/document.xml.rels': rels(
      `<Relationship Id="rId1" Type="${REL}/image" Target="media/de.png"/>` +
        `<Relationship Id="rId2" Type="${REL}/image" Target="media/loi-giai.png"/>` +
        `<Relationship Id="rId3" Type="${REL}/image" Target="/word/media/chung.png"/>` +
        `<Relationship Id="rId4" Type="${REL}/image" Target="media/chung.png"/>` +
        `<Relationship Id="rId5" Type="${REL}/comments" Target="comments.xml"/>`,
    ),
    'word/media/de.png': new Uint8Array([1]),
    'word/media/loi-giai.png': new Uint8Array([2]),
    'word/media/chung.png': new Uint8Array([3]),
    'word/comments.xml': '<c>Dap an B</c>',
    'docProps/thumbnail.jpeg': new Uint8Array([4]),
  };
  const body =
    p(t('Câu 1. Hỏi?') + img('rId1') + img('rId3')) +
    plain() +
    p(t('---Giải thích---')) +
    p('<w:commentRangeStart w:id="0"/>' + img('rId2') + img('rId4') + '<w:commentRangeEnd w:id="0"/>');

  it('drops explanation images, comments and thumbnail; keeps shared and question images', () => {
    const { entries } = mix(body, extra);
    const names = Object.keys(entries);
    expect(names).toEqual(expect.arrayContaining(['word/media/de.png', 'word/media/chung.png']));
    for (const gone of ['word/media/loi-giai.png', 'word/comments.xml', 'docProps/thumbnail.jpeg']) {
      expect(names).not.toContain(gone);
    }
    const outRels = new TextDecoder().decode(entries['word/_rels/document.xml.rels']!);
    expect(outRels).toContain('rId1');
    expect(outRels).not.toMatch(/rId2|rId4|rId5/);
  });

  it('scanner flags leftover teacher parts', () => {
    const docx = buildRawDocxFromBodyXml(Q1, extra);
    expect(scanForLeaks(docx, { code: '1', answers: [] }).map((f) => f.type)).toContain(
      'TEACHER_PART_REMAINING',
    );
  });

  it('blocks footnotes in the explanation', () => {
    expect(
      codesOf(Q1 + plain() + p(t('---Giải thích---')) + p('<w:r><w:footnoteReference w:id="2"/></w:r>')),
    ).toContain('UNSUPPORTED_EXPLANATION_NOTE');
  });
});
