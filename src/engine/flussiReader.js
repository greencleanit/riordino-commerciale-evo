export function normalizeHeader(h) {
  return String(h || "")
    .trim()
    .toLowerCase()
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ");
}

export function parseItalianNumber(val) {
  if (val === null || val === undefined) return 0;
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;

  let s = String(val)
    .trim()
    .replace(/\u00a0/g, "")
    .replace(/€/g, "")
    .replace(/\s+/g, "");

  if (!s || s === "-" || s.toLowerCase() === "nan") return 0;

  // Se ci sono sia punti che virgole, i punti sono separatori delle migliaia
  if (s.includes(",") && s.includes(".")) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (s.includes(",")) {
    s = s.replace(",", ".");
  }

  const num = Number(s);
  return Number.isFinite(num) ? num : 0;
}

export function parseItalianDate(val) {
  if (!val) return null;
  const s = String(val).trim();
  const match = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (!match) {
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  let year = parseInt(match[3], 10);
  if (year < 100) year += 2000;

  const date = new Date(year, month, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function extractDdMmSuffix(filename) {
  const base = String(filename || "").replace(/\.[^/.]+$/, "");
  const match = base.match(/_(\d{4})(?:$|[^0-9])/);
  return match ? match[1] : null;
}

export function isDeltaFile(filename) {
  return /(?:^|[^a-zA-Z0-9])delta(?:_|[^a-zA-Z0-9]|$)/i.test(String(filename || ""));
}

export function parseCsvTable(rawText, { delimiter = ";", skipRows = 0 } = {}) {
  const cleanText = String(rawText || "").replace(/^\uFEFF/, "");
  const rows = [];
  let currentRow = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    const nextCh = cleanText[i + 1];

    if (inQuotes) {
      if (ch === '"' && nextCh === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        currentRow.push(currentField);
        currentField = "";
      } else if (ch === "\r" && nextCh === "\n") {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = "";
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  const filtered = rows.slice(skipRows).filter((r) =>
    r.some((cell) => String(cell || "").trim() !== "")
  );

  if (filtered.length === 0) {
    return { headers: [], rows: [] };
  }

  const rawHeaders = filtered[0].map((h) => String(h || "").trim());
  const normHeaders = rawHeaders.map(normalizeHeader);

  const records = filtered.slice(1).map((cells, idx) => {
    const obj = { _rowIndex: idx + 1 };
    const byNorm = {};
    for (let c = 0; c < rawHeaders.length; c++) {
      const hName = rawHeaders[c] || `col_${c}`;
      const val = cells[c] !== undefined ? String(cells[c]).trim() : "";
      obj[hName] = val;
      if (normHeaders[c]) {
        byNorm[normHeaders[c]] = val;
      }
    }
    obj._norm = byNorm;
    return obj;
  });

  return { headers: rawHeaders, rows: records };
}

export function getField(record, possibleNames) {
  if (!record) return "";
  for (const name of possibleNames) {
    if (record[name] !== undefined && record[name] !== "") {
      return record[name];
    }
    const norm = normalizeHeader(name);
    if (record._norm && record._norm[norm] !== undefined && record._norm[norm] !== "") {
      return record._norm[norm];
    }
  }
  return "";
}

export function buildDocumentLineKey(row, fallbackIdx = 0) {
  const codDoc = getField(row, ["Cod. documento", "Cod documento", "Codice documento"]);
  const sz = getField(row, ["Sz.", "Sz", "Sezione"]);
  const nrDoc = getField(row, ["Nr.doc.", "Nr. doc.", "Numero documento", "Nr doc"]);
  const tipoCf = getField(row, ["Tipo c/f", "Tipo CF"]);
  const cliFor = getField(row, ["Cli./For.", "Cli/For", "Codice cli/for"]);
  const codArt = getField(row, ["Cod. articolo", "Codice articolo", "Cod articolo"]).toUpperCase();
  const riga = getField(row, ["Riga doc.", "Riga", "Nr. riga"]);

  if (codDoc || nrDoc || codArt || riga) {
    return [codDoc, sz, nrDoc, tipoCf, cliFor, codArt, riga]
      .map((part) => String(part || "").trim())
      .join("|");
  }
  return `ROW_${fallbackIdx}`;
}

export function normalizeDocumentRows(records, sourceFilename = "") {
  const isDelta = isDeltaFile(sourceFilename);
  const ddmm = extractDdMmSuffix(sourceFilename);

  return records.map((rec, idx) => {
    const lineKey = buildDocumentLineKey(rec, idx);
    const codArt = String(
      getField(rec, ["Cod. articolo", "Codice articolo", "Cod articolo"])
    )
      .trim()
      .toUpperCase();
    const tipoCf = String(getField(rec, ["Tipo c/f", "Tipo CF"])).trim();
    const tipoDoc = String(getField(rec, ["Tipo doc.", "Tipo documento"])).trim();
    const cliFor = String(getField(rec, ["Cli./For.", "Cli/For"])).trim();
    const ragioneSociale = String(
      getField(rec, ["Ragione sociale anagrafica", "Ragione sociale"])
    ).trim();
    const dataDocRaw = getField(rec, ["Data doc.", "Data documento"]);
    const parsedDate = parseItalianDate(dataDocRaw);

    const qta = parseItalianNumber(
      getField(rec, ["Qta 1 doc.", "Qta1 doc.", "Quantita", "Quantità"])
    );
    const importoRiga = parseItalianNumber(
      getField(rec, ["Importo riga", "Importo"])
    );
    const margineTotale = parseItalianNumber(
      getField(rec, ["Margine totale importo", "Margine totale"])
    );

    return {
      lineKey,
      codArticolo: codArt,
      tipoCf,
      tipoDoc,
      cliFor,
      ragioneSociale,
      dataDoc: dataDocRaw,
      dataDocIso: parsedDate ? parsedDate.toISOString().slice(0, 10) : "",
      qta,
      importoRiga,
      margineTotale,
      sourceFile: sourceFilename,
      isDelta,
      ddmmSuffix: ddmm,
      raw: rec,
    };
  });
}

export function upsertDocumentRows(existingRows = [], incomingRows = []) {
  const map = new Map();

  for (const r of existingRows) {
    if (r && r.lineKey) {
      map.set(r.lineKey, r);
    }
  }

  let inserted = 0;
  let updated = 0;

  for (const r of incomingRows) {
    if (!r || !r.lineKey) continue;
    if (map.has(r.lineKey)) {
      updated++;
    } else {
      inserted++;
    }
    map.set(r.lineKey, r);
  }

  return {
    rows: Array.from(map.values()),
    inserted,
    updated,
    total: map.size,
  };
}
