"use client";

import { useEffect, useRef, useState } from "react";
import {
  buildCsvTemplate,
  CSV_LIMITS,
  parseInventoryCsv,
  type CsvParseResult,
} from "@/lib/csv";
import { formatDateShort } from "@/lib/date";
import { downloadTextFile } from "@/lib/download";
import type { InventoryItem } from "@/lib/types";
import { Icon } from "./icons";

interface ImportDialogProps {
  open: boolean;
  onClose: () => void;
  onApply: (items: InventoryItem[]) => void;
  today: string;
  storeName: string;
}

export function ImportDialog({ open, onClose, onApply, today, storeName }: ImportDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<CsvParseResult | null>(null);
  const [fileError, setFileError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setFileName("");
    setResult(null);
    setFileError("");
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }, [open]);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setFileError("");
    setResult(null);
    setFileName(file.name);

    if (file.size > CSV_LIMITS.maxBytes) {
      setFileError("That file is larger than 256 KB. Split the sheet and try again.");
      return;
    }
    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      setFileError("Choose a .csv file exported from your spreadsheet.");
      return;
    }

    setBusy(true);
    try {
      const text = await file.text();
      setResult(parseInventoryCsv(text, today));
    } catch {
      setFileError("Could not read that file. Try exporting it again as CSV.");
    } finally {
      setBusy(false);
    }
  }

  function downloadTemplate() {
    downloadTextFile(
      "shopsense-inventory-template.csv",
      buildCsvTemplate(today),
      "text/csv;charset=utf-8",
    );
  }

  function apply() {
    if (!result?.ok) return;
    onApply(result.items);
    onClose();
  }

  const errors = result?.errors ?? [];
  const warnings = result?.warnings ?? [];

  return (
    <dialog
      ref={dialogRef}
      className="import-dialog"
      aria-labelledby="import-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className="dialog-head">
        <div>
          <p className="eyebrow">Bring your own sheet</p>
          <h2 id="import-title">Import today&apos;s stock</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label="Close import dialog"
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      <div className="dialog-body">
        <p className="dialog-lede">
          Add or replace the inventory for <strong>{storeName}</strong>. ShopSense validates
          every row, then triages it locally.
        </p>

        <label
          className="dropzone"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            void handleFile(event.dataTransfer.files?.[0]);
          }}
        >
          <span className="dropzone-icon">
            <Icon name="upload" size={22} />
          </span>
          <span className="dropzone-title">
            {busy ? "Reading file…" : fileName || "Choose a CSV file"}
          </span>
          <span className="dropzone-sub">
            Drag and drop or browse · max 256 KB · {CSV_LIMITS.maxRows} rows
          </span>
          <input
            ref={inputRef}
            id="csv-file"
            className="sr-only"
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
        </label>

        {fileError && (
          <p className="form-error" role="alert">
            <Icon name="alert" size={16} />
            {fileError}
          </p>
        )}

        {result && (
          <div className="import-result" aria-live="polite">
            {result.ok ? (
              <p className="form-success">
                <Icon name="check" size={16} />
                {result.items.length} products ready to triage.
              </p>
            ) : (
              <p className="form-error" role="alert">
                <Icon name="alert" size={16} />
                Fix {errors.length} {errors.length === 1 ? "issue" : "issues"} before importing.
              </p>
            )}

            {errors.length > 0 && (
              <ul className="issue-list">
                {errors.slice(0, 6).map((issue, index) => (
                  <li key={`${issue.row}-${index}`}>
                    <span>{issue.row > 0 ? `Row ${issue.row}` : "File"}</span>
                    {issue.message}
                  </li>
                ))}
              </ul>
            )}

            {warnings.length > 0 && (
              <details className="warning-details">
                <summary>
                  {warnings.length} {warnings.length === 1 ? "warning" : "warnings"} — safe to
                  import
                </summary>
                <ul className="issue-list warning-list">
                  {warnings.slice(0, 6).map((issue, index) => (
                    <li key={`${issue.row}-${index}`}>
                      <span>{issue.row > 0 ? `Row ${issue.row}` : "File"}</span>
                      {issue.message}
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {result.ok && result.items.length > 0 && (
              <div className="preview-wrap">
                <table className="preview-table">
                  <caption className="sr-only">
                    Preview of the first three imported products
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Product</th>
                      <th scope="col">Stock</th>
                      <th scope="col">Expiry</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.items.slice(0, 3).map((item) => (
                      <tr key={item.id}>
                        <td>{item.name}</td>
                        <td>
                          {item.stock} {item.unit}
                        </td>
                        <td>{formatDateShort(item.expiryDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <details className="schema">
          <summary>CSV columns and rules</summary>
          <code>
            name,category,unit,stock,unit_cost,price,expiry_date,units_sold_30d,days_since_last_sale,lead_time_days,batch_code
          </code>
          <p>
            Dates use <code>YYYY-MM-DD</code>. Stock and sales are whole numbers. Prices can
            have up to two decimals. Unknown columns are ignored; invalid rows block the whole
            import.
          </p>
        </details>

        <p className="security-note">
          <Icon name="lock" size={16} />
          Parsed in your browser. The file never leaves this device. Exports are
          formula-injection safe.
        </p>
      </div>

      <div className="dialog-foot">
        <button type="button" className="text-button" onClick={downloadTemplate}>
          <Icon name="download" size={16} />
          Download template
        </button>
        <div className="dialog-actions">
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="button button-primary button-small"
            onClick={apply}
            disabled={!result?.ok}
          >
            Apply {result?.ok ? `${result.items.length} products` : "import"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
