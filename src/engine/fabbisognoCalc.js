export const EXCLUDED_PREFIXES = ["COM", "ADE", "AMA", "CON"];

export function isExcludedArticle(codArticolo) {
  const code = String(codArticolo || "").trim().toUpperCase();
  if (!code) return true;
  return EXCLUDED_PREFIXES.some((prefix) => code.startsWith(prefix));
}

export function toNumber(val, fallback = 0) {
  if (val === null || val === undefined || val === "") return fallback;
  if (typeof val === "number") return Number.isFinite(val) ? val : fallback;
  const cleaned = String(val)
    .trim()
    .replace(/\u00a0/g, "")
    .replace(/€/g, "")
    .replace(/\s+/g, "");
  if (!cleaned) return fallback;
  const normalized =
    cleaned.includes(",") && cleaned.includes(".")
      ? cleaned.replace(/\./g, "").replace(",", ".")
      : cleaned.replace(",", ".");
  const n = Number(normalized);
  return Number.isFinite(n) ? n : fallback;
}

export function roundToPack(qty, packSize = 1) {
  const safeQty = Math.max(0, toNumber(qty, 0));
  const pack = Math.max(1, Math.floor(toNumber(packSize, 1)));
  if (safeQty === 0) return 0;
  return Math.ceil(safeQty / pack) * pack;
}

/**
 * Calcola il fabbisogno e la proposta d'ordine partendo da righe normalizzate
 * provenienti da flussiReader.js e da eventuali override salvati nello stato.
 *
 * @param {Array} rows - Righe normalizzate dei flussi
 * @param {Object} options - Parametri di calcolo e override
 * @param {number} options.coperturaGiorni - Giorni di copertura desiderati (default: 30)
 * @param {number} options.giorniPeriodo - Giorni coperti dai dati di vendita (default: 30)
 * @param {Object} options.overrides - Mappa { [codArticolo]: { qtaProposta, fornitore, note } }
 */
export function calcolaFabbisogno(rows = [], options = {}) {
  const coperturaGiorni = Math.max(1, toNumber(options.coperturaGiorni, 30));
  const giorniPeriodo = Math.max(1, toNumber(options.giorniPeriodo, 30));
  const overrides = options.overrides || {};

  const esclusi = [];
  const anomalie = [];
  const byArticolo = new Map();

  for (const row of rows) {
    const codArt = String(row.codArticolo || row.codiceArticolo || "").trim().toUpperCase();
    if (!codArt) continue;

    if (isExcludedArticle(codArt)) {
      esclusi.push({
        codArticolo: codArt,
        motivo: `Prefisso escluso (${EXCLUDED_PREFIXES.find((p) => codArt.startsWith(p))})`,
        sourceFile: row.sourceFile || "",
      });
      continue;
    }

    if (!byArticolo.has(codArt)) {
      byArticolo.set(codArt, {
        codArticolo: codArt,
        fornitoreCod: "",
        fornitoreNome: "",
        qtaVenduta: 0,
        qtaOrdinata: 0,
        qtaRicevuta: 0,
        giacenzaStimata: 0,
        importoTotale: 0,
        margineTotale: 0,
        packSize: 1,
        ultimoDocData: row.dataDoc || "",
        righeConteggiate: 0,
      });
    }

    const item = byArticolo.get(codArt);
    item.righeConteggiate += 1;

    const qta = toNumber(row.qta, 0);
    const importo = toNumber(row.importoRiga, 0);
    const margine = toNumber(row.margineTotale, 0);
    const tipoCf = String(row.tipoCf || "").trim().toUpperCase();
    const tipoDoc = String(row.tipoDoc || "").trim().toUpperCase();

    item.importoTotale += importo;
    item.margineTotale += margine;

    if (row.dataDoc && (!item.ultimoDocData || row.dataDoc > item.ultimoDocData)) {
      item.ultimoDocData = row.dataDoc;
    }

    // Classificazione base movimenti: clienti (C/vendite) vs fornitori (F/acquisti)
    if (tipoCf === "F" || tipoDoc.includes("ORD") || tipoDoc.includes("FTF") || tipoDoc.includes("DDT")) {
      if (row.ragioneSociale && !item.fornitoreNome) {
        item.fornitoreNome = row.ragioneSociale;
      }
      if (row.cliFor && !item.fornitoreCod) {
        item.fornitoreCod = row.cliFor;
      }
      if (tipoDoc.includes("ORD")) {
        item.qtaOrdinata += Math.abs(qta);
      } else {
        item.qtaRicevuta += qta;
      }
    } else {
      item.qtaVenduta += Math.abs(qta);
      if (!item.fornitoreNome && row.ragioneSociale) {
        item.fornitoreNome = row.ragioneSociale;
      }
    }
  }

  const proposte = [];

  for (const item of byArticolo.values()) {
    const ov = overrides[item.codArticolo] || {};
    const fornitoreNome = ov.fornitore || item.fornitoreNome || "DA ASSEGNARE";
    const giacenzaStimata = item.qtaRicevuta - item.qtaVenduta;
    const mediaGiornaliera = item.qtaVenduta / giorniPeriodo;
    const fabbisognoPeriodo = mediaGiornaliera * coperturaGiorni;
    const fabbisognoNetto = Math.max(0, fabbisognoPeriodo - giacenzaStimata - item.qtaOrdinata);
    const qtaCalcolata = roundToPack(fabbisognoNetto, item.packSize);

    const qtaProposta =
      ov.qtaProposta !== undefined && ov.qtaProposta !== null && ov.qtaProposta !== ""
        ? Math.max(0, toNumber(ov.qtaProposta, qtaCalcolata))
        : qtaCalcolata;

    if (!item.fornitoreNome && !ov.fornitore) {
      anomalie.push({
        codArticolo: item.codArticolo,
        tipo: "FORNITORE_MANCANTE",
        dettaglio: "Nessun fornitore associato nei flussi o negli override.",
      });
    }

    if (giacenzaStimata < 0) {
      anomalie.push({
        codArticolo: item.codArticolo,
        tipo: "GIACENZA_NEGATIVA",
        dettaglio: `Giacenza stimata negativa (${giacenzaStimata.toFixed(2)}). Verificare carichi/scarichi.`,
      });
    }

    proposte.push({
      codArticolo: item.codArticolo,
      fornitoreCod: item.fornitoreCod,
      fornitoreNome,
      qtaVenduta: Number(item.qtaVenduta.toFixed(2)),
      qtaOrdinata: Number(item.qtaOrdinata.toFixed(2)),
      qtaRicevuta: Number(item.qtaRicevuta.toFixed(2)),
      giacenzaStimata: Number(giacenzaStimata.toFixed(2)),
      mediaGiornaliera: Number(mediaGiornaliera.toFixed(4)),
      fabbisognoNetto: Number(fabbisognoNetto.toFixed(2)),
      qtaCalcolata,
      qtaProposta,
      importoTotale: Number(item.importoTotale.toFixed(2)),
      margineTotale: Number(item.margineTotale.toFixed(2)),
      ultimoDocData: item.ultimoDocData,
      hasOverride: ov.qtaProposta !== undefined || Boolean(ov.fornitore),
      note: ov.note || "",
    });
  }

  proposte.sort((a, b) => b.qtaProposta - a.qtaProposta || a.codArticolo.localeCompare(b.codArticolo));

  return {
    proposte,
    esclusi,
    anomalie,
    riepilogo: {
      articoliAttivi: proposte.length,
      articoliEsclusi: esclusi.length,
      anomalieRilevate: anomalie.length,
      pezziDaOrdinare: proposte.reduce((acc, p) => acc + p.qtaProposta, 0),
    },
  };
}
