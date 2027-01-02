import { zipSync, type Zippable } from 'fflate';

export interface SyntheticRun {
  text?: string;
  tab?: boolean;
  underline?: boolean;
  red?: boolean;
  bold?: boolean;
  oleId?: string;
  hidden?: boolean;
  splitLabel?: boolean;
}

export interface SyntheticParagraph {
  runs: readonly SyntheticRun[];
  pPrUnderline?: boolean;
}

export interface SyntheticOptionSpec {
  content: string;
  correct?: boolean;
  underlineContent?: boolean;
  redLabel?: boolean;
  prefix?: string;
  trailingDot?: boolean;
  splitLabel?: boolean;
  oleId?: string;
}

export interface SyntheticQuestionSpec {
  number: number;
  stem: string;
  separator?: '.' | ':';
  layout?: '4-per-line' | '2-per-line' | '1-per-line';
  doubleTab?: boolean;
  options: readonly SyntheticOptionSpec[];
  extraBodyParagraphs?: readonly string[];
}

export interface SyntheticExamSpec {
  groups: readonly {
    tag?: string;
    questions: readonly SyntheticQuestionSpec[];
  }[];
  explanation?: readonly string[];
  extraRawBodyXml?: string;
}

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function buildRunXml(run: SyntheticRun): string {
  const rPrParts: string[] = [];
  if (run.bold) rPrParts.push('<w:b/>');
  if (run.underline) rPrParts.push('<w:u w:val="single"/>');
  if (run.red) rPrParts.push('<w:color w:val="FF0000"/>');
  if (run.hidden) rPrParts.push('<w:vanish/>');
  const rPr = rPrParts.length > 0 ? `<w:rPr>${rPrParts.join('')}</w:rPr>` : '';

  if (run.tab) {
    return `<w:r>${rPr}<w:tab/></w:r>`;
  }
  if (run.oleId) {
    return `<w:r>${rPr}<w:object><v:shape id="_x0000_i${escapeXml(run.oleId)}" type="#_x0000_t75"><v:imagedata r:id="${escapeXml(run.oleId)}"/></v:shape><o:OLEObject Type="Embed" ProgID="Equation.DSMT4" r:id="ole_${escapeXml(run.oleId)}"/></w:object></w:r>`;
  }
  const text = run.text ?? '';
  return `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
}

export function buildParagraphXml(p: SyntheticParagraph): string {
  const pPr = p.pPrUnderline ? '<w:pPr><w:rPr><w:u w:val="single"/></w:rPr></w:pPr>' : '';
  return `<w:p>${pPr}${p.runs.map(buildRunXml).join('')}</w:p>`;
}

const LETTERS = ['A', 'B', 'C', 'D'] as const;

export function buildSyntheticExamDocx(spec: SyntheticExamSpec): Uint8Array {
  const paragraphs: string[] = [];

  for (const group of spec.groups) {
    if (group.tag) {
      paragraphs.push(buildParagraphXml({ runs: [{ text: group.tag }] }));
    }

    for (const q of group.questions) {
      const sep = q.separator ?? '.';
      paragraphs.push(
        buildParagraphXml({
          runs: [
            { text: `Câu ${q.number}${sep}`, bold: true },
            { text: ` ${q.stem}` },
          ],
        }),
      );

      if (q.extraBodyParagraphs) {
        for (const extra of q.extraBodyParagraphs) {
          paragraphs.push(buildParagraphXml({ runs: [{ text: extra }] }));
        }
      }

      const layout = q.layout ?? '4-per-line';
      const chunkSize = layout === '4-per-line' ? 4 : layout === '2-per-line' ? 2 : 1;

      for (let start = 0; start < q.options.length; start += chunkSize) {
        const runs: SyntheticRun[] = [];
        const slice = q.options.slice(start, start + chunkSize);
        for (let idx = 0; idx < slice.length; idx++) {
          const opt = slice[idx]!;
          const letter = LETTERS[start + idx] ?? 'A';
          if (idx > 0) {
            runs.push({ tab: true });
            if (q.doubleTab) runs.push({ tab: true });
          }

          const prefix = opt.prefix ?? '';
          if (opt.splitLabel) {
            runs.push({
              text: `${prefix}${letter}`,
              bold: true,
              underline: !!opt.correct,
              red: !!opt.redLabel,
            });
            runs.push({
              text: '. ',
              bold: true,
            });
          } else {
            runs.push({
              text: `${prefix}${letter}. `,
              bold: true,
              underline: !!opt.correct,
              red: !!opt.redLabel,
            });
          }

          if (opt.oleId) {
            runs.push({ oleId: opt.oleId, underline: !!opt.underlineContent });
          }
          if (opt.content) {
            runs.push({ text: opt.content, underline: !!opt.underlineContent });
          }
          if (opt.trailingDot) {
            runs.push({ text: '.' });
          }
        }
        paragraphs.push(buildParagraphXml({ runs }));
      }
    }
  }

  if (spec.explanation && spec.explanation.length > 0) {
    paragraphs.push(buildParagraphXml({ runs: [{ text: '---Giải thích---' }] }));
    for (const line of spec.explanation) {
      paragraphs.push(buildParagraphXml({ runs: [{ text: line }] }));
    }
  }

  if (spec.extraRawBodyXml) {
    paragraphs.push(spec.extraRawBodyXml);
  }

  return buildRawDocxFromBodyXml(paragraphs.join(''));
}

export function buildRawDocxFromBodyXml(
  bodyInnerXml: string,
  extraEntries?: Record<string, string | Uint8Array>,
): Uint8Array {
  const documentXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ` +
    `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ` +
    `xmlns:v="urn:schemas-microsoft-com:vml" ` +
    `xmlns:o="urn:schemas-microsoft-com:office:office">` +
    `<w:body>${bodyInnerXml}<w:sectPr/></w:body></w:document>`;

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
    `</Types>`;

  const rootRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
    `</Relationships>`;

  const enc = new TextEncoder();
  const files: Zippable = {
    '[Content_Types].xml': enc.encode(contentTypesXml),
    '_rels/.rels': enc.encode(rootRelsXml),
    'word/document.xml': enc.encode(documentXml),
  };

  if (extraEntries) {
    for (const [key, val] of Object.entries(extraEntries)) {
      files[key] = typeof val === 'string' ? enc.encode(val) : val;
    }
  }

  return zipSync(files, { level: 6 });
}
