"use client";

import { useEffect, useRef, useState } from "react";
import {
  buildCsvTemplate,
  cleanText,
  CSV_LIMITS,
  parseInventoryCsv,
  parseQuickBillText,
  type CsvParseResult,
} from "@/lib/csv";
import { addDaysISO, daysUntil, formatDateShort, isValidISODate } from "@/lib/date";
import { downloadTextFile } from "@/lib/download";
import type { InventoryItem } from "@/lib/types";
import { Icon } from "./icons";

interface ImportDialogProps {
  open: boolean;
  onClose: () => void;
  onApply: (items: InventoryItem[]) => void;
  onAddItem?: (item: InventoryItem) => void;
  today: string;
  storeName: string;
}

type IngestMode = "csv" | "paste" | "quick";

export function ImportDialog({
  open,
  onClose,
  onApply,
  onAddItem,
  today,
  storeName,
}: ImportDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<IngestMode>("csv");
  const [fileName, setFileName] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [result, setResult] = useState<CsvParseResult | null>(null);
  const [fileError, setFileError] = useState("");
  const [busy, setBusy] = useState(false);

  const [quickName, setQuickName] = useState("");
  const [quickCategory, setQuickCategory] = useState("Dairy");
  const [quickUnit, setQuickUnit] = useState("packs");
  const [quickStock, setQuickStock] = useState("12");
  const [quickCost, setQuickCost] = useState("45");
  const [quickPrice, setQuickPrice] = useState("55");
  const [quickExpiry, setQuickExpiry] = useState(() => addDaysISO(today, 2));
  const [quickSold, setQuickSold] = useState("40");
  const [quickLastSale, setQuickLastSale] = useState("0");
  const [quickLead, setQuickLead] = useState("2");
  const [quickBatch, setQuickBatch] = useState("SLIP-1");
  const [quickError, setQuickError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setMode("csv");
    setFileName("");
    setPasteText("");
    setResult(null);
    setFileError("");
    setBusy(false);
    setQuickName("");
    setQuickExpiry(addDaysISO(today, 2));
    setQuickError("");
    if (inputRef.current) inputRef.current.value = "";
  }, [open, today]);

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
      "shopaged-inventory-template.csv",
      buildCsvTemplate(today),
      "text/csv;charset=utf-8",
    );
  }

  function apply() {
    if (!result?.ok) return;
    onApply(result.items);
    onClose();
  }

  function applyQuickAdd() {
    setQuickError("");
    const name = cleanText(quickName, 80);
    const category = cleanText(quickCategory, 40);
    const unit = cleanText(quickUnit, 20);
    const batchCode = cleanText(quickBatch, 40) || "SLIP";
    const expiryDate = quickExpiry.trim();

    if (!name || !category || !unit) {
      setQuickError("Product name, category, and unit are required.");
      return;
    }

    const stock = Number(quickStock);
    const unitCost = Number(quickCost);
    const price = Number(quickPrice);
    const unitsSold30d = Number(quickSold);
    const daysSinceLastSale = Number(quickLastSale);
    const leadTimeDays = Number(quickLead);

    if (
      !Number.isSafeInteger(stock) ||
      stock < 0 ||
      !Number.isSafeInteger(unitsSold30d) ||
      unitsSold30d < 0 ||
      !Number.isSafeInteger(daysSinceLastSale) ||
      daysSinceLastSale < 0 ||
      !Number.isSafeInteger(leadTimeDays) ||
      leadTimeDays < 1 ||
      leadTimeDays > 60
    ) {
      setQuickError(
        "Stock, sales, and days must be valid non-negative whole numbers (lead time 1–60).",
      );
      return;
    }

    if (!Number.isFinite(unitCost) || unitCost < 0 || !Number.isFinite(price) || price < 1) {
      setQuickError("Enter valid cost (≥ 0) and selling price (≥ 1).");
      return;
    }

    const offset = isValidISODate(expiryDate) ? daysUntil(expiryDate, today) : Number.NaN;
    if (!Number.isFinite(offset) || offset < -3_650 || offset > 3_650) {
      setQuickError("Enter a valid expiry date in YYYY-MM-DD format.");
      return;
    }

    const item: InventoryItem = {
      id: `quick-${Date.now()}`,
      name,
      category,
      unit,
      batchCode,
      stock,
      unitCost: Math.round(unitCost * 100) / 100,
      price: Math.round(price * 100) / 100,
      expiryDate,
      unitsSold30d,
      daysSinceLastSale,
      leadTimeDays,
    };

    onAddItem?.(item);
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
          Add or replace the inventory for <strong>{storeName}</strong>. Shopaged validates
          every row, then triages it locally.
        </p>

        {onAddItem && (
          <div className="segmented segmented-3" role="group" aria-label="Import mode">
            <button
              type="button"
              className={mode === "csv" ? "is-active" : ""}
              aria-pressed={mode === "csv"}
              onClick={() => {
                setMode("csv");
                setResult(null);
              }}
            >
              Upload CSV
            </button>
            <button
              type="button"
              className={mode === "paste" ? "is-active" : ""}
              aria-pressed={mode === "paste"}
              onClick={() => {
                setMode("paste");
                setFileError("");
                setResult(pasteText.trim() ? parseQuickBillText(pasteText, today) : null);
              }}
            >
              Paste bill
            </button>
            <button
              type="button"
              className={mode === "quick" ? "is-active" : ""}
              aria-pressed={mode === "quick"}
              onClick={() => setMode("quick")}
            >
              Quick add
            </button>
          </div>
        )}

        {mode === "paste" ? (
          <div className="paste-form">
            <label className="field" htmlFor="paste-bill-input">
              <span>Paste WhatsApp stock list or CSV rows</span>
              <textarea
                id="paste-bill-input"
                rows={5}
                value={pasteText}
                onChange={(e) => {
                  const next = e.target.value;
                  setPasteText(next);
                  setResult(next.trim() ? parseQuickBillText(next, today) : null);
                }}
                placeholder={`Amul Taaza Milk 1L, 12, 62\nBrown Bread 400g, 8, 45, ${addDaysISO(today, 2)}, Bakery`}
              />
            </label>
            <p className="field-hint">
              Format: <code>Name, qty, price[, YYYY-MM-DD][, category]</code> or full CSV with
              headers.
            </p>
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
                    Fix {errors.length} {errors.length === 1 ? "issue" : "issues"} before
                    importing.
                  </p>
                )}
                {errors.length > 0 && (
                  <ul className="issue-list">
                    {errors.slice(0, 6).map((issue, index) => (
                      <li key={`${issue.row}-${index}`}>
                        <span>{issue.row > 0 ? `Line ${issue.row}` : "Input"}</span>
                        {issue.message}
                      </li>
                    ))}
                  </ul>
                )}
                {warnings.length > 0 && (
                  <details className="warning-details">
                    <summary>
                      {warnings.length} {warnings.length === 1 ? "warning" : "warnings"} — safe
                      to import
                    </summary>
                    <ul className="issue-list warning-list">
                      {warnings.slice(0, 6).map((issue, index) => (
                        <li key={`${issue.row}-${index}`}>
                          <span>{issue.row > 0 ? `Line ${issue.row}` : "Input"}</span>
                          {issue.message}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            )}
          </div>
        ) : mode === "quick" && onAddItem ? (
          <div className="quick-form">
            <div className="quick-grid">
              <label className="field quick-span">
                <span>Product name</span>
                <input
                  type="text"
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder="e.g., Amul Butter 500g"
                  maxLength={80}
                />
              </label>
              <label className="field">
                <span>Category</span>
                <input
                  type="text"
                  value={quickCategory}
                  onChange={(e) => setQuickCategory(e.target.value)}
                  maxLength={40}
                />
              </label>
              <label className="field">
                <span>Unit</span>
                <input
                  type="text"
                  value={quickUnit}
                  onChange={(e) => setQuickUnit(e.target.value)}
                  maxLength={20}
                />
              </label>
              <label className="field">
                <span>Stock qty</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={quickStock}
                  onChange={(e) => setQuickStock(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Expiry date</span>
                <input
                  type="date"
                  value={quickExpiry}
                  onChange={(e) => setQuickExpiry(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Cost (₹)</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={quickCost}
                  onChange={(e) => setQuickCost(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Price (₹)</span>
                <input
                  type="number"
                  min={1}
                  step="0.01"
                  value={quickPrice}
                  onChange={(e) => setQuickPrice(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Sold (30d)</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={quickSold}
                  onChange={(e) => setQuickSold(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Days no sale</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={quickLastSale}
                  onChange={(e) => setQuickLastSale(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Lead time (d)</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  step={1}
                  value={quickLead}
                  onChange={(e) => setQuickLead(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Batch code</span>
                <input
                  type="text"
                  value={quickBatch}
                  onChange={(e) => setQuickBatch(e.target.value)}
                  maxLength={40}
                />
              </label>
            </div>

            {quickError && (
              <p className="form-error" role="alert">
                <Icon name="alert" size={16} />
                {quickError}
              </p>
            )}
          </div>
        ) : (
          <>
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
                    Fix {errors.length} {errors.length === 1 ? "issue" : "issues"} before
                    importing.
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
                      {warnings.length} {warnings.length === 1 ? "warning" : "warnings"} — safe
                      to import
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
                have up to two decimals. Unknown columns are ignored; invalid rows block the
                whole import.
              </p>
            </details>
          </>
        )}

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
          {mode === "quick" && onAddItem ? (
            <button
              type="button"
              className="button button-primary button-small"
              onClick={applyQuickAdd}
            >
              Add to triage
            </button>
          ) : (
            <button
              type="button"
              className="button button-primary button-small"
              onClick={apply}
              disabled={!result?.ok}
            >
              Apply {result?.ok ? `${result.items.length} products` : "import"}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
