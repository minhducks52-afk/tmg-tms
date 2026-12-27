/* TMG TMS - ghi file Excel (.xlsx) không cần thư viện ngoài: kiểu chữ, khung, ô gộp, công thức, logo */
(function (global) {
  'use strict';
  const enc = new TextEncoder();
  const xe = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

  /* ---- ZIP (lưu không nén) ---- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const parts = [], central = []; let off = 0;
    files.forEach(f => {
      const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    });
    const csize = central.reduce((s, p) => s + p.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /* ---- Kiểu ô (chỉ số = vị trí trong cellXfs) ---- */
  const FONT = 'Times New Roman';
  const fonts = [
    `<font><sz val="11"/><name val="${FONT}"/></font>`,
    `<font><b/><sz val="11"/><name val="${FONT}"/></font>`,
    `<font><b/><sz val="15"/><color rgb="FF1F3864"/><name val="${FONT}"/></font>`,
    `<font><i/><sz val="11"/><name val="${FONT}"/></font>`,
    `<font><b/><sz val="14"/><color rgb="FF1F3864"/><name val="${FONT}"/></font>`,
    `<font><sz val="10"/><name val="${FONT}"/></font>`,
    // theo mẫu bảng kê TMG gửi khách
    `<font><b/><i/><sz val="14"/><name val="Arial"/></font>`,
    `<font><i/><sz val="14"/><name val="Arial"/></font>`,
    `<font><i/><u/><sz val="14"/><color rgb="FF0563C1"/><name val="Arial"/></font>`,
    `<font><b/><i/><sz val="14"/><color rgb="FF2E75B6"/><name val="Arial"/></font>`,
    `<font><i/><sz val="14"/><color rgb="FF2E75B6"/><name val="Arial"/></font>`,
    `<font><b/><sz val="25"/><name val="Arial"/></font>`,
    `<font><sz val="12"/><name val="${FONT}"/></font>`,
    `<font><b/><sz val="13"/><name val="${FONT}"/></font>`,
    `<font><b/><sz val="13"/><color rgb="FFC00000"/><name val="${FONT}"/></font>`,
    `<font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="${FONT}"/></font>`,
    `<font><b/><i/><sz val="13"/><color rgb="FFFFFFFF"/><name val="${FONT}"/></font>`,
    `<font><b/><i/><sz val="13"/><name val="${FONT}"/></font>`,
    `<font><b/><sz val="11"/><name val="${FONT}"/></font>`,
    `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="${FONT}"/></font>`,
    `<font><b/><sz val="11"/><color rgb="FFC00000"/><name val="${FONT}"/></font>`,
    `<font><b/><sz val="12"/><color rgb="FFC00000"/><name val="${FONT}"/></font>`,
    `<font><b/><sz val="12"/><name val="${FONT}"/></font>`,
    `<font><b/><sz val="12"/><color rgb="FFFF0000"/><name val="${FONT}"/></font>`,
    `<font><b/><i/><sz val="12"/><name val="${FONT}"/></font>`,
    `<font><b/><i/><sz val="12"/><color rgb="FFFF0000"/><name val="${FONT}"/></font>`,
    `<font><sz val="14"/><name val="${FONT}"/></font>`,
    `<font><b/><sz val="14"/><name val="${FONT}"/></font>`,
    `<font><b/><sz val="16"/><name val="${FONT}"/></font>`
  ];
  const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>', '<fill><patternFill patternType="solid"><fgColor rgb="FFDDEBF7"/><bgColor indexed="64"/></patternFill></fill>'].concat(['A9D08E', '8497B0', 'FFF2CC'].map(c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor indexed="64"/></patternFill></fill>`));
  const borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>', '<border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border>'];
  // [font, fill, border, numFmt, ngang, dọc, xuống dòng]
  const X = {
    def: [0, 0, 0, 0], bold: [1, 0, 0, 0], title: [2, 0, 0, 0, 'center', 'center'], italic: [3, 0, 0, 0], company: [4, 0, 0, 0], small: [5, 0, 0, 0],
    th: [1, 2, 1, 0, 'center', 'center', 1], td: [0, 0, 1, 0, 'center', 'center', 1], tdl: [0, 0, 1, 0, 'left', 'center', 1],
    money: [0, 0, 1, 164, 'right', 'center'], date: [0, 0, 1, 165, 'center', 'center'], int: [0, 0, 1, 166, 'center', 'center'],
    tot: [1, 2, 1, 0, 'center', 'center'], totMoney: [1, 2, 1, 164, 'right', 'center'], totInt: [1, 2, 1, 166, 'center', 'center'],
    boldMoney: [1, 0, 0, 164, 'left'], center: [1, 0, 0, 0, 'center', 'center', 1], nowrap: [0, 0, 0, 0, 'left'],
    coN: [6, 0, 0, 0, 'left', 'center', 0],
    coS: [7, 0, 0, 0, 'left', 'center', 0],
    coL: [8, 0, 0, 0, 'left', 'center', 0],
    coNb: [9, 0, 0, 0, 'left', 'center', 0],
    coSb: [10, 0, 0, 0, 'left', 'center', 0],
    bkTitle: [11, 0, 0, 0, 'center', 'center', 0],
    bkRef: [12, 0, 0, 0, 'center', 'center', 0],
    bkTo: [12, 0, 0, 0, 'left', 'center', 0],
    g_h: [13, 3, 1, 0, 'center', 'center', 1],
    g_hR: [14, 3, 1, 0, 'center', 'center', 1],
    g_hW: [15, 3, 1, 0, 'center', 'center', 1],
    g_hWi: [16, 3, 1, 0, 'center', 'center', 1],
    g_hKi: [17, 3, 1, 0, 'center', 'center', 1],
    g_s: [18, 3, 1, 0, 'center', 'center', 1],
    g_sW: [19, 3, 1, 0, 'center', 'center', 1],
    g_sR: [20, 3, 1, 0, 'center', 'center', 1],
    n_h: [13, 4, 1, 0, 'center', 'center', 1],
    n_hR: [14, 4, 1, 0, 'center', 'center', 1],
    n_hW: [15, 4, 1, 0, 'center', 'center', 1],
    n_hWi: [16, 4, 1, 0, 'center', 'center', 1],
    n_hKi: [17, 4, 1, 0, 'center', 'center', 1],
    n_s: [18, 4, 1, 0, 'center', 'center', 1],
    n_sW: [19, 4, 1, 0, 'center', 'center', 1],
    n_sR: [20, 4, 1, 0, 'center', 'center', 1],
    bTxt: [0, 0, 1, 0, 'center', 'center', 1],
    bInt: [0, 0, 1, 166, 'center', 'center', 0],
    bDate: [12, 0, 1, 165, 'center', 'center', 0],
    bMoney: [0, 0, 1, 164, 'right', 'center', 0],
    bLeft: [0, 0, 1, 0, 'left', 'center', 1],
    bTotL: [21, 0, 1, 0, 'center', 'center', 0],
    bTotI: [18, 0, 1, 166, 'center', 'center', 0],
    bTotM: [22, 0, 1, 164, 'right', 'center', 0],
    bTotX: [23, 0, 1, 164, 'right', 'center', 0],
    bTotE: [22, 0, 1, 0, 'center', 'center', 0],
    payI: [24, 0, 0, 0, 'left', 'center', 0],
    payX: [25, 0, 0, 164, 'center', 'center', 0],
    payT: [26, 0, 0, 0, 'left', 'center', 0],
    payB: [27, 0, 0, 0, 'left', 'center', 0],
    payBy: [27, 5, 0, 0, 'left', 'center', 0],
    payIy: [24, 5, 0, 0, 'left', 'center', 0],
    sign: [28, 0, 0, 0, 'center', 'center', 0]
  };
  const SKEYS = Object.keys(X);
  const styles = () => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0;-#,##0;&quot;&quot;"/><numFmt numFmtId="166" formatCode="0;-0;&quot;&quot;"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts>
<fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="${borders.length}">${borders.join('')}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${SKEYS.length}">${SKEYS.map(k => { const [fo, fi, bo, nf, h, v, w] = X[k]; return `<xf numFmtId="${nf}" fontId="${fo}" fillId="${fi}" borderId="${bo}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment${h ? ` horizontal="${h}"` : ''}${v ? ` vertical="${v}"` : ''}${w ? ' wrapText="1"' : ''}/></xf>`; }).join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

  const colName = c => { let s = ''; c++; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
  const ref = (c, r) => colName(c) + r;
  const serial = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 864e5 : null; };

  // Một sheet đang dựng: set(c, r, v, kiểu, công thức), merge, chiều rộng cột, chiều cao dòng, logo
  function Sheet(name) {
    const cells = {}, merges = [], heights = {};
    const s = {
      name, cols: [], merges, image: null, landscape: true, printArea: '', // VD: 'A1:O30'
      set(c, r, v, st = 'def', f) { (cells[r] = cells[r] || {})[c] = { v, st, f }; return s; },
      merge(c1, r1, c2, r2, v, st) { if (v !== undefined) s.set(c1, r1, v, st); for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if ((r !== r1 || c !== c1) && st && !(cells[r] && cells[r][c])) s.set(c, r, '', st); if (c2 > c1 || r2 > r1) merges.push(ref(c1, r1) + ':' + ref(c2, r2)); return s; },
      height(r, h) { heights[r] = h; return s; },
      xml(drawRel) {
        const rows = Object.keys(Object.assign({}, cells, heights)).map(Number).sort((a, b) => a - b);
        const body = rows.map(r => {
          const cs = cells[r] || {};
          const inner = Object.keys(cs).map(Number).sort((a, b) => a - b).map(c => {
            const { v, st, f } = cs[c], si = SKEYS.indexOf(st), a = `r="${ref(c, r)}" s="${si < 0 ? 0 : si}"`;
            if (f) return `<c ${a}><f>${xe(f)}</f>${typeof v === 'number' ? `<v>${v}</v>` : ''}</c>`;
            if (v === '' || v == null) return `<c ${a}/>`;
            if (typeof v === 'number') return `<c ${a}><v>${v}</v></c>`;
            return `<c ${a} t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
          }).join('');
          return `<row r="${r}"${heights[r] ? ` ht="${heights[r]}" customHeight="1"` : ''}>${inner}</row>`;
        }).join('');
        return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" zoomScale="85" zoomScaleNormal="85"/></sheetViews><sheetFormatPr defaultRowHeight="15"/>
${s.cols.length ? `<cols>${s.cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : ''}
<sheetData>${body}</sheetData>${merges.length ? `<mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}
<pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="${s.landscape ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/>${drawRel ? `<drawing r:id="${drawRel}"/>` : ''}</worksheet>`;
      }
    };
    return s;
  }

  const b64bytes = b64 => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  // dataURL ảnh -> { ext, bytes, w, h } (w, h: kích thước hiển thị, pixel)
  function imageFrom(dataUrl, size = 90) {
    const m = /^data:image\/(png|jpe?g);base64,(.+)$/i.exec(dataUrl || ''); if (!m) return null;
    return { ext: m[1].toLowerCase() === 'png' ? 'png' : 'jpeg', bytes: b64bytes(m[2]), w: size, h: size };
  }

  function build(sheets) {
    const files = [], ct = [], wbRels = [];
    let imgN = 0;
    sheets.forEach((s, i) => {
      const n = i + 1; let drawRel = '';
      if (s.image) {
        imgN++; drawRel = 'rId1';
        const im = s.image, EMU = 9525;
        files.push({ name: `xl/media/image${imgN}.${im.ext}`, data: im.bytes });
        files.push({ name: `xl/drawings/drawing${n}.xml`, data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<xdr:oneCellAnchor><xdr:from><xdr:col>${im.col || 0}</xdr:col><xdr:colOff>${(im.dx || 0) * EMU}</xdr:colOff><xdr:row>${im.row || 0}</xdr:row><xdr:rowOff>${(im.dy || 0) * EMU}</xdr:rowOff></xdr:from><xdr:ext cx="${im.w * EMU}" cy="${im.h * EMU}"/>
<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${im.w * EMU}" cy="${im.h * EMU}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>` });
        files.push({ name: `xl/drawings/_rels/drawing${n}.xml.rels`, data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${imgN}.${im.ext}"/></Relationships>` });
        files.push({ name: `xl/worksheets/_rels/sheet${n}.xml.rels`, data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${n}.xml"/></Relationships>` });
        ct.push(`<Override PartName="/xl/drawings/drawing${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
      }
      files.push({ name: `xl/worksheets/sheet${n}.xml`, data: s.xml(drawRel) });
      ct.push(`<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
      wbRels.push(`<Relationship Id="rId${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/>`);
    });
    const k = sheets.length;
    files.unshift(
      { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${ct.join('')}</Types>` },
      { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xe(s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${sheets.some(s => s.printArea) ? `<definedNames>${sheets.map((s, i) => s.printArea ? `<definedName name="_xlnm.Print_Area" localSheetId="${i}">'${xe(s.name.replace(/'/g, "''"))}'!${s.printArea.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2')}</definedName>` : '').join('')}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wbRels.join('')}<Relationship Id="rId${k + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
      { name: 'xl/styles.xml', data: styles() }
    );
    return zip(files);
  }

  global.TMG_XLSX = { Sheet, build, colName, ref, serial, imageFrom };
})(window);
