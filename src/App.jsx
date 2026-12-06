import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  Upload,
  FileSpreadsheet,
  RefreshCw,
  TrendingUp,
  Package,
  Truck,
  Download,
  Search,
  Database,
  AlertTriangle,
  Trash2,
} from "lucide-react";

const STORAGE_KEY = "riordino_commerciale_evo_snapshot_v4";
const EXCLUDED_PREFIXES = ["COM", "ADE", "AMA", "CON"];

function parseItalianNumber(val) {
  if (val === null || val === undefined) return 0;
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  const cleaned = String(val)
    .trim()
    .replace(/\s+/g, "")
    .replace(/\./g, "")
    .replace(",", ".");
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function splitCsvLine(line, delimiter = ";") {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsvTable(text, options = {}) {
  const { delimiter = ";", skipRows = 0 } = options;
  const rawLines = String(text || "")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);

  const sliced = rawLines.slice(skipRows).filter((l) => l.trim().length > 0);
  if (sliced.length < 2) return [];

  const headers = splitCsvLine(sliced[0], delimiter).map((h) =>
    h.replace(/^"|"$/g, "").trim()
  );
  const rows = [];

  for (let i = 1; i < sliced.length; i += 1) {
    const cols = splitCsvLine(sliced[i], delimiter).map((c) =>
      c.replace(/^"|"$/g, "").trim()
    );
    const hasContent = cols.some((c) => c !== "");
    if (!hasContent) continue;

    const record = {};
    headers.forEach((h, idx) => {
      const key = h || `col_${idx}`;
      if (Object.prototype.hasOwnProperty.call(record, key)) {
        record[`${key}_${idx}`] = cols[idx] ?? "";
      } else {
        record[key] = cols[idx] ?? "";
      }
    });
    rows.push(record);
  }

  return rows;
}

function parseItDate(dateStr = "") {
  const s = String(dateStr).trim();
  const match = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const dd = parseInt(match[1], 10);
  const mm = parseInt(match[2], 10) - 1;
  const yyyy = parseInt(match[3], 10);
  const dt = new Date(yyyy, mm, dd);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function extractDDMMFromFilename(filename = "") {
  const match = String(filename).match(/(?:^|[^0-9])(\d{4})(?:\.[^.]+)?$/);
  if (!match) return null;
  const raw = match[1];
  const dd = raw.slice(0, 2);
  const mm = raw.slice(2, 4);
  const dayNum = parseInt(dd, 10);
  const monthNum = parseInt(mm, 10);
  if (dayNum >= 1 && dayNum <= 31 && monthNum >= 1 && monthNum <= 12) {
    return `${dd}/${mm}/2026`;
  }
  return null;
}

function computeNetCost(listino, discounts = [0, 0, 0, 0]) {
  const base = Number(listino) || 0;
  return (discounts || [0, 0, 0, 0]).reduce((acc, disc) => {
    const pct = Math.min(Math.max(Number(disc) || 0, 0), 99);
    return acc * (1 - pct / 100);
  }, base);
}

function classifyArticleRotation(giorniCopertura) {
  if (
    giorniCopertura === null ||
    giorniCopertura === undefined ||
    !Number.isFinite(Number(giorniCopertura))
  ) {
    return { label: "N/D", code: "ND", range: "Senza consumo" };
  }
  const d = Number(giorniCopertura);
  if (d <= 30) return { label: "Veloci", code: "VELOCI", range: "≤ 30 gg" };
  if (d <= 60) return { label: "Lenti", code: "LENTI", range: "31–60 gg" };
  return { label: "Fermi", code: "FERMI", range: "> 60 gg" };
}

function formatEur(val) {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2,
  }).format(Number(val) || 0);
}

function escapeCsvCell(val) {
  const str = String(val ?? "");
  return `"${str.replace(/"/g, '""')}"`;
}

function buildDocKey(r) {
  return [
    String(r["Cod. documento"] || "").trim(),
    String(r["Sz."] || "").trim(),
    String(r["Nr.doc."] || "").trim(),
    String(r["Data doc."] || "").trim(),
  ].join("|");
}

function buildLineKey(r) {
  const docKey = buildDocKey(r);
  const riga = String(r["Riga doc."] || "").trim();
  const codArt = String(r["Cod. articolo"] || "").trim().toUpperCase();
  return `${docKey}|${riga}|${codArt}`;
}

function upsertDocumentRows(prevRows, csvRows, fileName, deltaTag) {
  const map = new Map();
  prevRows.forEach((row) => map.set(row.lineKey, row));

  let inserted = 0;
  let updated = 0;

  csvRows.forEach((r) => {
    const lineKey = buildLineKey(r);
    if (!lineKey || lineKey === "|||") return;

    const parsedDateObj = parseItDate(r["Data doc."]);

    const normalizedRow = {
      lineKey,
      docKey: buildDocKey(r),
      dataDoc: String(r["Data doc."] || "").trim(),
      parsedDate: parsedDateObj ? parsedDateObj.getTime() : null,
      tipoDoc: String(r["Tipo doc."] || "").trim(),
      tipoCf: String(r["Tipo c/f"] || "").trim(),
      codCf: String(r["Cli./For."] || "").trim(),
      ragioneSocialeCf: String(r["Ragione sociale anagrafica"] || "").trim(),
      causale: String(r["Causale di magazzino"] || "").trim(),
      codArticolo: String(r["Cod. articolo"] || "").trim(),
      descrizioneArticolo: String(r["Descrizione articolo"] || "").trim(),
      qta: parseItalianNumber(r["Qta 1 doc."]),
      importoRiga: parseItalianNumber(r["Importo riga"]),
      prezzoNetto1: parseItalianNumber(r["Prezzo netto 1"]),
      costoUnitario: parseItalianNumber(r["Costo unitario riga qta1"]),
      margineTotale: parseItalianNumber(r["Margine totale importo"]),
      sourceFile: fileName,
      deltaTag: deltaTag || "MENSILE/STORICO",
      updatedAt: new Date().toISOString(),
    };

    if (map.has(lineKey)) {
      updated += 1;
    } else {
      inserted += 1;
    }
    map.set(lineKey, normalizedRow);
  });

  return {
    nextRows: Array.from(map.values()),
    inserted,
    updated,
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState("riordino");
  const [items, setItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [documentRows, setDocumentRows] = useState([]);

  const [lastImportLog, setLastImportLog] = useState({
    listino: null,
    fornitori: null,
    documenti: null,
    sottoscorta: null,
  });

  const [uploadModeOverride, setUploadModeOverride] = useState("auto");
  const [manualDDMM, setManualDDMM] = useState("2611");
  const [statusMessage, setStatusMessage] = useState(
    "Nessun dato precaricato. Importa i file CSV di Listino, Conversione Fornitori (3 lettere), Documenti e Sottoscorta."
  );

  // Controlli pannellino riordino e lista completa
  const [searchQuery, setSearchQuery] = useState("");
  const [rotationFilter, setRotationFilter] = useState("ALL");
  const [onlyToReorder, setOnlyToReorder] = useState(false);
  const [excludeAnomalies, setExcludeAnomalies] = useState(false);
  const [onlyAnomalies, setOnlyAnomalies] = useState(false);
  const [pageSize, setPageSize] = useState("ALL");

  const activeImportTypeRef = useRef("listino");
  const fileInputRef = useRef(null);
  const snapshotInputRef = useRef(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.items)) setItems(parsed.items);
        if (Array.isArray(parsed.suppliers)) setSuppliers(parsed.suppliers);
        if (Array.isArray(parsed.documentRows)) setDocumentRows(parsed.documentRows);
        if (parsed.lastImportLog) setLastImportLog(parsed.lastImportLog);
      }
    } catch {
      // Ignora eventuali snapshot corrotti in localStorage
    }
  }, []);

  const persistSnapshot = (nextItems, nextSuppliers, nextDocRows, nextLog) => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          items: nextItems,
          suppliers: nextSuppliers,
          documentRows: nextDocRows,
          lastImportLog: nextLog,
          savedAt: new Date().toISOString(),
        })
      );
    } catch {
      // Ignora errori di quota localStorage
    }
  };

  const triggerImportForType = (importType) => {
    activeImportTypeRef.current = importType;
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  // 1. IMPORT LISTINO (Estratto_Listino.csv)
  const importListinoText = (csvText, fileName) => {
    const rows = parseCsvTable(csvText, { delimiter: ";", skipRows: 0 });
    const nextItemsMap = new Map();

    items.forEach((it) => {
      nextItemsMap.set(it.codArticolo, { ...it });
    });

    let importedCount = 0;
    let skippedEmptyCode = 0;

    rows.forEach((r) => {
      const codArticolo = String(r["Codice articolo"] || "").trim();
      if (!codArticolo) {
        skippedEmptyCode += 1;
        return;
      }

      const existing = nextItemsMap.get(codArticolo) || {
        codArticolo,
        descrizione: "",
        statoArticolo: "",
        um: "",
        codFamiglia: "",
        descrizioneFamiglia: "",
        codSottofamiglia: "",
        codFornitore: "",
        giacenza: 0,
        scortaMinima: 0,
        ordinato: 0,
        impegnato: 0,
        disponibilita: 0,
        fabbisognoFile: 0,
        criterioFabbisogno: "",
        prezzoListinoAcquisto: 0,
        sconti: [0, 0, 0, 0],
      };

      const sconti = [
        parseItalianNumber(r["Sconto 1 percentuale"]),
        parseItalianNumber(r["Sconto 2 percentuale"]),
        parseItalianNumber(r["Sconto 3 percentuale"]),
        parseItalianNumber(r["Sconto 4 percentuale"]),
      ];

      nextItemsMap.set(codArticolo, {
        ...existing,
        codArticolo,
        descrizione: String(r["Descrizione"] || existing.descrizione || "").trim(),
        statoArticolo: String(
          r["Stato articolo"] || existing.statoArticolo || ""
        ).trim(),
        um: String(r["UM"] || existing.um || "").trim(),
        codFamiglia: String(
          r["Codice famiglia"] || existing.codFamiglia || ""
        ).trim(),
        descrizioneFamiglia: String(
          r["Descrizione famiglia"] || existing.descrizioneFamiglia || ""
        ).trim(),
        codSottofamiglia: String(
          r["Codice sottofamiglia"] || existing.codSottofamiglia || ""
        ).trim(),
        prezzoListinoAcquisto: parseItalianNumber(r["Prezzo lordo"]),
        sconti,
      });

      importedCount += 1;
    });

    const nextItems = Array.from(nextItemsMap.values());
    const stamp = new Date().toLocaleString("it-IT");
    const nextLog = {
      ...lastImportLog,
      listino: `${fileName} (${importedCount} articoli, ${skippedEmptyCode} senza codice — ${stamp})`,
    };

    setItems(nextItems);
    setLastImportLog(nextLog);
    persistSnapshot(nextItems, suppliers, documentRows, nextLog);
    setStatusMessage(
      `Importato Listino da ${fileName}: ${importedCount} articoli aggiornati.`
    );
  };

  // 2. IMPORT CONVERSIONE FORNITORI DA 3 LETTERE (Elenco_Fornitori.csv con skiprows=3)
  const importFornitoriText = (csvText, fileName) => {
    const rows = parseCsvTable(csvText, { delimiter: ";", skipRows: 3 });
    const byKeyMap = new Map();
    const duplicatePrefixes = new Set();

    rows.forEach((r) => {
      const prefisso = String(r["Prefisso (3 lett.)"] || "")
        .trim()
        .toUpperCase();
      const cod = String(r["Cod."] || "").trim();
      const codAnag = String(r["Cod. Anag."] || "").trim();
      const ragioneSociale = String(r["Ragione Sociale"] || "").trim();
      const statoPrefisso = String(r["Stato Prefisso"] || "").trim();

      if (!prefisso && !ragioneSociale) return;
      if (statoPrefisso.toUpperCase().includes("DUPLICATO") && prefisso) {
        duplicatePrefixes.add(prefisso);
      }

      const key = codAnag || cod || `${prefisso}_${ragioneSociale}`;
      const current = byKeyMap.get(key) || {
        codFornitore: codAnag || cod || prefisso,
        codBreve: cod,
        codAnag,
        ragioneSociale,
        citta: String(r["Città"] || "").trim(),
        prov: String(r["Prov."] || "").trim(),
        email: String(r["E-mail"] || "").trim(),
        prefissiArticolo: [],
        leadTimeGiorni: parseItalianNumber(r["Lead Time Default (gg)"]) || 15,
        sogliaDifferitoGiorni:
          parseItalianNumber(r["Soglia Differito (gg)"]) || 35,
        statoPrefisso,
      };

      if (prefisso && !current.prefissiArticolo.includes(prefisso)) {
        current.prefissiArticolo.push(prefisso);
      }
      byKeyMap.set(key, current);
    });

    const nextSuppliers = Array.from(byKeyMap.values());
    const stamp = new Date().toLocaleString("it-IT");
    const nextLog = {
      ...lastImportLog,
      fornitori: `${fileName} (${nextSuppliers.length} fornitori, ${duplicatePrefixes.size} prefissi duplicati — ${stamp})`,
    };

    setSuppliers(nextSuppliers);
    setLastImportLog(nextLog);
    persistSnapshot(items, nextSuppliers, documentRows, nextLog);
    setStatusMessage(
      `Importata Conversione Fornitori da ${fileName}: ${nextSuppliers.length} fornitori caricati.`
    );
  };

  // 3. IMPORT DOCUMENTI ACQUISTO / VENDITA (Mesi multipli + Delta giornalieri con upsert su lineKey)
  const importDocumentiText = (csvText, fileName) => {
    const rows = parseCsvTable(csvText, { delimiter: ";", skipRows: 0 });
    const detectedDate = extractDDMMFromFilename(fileName);
    const isDelta =
      uploadModeOverride === "delta" ||
      (uploadModeOverride === "auto" && Boolean(detectedDate));
    const deltaTag = isDelta
      ? `DELTA_${detectedDate || manualDDMM || "ND"}`
      : "MENSILE/STORICO";

    const { nextRows, inserted, updated } = upsertDocumentRows(
      documentRows,
      rows,
      fileName,
      deltaTag
    );

    const stamp = new Date().toLocaleString("it-IT");
    const nextLog = {
      ...lastImportLog,
      documenti: `${fileName} [${deltaTag}: +${inserted} inserite, ~${updated} aggiornate — ${stamp}]`,
    };

    setDocumentRows(nextRows);
    setLastImportLog(nextLog);
    persistSnapshot(items, suppliers, nextRows, nextLog);
    setStatusMessage(
      `Documenti aggiornati da ${fileName} (${deltaTag}): ${inserted} righe inserite, ${updated} righe sovrascritte/aggiornate. Analisi ricalcolate.`
    );
  };

  // 4. IMPORT SOTTOSCORTA (SOTTOSCORTA.csv)
  const importSottoscortaText = (csvText, fileName) => {
    const rows = parseCsvTable(csvText, { delimiter: ";", skipRows: 0 });
    const nextItemsMap = new Map();
    items.forEach((it) => nextItemsMap.set(it.codArticolo, { ...it }));

    let updatedCount = 0;

    rows.forEach((r) => {
      const codArticolo = String(r["Codice articolo"] || "").trim();
      if (!codArticolo) return;

      const existing = nextItemsMap.get(codArticolo) || {
        codArticolo,
        descrizione: "",
        statoArticolo: "",
        um: "",
        codFamiglia: "",
        descrizioneFamiglia: "",
        codSottofamiglia: "",
        codFornitore: "",
        giacenza: 0,
        scortaMinima: 0,
        ordinato: 0,
        impegnato: 0,
        disponibilita: 0,
        fabbisognoFile: 0,
        criterioFabbisogno: "",
        prezzoListinoAcquisto: 0,
        sconti: [0, 0, 0, 0],
      };

      nextItemsMap.set(codArticolo, {
        ...existing,
        descrizione:
          existing.descrizione ||
          String(r["Descrizione articolo"] || "").trim(),
        um: existing.um || String(r["UM"] || "").trim(),
        codFornitore:
          existing.codFornitore || String(r["Cod. forn."] || "").trim(),
        giacenza: parseItalianNumber(r["Giacenza attuale"]),
        ordinato: parseItalianNumber(r["Ordinato"]),
        impegnato: parseItalianNumber(r["Impegnato"]),
        disponibilita: parseItalianNumber(r["Disponib."]),
        scortaMinima: parseItalianNumber(r["Liv. riord."]),
        fabbisognoFile: parseItalianNumber(r["Fabbisogno"]),
        criterioFabbisogno: String(r["Criterio fabbisogno"] || "").trim(),
      });

      updatedCount += 1;
    });

    const nextItems = Array.from(nextItemsMap.values());
    const stamp = new Date().toLocaleString("it-IT");
    const nextLog = {
      ...lastImportLog,
      sottoscorta: `${fileName} (${updatedCount} articoli — ${stamp})`,
    };

    setItems(nextItems);
    setLastImportLog(nextLog);
    persistSnapshot(nextItems, suppliers, documentRows, nextLog);
    setStatusMessage(
      `Importato Sottoscorta da ${fileName}: ${updatedCount} articoli aggiornati.`
    );
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const importType = activeImportTypeRef.current;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result || "");
      if (importType === "listino") importListinoText(content, file.name);
      else if (importType === "fornitori") importFornitoriText(content, file.name);
      else if (importType === "documenti") importDocumentiText(content, file.name);
      else if (importType === "sottoscorta")
        importSottoscortaText(content, file.name);
    };
    reader.readAsText(file, "utf-8");
  };

  const handleExportSnapshot = () => {
    const payload = JSON.stringify(
      {
        items,
        suppliers,
        documentRows,
        lastImportLog,
        exportedAt: new Date().toISOString(),
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "riordino_snapshot.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSnapshot = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || "{}"));
        const nextItems = Array.isArray(parsed.items) ? parsed.items : [];
        const nextSuppliers = Array.isArray(parsed.suppliers)
          ? parsed.suppliers
          : [];
        const nextDocRows = Array.isArray(parsed.documentRows)
          ? parsed.documentRows
          : [];
        const nextLog = parsed.lastImportLog || lastImportLog;
        setItems(nextItems);
        setSuppliers(nextSuppliers);
        setDocumentRows(nextDocRows);
        setLastImportLog(nextLog);
        persistSnapshot(nextItems, nextSuppliers, nextDocRows, nextLog);
        setStatusMessage(`Snapshot caricato da ${file.name}.`);
      } catch {
        setStatusMessage("Errore nella lettura dello snapshot JSON.");
      }
    };
    reader.readAsText(file, "utf-8");
  };

  const handleClearAllData = () => {
    setItems([]);
    setSuppliers([]);
    setDocumentRows([]);
    const emptyLog = {
      listino: null,
      fornitori: null,
      documenti: null,
      sottoscorta: null,
    };
    setLastImportLog(emptyLog);
    localStorage.removeItem(STORAGE_KEY);
    setStatusMessage("Dati azzerati. Nessun dato modello precaricato.");
  };

  const docAnalytics = useMemo(() => {
    const validTimestamps = documentRows
      .map((r) => r.parsedDate)
      .filter((t) => typeof t === "number" && Number.isFinite(t));

    let giorniPeriodo = 30;
    let minDateLabel = "";
    let maxDateLabel = "";

    if (validTimestamps.length > 0) {
      const minTs = Math.min(...validTimestamps);
      const maxTs = Math.max(...validTimestamps);
      giorniPeriodo = Math.max(
        1,
        Math.round((maxTs - minTs) / (1000 * 60 * 60 * 24)) + 1
      );
      minDateLabel = new Date(minTs).toLocaleDateString("it-IT");
      maxDateLabel = new Date(maxTs).toLocaleDateString("it-IT");
    }

    const byArticle = new Map();
    const byCustomer = new Map();

    documentRows.forEach((r) => {
      const tipoCf = r.tipoCf;
      const causale = r.causale;
      const codArticolo = String(r.codArticolo || "").trim();

      if (tipoCf === "Cliente") {
        const codCliente = r.codCf || "CLI_ND";
        const ragioneSociale = r.ragioneSocialeCf || codCliente;
        const prevCli = byCustomer.get(codCliente) || {
          codCliente,
          ragioneSociale,
          fatturato: 0,
          margineEuro: 0,
          marginePct: 0,
          righeDoc: 0,
          docKeys: new Set(),
        };
        if (r.docKey) prevCli.docKeys.add(r.docKey);
        const nextFatt = prevCli.fatturato + (Number(r.importoRiga) || 0);
        const nextMargEuro = prevCli.margineEuro + (Number(r.margineTotale) || 0);
        byCustomer.set(codCliente, {
          ...prevCli,
          ragioneSociale,
          fatturato: nextFatt,
          margineEuro: nextMargEuro,
          marginePct: nextFatt > 0 ? (nextMargEuro / nextFatt) * 100 : 0,
          righeDoc: prevCli.righeDoc + 1,
        });
      }

      if (!codArticolo) return;

      const isVendita = tipoCf === "Cliente" || causale.startsWith("2000");
      const isAcquisto =
        tipoCf === "Fornit." ||
        causale.startsWith("100") ||
        causale.startsWith("5000") ||
        causale.startsWith("9990");

      const art = byArticle.get(codArticolo) || {
        codArticolo,
        descrizioneDoc: r.descrizioneArticolo || "",
        venditeUnita: 0,
        venditeImporto: 0,
        acquistiUnita: 0,
        acquistiImporto: 0,
        lastPrezzoNetto: 0,
        righeModificateDelta: 0,
      };

      if (r.deltaTag && r.deltaTag.startsWith("DELTA_")) {
        art.righeModificateDelta += 1;
      }

      if (isVendita) {
        const qta = Number(r.qta) || 0;
        const imp =
          Number(r.importoRiga) !== 0
            ? Number(r.importoRiga)
            : qta * (Number(r.prezzoNetto1) || 0);
        art.venditeUnita += qta;
        art.venditeImporto += imp;
        if ((Number(r.prezzoNetto1) || 0) > 0) {
          art.lastPrezzoNetto = Number(r.prezzoNetto1);
        }
      }

      if (isAcquisto) {
        art.acquistiUnita += Number(r.qta) || 0;
        art.acquistiImporto += Number(r.importoRiga) || 0;
      }

      if (!art.descrizioneDoc && r.descrizioneArticolo) {
        art.descrizioneDoc = r.descrizioneArticolo;
      }

      byArticle.set(codArticolo, art);
    });

    const customersList = Array.from(byCustomer.values()).map((c) => ({
      codCliente: c.codCliente,
      ragioneSociale: c.ragioneSociale,
      documentiCount: c.docKeys.size,
      righeDoc: c.righeDoc,
      fatturato: c.fatturato,
      margineEuro: c.margineEuro,
      marginePct: c.marginePct,
    }));

    return {
      giorniPeriodo,
      minDateLabel,
      maxDateLabel,
      byArticle,
      customersList,
    };
  }, [documentRows]);

  const supplierLookup = useMemo(() => {
    const byCode = {};
    const byPrefix = {};
    const duplicatePrefixes = new Set();

    suppliers.forEach((s) => {
      if (s.codFornitore) byCode[s.codFornitore] = s;
      if (s.codBreve) byCode[s.codBreve] = s;
      if (s.codAnag) byCode[s.codAnag] = s;

      if (String(s.statoPrefisso || "").toUpperCase().includes("DUPLICATO")) {
        (s.prefissiArticolo || []).forEach((p) =>
          duplicatePrefixes.add(String(p).toUpperCase())
        );
      }

      (s.prefissiArticolo || []).forEach((p) => {
        const pref = String(p).trim().toUpperCase();
        if (pref && !byPrefix[pref]) {
          byPrefix[pref] = s;
        }
      });
    });

    return { byCode, byPrefix, duplicatePrefixes };
  }, [suppliers]);

  // Esclusione a monte dei prefissi COM, ADE, AMA, CON + calcolo anomalie e riordino
  const { enrichedItems, excludedCount } = useMemo(() => {
    const mergedCodes = new Set(items.map((i) => i.codArticolo));
    docAnalytics.byArticle.forEach((_, cod) => mergedCodes.add(cod));

    const itemByCode = new Map(items.map((i) => [i.codArticolo, i]));
    let excluded = 0;
    const rows = [];

    Array.from(mergedCodes).forEach((codArticolo) => {
      const prefix3 = String(codArticolo || "").trim().slice(0, 3).toUpperCase();
      if (EXCLUDED_PREFIXES.includes(prefix3)) {
        excluded += 1;
        return;
      }

      const baseItem = itemByCode.get(codArticolo) || {
        codArticolo,
        descrizione: "",
        statoArticolo: "",
        um: "",
        codFamiglia: "",
        descrizioneFamiglia: "",
        codSottofamiglia: "",
        codFornitore: "",
        giacenza: 0,
        scortaMinima: 0,
        ordinato: 0,
        impegnato: 0,
        disponibilita: 0,
        fabbisognoFile: 0,
        criterioFabbisogno: "",
        prezzoListinoAcquisto: 0,
        sconti: [0, 0, 0, 0],
      };

      const docStats = docAnalytics.byArticle.get(codArticolo) || {
        descrizioneDoc: "",
        venditeUnita: 0,
        venditeImporto: 0,
        acquistiUnita: 0,
        acquistiImporto: 0,
        lastPrezzoNetto: 0,
        righeModificateDelta: 0,
      };

      let supplier = null;
      let matchedBy = "Non censito";
      let isMissing = true;

      if (baseItem.codFornitore && supplierLookup.byCode[baseItem.codFornitore]) {
        supplier = supplierLookup.byCode[baseItem.codFornitore];
        matchedBy = "Codice fornitore";
        isMissing = false;
      } else if (prefix3 && supplierLookup.byPrefix[prefix3]) {
        supplier = supplierLookup.byPrefix[prefix3];
        matchedBy = `Prefisso 3 lett. (${prefix3})`;
        isMissing = false;
      }

      const leadTime = supplier ? Number(supplier.leadTimeGiorni) || 15 : 15;
      const costoNetto = computeNetCost(
        baseItem.prezzoListinoAcquisto,
        baseItem.sconti
      );

      const consumoMedioGiornaliero =
        docStats.venditeUnita > 0
          ? docStats.venditeUnita / docAnalytics.giorniPeriodo
          : 0;

      const prezzoVenditaMedio =
        docStats.venditeUnita > 0 && docStats.venditeImporto !== 0
          ? docStats.venditeImporto / docStats.venditeUnita
          : docStats.lastPrezzoNetto;

      const giacenza = Number(baseItem.giacenza) || 0;
      const ordinato = Number(baseItem.ordinato) || 0;
      const scortaMinima = Number(baseItem.scortaMinima) || 0;

      const fabbisognoCalcolato = Math.ceil(
        consumoMedioGiornaliero * leadTime + scortaMinima - giacenza - ordinato
      );
      const propostaRiordino = Math.max(0, fabbisognoCalcolato);
      const giorniCopertura =
        consumoMedioGiornaliero > 0 ? giacenza / consumoMedioGiornaliero : null;
      const rotation = classifyArticleRotation(giorniCopertura);
      const valoreGiacenzaNetto = giacenza * costoNetto;
      const valoreRiordinoNetto = propostaRiordino * costoNetto;
      const hasDuplicatePrefix = supplierLookup.duplicatePrefixes.has(prefix3);

      const anomalyReasons = [];
      if (isMissing) anomalyReasons.push("Fornitore/radice mancante");
      if (hasDuplicatePrefix) anomalyReasons.push("Prefisso duplicato");
      if (propostaRiordino > 0 && costoNetto <= 0)
        anomalyReasons.push("Costo netto zero");
      if (giacenza < 0) anomalyReasons.push("Giacenza negativa");

      rows.push({
        ...baseItem,
        descrizione: baseItem.descrizione || docStats.descrizioneDoc || codArticolo,
        prefix3,
        supplier: supplier || {
          codFornitore: "NON-CENSITO",
          ragioneSociale: prefix3
            ? `Prefisso ${prefix3} non censito`
            : "Fornitore non censito",
          leadTimeGiorni: 15,
        },
        matchedBy,
        isMissing,
        hasDuplicatePrefix,
        anomalyReasons,
        hasAnomaly: anomalyReasons.length > 0,
        venditeUnita: docStats.venditeUnita,
        venditeImporto: docStats.venditeImporto,
        acquistiUnita: docStats.acquistiUnita,
        righeModificateDelta: docStats.righeModificateDelta,
        consumoMedioGiornaliero,
        prezzoVenditaMedio,
        costoNetto,
        giorniCopertura,
        rotation,
        propostaRiordino,
        valoreGiacenzaNetto,
        valoreRiordinoNetto,
      });
    });

    return { enrichedItems: rows, excludedCount: excluded };
  }, [items, docAnalytics, supplierLookup]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedItems.filter((row) => {
      if (rotationFilter !== "ALL" && row.rotation.code !== rotationFilter)
        return false;
      if (onlyToReorder && row.propostaRiordino <= 0) return false;
      if (excludeAnomalies && row.hasAnomaly) return false;
      if (onlyAnomalies && !row.hasAnomaly) return false;
      if (!q) return true;
      return (
        String(row.codArticolo).toLowerCase().includes(q) ||
        String(row.descrizione).toLowerCase().includes(q) ||
        String(row.prefix3).toLowerCase().includes(q) ||
        String(row.supplier.ragioneSociale).toLowerCase().includes(q) ||
        row.anomalyReasons.join(" ").toLowerCase().includes(q)
      );
    });
  }, [
    enrichedItems,
    searchQuery,
    rotationFilter,
    onlyToReorder,
    excludeAnomalies,
    onlyAnomalies,
  ]);

  const visibleRows = useMemo(() => {
    if (pageSize === "ALL") return filteredRows;
    const n = parseInt(pageSize, 10) || 100;
    return filteredRows.slice(0, n);
  }, [filteredRows, pageSize]);

  const kpis = useMemo(() => {
    const totaleArticoli = enrichedItems.length;
    const daRiordinare = enrichedItems.filter((i) => i.propostaRiordino > 0).length;
    const anomalieCount = enrichedItems.filter((i) => i.hasAnomaly).length;
    const valoreRiordinoTot = enrichedItems.reduce(
      (s, i) => s + i.valoreRiordinoNetto,
      0
    );
    return {
      totaleArticoli,
      daRiordinare,
      anomalieCount,
      valoreRiordinoTot,
    };
  }, [enrichedItems]);

  const supplierOrderSummary = useMemo(() => {
    const map = new Map();
    enrichedItems
      .filter((i) => i.propostaRiordino > 0)
      .forEach((row) => {
        const key = `${row.supplier.codFornitore || "ND"}__${row.supplier.ragioneSociale}`;
        const cur = map.get(key) || {
          codFornitore: row.supplier.codFornitore || "ND",
          ragioneSociale: row.supplier.ragioneSociale,
          righe: 0,
          pezzi: 0,
          valoreNetto: 0,
          anomalie: 0,
        };
        cur.righe += 1;
        cur.pezzi += row.propostaRiordino;
        cur.valoreNetto += row.valoreRiordinoNetto;
        if (row.hasAnomaly) cur.anomalie += 1;
        map.set(key, cur);
      });
    return Array.from(map.values()).sort((a, b) => b.valoreNetto - a.valoreNetto);
  }, [enrichedItems]);

  const rotationChartData = useMemo(() => {
    const map = {
      VELOCI: { categoria: "Veloci (≤30gg)", articoli: 0, riordinoEur: 0 },
      LENTI: { categoria: "Lenti (31–60gg)", articoli: 0, riordinoEur: 0 },
      FERMI: { categoria: "Fermi (>60gg)", articoli: 0, riordinoEur: 0 },
      ND: { categoria: "Senza consumo", articoli: 0, riordinoEur: 0 },
    };
    enrichedItems.forEach((it) => {
      const bucket = map[it.rotation.code] || map.ND;
      bucket.articoli += 1;
      bucket.riordinoEur += Math.round(it.valoreRiordinoNetto);
    });
    return Object.values(map);
  }, [enrichedItems]);

  const handleExportRiordinoCsv = () => {
    const rowsToExport = filteredRows.filter((r) => r.propostaRiordino > 0);
    const sourceList = rowsToExport.length > 0 ? rowsToExport : filteredRows;
    const headers = [
      "Codice articolo",
      "Descrizione",
      "Radice 3 lett.",
      "Cod. Fornitore",
      "Fornitore",
      "Giacenza",
      "Ordinato",
      "Liv. Riord.",
      "Vendite",
      "Consumo/gg",
      "Costo Netto",
      "Proposta Riordino",
      "Valore Riordino Netto",
      "Anomalie",
    ];
    const lines = [
      headers.map(escapeCsvCell).join(";"),
      ...sourceList.map((r) =>
        [
          r.codArticolo,
          r.descrizione,
          r.prefix3,
          r.supplier.codFornitore,
          r.supplier.ragioneSociale,
          r.giacenza,
          r.ordinato,
          r.scortaMinima,
          r.venditeUnita,
          (Number(r.consumoMedioGiornaliero) || 0).toFixed(2),
          (Number(r.costoNetto) || 0).toFixed(2),
          r.propostaRiordino,
          (Number(r.valoreRiordinoNetto) || 0).toFixed(2),
          r.anomalyReasons.join(" | "),
        ]
          .map(escapeCsvCell)
          .join(";")
      ),
    ];

    const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "proposta_riordino.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-slate-900">
                Modello di Riordino Commerciale — Import Flussi, Riordino e Reportistica
              </h1>
              <p className="text-sm text-slate-600">
                {statusMessage} · Prefissi esclusi:{" "}
                <strong>{EXCLUDED_PREFIXES.join(", ")}</strong> ({excludedCount} articoli esclusi)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportRiordinoCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-blue-300 text-blue-900 bg-blue-50 hover:bg-blue-100"
              >
                <Download className="w-4 h-4" />
                Esporta Riordino CSV
              </button>
              <button
                type="button"
                onClick={handleExportSnapshot}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50"
              >
                <Download className="w-4 h-4" />
                Snapshot JSON
              </button>
              <button
                type="button"
                onClick={() => snapshotInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50"
              >
                <Upload className="w-4 h-4" />
                Carica Snapshot
              </button>
              <button
                type="button"
                onClick={handleClearAllData}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100"
              >
                <Trash2 className="w-4 h-4" />
                Svuota Dati
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => triggerImportForType("listino")}
              className="flex flex-col items-start p-3.5 rounded-xl border border-blue-200 bg-blue-50/60 hover:bg-blue-100/70 text-left transition"
            >
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-blue-900">
                <FileSpreadsheet className="w-4 h-4 text-blue-700" />
                1. Importa Listino
              </span>
              <span className="text-xs text-blue-800 mt-1">
                {lastImportLog.listino || "Estratto_Listino.csv (prezzi e sconti 1–4)"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => triggerImportForType("fornitori")}
              className="flex flex-col items-start p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100/70 text-left transition"
            >
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <Truck className="w-4 h-4 text-emerald-700" />
                2. Conversione Fornitori (3 lett.)
              </span>
              <span className="text-xs text-emerald-800 mt-1">
                {lastImportLog.fornitori || "Elenco_Fornitori.csv (skiprows=3)"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => triggerImportForType("documenti")}
              className="flex flex-col items-start p-3.5 rounded-xl border border-amber-200 bg-amber-50/60 hover:bg-amber-100/70 text-left transition"
            >
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-amber-900">
                <RefreshCw className="w-4 h-4 text-amber-700" />
                3. Documenti (Mesi + Delta)
              </span>
              <span className="text-xs text-amber-800 mt-1">
                {lastImportLog.documenti ||
                  `Registro attivo: ${documentRows.length} righe (${
                    docAnalytics.minDateLabel
                      ? `${docAnalytics.minDateLabel}–${docAnalytics.maxDateLabel}`
                      : "nessun documento"
                  })`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => triggerImportForType("sottoscorta")}
              className="flex flex-col items-start p-3.5 rounded-xl border border-purple-200 bg-purple-50/60 hover:bg-purple-100/70 text-left transition"
            >
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-purple-900">
                <Package className="w-4 h-4 text-purple-700" />
                4. Importa Sottoscorta
              </span>
              <span className="text-xs text-purple-800 mt-1">
                {lastImportLog.sottoscorta ||
                  "SOTTOSCORTA.csv (giacenze e liv. riord.)"}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600 pt-1 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2">
                <span>Modalità Documenti:</span>
                <select
                  value={uploadModeOverride}
                  onChange={(e) => setUploadModeOverride(e.target.value)}
                  className="border border-slate-300 rounded px-2 py-1 bg-white text-slate-800"
                >
                  <option value="auto">Auto (Delta se suffisso _DDMM)</option>
                  <option value="historical">Mensile / Storico</option>
                  <option value="delta">Delta Giornaliero (upsert)</option>
                </select>
              </label>
              <label className="inline-flex items-center gap-2">
                <span>Suffisso DDMM fallback:</span>
                <input
                  type="text"
                  maxLength={4}
                  value={manualDDMM}
                  onChange={(e) => setManualDDMM(e.target.value)}
                  className="w-16 border border-slate-300 rounded px-2 py-1 bg-white text-slate-800"
                />
              </label>
            </div>
            <div>
              Registro documenti: <strong>{documentRows.length}</strong> righe · Finestra rilevata:{" "}
              <strong>{docAnalytics.giorniPeriodo}</strong> gg
              {docAnalytics.minDateLabel
                ? ` (${docAnalytics.minDateLabel} → ${docAnalytics.maxDateLabel})`
                : ""}
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt"
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={snapshotInputRef}
            type="file"
            accept=".json"
            onChange={handleImportSnapshot}
            className="hidden"
          />
        </header>

        {/* KPI */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <Database className="w-4 h-4" /> Articoli Attivi (esclusi {EXCLUDED_PREFIXES.join(",")})
            </div>
            <div className="text-2xl font-bold mt-1">{kpis.totaleArticoli}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" /> Articoli da Riordinare
            </div>
            <div className="text-2xl font-bold mt-1">{kpis.daRiordinare}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" /> Articoli con Anomalie
            </div>
            <div className="text-2xl font-bold mt-1">{kpis.anomalieCount}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <Package className="w-4 h-4" /> Valore Riordino Netto
            </div>
            <div className="text-2xl font-bold mt-1">
              {formatEur(kpis.valoreRiordinoTot)}
            </div>
          </div>
        </section>

        {/* NAVIGAZIONE SEZIONI */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("riordino")}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              activeTab === "riordino"
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            Pannellino Riordino & Lista ({filteredRows.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("reportistica")}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              activeTab === "reportistica"
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            Reportistica Fornitori & Anomalie ({supplierOrderSummary.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("fornitori")}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              activeTab === "fornitori"
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            Conversione Fornitori ({suppliers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("clienti")}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              activeTab === "clienti"
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            Analisi Clienti ({docAnalytics.customersList.length})
          </button>
        </div>

        {activeTab === "riordino" && (
          <div className="space-y-6">
            {/* PANNELLINO RIORDINO E FILTRI LISTA COMPLETA */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[240px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Cerca codice articolo, descrizione, radice 3 lett., fornitore o anomalia..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <select
                  value={rotationFilter}
                  onChange={(e) => setRotationFilter(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value="ALL">Tutte le coperture</option>
                  <option value="VELOCI">Veloci (≤ 30 gg)</option>
                  <option value="LENTI">Lenti (31–60 gg)</option>
                  <option value="FERMI">Fermi (&gt; 60 gg)</option>
                  <option value="ND">Senza consumo</option>
                </select>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                  <span>Mostra:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(e.target.value)}
                    className="border border-slate-300 rounded-lg px-2.5 py-2 text-sm bg-white"
                  >
                    <option value="ALL">Tutti ({filteredRows.length})</option>
                    <option value="100">100 righe</option>
                    <option value="250">250 righe</option>
                    <option value="500">500 righe</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyToReorder}
                      onChange={(e) => setOnlyToReorder(e.target.checked)}
                    />
                    <span>Solo da riordinare (proposta &gt; 0)</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={excludeAnomalies}
                      onChange={(e) => {
                        setExcludeAnomalies(e.target.checked);
                        if (e.target.checked) setOnlyAnomalies(false);
                      }}
                    />
                    <span>Nascondi anomalie</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyAnomalies}
                      onChange={(e) => {
                        setOnlyAnomalies(e.target.checked);
                        if (e.target.checked) setExcludeAnomalies(false);
                      }}
                    />
                    <span>Solo anomalie da sistemare</span>
                  </label>
                </div>
                <div className="text-slate-600">
                  Visualizzati <strong>{visibleRows.length}</strong> su{" "}
                  <strong>{filteredRows.length}</strong> articoli filtrati
                </div>
              </div>
            </div>

            {enrichedItems.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                <h2 className="text-sm font-semibold text-slate-800 mb-3">
                  Distribuzione per Copertura / Rotazione
                </h2>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={rotationChartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="categoria" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="articoli" name="Articoli" fill="#0f172a" />
                      <Bar
                        dataKey="riordinoEur"
                        name="Riordino Netto (€)"
                        fill="#0284c7"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="p-3">Articolo</th>
                    <th className="p-3">Radice</th>
                    <th className="p-3">Fornitore</th>
                    <th className="p-3 text-right">Giacenza</th>
                    <th className="p-3 text-right">Ordinato</th>
                    <th className="p-3 text-right">Liv. Riord.</th>
                    <th className="p-3 text-right">Vendite</th>
                    <th className="p-3 text-right">Consumo/gg</th>
                    <th className="p-3 text-right">Costo Netto</th>
                    <th className="p-3 text-right">Proposta</th>
                    <th className="p-3 text-right">Valore Riordino</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleRows.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="p-6 text-center text-slate-500">
                        Nessun articolo visualizzabile con i filtri attuali o nessun file importato.
                      </td>
                    </tr>
                  ) : (
                    visibleRows.map((row) => (
                      <tr key={row.codArticolo} className="hover:bg-slate-50">
                        <td className="p-3">
                          <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-1">
                            <span>{row.codArticolo}</span>
                            {row.righeModificateDelta > 0 ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                Delta ({row.righeModificateDelta})
                              </span>
                            ) : null}
                            {row.hasAnomaly ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-800">
                                {row.anomalyReasons.join(", ")}
                              </span>
                            ) : null}
                          </div>
                          <div className="text-slate-500 truncate max-w-xs">
                            {row.descrizione}
                          </div>
                        </td>
                        <td className="p-3 font-mono">{row.prefix3 || "-"}</td>
                        <td className="p-3">
                          <div
                            className={
                              row.isMissing
                                ? "text-amber-700 font-medium"
                                : "text-slate-800"
                            }
                          >
                            {row.supplier.ragioneSociale}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {row.matchedBy}
                            {row.hasDuplicatePrefix
                              ? " · Prefisso duplicato"
                              : ""}
                          </div>
                        </td>
                        <td className="p-3 text-right">{row.giacenza}</td>
                        <td className="p-3 text-right">{row.ordinato}</td>
                        <td className="p-3 text-right">{row.scortaMinima}</td>
                        <td className="p-3 text-right">{row.venditeUnita}</td>
                        <td className="p-3 text-right">
                          {(Number(row.consumoMedioGiornaliero) || 0).toFixed(2)}
                        </td>
                        <td className="p-3 text-right">
                          {formatEur(row.costoNetto)}
                        </td>
                        <td className="p-3 text-right font-bold text-blue-700">
                          {row.propostaRiordino}
                        </td>
                        <td className="p-3 text-right font-semibold">
                          {formatEur(row.valoreRiordinoNetto)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "reportistica" && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm overflow-x-auto">
              <h2 className="text-sm font-semibold text-slate-800 mb-3">
                Sintesi Proposta Riordino per Fornitore
              </h2>
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="p-3">Cod. Fornitore</th>
                    <th className="p-3">Fornitore</th>
                    <th className="p-3 text-right">Articoli</th>
                    <th className="p-3 text-right">Pezzi Proposti</th>
                    <th className="p-3 text-right">Valore Netto</th>
                    <th className="p-3 text-right">Righe con Anomalie</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {supplierOrderSummary.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-500">
                        Nessuna proposta di riordino attiva al momento.
                      </td>
                    </tr>
                  ) : (
                    supplierOrderSummary.map((s) => (
                      <tr key={`${s.codFornitore}_${s.ragioneSociale}`}>
                        <td className="p-3 font-mono">{s.codFornitore}</td>
                        <td className="p-3 font-medium">{s.ragioneSociale}</td>
                        <td className="p-3 text-right">{s.righe}</td>
                        <td className="p-3 text-right font-semibold">{s.pezzi}</td>
                        <td className="p-3 text-right font-bold text-blue-700">
                          {formatEur(s.valoreNetto)}
                        </td>
                        <td className="p-3 text-right">
                          {s.anomalie > 0 ? (
                            <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                              {s.anomalie}
                            </span>
                          ) : (
                            "0"
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm overflow-x-auto">
              <h2 className="text-sm font-semibold text-slate-800 mb-3">
                Registro Anomalie da Sistemare ({enrichedItems.filter((i) => i.hasAnomaly).length})
              </h2>
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <tr>
                    <th className="p-3">Articolo</th>
                    <th className="p-3">Radice</th>
                    <th className="p-3">Fornitore</th>
                    <th className="p-3 text-right">Giacenza</th>
                    <th className="p-3 text-right">Costo Netto</th>
                    <th className="p-3 text-right">Proposta</th>
                    <th className="p-3">Motivazione Anomalia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {enrichedItems.filter((i) => i.hasAnomaly).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-500">
                        Nessuna anomalia rilevata sui dati caricati.
                      </td>
                    </tr>
                  ) : (
                    enrichedItems
                      .filter((i) => i.hasAnomaly)
                      .map((row) => (
                        <tr key={`anom_${row.codArticolo}`}>
                          <td className="p-3">
                            <div className="font-semibold">{row.codArticolo}</div>
                            <div className="text-slate-500 truncate max-w-xs">
                              {row.descrizione}
                            </div>
                          </td>
                          <td className="p-3 font-mono">{row.prefix3 || "-"}</td>
                          <td className="p-3">{row.supplier.ragioneSociale}</td>
                          <td className="p-3 text-right">{row.giacenza}</td>
                          <td className="p-3 text-right">
                            {formatEur(row.costoNetto)}
                          </td>
                          <td className="p-3 text-right">{row.propostaRiordino}</td>
                          <td className="p-3 text-rose-700 font-medium">
                            {row.anomalyReasons.join(" · ")}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "fornitori" && (
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="p-3">Cod. / Anag.</th>
                  <th className="p-3">Ragione Sociale</th>
                  <th className="p-3">Prefissi (3 lett.)</th>
                  <th className="p-3 text-right">Lead Time (gg)</th>
                  <th className="p-3 text-right">Soglia Diff. (gg)</th>
                  <th className="p-3">Stato Prefisso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suppliers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-500">
                      Nessun fornitore caricato. Importa `Elenco_Fornitori.csv`.
                    </td>
                  </tr>
                ) : (
                  suppliers.map((s) => (
                    <tr key={`${s.codFornitore}_${s.ragioneSociale}`}>
                      <td className="p-3 font-mono">{s.codFornitore}</td>
                      <td className="p-3 font-medium">{s.ragioneSociale}</td>
                      <td className="p-3 font-mono">
                        {(s.prefissiArticolo || []).join(", ")}
                      </td>
                      <td className="p-3 text-right">{s.leadTimeGiorni}</td>
                      <td className="p-3 text-right">
                        {s.sogliaDifferitoGiorni}
                      </td>
                      <td className="p-3">{s.statoPrefisso || "-"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "clienti" && (
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="p-3">Cod. Cliente</th>
                  <th className="p-3">Ragione Sociale</th>
                  <th className="p-3 text-right">Documenti</th>
                  <th className="p-3 text-right">Righe</th>
                  <th className="p-3 text-right">Fatturato</th>
                  <th className="p-3 text-right">Margine %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {docAnalytics.customersList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-500">
                      Nessun cliente estratto. Importa un file documenti come `APRILE.csv`.
                    </td>
                  </tr>
                ) : (
                  docAnalytics.customersList.map((c) => (
                    <tr key={c.codCliente}>
                      <td className="p-3 font-mono">{c.codCliente}</td>
                      <td className="p-3 font-medium">{c.ragioneSociale}</td>
                      <td className="p-3 text-right">{c.documentiCount}</td>
                      <td className="p-3 text-right">{c.righeDoc}</td>
                      <td className="p-3 text-right">
                        {formatEur(c.fatturato)}
                      </td>
                      <td className="p-3 text-right">
                        {(Number(c.marginePct) || 0).toFixed(1)}%
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

