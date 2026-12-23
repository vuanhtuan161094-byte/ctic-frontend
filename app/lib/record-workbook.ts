import { strToU8, zipSync } from "fflate";

type Cell = string | number | null | undefined;
const escapeXml = (text: string) => text.replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "")
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const relation = (type: string, target: string) => strToU8(
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${type}" Target="${target}"/></Relationships>`,
);

// Export only caller-selected fields. Inline strings keep untrusted input out of Excel formulas.
export function recordWorkbook(headers: string[], rows: Cell[][]) {
  if (!headers.length || headers.length > 26 || rows.length > 1048575) throw new RangeError("Worksheet size");
  const body = [headers, ...rows].map((values, index) => {
    if (values.length !== headers.length) throw new RangeError("Column count");
    const cells = values.map((value, col) => {
      const ref = String.fromCharCode(65 + col) + (index + 1);
      if (typeof value === "number" && Number.isFinite(value)) return `<c r="${ref}"><v>${value}</v></c>`;
      const text = String(value ?? "");
      if (text.length > 32767) throw new RangeError("Cell size");
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`;
    }).join("");
    return `<row r="${index + 1}">${cells}</row>`;
  }).join("");
  const end = String.fromCharCode(64 + headers.length) + (rows.length + 1);
  return zipSync({
    "[Content_Types].xml": strToU8(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
      <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`),
    "_rels/.rels": relation("officeDocument", "xl/workbook.xml"),
    "xl/workbook.xml": strToU8(`<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="CTIC" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": relation("worksheet", "worksheets/sheet1.xml"),
    "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
      <cols><col min="1" max="${headers.length}" width="29" customWidth="1"/></cols><sheetData>${body}</sheetData><autoFilter ref="A1:${end}"/></worksheet>`),
  });
}

export function saveRecords(filename: string, headers: string[], rows: Cell[][]) {
  const bytes = new Uint8Array(recordWorkbook(headers, rows));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  a.download = filename + ".xlsx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

// Personal reference only. No controlled templates, approval or issuance metadata.
export function saveWord(lines: string[]) {
  const content = lines.map((line, index) => `<w:p><w:r><w:rPr>${index < 3 ? '<w:b/>' : ''}</w:rPr><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`).join("");
  const data = zipSync({
    "[Content_Types].xml": strToU8(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`),
    "_rels/.rels": relation("officeDocument", "word/document.xml"),
    "word/document.xml": strToU8(`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${content}</w:body></w:document>`),
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([new Uint8Array(data)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
  a.download = "CTIC-application.docx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function printCopy(lines: string[]) {
  const view = window.open("about:blank", "_blank");
  if (!view) return false;
  view.opener = null;
  const doc = view.document;
  doc.title = "CTIC · " + lines[1];
  doc.documentElement.lang = document.documentElement.lang;
  doc.body.style.cssText = "font: 11pt/1.4 sans-serif; color:#153557; overflow-wrap:anywhere; white-space:pre-wrap";
  lines.forEach((line, index) => {
    const row = doc.createElement(index < 3 ? "h3" : "p");
    row.style.cssText = "margin: 0 0 6pt; break-inside: avoid";
    row.textContent = line;
    doc.body.append(row);
  });
  view.print();
  return true;
}
