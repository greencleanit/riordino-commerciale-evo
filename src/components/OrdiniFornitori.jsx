import React, { useMemo, useState } from "react";

export default function OrdiniFornitori({
  proposte = [],
  onUpdateOverride,
}) {
  const [fornitoreFiltro, setFornitoreFiltro] = useState("TUTTI");
  const [ricercaArticolo, setRicercaArticolo] = useState("");
  const [soloDaOrdinare, setSoloDaOrdinare] = useState(true);

  const fornitoriDisponibili = useMemo(() => {
    const set = new Set();
    for (const p of proposte) {
      set.add(p.fornitoreNome || "DA ASSEGNARE");
    }
    return ["TUTTI", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [proposte]);

  const righeFiltrate = useMemo(() => {
    const q = ricercaArticolo.trim().toLowerCase();
    return proposte.filter((p) => {
      const forn = p.fornitoreNome || "DA ASSEGNARE";
      if (fornitoreFiltro !== "TUTTI" && forn !== fornitoreFiltro) {
        return false;
      }
      if (soloDaOrdinare && Number(p.qtaProposta || 0) <= 0) {
        return false;
      }
      if (
        q &&
        !String(p.codArticolo || "").toLowerCase().includes(q) &&
        !forn.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [proposte, fornitoreFiltro, ricercaArticolo, soloDaOrdinare]);

  const riepilogoFornitori = useMemo(() => {
    const map = new Map();
    for (const p of righeFiltrate) {
      const forn = p.fornitoreNome || "DA ASSEGNARE";
      if (!map.has(forn)) {
        map.set(forn, {
          fornitore: forn,
          articoli: 0,
          pezziTotali: 0,
          importoStimato: 0,
        });
      }
      const entry = map.get(forn);
      entry.articoli += 1;
      entry.pezziTotali += Number(p.qtaProposta || 0);
      entry.importoStimato += Number(p.importoTotale || 0);
    }
    return Array.from(map.values()).sort((a, b) => b.pezziTotali - a.pezziTotali);
  }, [righeFiltrate]);

  function handleQtyChange(codArticolo, value) {
    if (typeof onUpdateOverride !== "function") return;
    const parsed = value === "" ? "" : Math.max(0, Number(value));
    onUpdateOverride(codArticolo, {
      qtaProposta: Number.isNaN(parsed) ? 0 : parsed,
    });
  }

  function handleFornitoreChange(codArticolo, value) {
    if (typeof onUpdateOverride !== "function") return;
    onUpdateOverride(codArticolo, { fornitore: value });
  }

  function handleExportCsv() {
    const headers = [
      "Fornitore",
      "Cod. articolo",
      "Venduto",
      "Ricevuto",
      "Ordinato",
      "Giacenza stimata",
      "Qta calcolata",
      "Qta proposta",
      "Note",
    ];

    const lines = [
      headers.join(";"),
      ...righeFiltrate.map((p) =>
        [
          `"${String(p.fornitoreNome || "").replace(/"/g, '""')}"`,
          `"${String(p.codArticolo || "").replace(/"/g, '""')}"`,
          String(p.qtaVenduta ?? 0).replace(".", ","),
          String(p.qtaRicevuta ?? 0).replace(".", ","),
          String(p.qtaOrdinata ?? 0).replace(".", ","),
          String(p.giacenzaStimata ?? 0).replace(".", ","),
          String(p.qtaCalcolata ?? 0).replace(".", ","),
          String(p.qtaProposta ?? 0).replace(".", ","),
          `"${String(p.note || "").replace(/"/g, '""')}"`,
        ].join(";")
      ),
    ];

    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ordini_fornitori_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ border: "1px solid #d1d5db", borderRadius: 8, padding: 16 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 14,
        }}
      >
        <h3 style={{ margin: 0 }}>Ordini Fornitori (Proposta Riordino)</h3>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={righeFiltrate.length === 0}
          style={{
            padding: "8px 14px",
            borderRadius: 6,
            border: "1px solid #1d4ed8",
            backgroundColor: righeFiltrate.length === 0 ? "#93c5fd" : "#2563eb",
            color: "#ffffff",
            cursor: righeFiltrate.length === 0 ? "not-allowed" : "pointer",
          }}
        >
          Esporta CSV Fornitori ({righeFiltrate.length})
        </button>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 16,
          alignItems: "center",
        }}
      >
        <label>
          Fornitore:{" "}
          <select
            value={fornitoreFiltro}
            onChange={(e) => setFornitoreFiltro(e.target.value)}
            style={{ padding: "6px 8px", borderRadius: 4 }}
          >
            {fornitoriDisponibili.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>

        <label>
          Articolo / Fornitore:{" "}
          <input
            type="text"
            placeholder="Cerca codice o fornitore..."
            value={ricercaArticolo}
            onChange={(e) => setRicercaArticolo(e.target.value)}
            style={{ padding: "6px 8px", borderRadius: 4 }}
          />
        </label>

        <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <input
            type="checkbox"
            checked={soloDaOrdinare}
            onChange={(e) => setSoloDaOrdinare(e.target.checked)}
          />
          Solo con quantità da ordinare ({">"} 0)
        </label>
      </div>

      {riepilogoFornitori.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <h4 style={{ margin: "0 0 8px 0" }}>Riepilogo per Fornitore</h4>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {riepilogoFornitori.map((rf) => (
              <div
                key={rf.fornitore}
                style={{
                  border: "1px solid #e5e7eb",
                  backgroundColor: "#f9fafb",
                  borderRadius: 6,
                  padding: "8px 12px",
                  minWidth: 180,
                }}
              >
                <div style={{ fontWeight: 600 }}>{rf.fornitore}</div>
                <div style={{ fontSize: 13, color: "#4b5563" }}>
                  Articoli: {rf.articoli} · Pezzi: <strong>{rf.pezziTotali}</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ backgroundColor: "#f3f4f6", textAlign: "left" }}>
              <th style={{ padding: 8, borderBottom: "1px solid #d1d5db" }}>Articolo</th>
              <th style={{ padding: 8, borderBottom: "1px solid #d1d5db" }}>Fornitore</th>
              <th style={{ padding: 8, borderBottom: "1px solid #d1d5db" }}>Venduto</th>
              <th style={{ padding: 8, borderBottom: "1px solid #d1d5db" }}>Giacenza</th>
              <th style={{ padding: 8, borderBottom: "1px solid #d1d5db" }}>Ordinato</th>
              <th style={{ padding: 8, borderBottom: "1px solid #d1d5db" }}>Calcolato</th>
              <th style={{ padding: 8, borderBottom: "1px solid #d1d5db" }}>Qta Proposta</th>
            </tr>
          </thead>
          <tbody>
            {righeFiltrate.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: 14, textAlign: "center", color: "#6b7280" }}>
                  Nessun articolo corrisponde ai filtri selezionati.
                </td>
              </tr>
            ) : (
              righeFiltrate.map((p) => (
                <tr key={p.codArticolo}>
                  <td style={{ padding: 8, borderBottom: "1px solid #e5e7eb", fontWeight: 600 }}>
                    {p.codArticolo}
                  </td>
                  <td style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>
                    <input
                      type="text"
                      value={p.fornitoreNome || ""}
                      onChange={(e) => handleFornitoreChange(p.codArticolo, e.target.value)}
                      style={{ padding: "4px 6px", width: "100%", minWidth: 160 }}
                    />
                  </td>
                  <td style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>{p.qtaVenduta}</td>
                  <td style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>
                    {p.giacenzaStimata}
                  </td>
                  <td style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>{p.qtaOrdinata}</td>
                  <td style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>{p.qtaCalcolata}</td>
                  <td style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={p.qtaProposta}
                      onChange={(e) => handleQtyChange(p.codArticolo, e.target.value)}
                      style={{ padding: "4px 6px", width: 90 }}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
