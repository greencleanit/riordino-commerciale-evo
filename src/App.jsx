import React, { useEffect, useMemo, useState } from "react";
import CaricamentoFlussi from "./components/CaricamentoFlussi";
import OrdiniFornitori from "./components/OrdiniFornitori";
import { calcolaFabbisogno } from "./engine/fabbisognoCalc";
import { loadVaultState, saveVaultState } from "./sync/vaultDrive";

const SCRIPT_URL_STORAGE_KEY = "buyer_studio_apps_script_url_v1";

export default function App() {
  const [scriptUrl, setScriptUrl] = useState(() => {
    try {
      return localStorage.getItem(SCRIPT_URL_STORAGE_KEY) || "";
    } catch {
      return "";
    }
  });

  const [rows, setRows] = useState([]);
  const [overrides, setOverrides] = useState({});
  const [coperturaGiorni, setCoperturaGiorni] = useState(30);
  const [giorniPeriodo, setGiorniPeriodo] = useState(30);

  const [syncStatus, setSyncStatus] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);

  function handleScriptUrlChange(value) {
    setScriptUrl(value);
    try {
      localStorage.setItem(SCRIPT_URL_STORAGE_KEY, value);
    } catch {
      // Ignora errori storage
    }
  }

  async function handleLoadFromDrive(urlToUse = scriptUrl) {
    setIsSyncing(true);
    setSyncStatus("Caricamento stato in corso...");
    try {
      const res = await loadVaultState(urlToUse);
      if (res.state) {
        setRows(Array.isArray(res.state.rows) ? res.state.rows : []);
        setOverrides(
          res.state.overrides && typeof res.state.overrides === "object"
            ? res.state.overrides
            : {}
        );
      }
      if (res.ok) {
        setSyncStatus(
          res.source === "drive"
            ? `Stato caricato da Google Drive (${res.state?.updatedAt || "aggiornato"}).`
            : "Stato caricato dalla memoria locale del browser."
        );
      } else {
        setSyncStatus(
          `Avviso: ${res.error || "impossibile raggiungere Drive"}. Usato stato locale.`
        );
      }
    } finally {
      setIsSyncing(false);
    }
  }

  useEffect(() => {
    handleLoadFromDrive(scriptUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const calcolo = useMemo(() => {
    return calcolaFabbisogno(rows, {
      coperturaGiorni,
      giorniPeriodo,
      overrides,
    });
  }, [rows, coperturaGiorni, giorniPeriodo, overrides]);

  function handleUpdateOverride(codArticolo, patch) {
    setOverrides((prev) => {
      const current = prev[codArticolo] || {};
      return {
        ...prev,
        [codArticolo]: {
          ...current,
          ...patch,
        },
      };
    });
  }

  async function handleSaveToDrive() {
    setIsSyncing(true);
    setSyncStatus("Salvataggio su Google Drive in corso...");
    try {
      const res = await saveVaultState(scriptUrl, {
        rows,
        overrides,
        riepilogoFornitori: calcolo.proposte,
      });

      if (res.ok) {
        setSyncStatus(
          res.source === "drive"
            ? `Salvato su Google Drive alle ${new Date(res.updatedAt).toLocaleTimeString()}.`
            : "Salvato in locale (inserisci l'URL del Web App per salvare su Drive)."
        );
      } else {
        setSyncStatus(
          `Salvato in locale, ma errore Drive: ${res.error || "verifica l'URL o i permessi del Web App"}.`
        );
      }
    } finally {
      setIsSyncing(false);
    }
  }

  return (
    <div
      style={{
        maxWidth: 1200,
        margin: "0 auto",
        padding: 20,
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <header style={{ marginBottom: 20 }}>
        <h2 style={{ margin: "0 0 8px 0" }}>Buyer Studio — Gestione Riordino</h2>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            alignItems: "center",
            backgroundColor: "#f9fafb",
            border: "1px solid #e5e7eb",
            padding: 12,
            borderRadius: 8,
          }}
        >
          <label style={{ flex: "1 1 320px" }}>
            URL Web App Apps Script:{" "}
            <input
              type="text"
              placeholder="https://script.google.com/macros/s/.../exec"
              value={scriptUrl}
              onChange={(e) => handleScriptUrlChange(e.target.value)}
              style={{ width: "100%", padding: "6px 8px", marginTop: 4 }}
            />
          </label>

          <button
            type="button"
            onClick={() => handleLoadFromDrive(scriptUrl)}
            disabled={isSyncing}
            style={{ padding: "8px 12px", cursor: "pointer" }}
          >
            Carica Stato
          </button>

          <button
            type="button"
            onClick={handleSaveToDrive}
            disabled={isSyncing}
            style={{
              padding: "8px 14px",
              backgroundColor: "#059669",
              color: "#ffffff",
              border: "none",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            Salva su Drive
          </button>
        </div>

        {syncStatus && (
          <p style={{ margin: "8px 0 0 0", fontSize: 14, color: "#374151" }}>
            {syncStatus}
          </p>
        )}
      </header>

      <section
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 16,
          marginBottom: 20,
          alignItems: "center",
        }}
      >
        <label>
          Giorni periodo vendite:{" "}
          <input
            type="number"
            min={1}
            value={giorniPeriodo}
            onChange={(e) => setGiorniPeriodo(Math.max(1, Number(e.target.value) || 1))}
            style={{ width: 70, padding: "4px 6px" }}
          />
        </label>

        <label>
          Giorni copertura desiderata:{" "}
          <input
            type="number"
            min={1}
            value={coperturaGiorni}
            onChange={(e) => setCoperturaGiorni(Math.max(1, Number(e.target.value) || 1))}
            style={{ width: 70, padding: "4px 6px" }}
          />
        </label>

        <div style={{ fontSize: 14 }}>
          Articoli attivi: <strong>{calcolo.riepilogo.articoliAttivi}</strong> · Esclusi
          (COM/ADE/AMA/CON): <strong>{calcolo.riepilogo.articoliEsclusi}</strong> · Anomalie:{" "}
          <strong>{calcolo.riepilogo.anomalieRilevate}</strong> · Pezzi proposti:{" "}
          <strong>{calcolo.riepilogo.pezziDaOrdinare}</strong>
        </div>
      </section>

      {calcolo.anomalie.length > 0 && (
        <section
          style={{
            backgroundColor: "#fffbeb",
            border: "1px solid #fde68a",
            borderRadius: 8,
            padding: 12,
            marginBottom: 20,
          }}
        >
          <h4 style={{ margin: "0 0 6px 0", color: "#92400e" }}>
            Anomalie rilevate ({calcolo.anomalie.length})
          </h4>
          <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13 }}>
            {calcolo.anomalie.slice(0, 10).map((a, idx) => (
              <li key={`${a.codArticolo}-${a.tipo}-${idx}`}>
                <strong>{a.codArticolo}</strong> ({a.tipo}): {a.dettaglio}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div style={{ display: "grid", gap: 20 }}>
        <CaricamentoFlussi
          existingRows={rows}
          onRowsUpdated={(updatedRows) => setRows(updatedRows)}
        />

        <OrdiniFornitori
          proposte={calcolo.proposte}
          onUpdateOverride={handleUpdateOverride}
        />
      </div>
    </div>
  );
}
    </div>
  );
}

