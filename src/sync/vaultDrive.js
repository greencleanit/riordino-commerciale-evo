const LOCAL_STORAGE_KEY = "buyer_studio_vault_state_v1";

function loadLocalFallback() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveLocalFallback(payload) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignora eventuali errori di quota o storage non disponibile
  }
}

/**
 * Carica lo stato attivo dal Web App Google Apps Script (con fallback locale).
 * @param {string} scriptUrl - URL di distribuzione (Web App) di Google Apps Script
 */
export async function loadVaultState(scriptUrl) {
  const localData = loadLocalFallback();

  if (!scriptUrl || !String(scriptUrl).trim()) {
    return {
      ok: true,
      source: "local",
      state: localData || {
        rows: [],
        overrides: {},
        updatedAt: null,
      },
    };
  }

  try {
    const url = new URL(String(scriptUrl).trim());
    url.searchParams.set("action", "load");
    url.searchParams.set("t", String(Date.now()));

    const response = await fetch(url.toString(), {
      method: "GET",
      redirect: "follow",
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const state = data && data.state ? data.state : data;

    if (state && typeof state === "object") {
      saveLocalFallback(state);
      return {
        ok: true,
        source: "drive",
        state: {
          rows: Array.isArray(state.rows) ? state.rows : [],
          overrides:
            state.overrides && typeof state.overrides === "object"
              ? state.overrides
              : {},
          updatedAt: state.updatedAt || data.updatedAt || null,
        },
      };
    }

    throw new Error("Formato risposta non valido dal Web App.");
  } catch (err) {
    return {
      ok: false,
      source: "local",
      error: err && err.message ? err.message : "Errore di connessione a Drive.",
      state: localData || {
        rows: [],
        overrides: {},
        updatedAt: null,
      },
    };
  }
}

/**
 * Salva lo stato attivo e il riepilogo ordini fornitori su Google Drive tramite Apps Script.
 * @param {string} scriptUrl - URL di distribuzione (Web App) di Google Apps Script
 * @param {Object} payload - { rows, overrides, riepilogoFornitori }
 */
export async function saveVaultState(scriptUrl, payload = {}) {
  const normalizedPayload = {
    rows: Array.isArray(payload.rows) ? payload.rows : [],
    overrides:
      payload.overrides && typeof payload.overrides === "object"
        ? payload.overrides
        : {},
    riepilogoFornitori: Array.isArray(payload.riepilogoFornitori)
      ? payload.riepilogoFornitori
      : [],
    updatedAt: new Date().toISOString(),
  };

  saveLocalFallback(normalizedPayload);

  if (!scriptUrl || !String(scriptUrl).trim()) {
    return {
      ok: true,
      source: "local",
      updatedAt: normalizedPayload.updatedAt,
      message: "Salvato in locale (URL Apps Script non impostato).",
    };
  }

  try {
    const response = await fetch(String(scriptUrl).trim(), {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: JSON.stringify({
        action: "save",
        createArchiveCopy: true,
        payload: normalizedPayload,
      }),
      redirect: "follow",
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const result = await response.json().catch(() => ({ ok: true }));

    if (result && result.ok === false) {
      throw new Error(result.error || "Salvataggio rifiutato da Apps Script.");
    }

    return {
      ok: true,
      source: "drive",
      updatedAt: normalizedPayload.updatedAt,
      result,
    };
  } catch (err) {
    return {
      ok: false,
      source: "local",
      updatedAt: normalizedPayload.updatedAt,
      error:
        err && err.message
          ? err.message
          : "Errore durante il salvataggio su Google Drive.",
    };
  }
}nte il salvataggio su Google Drive.",
    };
  }
}
