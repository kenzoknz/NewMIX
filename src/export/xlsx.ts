import { zipSync } from 'fflate';

export type CellValue = { type: 'string'; value: string } | { type: 'number'; value: number };

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function columnName(colIndexZeroBased: number): string {
  let n = colIndexZeroBased + 1;
  let name = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

function buildWorksheetXml(rows: readonly (readonly CellValue[])[]): string {
  const rowXmls = rows.map((cells, rIdx) => {
    const rowNum = rIdx + 1;
    const cellXmls = cells.map((cell, cIdx) => {
      const ref = `${columnName(cIdx)}${rowNum}`;
      if (cell.type === 'number') {
        return `<c r="${ref}"><v>${cell.value}</v></c>`;
      }
      return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(cell.value)}</t></is></c>`;
    });
    return `<row r="${rowNum}">${cellXmls.join('')}</row>`;
  });

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetData>${rowXmls.join('')}</sheetData>` +
    `</worksheet>`
  );
}

/**
 * Generates a minimal valid .xlsx workbook with a single sheet using fflate.
 */
export function buildSimpleXlsx(
  sheetName: string,
  rows: readonly (readonly CellValue[])[],
): Uint8Array {
  const enc = new TextEncoder();

  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
    `</Types>`;

  const rootRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const workbook =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ` +
    `xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets><sheet name="${escapeXml(sheetName)}" sheetId="1" r:id="rId1"/></sheets>` +
    `</workbook>`;

  const workbookRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
    `</Relationships>`;

  const sheet1 = buildWorksheetXml(rows);

  return zipSync(
    {
      '[Content_Types].xml': enc.encode(contentTypes),
      '_rels/.rels': enc.encode(rootRels),
      'xl/workbook.xml': enc.encode(workbook),
      'xl/_rels/workbook.xml.rels': enc.encode(workbookRels),
      'xl/worksheets/sheet1.xml': enc.encode(sheet1),
    },
    { level: 6 },
  );
}
