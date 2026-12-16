import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { parseStatementSpreadsheet } from "./parse";
import { ExcelReadError, excelSerialToISO } from "./xlsx";

/** Minimal ZIP builder (method 8 = DEFLATE) so tests exercise real compressed .xlsx bytes. */
function buildZip(files: Record<string, string>, compress = true): ArrayBuffer {
  const localParts: Buffer[] = [];
  const cdParts: Buffer[] = [];
  let offset = 0;

  for (const [name, content] of Object.entries(files)) {
    const nameBuf = Buffer.from(name, "utf8");
    const raw = Buffer.from(content, "utf8");
    const data = compress ? deflateRawSync(raw) : raw;
    const method = compress ? 8 : 0;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt32LE(data.length, 18);
    lfh.writeUInt32LE(raw.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);

    localParts.push(lfh, nameBuf, data);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt32LE(data.length, 20);
    cd.writeUInt32LE(raw.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(offset, 42);

    cdParts.push(cd, nameBuf);
    offset += lfh.length + nameBuf.length + data.length;
  }

  const cdSize = cdParts.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(files).length, 8);
  eocd.writeUInt16LE(Object.keys(files).length, 10);
  eocd.writeUInt32LE(cdSize, 12);
  eocd.writeUInt32LE(offset, 16);

  const full = Buffer.concat([...localParts, ...cdParts, eocd]);
  return full.buffer.slice(full.byteOffset, full.byteOffset + full.byteLength);
}

describe("excelSerialToISO", () => {
  it("converts 2026 Excel serial dates accurately", () => {
    expect(excelSerialToISO(46023)).toBe("2026-01-01");
    expect(excelSerialToISO(46095.5)).toBe("2026-03-14");
  });
});

describe("parseStatementSpreadsheet", () => {
  it("reads a DEFLATE-compressed Kuda-style .xlsx with sharedStrings, sparse cells, and serial dates", async () => {
    const sharedStrings = [
      "KUDA STATEMENT",
      "Date/Time",
      "Money In",
      "Money Out",
      "To / From",
      "Description",
      "PAYONEER",
      "Upwork payout",
      "MTN Nigeria",
      "Airtime",
      "ADEBAYO FOLAKE",
      "upkeep & food",
    ];
    const sstXml = `<sst>${sharedStrings
      .map((s) => `<si><t>${s.replace(/&/g, "&amp;")}</t></si>`)
      .join("")}</sst>`;
    const stylesXml = `<styleSheet><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>`;
    const workbookXml = `<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Statement" sheetId="1" r:id="rId1"/></sheets></workbook>`;
    const relsXml = `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`;
    // Notice sparse cells: row 3 omits C3 (Money Out), row 4 omits B4 (Money In).
    const sheetXml = `<worksheet><sheetData>
      <row r="1"><c r="A1" t="s"><v>0</v></c></row>
      <row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2" t="s"><v>2</v></c><c r="C2" t="s"><v>3</v></c><c r="D2" t="s"><v>4</v></c><c r="E2" t="s"><v>5</v></c></row>
      <row r="3"><c r="A3" s="1"><v>46036</v></c><c r="B3"><v>780000</v></c><c r="D3" t="s"><v>6</v></c><c r="E3" t="s"><v>7</v></c></row>
      <row r="4"><c r="A4" s="1"><v>46037</v></c><c r="C4"><v>5000</v></c><c r="D4" t="s"><v>8</v></c><c r="E4" t="s"><v>9</v></c></row>
      <row r="5"><c r="A5" s="1"><v>46040</v></c><c r="B5"><v>35000</v></c><c r="D5" t="s"><v>10</v></c><c r="E5" t="s"><v>11</v></c></row>
    </sheetData></worksheet>`;

    const buf = buildZip({
      "xl/workbook.xml": workbookXml,
      "xl/_rels/workbook.xml.rels": relsXml,
      "xl/sharedStrings.xml": sstXml,
      "xl/styles.xml": stylesXml,
      "xl/worksheets/sheet1.xml": sheetXml,
    });

    const parsed = await parseStatementSpreadsheet(buf);
    expect(parsed.txns).toHaveLength(2);
    expect(parsed.skippedDebits).toBe(1);
    expect(parsed.txns[0]).toMatchObject({
      date: "2026-01-14",
      narration: "PAYONEER — Upwork payout",
      amount: 780_000,
    });
    expect(parsed.txns[1]).toMatchObject({
      date: "2026-01-18",
      narration: "ADEBAYO FOLAKE — upkeep & food",
      amount: 35_000,
    });
  });

  it("reads a Moniepoint-style .xlsx with Amount (₦), Type, inlineStr, and custom date format", async () => {
    const stylesXml = `<styleSheet>
      <numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>
      <cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="164"/></cellXfs>
    </styleSheet>`;
    const sheetXml = `<worksheet><sheetData>
      <row r="1">
        <c r="A1" t="inlineStr"><is><t>Transaction Date</t></is></c>
        <c r="B1" t="inlineStr"><is><t>Narration</t></is></c>
        <c r="C1" t="inlineStr"><is><t>Amount (₦)</t></is></c>
        <c r="D1" t="inlineStr"><is><t>Type</t></is></c>
      </row>
      <row r="2">
        <c r="A2" s="1"><v>46095</v></c>
        <c r="B2" t="inlineStr"><is><t>TRF FROM KWARA HUB LTD INV-04</t></is></c>
        <c r="C2"><v>240000</v></c>
        <c r="D2" t="inlineStr"><is><t>CREDIT</t></is></c>
      </row>
      <row r="3">
        <c r="A3" s="1"><v>46096</v></c>
        <c r="B3" t="inlineStr"><is><t>POS FUEL</t></is></c>
        <c r="C3"><v>18000</v></c>
        <c r="D3" t="inlineStr"><is><t>DEBIT</t></is></c>
      </row>
    </sheetData></worksheet>`;

    const buf = buildZip({ "xl/styles.xml": stylesXml, "xl/worksheets/sheet1.xml": sheetXml });
    const parsed = await parseStatementSpreadsheet(buf);
    expect(parsed.txns).toHaveLength(1);
    expect(parsed.txns[0]).toMatchObject({
      date: "2026-03-14",
      narration: "TRF FROM KWARA HUB LTD INV-04",
      amount: 240_000,
    });
    expect(parsed.skippedDebits).toBe(1);
  });

  it("reads HTML-table .xls exports from internet banking portals", async () => {
    const html = `<html><body><table>
      <tr><th>Trans. Date</th><th>Remarks</th><th>Debit</th><th>Credit</th></tr>
      <tr><td>10-Feb-2026</td><td>GREY USD CONVERSION</td><td></td><td>950,000.00</td></tr>
      <tr><td>11-Feb-2026</td><td>DATA BUNDLE</td><td>10,000.00</td><td></td></tr>
    </table></body></html>`;
    const buf = new TextEncoder().encode(html).buffer;
    const parsed = await parseStatementSpreadsheet(buf);
    expect(parsed.txns).toHaveLength(1);
    expect(parsed.txns[0]).toMatchObject({ date: "2026-02-10", narration: "GREY USD CONVERSION", amount: 950_000 });
  });

  it("explains clearly when given a PDF or legacy binary .xls", async () => {
    const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]).buffer;
    await expect(parseStatementSpreadsheet(pdf)).rejects.toMatchObject({
      name: "Error",
      code: "pdf",
    } satisfies Partial<ExcelReadError>);

    const oldXls = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]).buffer;
    await expect(parseStatementSpreadsheet(oldXls)).rejects.toMatchObject({
      code: "legacy_xls",
    } satisfies Partial<ExcelReadError>);
  });
});
