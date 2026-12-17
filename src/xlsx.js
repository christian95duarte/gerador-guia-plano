/* =====================================================================
   XLSX sem bibliotecas externas
   - zipStore(): .zip sem compressão (o Excel abre normalmente)
   - Planilha(): monta células, mesclagens, bordas, alturas e logo
   - gerarXlsx(): junta as abas num arquivo .xlsx
   ===================================================================== */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function zipStore(files, mime) {
  const enc = new TextEncoder();
  const chunks = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = typeof f.data === "string" ? enc.encode(f.data) : f.data;
    const crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
    lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    chunks.push(new Uint8Array(lh.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, 0, true);
    ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true);
    ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((s, a) => s + a.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)], { type: mime });
}

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
  // remove caracteres de controle que o Excel não aceita
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
const COLS = "ABCDEFGHIJ";
const colIdx = (c) => COLS.indexOf(c);
function parseRef(ref) { const m = /^([A-Z])(\d+)$/.exec(ref); return { c: colIdx(m[1]), r: +m[2] }; }
function parseRng(rng) { const [a, b] = rng.split(":"); const A = parseRef(a), B = parseRef(b || a); return { c1: A.c, r1: A.r, c2: B.c, r2: B.r }; }

/* Uma aba. Estilo de célula: {f:'bk'|'ar', sz, b, i, color, fill, al, bd:{l,r,t,b}} */
class Planilha {
  constructor(nome, cor) {
    this.nome = nome; this.cor = cor;
    this.cells = {}; this.merges = []; this.heights = {}; this.last = 1;
  }
  cell(ref) { return (this.cells[ref] ||= { v: null, s: {} }); }
  put(rng, v, s = {}) {
    const R = parseRng(rng);
    const first = COLS[R.c1] + R.r1;
    const c = this.cell(first); c.v = v; Object.assign(c.s, s);
    for (let r = R.r1; r <= R.r2; r++) for (let k = R.c1; k <= R.c2; k++) {
      const x = this.cell(COLS[k] + r);
      if (s.fill) x.s.fill = s.fill;
    }
    if (R.r1 !== R.r2 || R.c1 !== R.c2) this.merges.push(rng);
    this.last = Math.max(this.last, R.r2);
  }
  box(rng, outer = "medium", inner = "hair") {
    const R = parseRng(rng);
    for (let r = R.r1; r <= R.r2; r++) for (let k = R.c1; k <= R.c2; k++) {
      const x = this.cell(COLS[k] + r);
      x.s.bd = { l: k === R.c1 ? outer : inner, r: k === R.c2 ? outer : inner, t: r === R.r1 ? outer : inner, b: r === R.r2 ? outer : inner };
    }
  }
  h(r, pt) { this.heights[r] = pt; }
}

function gerarXlsx(abas, logoBytes, opcoes = {}) {
  const fonts = [], fills = [], borders = [], xfs = [];
  const idx = (arr, key) => { let i = arr.indexOf(key); if (i < 0) { arr.push(key); i = arr.length - 1; } return i; };
  idx(fonts, "ar|11|||000000");
  idx(fills, "none"); idx(fills, "gray125");
  idx(borders, "||||");
  idx(xfs, "0|0|0|");
  const FILL = { hdr: "FFDEEAF6", yel: "FFFFFF00", in: "FFE2EFDA" };
  function xfOf(s) {
    const f = idx(fonts, [s.f || "ar", s.sz || 10, s.b ? 1 : "", s.i ? 1 : "", s.color || "000000"].join("|"));
    const fi = s.fill ? idx(fills, FILL[s.fill] || s.fill) : 0;
    const bd = s.bd ? idx(borders, [s.bd.l, s.bd.r, s.bd.t, s.bd.b].join("|")) : 0;
    return idx(xfs, [f, fi, bd, s.al || ""].join("|"));
  }
  const AL = {
    c: '<alignment horizontal="center" vertical="center" wrapText="1"/>',
    l: '<alignment horizontal="left" vertical="center" wrapText="1"/>',
    tl: '<alignment horizontal="left" vertical="top" wrapText="1"/>',
    j: '<alignment horizontal="justify" vertical="center" wrapText="1"/>'
  };
  const LARG = opcoes.larguras || { A: 47.86, B: 2, C: 62.29, D: 1.71, E: 16.57 };
  const files = [];
  const sheetsXml = abas.map((ws, n) => {
    const rows = {};
    for (const ref in ws.cells) { const { r } = parseRef(ref); (rows[r] ||= []).push(ref); }
    const rowNums = Object.keys(rows).map(Number).sort((a, b) => a - b);
    let sd = "";
    for (const r of rowNums) {
      const ht = ws.heights[r];
      sd += `<row r="${r}"${ht ? ` ht="${ht}" customHeight="1"` : ""}>`;
      for (const ref of rows[r].sort((a, b) => colIdx(a[0]) - colIdx(b[0]))) {
        const c = ws.cells[ref];
        const s = xfOf(c.s);
        if (c.v === null || c.v === undefined || c.v === "") sd += `<c r="${ref}" s="${s}"/>`;
        else if (typeof c.v === "number") sd += `<c r="${ref}" s="${s}"><v>${c.v}</v></c>`;
        else sd += `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(c.v)}</t></is></c>`;
      }
      sd += "</row>";
    }
    const cols = Object.entries(LARG).map(([c, w]) => { const i = colIdx(c) + 1; return `<col min="${i}" max="${i}" width="${w}" customWidth="1"/>`; }).join("");
    const merges = ws.merges.length ? `<mergeCells count="${ws.merges.length}">${ws.merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : "";
    files.push({
      name: `xl/worksheets/sheet${n + 1}.xml`,
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr>${ws.cor ? `<tabColor rgb="FF${ws.cor}"/>` : ""}<pageSetUpPr fitToPage="1"/></sheetPr>
<dimension ref="A1:E${ws.last}"/>
<sheetViews><sheetView showGridLines="0" ${n === 0 ? 'tabSelected="1" ' : ""}zoomScale="90" zoomScaleNormal="90" workbookViewId="0"/></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${cols}</cols>
<sheetData>${sd}</sheetData>
${merges}
<printOptions horizontalCentered="1"/>
<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
${logoBytes ? '<drawing r:id="rId1"/>' : ""}
</worksheet>`
    });
    if (logoBytes) {
      files.push({
        name: `xl/worksheets/_rels/sheet${n + 1}.xml.rels`,
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${n + 1}.xml"/></Relationships>`
      });
      const L = opcoes.logo || { colOff: 1276350, rowOff: 95250, cx: 5495925, cy: 752475 };
      files.push({
        name: `xl/drawings/drawing${n + 1}.xml`,
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${L.colOff}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${L.rowOff}</xdr:rowOff></xdr:from><xdr:ext cx="${L.cx}" cy="${L.cy}"/>
<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${n + 2}" name="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>
<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${L.cx}" cy="${L.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>
</xdr:wsDr>`
      });
      files.push({
        name: `xl/drawings/_rels/drawing${n + 1}.xml.rels`,
        data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/logo.${logoBytes.ext}"/></Relationships>`
      });
    }
    return ws;
  });

  const fontXml = fonts.map((k) => {
    const [f, sz, b, i, color] = k.split("|");
    const name = f === "bk" ? "Bookman Old Style" : "Arial";
    return `<font>${b ? "<b/>" : ""}${i ? "<i/>" : ""}<sz val="${sz}"/><color rgb="FF${color}"/><name val="${name}"/></font>`;
  }).join("");
  const fillXml = fills.map((k) => k === "none" || k === "gray125" ? `<fill><patternFill patternType="${k}"/></fill>`
    : `<fill><patternFill patternType="solid"><fgColor rgb="${k}"/><bgColor indexed="64"/></patternFill></fill>`).join("");
  const side = (tag, st) => st ? `<${tag} style="${st}"><color auto="1"/></${tag}>` : `<${tag}/>`;
  const borderXml = borders.map((k) => { const [l, r, t, b] = k.split("|"); return `<border>${side("left", l)}${side("right", r)}${side("top", t)}${side("bottom", b)}<diagonal/></border>`; }).join("");
  const xfXml = xfs.map((k) => {
    const [f, fi, bd, al] = k.split("|");
    return `<xf numFmtId="0" fontId="${f}" fillId="${fi}" borderId="${bd}" xfId="0"${+f ? ' applyFont="1"' : ""}${+fi ? ' applyFill="1"' : ""}${+bd ? ' applyBorder="1"' : ""}${al ? ` applyAlignment="1">${AL[al]}</xf>` : "/>"}`;
  }).join("");
  files.push({
    name: "xl/styles.xml",
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="${fonts.length}">${fontXml}</fonts>
<fills count="${fills.length}">${fillXml}</fills>
<borders count="${borders.length}">${borderXml}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${xfs.length}">${xfXml}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`
  });
  const sheetNames = abas.map((w) => w.nome.slice(0, 31));
  files.push({
    name: "xl/workbook.xml",
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<bookViews><workbookView activeTab="0"/></bookViews>
<sheets>${sheetNames.map((nm, i) => `<sheet name="${esc(nm)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>
<definedNames>${abas.map((w, i) => `<definedName name="_xlnm.Print_Area" localSheetId="${i}">'${esc(sheetNames[i]).replace(/'/g, "''")}'!$A$1:$E$${w.last}</definedName>`).join("")}</definedNames>
</workbook>`
  });
  files.push({
    name: "xl/_rels/workbook.xml.rels",
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${abas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`
  });
  if (logoBytes) files.push({ name: `xl/media/logo.${logoBytes.ext}`, data: logoBytes.bytes });
  files.push({
    name: "_rels/.rels",
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`
  });
  files.push({
    name: "[Content_Types].xml",
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      (logoBytes ? `<Override PartName="/xl/drawings/drawing${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>` : "")).join("")}
</Types>`
  });
  // [Content_Types].xml primeiro, como o Excel prefere
  files.unshift(files.pop());
  return zipStore(files, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}

if (typeof module !== "undefined") module.exports = { Planilha, gerarXlsx };
