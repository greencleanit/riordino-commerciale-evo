import React, { useState } from "react";
import {
  parseCsvTable,
  normalizeDocumentRows,
  upsertDocumentRows,
  isDeltaFile,
  extractDdMmSuffix,
} from "../engine/flussiReader";

export default function CaricamentoFlussi({
  existingRows = [],
  onRowsUpdated,
  delimiter = ";",
  skipRows = 0,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [lastBatchSummary, setLastBatchSummary] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);

  async function processFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) =>
      /\.(csv|txt)$/i.test(f.name)
    );

    if (files.length === 0) {
      setErrorMessage("Seleziona almeno un file .csv o .txt valido.");
      return;
    }

    setErrorMessage("");
    setStatusMessage("");
    setIsProcessing(true);

    try {
      let currentRows = Array.isArray(existingRows) ? existingRows : [];
      const summaries = [];

      for (const file of files) {
        const text = await file.text();
        const parsed = parseCsvTable(text, { delimiter, skipRows });
        const normalized = normalizeDocumentRows(parsed.rows, file.name);
        const result = upsertDocumentRows(currentRows, normalized);

        currentRows = result.rows;

        summaries.push({
          fileName: file.name,
          isDelta: isDeltaFile(file.name),
          ddmm: extractDdMmSuffix(file.name) || "-",
          parsedCount: normalized.length,
          inserted: result.inserted,
          updated: result.updated,
          total: result.total,
        });
      }

      setLastBatchSummary(summaries);
      setStatusMessage(
        `Elaborati ${files.length} file. Totale righe attive a sistema: ${currentRows.length}.`
      );

      if (typeof onRowsUpdated === "function") {
        onRowsUpdated(currentRows, summaries);
      }
    } catch (err) {
      setErrorMessage(
        err && err.message
          ? `Errore durante il caricamento: ${err.message}`
          : "Errore imprevisto durante la lettura del CSV."
      );
    } finally {
      setIsProcessing(false);
    }
  }

  function handleInputChange(e) {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
      e.target.value = "";
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  }

  return (
    <div style={{ border: "1px solid #d1d5db", borderRadius: 8, padding: 16 }}>
      <h3 style={{ marginTop: 0 }}>Caricamento Flussi CSV</h3>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        style={{
          border: isDragging ? "2px dashed #2563eb" : "2px dashed #9ca3af",
          backgroundColor: isDragging ? "#eff6ff" : "#f9fafb",
          borderRadius: 8,
          padding: 24,
          textAlign: "center",
          marginBottom: 12,
        }}
      >
        <p style={{ margin: "0 0 10px 0" }}>
          Trascina qui i file CSV (inclusi i file <strong>DELTA_</strong>) oppure scegli dal computer:
        </p>
        <input
          type="file"
          accept=".csv,.txt"
          multiple
          disabled={isProcessing}
          onChange={handleInputChange}
        />
      </div>

      {isProcessing && <p>Elaborazione flussi in corso...</p>}

      {errorMessage && (
        <div
          style={{
            color: "#991b1b",
            backgroundColor: "#fef2f2",
            border: "1px solid #fecaca",
            padding: 10,
            borderRadius: 6,
            marginBottom: 12,
          }}
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div
          style={{
            color: "#065f46",
            backgroundColor: "#ecfdf5",
            border: "1px solid #a7f3d0",
            padding: 10,
            borderRadius: 6,
            marginBottom: 12,
          }}
        >
          {statusMessage}
        </div>
      )}

      {lastBatchSummary.length > 0 && (
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 14,
          }}
        >
          <thead>
            <tr style={{ backgroundColor: "#f3f4f6", textAlign: "left" }}>
              <th style={{ padding: 8, borderBottom: "1px solid #d1d5db" }}>File</th>
              <th style={{ padding: 8, borderBottom: "1px solid #d1d5db" }}>Tipo</th>
              <th style={{ padding: 8, borderBottom: "1px solid #d1d5db" }}>DDMM</th>
              <th style={{ padding: 8, borderBottom: "1px solid #d1d5db" }}>Righe lette</th>
              <th style={{ padding: 8, borderBottom: "1px solid #d1d5db" }}>Inserite</th>
              <th style={{ padding: 8, borderBottom: "1px solid #d1d5db" }}>Aggiornate</th>
              <th style={{ padding: 8, borderBottom: "1px solid #d1d5db" }}>Totale</th>
            </tr>
          </thead>
          <tbody>
            {lastBatchSummary.map((item, idx) => (
              <tr key={`${item.fileName}-${idx}`}>
                <td style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>{item.fileName}</td>
                <td style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>
                  {item.isDelta ? "DELTA" : "Flusso"}
                </td>
                <td style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>{item.ddmm}</td>
                <td style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>{item.parsedCount}</td>
                <td style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>{item.inserted}</td>
                <td style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>{item.updated}</td>
                <td style={{ padding: 8, borderBottom: "1px solid #e5e7eb" }}>{item.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
