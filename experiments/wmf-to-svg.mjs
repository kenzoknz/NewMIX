/**
 * M1.9 Experiment: Minimal WMF-to-SVG converter for MathType equation previews.
 * Lives outside src/ per PLAN-M0-M1.md section 4.9.
 */

// Standard Symbol font (Adobe Symbol / Windows Symbol) to Unicode mapping for common MathType chars
const SYMBOL_TO_UNICODE = new Map([
  [0x20, ' '], [0x21, '!'], [0x22, '\u2200'], [0x23, '#'], [0x24, '\u2203'],
  [0x25, '%'], [0x26, '&'], [0x27, '\u220D'], [0x28, '('], [0x29, ')'],
  [0x2a, '\u2217'], [0x2b, '+'], [0x2c, ','], [0x2d, '\u2212'], [0x2e, '.'],
  [0x2f, '/'], [0x3a, ':'], [0x3b, ';'], [0x3c, '<'], [0x3d, '='], [0x3e, '>'],
  [0x3f, '?'], [0x40, '\u2245'], [0x41, '\u0391'], [0x42, '\u0392'], [0x43, '\u03A7'],
  [0x44, '\u0394'], [0x45, '\u0395'], [0x46, '\u03A6'], [0x47, '\u0393'], [0x48, '\u0397'],
  [0x49, '\u0399'], [0x4a, '\u03D1'], [0x4b, '\u039A'], [0x4c, '\u039B'], [0x4d, '\u039C'],
  [0x4e, '\u039D'], [0x4f, '\u039F'], [0x50, '\u03A0'], [0x51, '\u0398'], [0x52, '\u03A1'],
  [0x53, '\u03A3'], [0x54, '\u03A4'], [0x55, '\u03A5'], [0x56, '\u03C2'], [0x57, '\u03A9'],
  [0x58, '\u039E'], [0x59, '\u03A8'], [0x5a, '\u0396'], [0x5b, '['], [0x5c, '\u2234'],
  [0x5d, ']'], [0x5e, '\u22A5'], [0x5f, '_'], [0x61, '\u03B1'], [0x62, '\u03B2'],
  [0x63, '\u03C7'], [0x64, '\u03B4'], [0x65, '\u03B5'], [0x66, '\u03C6'], [0x67, '\u03B3'],
  [0x68, '\u03B7'], [0x69, '\u03B9'], [0x6a, '\u03D5'], [0x6b, '\u03BA'], [0x6c, '\u03BB'],
  [0x6d, '\u03BC'], [0x6e, '\u03BD'], [0x6f, '\u03BF'], [0x70, '\u03C0'], [0x71, '\u03B8'],
  [0x72, '\u03C1'], [0x73, '\u03C3'], [0x74, '\u03C4'], [0x75, '\u03C5'], [0x76, '\u03D6'],
  [0x77, '\u03C9'], [0x78, '\u03BE'], [0x79, '\u03C8'], [0x7a, '\u03B6'],
  [0x7b, '{'], [0x7c, '|'], [0x7d, '}'], [0x7e, '\u223C'],
  [0xa2, '\u2032'], [0xa3, '\u2264'], [0xa4, '\u2044'], [0xa5, '\u221E'], [0xa6, '\u0192'],
  [0xab, '\u2194'], [0xac, '\u2190'], [0xad, '\u2191'], [0xae, '\u2192'], [0xaf, '\u2193'],
  [0xb0, '\u00B0'], [0xb1, '\u00B1'], [0xb2, '\u2033'], [0xb3, '\u2265'], [0xb4, '\u00D7'],
  [0xb5, '\u221D'], [0xb6, '\u2202'], [0xb7, '\u2022'], [0xb8, '\u00F7'], [0xb9, '\u2260'],
  [0xba, '\u2261'], [0xbb, '\u2248'], [0xbc, '\u2026'], [0xbd, '\u23D0'], [0xbe, '\u23AF'],
  [0xc0, '\u2135'], [0xc1, '\u2111'], [0xc2, '\u211C'], [0xc4, '\u2297'], [0xc5, '\u2295'],
  [0xc6, '\u2205'], [0xc7, '\u2229'], [0xc8, '\u222A'], [0xc9, '\u2283'], [0xca, '\u2287'],
  [0xcb, '\u2284'], [0xcc, '\u2282'], [0xcd, '\u2286'], [0xce, '\u2208'], [0xcf, '\u2209'],
  [0xd0, '\u2220'], [0xd1, '\u2207'], [0xd5, '\u220F'], [0xd6, '\u221A'], [0xd7, '\u22C5'],
  [0xd8, '\u00AC'], [0xd9, '\u2227'], [0xda, '\u2228'], [0xdb, '\u21D4'], [0xdc, '\u21D0'],
  [0xdd, '\u21D1'], [0xde, '\u21D2'], [0xdf, '\u21D3'], [0xe1, '\u2329'], [0xe5, '\u2211'],
  [0xe6, '\u239B'], [0xe7, '\u239C'], [0xe8, '\u239D'], [0xe9, '\u23A1'], [0xea, '\u23A2'],
  [0xeb, '\u23A3'], [0xec, '\u23A7'], [0xed, '\u23A8'], [0xee, '\u23A9'], [0xef, '\u23AA'],
  [0xf1, '\u232A'], [0xf2, '\u222B'], [0xf3, '\u2320'], [0xf4, '\u23AE'], [0xf5, '\u2321'],
  [0xf6, '\u239E'], [0xf7, '\u239F'], [0xf8, '\u23A0'], [0xf9, '\u23A4'], [0xfa, '\u23A5'],
  [0xfb, '\u23A6'], [0xfc, '\u23AB'], [0xfd, '\u23AC'], [0xfe, '\u23AD'],
]);

const MT_EXTRA_TO_UNICODE = new Map([
  [0x31, '\u2032'], [0x32, '\u2033'], [0x33, '\u2034'],
  [0x61, '\u2190'], [0x62, '\u2192'], [0x63, '\u2194'],
  [0x68, '\u210F'], [0x6c, '\u2113'], [0x70, '\u2032'], [0x72, '\u2192'], [0x75, '\u2322'], [0xa1, '\u2032'],
  [0x4c, '\u2026'], [0x4d, '\u22EF'], [0x4e, '\u22EE'], [0x4f, '\u22F1'],
]);

const EUCLID_MATH_TWO_TO_UNICODE = new Map([
  [0x43, '\u2102'], [0x4e, '\u2115'], [0x51, '\u211A'], [0x52, '\u211D'], [0x5a, '\u2124'],
]);

function escapeXml(s) {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function rgbHex(u32) {
  const r = u32 & 0xff;
  const g = (u32 >> 8) & 0xff;
  const b = (u32 >> 16) & 0xff;
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function wmfToSvg(bytes) {
  if (!bytes || bytes.byteLength < 18) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 0;

  let winOrgX = 0;
  let winOrgY = 0;
  let winExtX = 0;
  let winExtY = 0;

  // Aldus Placeable Header (0x9AC6CDD7)
  if (view.getUint32(0, true) === 0x9ac6cdd7) {
    winOrgX = view.getInt16(6, true);
    winOrgY = view.getInt16(8, true);
    const right = view.getInt16(10, true);
    const bottom = view.getInt16(12, true);
    winExtX = right - winOrgX;
    winExtY = bottom - winOrgY;
    offset = 22;
  }

  // Standard WMF Header (18 bytes)
  if (offset + 18 > bytes.byteLength) return null;
  const headerSizeWords = view.getUint16(offset + 2, true);
  offset += headerSizeWords * 2;

  const objects = [];
  const elements = [];
  let curPen = { style: 0, width: 1, color: '#000000' };
  let curBrush = { style: 1, color: 'none' };
  let curFont = { height: 240, italic: false, weight: 400, face: 'Times New Roman' };
  let textColor = '#000000';
  let curX = 0;
  let curY = 0;

  function allocObject(obj) {
    for (let i = 0; i < objects.length; i++) {
      if (objects[i] === null) {
        objects[i] = obj;
        return;
      }
    }
    objects.push(obj);
  }

  while (offset + 6 <= bytes.byteLength) {
    const recSizeWords = view.getUint32(offset, true);
    const recFunc = view.getUint16(offset + 4, true);
    const recBytes = recSizeWords * 2;
    if (recSizeWords < 3 || offset + recBytes > bytes.byteLength) return null;

    if (recFunc === 0x0000) break; // META_EOF

    const p = offset + 6;
    switch (recFunc) {
      case 0x020b: // SETWINDOWORG
        winOrgY = view.getInt16(p, true);
        winOrgX = view.getInt16(p + 2, true);
        break;
      case 0x020c: // SETWINDOWEXT
        winExtY = view.getInt16(p, true);
        winExtX = view.getInt16(p + 2, true);
        break;
      case 0x0102: // SETBKMODE
      case 0x0103: // SETMAPMODE
      case 0x0106: // SETPOLYFILLMODE
      case 0x012e: // SETTEXTALIGN
      case 0x0201: // SETBKCOLOR
      case 0x001e: // SAVEDC
      case 0x0127: // RESTOREDC
      case 0x0626: // ESCAPE (MathType comment)
        break;
      case 0x0209: // SETTEXTCOLOR
        textColor = rgbHex(view.getUint32(p, true));
        break;
      case 0x02fa: // CREATEPENINDIRECT
        allocObject({
          kind: 'pen',
          style: view.getUint16(p, true),
          width: Math.max(1, view.getInt16(p + 2, true)),
          color: rgbHex(view.getUint32(p + 6, true)),
        });
        break;
      case 0x02fc: // CREATEBRUSHINDIRECT
        allocObject({
          kind: 'brush',
          style: view.getUint16(p, true),
          color: rgbHex(view.getUint32(p + 2, true)),
        });
        break;
      case 0x02fb: { // CREATEFONTINDIRECT
        const height = Math.abs(view.getInt16(p, true)) || 240;
        const weight = view.getInt16(p + 8, true);
        const italic = view.getUint8(p + 10) !== 0;
        let face = '';
        for (let i = p + 18; i < offset + recBytes; i++) {
          const ch = view.getUint8(i);
          if (ch === 0) break;
          face += String.fromCharCode(ch);
        }
        allocObject({ kind: 'font', height, weight, italic, face });
        break;
      }
      case 0x012d: { // SELECTOBJECT
        const idx = view.getUint16(p, true);
        const obj = objects[idx];
        if (obj) {
          if (obj.kind === 'pen') curPen = obj;
          else if (obj.kind === 'brush') curBrush = obj;
          else if (obj.kind === 'font') curFont = obj;
        }
        break;
      }
      case 0x01f0: { // DELETEOBJECT
        const idx = view.getUint16(p, true);
        if (idx < objects.length) objects[idx] = null;
        break;
      }
      case 0x0214: // MOVETO
        curY = view.getInt16(p, true);
        curX = view.getInt16(p + 2, true);
        break;
      case 0x0213: { // LINETO
        const y = view.getInt16(p, true);
        const x = view.getInt16(p + 2, true);
        if (curPen.style !== 5) {
          elements.push(
            `<line x1="${curX}" y1="${curY}" x2="${x}" y2="${y}" stroke="${curPen.color}" stroke-width="${curPen.width}" stroke-linecap="square"/>`,
          );
        }
        curX = x;
        curY = y;
        break;
      }
      case 0x0325: // POLYLINE
      case 0x0324: { // POLYGON
        const count = view.getUint16(p, true);
        const pts = [];
        for (let i = 0; i < count; i++) {
          const x = view.getInt16(p + 2 + i * 4, true);
          const y = view.getInt16(p + 4 + i * 4, true);
          pts.push(`${x},${y}`);
        }
        const tag = recFunc === 0x0324 ? 'polygon' : 'polyline';
        const fill = recFunc === 0x0324 && curBrush.style !== 1 ? curBrush.color : 'none';
        const stroke = curPen.style !== 5 ? curPen.color : 'none';
        elements.push(
          `<${tag} points="${pts.join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${curPen.width}"/>`,
        );
        break;
      }
      case 0x041b: { // RECTANGLE
        const bottom = view.getInt16(p, true);
        const right = view.getInt16(p + 2, true);
        const top = view.getInt16(p + 4, true);
        const left = view.getInt16(p + 6, true);
        const fill = curBrush.style !== 1 ? curBrush.color : 'none';
        const stroke = curPen.style !== 5 ? curPen.color : 'none';
        elements.push(
          `<rect x="${Math.min(left, right)}" y="${Math.min(top, bottom)}" width="${Math.abs(right - left)}" height="${Math.abs(bottom - top)}" fill="${fill}" stroke="${stroke}" stroke-width="${curPen.width}"/>`,
        );
        break;
      }
      case 0x0a32: { // EXTTEXTOUT
        const y = view.getInt16(p, true);
        const x = view.getInt16(p + 2, true);
        const strLen = view.getUint16(p + 4, true);
        const fwOpts = view.getUint16(p + 6, true);
        let strOffset = p + 8;
        if ((fwOpts & 0x06) !== 0) strOffset += 8; // optional rect
        let mapped = '';
        const faceLower = curFont.face.toLowerCase();
        for (let i = 0; i < strLen; i++) {
          const code = view.getUint8(strOffset + i);
          if (faceLower === 'symbol') {
            const u = SYMBOL_TO_UNICODE.get(code);
            if (!u) return null; // unknown symbol char -> fallback
            mapped += u;
          } else if (faceLower === 'mt extra') {
            const u = MT_EXTRA_TO_UNICODE.get(code);
            if (!u) return null;
            mapped += u;
          } else if (faceLower === 'euclid math two') {
            const u = EUCLID_MATH_TWO_TO_UNICODE.get(code);
            if (!u) return null;
            mapped += u;
          } else {
            mapped += String.fromCharCode(code);
          }
        }
        const style = curFont.italic ? ' font-style="italic"' : '';
        const weight = curFont.weight >= 600 ? ' font-weight="bold"' : '';
        elements.push(
          `<text x="${x}" y="${y}" font-family="'Times New Roman', serif" font-size="${curFont.height}" fill="${textColor}"${style}${weight}>${escapeXml(mapped)}</text>`,
        );
        break;
      }
      default:
        return null; // Unknown WMF record -> fallback
    }

    offset += recBytes;
  }

  if (winExtX <= 0 || winExtY <= 0) return null;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${winOrgX} ${winOrgY} ${winExtX} ${winExtY}">${elements.join('')}</svg>`;
}
