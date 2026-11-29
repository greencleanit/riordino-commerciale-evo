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
  Calendar,
  TrendingUp,
  Package,
  Users,
  Truck,
  Share2,
  Download,
  CheckCircle2,
  Search,
  Layers,
  Clock,
  ShieldAlert,
  GitBranch,
  Database,
  Info,
} from "lucide-react";

const STORAGE_KEY = "riordino_commerciale_evo_snapshot_v1";

const INITIAL_SUPPLIERS = [
  {
    codFornitore: "FOR001",
    ragioneSociale: "Nordic Hydraulic & Valves S.r.l.",
    prefissiArticolo: ["HYD", "VLV"],
    leadTimeGiorni: 14,
    affidabilitaPct: 96.2,
    condPagamentoGiorni: 30,
  },
  {
    codFornitore: "FOR002",
    ragioneSociale: "ElettroCavi & Sensori Industriali S.p.A.",
    prefissiArticolo: ["ELC", "SNS"],
    leadTimeGiorni: 10,
    affidabilitaPct: 98.0,
    condPagamentoGiorni: 60,
  },
  {
    codFornitore: "FOR003",
    ragioneSociale: "Acciai Speciali Padani S.r.l.",
    prefissiArticolo: ["ACC", "PRG"],
    leadTimeGiorni: 21,
    affidabilitaPct: 91.5,
    condPagamentoGiorni: 45,
  },
  {
    codFornitore: "FOR004",
    ragioneSociale: "Guarnizioni & Tenute Tecniche S.a.s.",
    prefissiArticolo: ["GUA", "TEN"],
    leadTimeGiorni: 7,
    affidabilitaPct: 99.1,
    condPagamentoGiorni: 30,
  },
];

const INITIAL_CUSTOMERS = [
  {
    codCliente: "CLI101",
    ragioneSociale: "Officine Meccaniche Brennero S.p.A.",
    giorniPagamento: 25,
    fatturatoYtd: 184500,
    marginePct: 28.4,
    ordiniYtd: 42,
  },
  {
    codCliente: "CLI102",
    ragioneSociale: "Impianti Automazione Emilia S.r.l.",
    giorniPagamento: 45,
    fatturatoYtd: 262800,
    marginePct: 24.1,
    ordiniYtd: 58,
  },
  {
    codCliente: "CLI103",
    ragioneSociale: "Gruppo Industriale Lombardo S.p.A.",
    giorniPagamento: 75,
    fatturatoYtd: 498200,
    marginePct: 19.7,
    ordiniYtd: 91,
  },
  {
    codCliente: "CLI104",
    ragioneSociale: "Manutenzioni Tecniche Sud S.r.l.",
    giorniPagamento: 15,
    fatturatoYtd: 76400,
    marginePct: 33.2,
    ordiniYtd: 27,
  },
  {
    codCliente: "CLI105",
    ragioneSociale: "Costruzioni Ferroviarie & Movimentazione S.p.A.",
    giorniPagamento: 90,
    fatturatoYtd: 341900,
    marginePct: 21.3,
    ordiniYtd: 49,
  },
];

const INITIAL_ITEMS = [
  {
    codArticolo: "HYD-104",
    descrizione: "Pompa Oleodinamica Alta Pressione 250 bar",
    codFornitore: "FOR001",
    giacenza: 18,
    scortaMinima: 25,
    consumoMedioGiornaliero: 1.4,
    giorniCopertura: 13,
    prezzoListinoAcquisto: 420.0,
    sconti: [18, 10, 5, 0],
    prezzoVenditaMedio: 435.0,
    venditeUnitaYtd: 310,
    classeXyz: "X",
    lottoScadenza: "2027-04-15",
    giorniScadenza: 137,
  },
  {
    codArticolo: "ELC-220",
    descrizione: "Sensore Induttivo M18 IP67 Cavo 5m",
    codFornitore: "FOR002",
    giacenza: 145,
    scortaMinima: 80,
    consumoMedioGiornaliero: 3.6,
    giorniCopertura: 40,
    prezzoListinoAcquisto: 68.0,
    sconti: [25, 12, 5, 2],
    prezzoVenditaMedio: 62.5,
    venditeUnitaYtd: 890,
    classeXyz: "X",
    lottoScadenza: "2027-09-30",
    giorniScadenza: 305,
  },
  {
    codArticolo: "ACC-055",
    descrizione: "Barra Tonda Acciaio C45 Rettificato Ø40",
    codFornitore: "FOR003",
    giacenza: 12,
    scortaMinima: 40,
    consumoMedioGiornaliero: 0.14,
    giorniCopertura: 86,
    prezzoListinoAcquisto: 195.0,
    sconti: [15, 8, 0, 0],
    prezzoVenditaMedio: 188.0,
    venditeUnitaYtd: 46,
    classeXyz: "Z",
    lottoScadenza: "2028-02-01",
    giorniScadenza: 429,
  },
  {
    codArticolo: "GUA-810",
    descrizione: "Kit Guarnizioni Viton Cilindro Standard",
    codFornitore: "FOR004",
    giacenza: 62,
    scortaMinima: 50,
    consumoMedioGiornaliero: 2.8,
    giorniCopertura: 22,
    prezzoListinoAcquisto: 34.0,
    sconti: [20, 10, 5, 0],
    prezzoVenditaMedio: 33.0,
    venditeUnitaYtd: 640,
    classeXyz: "X",
    lottoScadenza: "2026-12-22",
    giorniScadenza: 23,
  },
  {
    codArticolo: "VLV-309",
    descrizione: "Valvola Proporzionale 24V DC 1/2\"",
    codFornitore: "",
    giacenza: 9,
    scortaMinima: 20,
    consumoMedioGiornaliero: 0.45,
    giorniCopertura: 20,
    prezzoListinoAcquisto: 310.0,
    sconti: [22, 8, 4, 0],
    prezzoVenditaMedio: 295.0,
    venditeUnitaYtd: 112,
    classeXyz: "Y",
    lottoScadenza: "2027-01-10",
    giorniScadenza: 42,
  },
  {
    codArticolo: "ZZZ-999",
    descrizione: "Componente Speciale Non Ancora Censito",
    codFornitore: "",
    giacenza: 6,
    scortaMinima: 15,
    consumoMedioGiornaliero: 0.18,
    giorniCopertura: 33,
    prezzoListinoAcquisto: 150.0,
    sconti: [10, 5, 0, 0],
    prezzoVenditaMedio: 162.0,
    venditeUnitaYtd: 38,
    classeXyz: "Z",
    lottoScadenza: "2026-12-18",
    giorniScadenza: 19,
  },
];

function computeNetCost(listino, discounts = [0, 0, 0, 0]) {
  const base = Number(listino) || 0;
  return (discounts || [0, 0, 0, 0]).reduce((acc, disc) => {
    const pct = Math.min(Math.max(Number(disc) || 0, 0), 99);
    return acc * (1 - pct / 100);
  }, base);
}

function classifyArticleRotation(giorniCopertura) {
  const d = Number(giorniCopertura) || 0;
  if (d <= 30) return { label: "Veloci", code: "VELOCI", range: "≤ 30 gg" };
  if (d <= 60) return { label: "Lenti", code: "LENTI", range: "31–60 gg" };
  return { label: "Fermi", code: "FERMI", range: "> 60 gg" };
}

function classifyCustomerPayment(giorniPagamento) {
  const d = Number(giorniPagamento) || 0;
  if (d <= 30) return { label: "Piccoli", code: "PICCOLI", range: "≤ 30 gg" };
  if (d <= 60) return { label: "Medi", code: "MEDI", range: "31–60 gg" };
  return { label: "Grandi", code: "GRANDI", range: "> 60 gg" };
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

function formatEur(val) {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2,
  }).format(Number(val) || 0);
}

export default function App() {
  const [activeTab, setActiveTab] = useState("riordino");
  const [items, setItems] = useState(INITIAL_ITEMS);
  const [suppliers, setSuppliers] = useState(INITIAL_SUPPLIERS);
  const [customers, setCustomers] = useState(INITIAL_CUSTOMERS);

  const [lastAcquisitionDate, setLastAcquisitionDate] = useState("29/11/2026 09:45");
  const [lastDocClientiDate, setLastDocClientiDate] = useState("29/11/2026");
  const [lastDocFornitoriDate, setLastDocFornitoriDate] = useState("29/11/2026");

  const [uploadModeOverride, setUploadModeOverride] = useState("auto");
  const [manualDDMM, setManualDDMM] = useState("2911");
  const [detectedInfo, setDetectedInfo] = useState(
    "Pronto per importazione Storico (senza suffisso data) o Delta (_DDMM, es. _2911)."
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [rotationFilter, setRotationFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [abcEntity, setAbcEntity] = useState("articles");
  const [abcMetric, setAbcMetric] = useState("value");
  const [expiryBand, setExpiryBand] = useState("ALL");
  const [toastMessage, setToastMessage] = useState("");

  const fileInputRef = useRef(null);
  const snapshotInputRef = useRef(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? "" : prev));
    }, 4500);
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.items) && parsed.items.length) setItems(parsed.items);
        if (Array.isArray(parsed.suppliers) && parsed.suppliers.length) setSuppliers(parsed.suppliers);
        if (Array.isArray(parsed.customers) && parsed.customers.length) setCustomers(parsed.customers);
        if (parsed.lastAcquisitionDate) setLastAcquisitionDate(parsed.lastAcquisitionDate);
        if (parsed.lastDocClientiDate) setLastDocClientiDate(parsed.lastDocClientiDate);
        if (parsed.lastDocFornitoriDate) setLastDocFornitoriDate(parsed.lastDocFornitoriDate);
      }
    } catch {
      // Ignora eventuali dati corrotti in localStorage
    }
  }, []);

  const supplierMap = useMemo(() => {
    const byCode = {};
    const byPrefix = {};
    suppliers.forEach((s) => {
      byCode[s.codFornitore] = s;
      (s.prefissiArticolo || []).forEach((p) => {
        const cleanPrefix = String(p).trim().toUpperCase();
        if (cleanPrefix) byPrefix[cleanPrefix] = s;
      });
    });
    return { byCode, byPrefix };
  }, [suppliers]);

  const resolveSupplierForItem = (item) => {
    if (item.codFornitore && supplierMap.byCode[item.codFornitore]) {
      return {
        supplier: supplierMap.byCode[item.codFornitore],
        matchedBy: "Codice Fornitore",
        isMissing: false,
      };
    }
    const prefix3 = String(item.codArticolo || "").slice(0, 3).toUpperCase();
    if (prefix3 && supplierMap.byPrefix[prefix3]) {
      return {
        supplier: supplierMap.byPrefix[prefix3],
        matchedBy: `Prefisso articolo (${prefix3})`,
        isMissing: false,
      };
    }
    return {
      supplier: {
        codFornitore: "NON-CENSITO",
        ragioneSociale: `Da censire in Elenco_Fornitori (Prefisso ${prefix3 || "N/D"})`,
        leadTimeGiorni: 15,
        affidabilitaPct: 0,
        condPagamentoGiorni: 30,
      },
      matchedBy: "Fallback non censito",
      isMissing: true,
    };
  };

  const enrichedItems = useMemo(() => {
    return items.map((item) => {
      const { supplier, matchedBy, isMissing } = resolveSupplierForItem(item);
      const costoNetto = computeNetCost(item.prezzoListinoAcquisto, item.sconti);
      const margineUnitario = (Number(item.prezzoVenditaMedio) || 0) - costoNetto;
      const marginePct =
        Number(item.prezzoVenditaMedio) > 0
          ? (margineUnitario / Number(item.prezzoVenditaMedio)) * 100
          : 0;
      const rotation = classifyArticleRotation(item.giorniCopertura);
      const fabbisognoCopertura = Math.ceil(
        (Number(item.consumoMedioGiornaliero) || 0) * (Number(supplier.leadTimeGiorni) || 14) +
          (Number(item.scortaMinima) || 0) -
          (Number(item.giacenza) || 0)
      );
      const propostaRiordino = Math.max(0, fabbisognoCopertura);
      const valoreGiacenzaNetto = (Number(item.giacenza) || 0) * costoNetto;
      const valoreRiordinoNetto = propostaRiordino * costoNetto;
      const fatturatoStimato = (Number(item.venditeUnitaYtd) || 0) * (Number(item.prezzoVenditaMedio) || 0);

      return {
        ...item,
        codArticolo: item.codArticolo,
        supplier,
        matchedBy,
        isMissing,
        costoNetto,
        margineUnitario,
        marginePct,
        rotation,
        propostaRiordino,
        valoreGiacenzaNetto,
        valoreRiordinoNetto,
        fatturatoStimato,
      };
    });
  }, [items, supplierMap]);

  const enrichedCustomers = useMemo(() => {
    return customers.map((c) => ({
      ...c,
      segmento: classifyCustomerPayment(c.giorniPagamento),
    }));
  }, [customers]);

  const filteredReorderRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedItems.filter((row) => {
      if (rotationFilter !== "ALL" && row.rotation.code !== rotationFilter) return false;
      if (!q) return true;
      return (
        String(row.codArticolo).toLowerCase().includes(q) ||
        String(row.descrizione).toLowerCase().includes(q) ||
        String(row.supplier.ragioneSociale).toLowerCase().includes(q) ||
        String(row.supplier.codFornitore).toLowerCase().includes(q)
      );
    });
  }, [enrichedItems, searchQuery, rotationFilter]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedCustomers.filter((c) => {
      if (paymentFilter !== "ALL" && c.segmento.code !== paymentFilter) return false;
      if (!q) return true;
      return (
        String(c.codCliente).toLowerCase().includes(q) ||
        String(c.ragioneSociale).toLowerCase().includes(q)
      );
    });
  }, [enrichedCustomers, searchQuery, paymentFilter]);

  const kpis = useMemo(() => {
    const totaleArticoli = enrichedItems.length;
    const daRiordinare = enrichedItems.filter((i) => i.propostaRiordino > 0).length;
    const orfaniNonCensiti = enrichedItems.filter((i) => i.isMissing).length;
    const valoreRiordinoTot = enrichedItems.reduce((s, i) => s + i.valoreRiordinoNetto, 0);
    const fatturatoClientiTot = enrichedCustomers.reduce((s, c) => s + (Number(c.fatturatoYtd) || 0), 0);
    const margineMedioClienti =
      enrichedCustomers.length > 0
        ? enrichedCustomers.reduce((s, c) => s + (Number(c.marginePct) || 0), 0) /
          enrichedCustomers.length
        : 0;
    return {
      totaleArticoli,
      daRiordinare,
      orfaniNonCensiti,
      valoreRiordinoTot,
      fatturatoClientiTot,
      margineMedioClienti,
    };
  }, [enrichedItems, enrichedCustomers]);

  const rotationSummaryChart = useMemo(() => {
    const groups = {
      VELOCI: { categoria: "Veloci (≤30gg)", articoli: 0, valoreGiacenza: 0, riordino: 0 },
      LENTI: { categoria: "Lenti (31–60gg)", articoli: 0, valoreGiacenza: 0, riordino: 0 },
      FERMI: { categoria: "Fermi (>60gg)", articoli: 0, valoreGiacenza: 0, riordino: 0 },
    };
    enrichedItems.forEach((it) => {
      const g = groups[it.rotation.code];
      g.articoli += 1;
      g.valoreGiacenza += Math.round(it.valoreGiacenzaNetto);
      g.riordino += Math.round(it.valoreRiordinoNetto);
    });
    return Object.values(groups);
  }, [enrichedItems]);

  const paymentSummaryChart = useMemo(() => {
    const groups = {
      PICCOLI: { fascia: "Piccoli (≤30gg)", clienti: 0, fatturato: 0 },
      MEDI: { fascia: "Medi (31–60gg)", clienti: 0, fatturato: 0 },
      GRANDI: { fascia: "Grandi (>60gg)", clienti: 0, fatturato: 0 },
    };
    enrichedCustomers.forEach((c) => {
      const g = groups[c.segmento.code];
      g.clienti += 1;
      g.fatturato += Number(c.fatturatoYtd) || 0;
    });
    return Object.values(groups);
  }, [enrichedCustomers]);

  const abcRows = useMemo(() => {
    let rows = [];
    if (abcEntity === "articles") {
      rows = enrichedItems.map((i) => ({
        codice: i.codArticolo,
        nome: i.descrizione,
        valore:
          abcMetric === "margin"
            ? Math.max(0, i.margineUnitario * (i.venditeUnitaYtd || 1))
            : i.fatturatoStimato,
        extra: `${i.rotation.label} (${i.giorniCopertura}gg)`,
      }));
    } else if (abcEntity === "suppliers") {
      const agg = {};
      enrichedItems.forEach((i) => {
        const k = i.supplier.codFornitore;
        if (!agg[k]) {
          agg[k] = {
            codice: k,
            nome: i.supplier.ragioneSociale,
            valore: 0,
            extra: `LT ${i.supplier.leadTimeGiorni}gg`,
          };
        }
        agg[k].valore +=
          abcMetric === "margin"
            ? Math.max(0, i.margineUnitario * (i.venditeUnitaYtd || 1))
            : i.valoreRiordinoNetto + i.valoreGiacenzaNetto;
      });
      rows = Object.values(agg);
    } else {
      rows = enrichedCustomers.map((c) => ({
        codice: c.codCliente,
        nome: c.ragioneSociale,
        valore:
          abcMetric === "margin"
            ? ((Number(c.fatturatoYtd) || 0) * (Number(c.marginePct) || 0)) / 100
            : Number(c.fatturatoYtd) || 0,
        extra: `${c.segmento.label} (${c.giorniPagamento}gg)`,
      }));
    }

    rows.sort((a, b) => b.valore - a.valore);
    const total = rows.reduce((s, r) => s + r.valore, 0) || 1;
    let cum = 0;
    return rows.map((r) => {
      cum += r.valore;
      const cumPct = (cum / total) * 100;
      const classeAbc = cumPct <= 80 ? "A" : cumPct <= 95 ? "B" : "C";
      return { ...r, sharePct: (r.valore / total) * 100, cumPct, classeAbc };
    });
  }, [enrichedItems, enrichedCustomers, abcEntity, abcMetric]);

  const expiryRows = useMemo(() => {
    return enrichedItems
      .map((i) => {
        const g = Number(i.giorniScadenza) || 999;
        const fascia = g <= 30 ? "0-30gg" : g <= 90 ? "31-90gg" : ">90gg";
        return { ...i, fasciaScadenza: fascia };
      })
      .filter((i) => expiryBand === "ALL" || i.fasciaScadenza === expiryBand)
      .sort((a, b) => (Number(a.giorniScadenza) || 999) - (Number(b.giorniScadenza) || 999));
  }, [enrichedItems, expiryBand]);

  const handleFileImport = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const nowStr = new Date().toLocaleString("it-IT", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const detectedDate = extractDDMMFromFilename(file.name);
    const effectiveMode =
      uploadModeOverride !== "auto"
        ? uploadModeOverride
        : detectedDate
        ? "delta"
        : "storico";

    const docDateToApply =
      detectedDate ||
      (manualDDMM && /^\d{4}$/.test(manualDDMM)
        ? `${manualDDMM.slice(0, 2)}/${manualDDMM.slice(2, 4)}/2026`
        : lastDocClientiDate);

    try {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      const upperName = file.name.toUpperCase();
      let importedCount = 0;

      if (upperName.includes("FORNITOR")) {
        setLastDocFornitoriDate(docDateToApply);
      } else if (upperName.includes("CLIENT")) {
        setLastDocClientiDate(docDateToApply);
      } else {
        setLastDocClientiDate(docDateToApply);
        setLastDocFornitoriDate(docDateToApply);
      }

      const parsedArticles = [];
      for (const line of lines.slice(0, 400)) {
        const sep = line.includes(";") ? ";" : line.includes(",") ? "," : null;
        if (!sep) continue;
        const cols = line.split(sep).map((c) => c.replace(/^"|"$/g, "").trim());
        if (cols.length >= 4 && /^[A-Z]{2,5}[-_A-Z0-9]{2,}$/i.test(cols[0])) {
          const giac = parseFloat(String(cols[2] || "10").replace(",", "."));
          const scortaMin = parseFloat(String(cols[3] || "15").replace(",", "."));
          const consumo = parseFloat(String(cols[4] || "0.8").replace(",", "."));
          const listino = parseFloat(String(cols[5] || "120").replace(",", "."));
          if (!Number.isNaN(giac) && !Number.isNaN(listino)) {
            parsedArticles.push({
              codArticolo: cols[0].toUpperCase(),
              descrizione: cols[1] || `Articolo ${cols[0].toUpperCase()}`,
              codFornitore: "",
              giacenza: giac,
              scortaMinima: Number.isNaN(scortaMin) ? 15 : scortaMin,
              consumoMedioGiornaliero: Number.isNaN(consumo) || consumo <= 0 ? 0.5 : consumo,
              giorniCopertura:
                Number.isNaN(consumo) || consumo <= 0 ? 45 : Math.max(1, Math.round(giac / consumo)),
              prezzoListinoAcquisto: listino,
              sconti: [15, 5, 0, 0],
              prezzoVenditaMedio: Number((listino * 1.15).toFixed(2)),
              venditeUnitaYtd: Math.max(10, Math.round(giac * 3)),
              classeXyz: "Y",
              lottoScadenza: "2027-06-30",
              giorniScadenza: 213,
            });
          }
        }
      }

      if (parsedArticles.length > 0) {
        importedCount = parsedArticles.length;
        setItems((prev) => {
          if (effectiveMode === "storico") {
            return parsedArticles;
          }
          const map = new Map(prev.map((p) => [p.codArticolo, { ...p }]));
          parsedArticles.forEach((inc) => {
            if (map.has(inc.codArticolo)) {
              const existing = map.get(inc.codArticolo);
              const nextGiac = inc.giacenza;
              const nextCons = inc.consumoMedioGiornaliero || existing.consumoMedioGiornaliero;
              map.set(inc.codArticolo, {
                ...existing,
                descrizione: inc.descrizione || existing.descrizione,
                giacenza: nextGiac,
                scortaMinima: inc.scortaMinima ?? existing.scortaMinima,
                consumoMedioGiornaliero: nextCons,
                giorniCopertura: Math.max(1, Math.round(nextGiac / Math.max(0.05, nextCons))),
                prezzoListinoAcquisto: inc.prezzoListinoAcquisto || existing.prezzoListinoAcquisto,
              });
            } else {
              map.set(inc.codArticolo, inc);
            }
          });
          return Array.from(map.values());
        });
      }

      setLastAcquisitionDate(nowStr);
      const infoMsg = `${file.name} elaborato in modalità ${effectiveMode.toUpperCase()} (righe articolo rilevate: ${importedCount}, data doc: ${docDateToApply}).`;
      setDetectedInfo(infoMsg);
      showToast(infoMsg);
    } catch (err) {
      const errMsg = `Errore durante la lettura di ${file.name}: ${err.message}`;
      setDetectedInfo(errMsg);
      showToast(errMsg);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSaveSnapshotLocal = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      lastAcquisitionDate,
      lastDocClientiDate,
      lastDocFornitoriDate,
      items,
      suppliers,
      customers,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      showToast("Snapshot salvato in locale e pronto per la condivisione JSON.");
    } catch {
      showToast("Impossibile salvare in localStorage.");
    }
  };

  const handleDownloadSnapshotJson = () => {
    const payload = {
      app: "riordino-commerciale-evo",
      exportedAt: new Date().toISOString(),
      lastAcquisitionDate,
      lastDocClientiDate,
      lastDocFornitoriDate,
      items,
      suppliers,
      customers,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `snapshot-riordino-commerciale-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("File Snapshot JSON scaricato per condivisione sul repository / team.");
  };

  const handleImportSnapshotJson = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed.items)) setItems(parsed.items);
      if (Array.isArray(parsed.suppliers)) setSuppliers(parsed.suppliers);
      if (Array.isArray(parsed.customers)) setCustomers(parsed.customers);
      if (parsed.lastAcquisitionDate) setLastAcquisitionDate(parsed.lastAcquisitionDate);
      if (parsed.lastDocClientiDate) setLastDocClientiDate(parsed.lastDocClientiDate);
      if (parsed.lastDocFornitoriDate) setLastDocFornitoriDate(parsed.lastDocFornitoriDate);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      showToast(`Snapshot JSON "${file.name}" importato e sincronizzato.`);
    } catch (err) {
      showToast(`Snapshot JSON non valido: ${err.message}`);
    } finally {
      if (snapshotInputRef.current) snapshotInputRef.current.value = "";
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900">
                Riordino &amp; Commerciale EVO
              </h1>
              <p className="text-xs text-slate-500">
                Scorte, Lead Time, Rotazione Articoli (≤30 / 31–60 / &gt;60gg) &amp; Clienti per Pagamento
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <RefreshCw className="h-3.5 w-3.5 text-emerald-600" />
              <span className="text-slate-500">Ultima acquisizione:</span>
              <strong className="font-semibold text-slate-800">{lastAcquisitionDate}</strong>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <Calendar className="h-3.5 w-3.5 text-sky-600" />
              <span className="text-slate-500">Ultima reg. doc (CLI / FOR):</span>
              <strong className="font-semibold text-slate-800">
                {lastDocClientiDate} / {lastDocFornitoriDate}
              </strong>
            </div>
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto border-t border-slate-100 px-4 py-1.5 text-sm">
          {[
            { id: "riordino", label: "Riordino & Lead Time", icon: Package },
            { id: "commerciale", label: "Commerciale, Rotazione & Clienti", icon: TrendingUp },
            { id: "abc", label: "Classificazione ABC / XYZ", icon: GitBranch },
            { id: "scadenze", label: "Scadenze & Lotti", icon: Clock },
            { id: "dati", label: "Storico, Delta (_DDMM) & Snapshot", icon: Database },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 font-medium transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {toastMessage && (
        <div className="mx-auto mt-3 max-w-7xl px-4">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Articoli in Proposta Riordino</span>
              <Truck className="h-4 w-4 text-slate-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {kpis.daRiordinare} / {kpis.totaleArticoli}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Valore netto stimato: <strong>{formatEur(kpis.valoreRiordinoTot)}</strong>
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Fornitori Non Censiti (Fallback)</span>
              <ShieldAlert className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{kpis.orfaniNonCensiti}</div>
            <p className="mt-1 text-xs text-slate-500">
              Risolti per prefisso 3 car. o marcati &ldquo;Da censire&rdquo;
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Fatturato Clienti YTD</span>
              <Users className="h-4 w-4 text-sky-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {formatEur(kpis.fatturatoClientiTot)}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Suddivisi in Piccoli (≤30), Medi (31–60), Grandi (&gt;60gg)
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Margine Medio Clienti</span>
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {kpis.margineMedioClienti.toFixed(1)}%
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Calcolato su costo netto a 4 sconti a cascata
            </p>
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="relative min-w-[240px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca codice articolo, descrizione, fornitore o cliente..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-slate-400 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Rotazione articolo:</span>
            {[
              { id: "ALL", label: "Tutti" },
              { id: "VELOCI", label: "Veloci (≤30gg)" },
              { id: "LENTI", label: "Lenti (31–60gg)" },
              { id: "FERMI", label: "Fermi (>60gg)" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRotationFilter(f.id)}
                className={`rounded-lg px-2.5 py-1.5 font-medium transition ${
                  rotationFilter === f.id
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </section>

        {activeTab === "riordino" && (
          <section className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Dettaglio Fabbisogno e Proposta Riordino
                  </h2>
                  <p className="text-xs text-slate-500">
                    Associazione fornitore tramite codice, prefisso articolo (3 caratteri) o marcatura esplicita se non censito.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-3 py-2.5 font-semibold">Articolo</th>
                      <th className="px-3 py-2.5 font-semibold">Fornitore Risolto</th>
                      <th className="px-3 py-2.5 font-semibold">Criterio</th>
                      <th className="px-3 py-2.5 text-right font-semibold">LT (gg)</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Giacenza</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Scorta Min.</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Copertura</th>
                      <th className="px-3 py-2.5 font-semibold">Rotazione</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Costo Netto</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Proposta Riordino</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredReorderRows.map((row) => (
                      <tr key={row.codArticolo} className="hover:bg-slate-50/80">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{row.codArticolo}</div>
                          <div className="text-slate-500">{row.descrizione}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 font-medium ${
                              row.isMissing
                                ? "bg-amber-100 text-amber-900"
                                : "bg-slate-100 text-slate-800"
                            }`}
                          >
                            {row.supplier.ragioneSociale}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{row.matchedBy}</td>
                        <td className="px-3 py-2.5 text-right font-medium text-slate-800">
                          {row.supplier.leadTimeGiorni} gg
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-800">{row.giacenza}</td>
                        <td className="px-3 py-2.5 text-right text-slate-600">{row.scortaMinima}</td>
                        <td className="px-3 py-2.5 text-right font-medium text-slate-800">
                          {row.giorniCopertura} gg
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 font-semibold ${
                              row.rotation.code === "VELOCI"
                                ? "bg-emerald-100 text-emerald-800"
                                : row.rotation.code === "LENTI"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {row.rotation.label} ({row.rotation.range})
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-800">
                          {formatEur(row.costoNetto)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <span className="inline-block rounded-lg bg-slate-900 px-2.5 py-1 font-bold text-white">
                            {row.propostaRiordino} pz
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {activeTab === "commerciale" && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-base font-bold text-slate-900">
                  Classificazione Articoli per Consumo / Copertura
                </h3>
                <p className="mb-4 text-xs text-slate-500">
                  Veloci (≤30gg), Lenti (31–60gg), Fermi (&gt;60gg)
                </p>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={rotationSummaryChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="categoria" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="articoli" name="N. Articoli" fill="#0f172a" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="valoreGiacenza" name="Giacenza Netta (€)" fill="#0284c7" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Classificazione Clienti per Termini di Pagamento
                    </h3>
                    <p className="text-xs text-slate-500">
                      Piccoli (≤30gg), Medi (31–60gg), Grandi (&gt;60gg)
                    </p>
                  </div>
                  <div className="flex gap-1 text-xs">
                    {[
                      { id: "ALL", label: "Tutti" },
                      { id: "PICCOLI", label: "Piccoli (≤30)" },
                      { id: "MEDI", label: "Medi (31–60)" },
                      { id: "GRANDI", label: "Grandi (>60)" },
                    ].map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPaymentFilter(p.id)}
                        className={`rounded-lg px-2 py-1 font-medium ${
                          paymentFilter === p.id
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={paymentSummaryChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="fascia" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="fatturato" name="Fatturato YTD (€)" fill="#059669" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-base font-bold text-slate-900">
                Analisi Margini Articoli (Costo Netto a 4 Sconti)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-3 py-2 font-semibold">Articolo</th>
                      <th className="px-3 py-2 font-semibold">Classe Rotazione</th>
                      <th className="px-3 py-2 text-right font-semibold">Listino</th>
                      <th className="px-3 py-2 font-semibold">4 Sconti (%)</th>
                      <th className="px-3 py-2 text-right font-semibold">Costo Netto</th>
                      <th className="px-3 py-2 text-right font-semibold">Prezzo Vendita</th>
                      <th className="px-3 py-2 text-right font-semibold">Margine %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredReorderRows.map((it) => (
                      <tr key={it.codArticolo}>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {it.codArticolo} — {it.descrizione}
                        </td>
                        <td className="px-3 py-2">{it.rotation.label}</td>
                        <td className="px-3 py-2 text-right">{formatEur(it.prezzoListinoAcquisto)}</td>
                        <td className="px-3 py-2 text-slate-600">
                          {(it.sconti || [0, 0, 0, 0]).join(" / ")}%
                        </td>
                        <td className="px-3 py-2 text-right font-medium">
                          {formatEur(it.costoNetto)}
                        </td>
                        <td className="px-3 py-2 text-right">{formatEur(it.prezzoVenditaMedio)}</td>
                        <td
                          className={`px-3 py-2 text-right font-bold ${
                            it.marginePct >= 15 ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          {it.marginePct.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-base font-bold text-slate-900">
                Portafoglio Clienti per Termini di Pagamento
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="px-3 py-2 font-semibold">Cliente</th>
                      <th className="px-3 py-2 text-right font-semibold">Giorni Pag.</th>
                      <th className="px-3 py-2 font-semibold">Fascia Cliente</th>
                      <th className="px-3 py-2 text-right font-semibold">Fatturato YTD</th>
                      <th className="px-3 py-2 text-right font-semibold">Margine %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCustomers.map((c) => (
                      <tr key={c.codCliente}>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {c.codCliente} — {c.ragioneSociale}
                        </td>
                        <td className="px-3 py-2 text-right">{c.giorniPagamento} gg</td>
                        <td className="px-3 py-2">
                          <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-semibold text-sky-900">
                            {c.segmento.label} ({c.segmento.range})
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {formatEur(c.fatturatoYtd)}
                        </td>
                        <td className="px-3 py-2 text-right font-medium text-emerald-700">
                          {Number(c.marginePct).toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {activeTab === "abc" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Classificazione ABC</h2>
                <p className="text-xs text-slate-500">
                  Analisi di Pareto su Articoli, Fornitori o Clienti (80% / 15% / 5%).
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <select
                  value={abcEntity}
                  onChange={(e) => setAbcEntity(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium"
                >
                  <option value="articles">Articoli</option>
                  <option value="suppliers">Fornitori</option>
                  <option value="customers">Clienti</option>
                </select>
                <select
                  value={abcMetric}
                  onChange={(e) => setAbcMetric(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium"
                >
                  <option value="value">Valore / Fatturato</option>
                  <option value="margin">Margine Stimato</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-2 font-semibold">Classe</th>
                    <th className="px-3 py-2 font-semibold">Codice</th>
                    <th className="px-3 py-2 font-semibold">Descrizione / Ragione Sociale</th>
                    <th className="px-3 py-2 font-semibold">Dettaglio</th>
                    <th className="px-3 py-2 text-right font-semibold">Valore (€)</th>
                    <th className="px-3 py-2 text-right font-semibold">Quota %</th>
                    <th className="px-3 py-2 text-right font-semibold">Cumulata %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {abcRows.map((r) => (
                    <tr key={`${r.codice}-${r.nome}`}>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 font-bold ${
                            r.classeAbc === "A"
                              ? "bg-emerald-100 text-emerald-900"
                              : r.classeAbc === "B"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-slate-200 text-slate-800"
                          }`}
                        >
                          Classe {r.classeAbc}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-medium">{r.codice}</td>
                      <td className="px-3 py-2">{r.nome}</td>
                      <td className="px-3 py-2 text-slate-500">{r.extra}</td>
                      <td className="px-3 py-2 text-right font-semibold">{formatEur(r.valore)}</td>
                      <td className="px-3 py-2 text-right">{r.sharePct.toFixed(1)}%</td>
                      <td className="px-3 py-2 text-right font-medium">{r.cumPct.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === "scadenze" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Monitoraggio Scadenze &amp; Lotti</h2>
                <p className="text-xs text-slate-500">
                  Fasce di scadenza 0–30 giorni, 31–90 giorni e oltre 90 giorni.
                </p>
              </div>
              <div className="flex gap-1.5 text-xs">
                {[
                  { id: "ALL", label: "Tutte" },
                  { id: "0-30gg", label: "0–30 gg" },
                  { id: "31-90gg", label: "31–90 gg" },
                  { id: ">90gg", label: "> 90 gg" },
                ].map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setExpiryBand(b.id)}
                    className={`rounded-lg px-2.5 py-1.5 font-medium ${
                      expiryBand === b.id
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-2 font-semibold">Articolo</th>
                    <th className="px-3 py-2 font-semibold">Data Scadenza</th>
                    <th className="px-3 py-2 text-right font-semibold">Giorni Residui</th>
                    <th className="px-3 py-2 font-semibold">Fascia</th>
                    <th className="px-3 py-2 text-right font-semibold">Giacenza</th>
                    <th className="px-3 py-2 text-right font-semibold">Valore Netto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expiryRows.map((row) => (
                    <tr key={row.codArticolo}>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {row.codArticolo} — {row.descrizione}
                      </td>
                      <td className="px-3 py-2">{row.lottoScadenza || "N/D"}</td>
                      <td className="px-3 py-2 text-right font-semibold">{row.giorniScadenza} gg</td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${
                            row.fasciaScadenza === "0-30gg"
                              ? "bg-rose-100 text-rose-800"
                              : row.fasciaScadenza === "31-90gg"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {row.fasciaScadenza}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">{row.giacenza}</td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {formatEur(row.valoreGiacenzaNetto)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === "dati" && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-bold text-slate-900">
                  Importazione Storico e Delta (_DDMM)
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Carica il file storico (senza suffisso data) o un aggiornamento delta con suffisso <strong>_DDMM</strong> (es. <code className="rounded bg-slate-100 px-1">__NOMERPT_CLIENTI___2911.xls</code>) senza rinominare i file originali.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Modalità importazione
                    </label>
                    <select
                      value={uploadModeOverride}
                      onChange={(e) => setUploadModeOverride(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <option value="auto">Automatica (rileva _DDMM dal nome)</option>
                      <option value="storico">Storico (sostituisce baseline)</option>
                      <option value="delta">Delta (aggiorna / unisce su chiave)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Suffisso data fallback (DDMM)
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={manualDDMM}
                      onChange={(e) => setManualDDMM(e.target.value.replace(/\D/g, ""))}
                      placeholder="es. 2911"
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileImport}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Seleziona File Storico / Delta</span>
                  </button>
                </div>

                <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                  <span>{detectedInfo}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-bold text-slate-900">
                  Sincronizzazione e Condivisione Snapshot JSON
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Salva lo stato elaborato in locale, esporta un file JSON da caricare/condividere sul repository o con il team, oppure importa uno snapshot esistente.
                </p>

                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleSaveSnapshotLocal}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    <span>Salva Stato Locale</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadSnapshotJson}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Download className="h-4 w-4" />
                    <span>Esporta Snapshot JSON</span>
                  </button>

                  <input
                    ref={snapshotInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportSnapshotJson}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => snapshotInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Share2 className="h-4 w-4" />
                    <span>Importa Snapshot JSON</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
