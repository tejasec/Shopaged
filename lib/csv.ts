import { addDaysISO, daysUntil, isValidISODate } from "./date";
import type { InventoryItem, TriageAssessment } from "./types";

export const CSV_LIMITS = {
  maxBytes: 256 * 1024,
  maxRows: 300,
  maxErrors: 25,
} as const;

export interface CsvIssue {
  row: number;
  message: string;
}

export interface CsvParseResult {
  ok: boolean;
  items: InventoryItem[];
  errors: CsvIssue[];
  warnings: CsvIssue[];
}

const REQUIRED_HEADERS = [
  "name",
  "category",
  "unit",
  "stock",
  "unit_cost",
  "price",
  "expiry_date",
  "units_sold_30d",
  "days_since_last_sale",
  "lead_time_days",
] as const;

const HEADER_ALIASES: Record<string, string> = {
  product: "name",
  item: "name",
  product_name: "name",
  qty: "stock",
  quantity: "stock",
  cost: "unit_cost",
  cost_price: "unit_cost",
  mrp: "price",
  sell_price: "price",
  selling_price: "price",
  expiry: "expiry_date",
  best_before: "expiry_date",
  sold_30d: "units_sold_30d",
  sales_30d: "units_sold_30d",
  last_sale_days: "days_since_last_sale",
  lead_time: "lead_time_days",
  batch: "batch_code",
  uom: "unit",
};

const CANONICAL_HEADERS = new Set([...REQUIRED_HEADERS, "batch_code"]);

/** Strips control and bidi characters, collapses whitespace and caps length. */
export function cleanText(value: string, maxLength: number): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function normalizeHeader(value: string): string {
  const key = value
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return HEADER_ALIASES[key] ?? key;
}

/** Minimal RFC-4180-style parser: quotes, escaped quotes and CRLF. No eval, no libraries. */
export function parseCsvRows(text: string): { rows: string[][]; error?: string } {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field.length === 0) {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char === "\r") {
      // Handles both CRLF and lone CR; the following \n finalizes the row.
      if (text[index + 1] !== "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      }
    } else {
      field += char;
    }
  }

  if (inQuotes) return { rows: [], error: "The file has an unclosed quote." };
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return {
    rows: rows.filter((entry) => entry.some((cell) => cell.trim().length > 0)),
  };
}

function parseInteger(
  raw: string,
  label: string,
  min: number,
  max: number,
  row: number,
  errors: CsvIssue[],
): number | null {
  const value = raw.trim();
  if (!/^\d+$/.test(value)) {
    errors.push({ row, message: `${label} must be a whole number.` });
    return null;
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    errors.push({ row, message: `${label} must be between ${min} and ${max}.` });
    return null;
  }
  return parsed;
}

function parseMoney(
  raw: string,
  label: string,
  min: number,
  max: number,
  row: number,
  errors: CsvIssue[],
): number | null {
  const value = raw.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(value)) {
    errors.push({ row, message: `${label} must be a number with up to 2 decimals.` });
    return null;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    errors.push({ row, message: `${label} must be between ${min} and ${max}.` });
    return null;
  }
  return parsed;
}

/**
 * Parses an inventory CSV with strict validation. Returns no items if any row
 * fails so a partial, silently wrong import is impossible.
 */
export function parseInventoryCsv(text: string, today: string): CsvParseResult {
  const errors: CsvIssue[] = [];
  const warnings: CsvIssue[] = [];
  const items: InventoryItem[] = [];

  if (new TextEncoder().encode(text).length > CSV_LIMITS.maxBytes) {
    return {
      ok: false,
      items: [],
      errors: [
        { row: 0, message: "File is larger than 256 KB. Split it into smaller sheets." },
      ],
      warnings: [],
    };
  }

  const parsed = parseCsvRows(text);
  if (parsed.error) {
    return { ok: false, items: [], errors: [{ row: 0, message: parsed.error }], warnings: [] };
  }
  if (parsed.rows.length === 0) {
    return {
      ok: false,
      items: [],
      errors: [{ row: 0, message: "The file is empty." }],
      warnings: [],
    };
  }
  if (parsed.rows.length - 1 > CSV_LIMITS.maxRows) {
    return {
      ok: false,
      items: [],
      errors: [
        {
          row: 0,
          message: `Too many rows (${parsed.rows.length - 1}). The limit is ${CSV_LIMITS.maxRows}.`,
        },
      ],
      warnings: [],
    };
  }

  const headerRow = parsed.rows[0].map(normalizeHeader);
  const headerIndex = new Map<string, number>();
  headerRow.forEach((header, index) => {
    if (!CANONICAL_HEADERS.has(header)) {
      warnings.push({ row: 1, message: `Ignoring unknown column "${header || "(blank)"}".` });
      return;
    }
    if (headerIndex.has(header)) {
      errors.push({ row: 1, message: `Duplicate column "${header}".` });
      return;
    }
    headerIndex.set(header, index);
  });

  const missing = REQUIRED_HEADERS.filter((header) => !headerIndex.has(header));
  if (missing.length > 0) {
    return {
      ok: false,
      items: [],
      errors: [
        {
          row: 1,
          message: `Missing required columns: ${missing.join(", ")}.`,
        },
      ],
      warnings,
    };
  }

  const seenNames = new Set<string>();

  for (let index = 1; index < parsed.rows.length; index += 1) {
    const rowNumber = index + 1;
    const cells = parsed.rows[index];
    if (cells.length !== headerRow.length) {
      errors.push({
        row: rowNumber,
        message: `Expected ${headerRow.length} columns, found ${cells.length}. Check for stray commas.`,
      });
      continue;
    }

    const get = (header: string): string => {
      const position = headerIndex.get(header);
      return position === undefined ? "" : (cells[position] ?? "");
    };

    const name = cleanText(get("name"), 80);
    const category = cleanText(get("category"), 40);
    const unit = cleanText(get("unit"), 20);
    const batchCode = cleanText(get("batch_code"), 40) || "CSV";

    if (!name) errors.push({ row: rowNumber, message: "Name is required." });
    if (!category) errors.push({ row: rowNumber, message: "Category is required." });
    if (!unit) errors.push({ row: rowNumber, message: "Unit is required." });

    const stock = parseInteger(get("stock"), "Stock", 0, 1_000_000, rowNumber, errors);
    const unitsSold30d = parseInteger(
      get("units_sold_30d"),
      "Units sold (30d)",
      0,
      1_000_000,
      rowNumber,
      errors,
    );
    const daysSinceLastSale = parseInteger(
      get("days_since_last_sale"),
      "Days since last sale",
      0,
      3_650,
      rowNumber,
      errors,
    );
    const leadTimeDays = parseInteger(
      get("lead_time_days"),
      "Lead time",
      1,
      60,
      rowNumber,
      errors,
    );
    const unitCost = parseMoney(
      get("unit_cost"),
      "Unit cost",
      0,
      10_000_000,
      rowNumber,
      errors,
    );
    const price = parseMoney(get("price"), "Price", 1, 10_000_000, rowNumber, errors);
    const expiryDate = get("expiry_date").trim();

    if (!isValidISODate(expiryDate)) {
      errors.push({
        row: rowNumber,
        message: "Expiry date must be a real date in YYYY-MM-DD format.",
      });
    } else {
      const offset = daysUntil(expiryDate, today);
      if (!Number.isFinite(offset) || offset < -3_650 || offset > 3_650) {
        errors.push({
          row: rowNumber,
          message: "Expiry date must be within 10 years of today.",
        });
      }
    }

    if (unitCost !== null && price !== null && unitCost > price) {
      warnings.push({ row: rowNumber, message: "Unit cost is above the selling price." });
    }

    if (name && seenNames.has(name.toLowerCase())) {
      warnings.push({ row: rowNumber, message: `Duplicate product name "${name}".` });
    }
    if (name) seenNames.add(name.toLowerCase());

    if (
      name &&
      category &&
      unit &&
      stock !== null &&
      unitsSold30d !== null &&
      daysSinceLastSale !== null &&
      leadTimeDays !== null &&
      unitCost !== null &&
      price !== null &&
      isValidISODate(expiryDate)
    ) {
      items.push({
        id: `csv-${rowNumber}`,
        name,
        category,
        unit,
        batchCode,
        stock,
        unitCost,
        price,
        expiryDate,
        unitsSold30d,
        daysSinceLastSale,
        leadTimeDays,
      });
    }
  }

  if (items.length === 0 && errors.length === 0) {
    errors.push({ row: 0, message: "No data rows found below the header." });
  }

  return {
    ok: errors.length === 0 && items.length > 0,
    items: errors.length === 0 ? items : [],
    errors: errors.slice(0, CSV_LIMITS.maxErrors),
    warnings: warnings.slice(0, CSV_LIMITS.maxErrors),
  };
}

/**
 * Escapes a CSV cell and neutralises spreadsheet formula injection. Names such
 * as "=HYPERLINK(...)" must never execute when the export is opened in Excel.
 */
export function escapeCsvCell(value: string | number): string {
  let text = String(value);
  // Numbers are never formulas. Prefixing a negative day count would turn a
  // useful numeric export into text, so only guard string cells.
  if (typeof value === "string" && /^\s*[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function itemsToCsv(assessments: TriageAssessment[]): string {
  const header = [
    "name",
    "category",
    "batch_code",
    "stock",
    "unit",
    "expiry_date",
    "days_to_expiry",
    "status",
    "action",
    "retail_value",
    "value_at_risk",
  ];
  const rows = assessments.map((entry) =>
    [
      entry.item.name,
      entry.item.category,
      entry.item.batchCode,
      entry.item.stock,
      entry.item.unit,
      entry.item.expiryDate,
      entry.daysToExpiry,
      entry.statusLabel,
      entry.actionLabel,
      Math.round(entry.retailValue),
      Math.round(entry.valueAtRisk),
    ]
      .map(escapeCsvCell)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}

export function buildCsvTemplate(today: string): string {
  const header = [...REQUIRED_HEADERS, "batch_code"].join(",");
  const example = [
    "Amul Taaza Milk 1L",
    "Dairy",
    "packs",
    "18",
    "54",
    "62",
    addDaysISO(today, 2),
    "120",
    "0",
    "2",
    "MLK-2401",
  ]
    .map(escapeCsvCell)
    .join(",");
  return `${header}\n${example}\n`;
}

/**
 * Parses pasted supplier bills or WhatsApp stock lists. Accepts either a full CSV
 * with headers or shorthand lines: "Name, qty, price[, YYYY-MM-DD][, category]".
 */
export function parseQuickBillText(text: string, today: string): CsvParseResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      ok: false,
      items: [],
      errors: [{ row: 0, message: "Paste at least one product line." }],
      warnings: [],
    };
  }

  if (new TextEncoder().encode(trimmed).length > 64 * 1024) {
    return {
      ok: false,
      items: [],
      errors: [{ row: 0, message: "Pasted bill is larger than 64 KB." }],
      warnings: [],
    };
  }

  const rawLines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const firstNormalized = rawLines[0].split(/[,\t|;]/).map((cell) => normalizeHeader(cell));
  const looksLikeCsvHeader =
    firstNormalized.includes("name") &&
    (firstNormalized.includes("stock") || firstNormalized.includes("price"));

  if (looksLikeCsvHeader) {
    const normalizedCsv = rawLines
      .map((line) => (line.includes(",") ? line : line.replace(/\s*[|\t;]\s*/g, ",")))
      .join("\n");
    return parseInventoryCsv(normalizedCsv, today);
  }

  if (rawLines.length > 100) {
    return {
      ok: false,
      items: [],
      errors: [{ row: 0, message: "Paste up to 100 bill lines at a time." }],
      warnings: [],
    };
  }

  const errors: CsvIssue[] = [];
  const warnings: CsvIssue[] = [];
  const items: InventoryItem[] = [];
  const defaultExpiry = addDaysISO(today, 2);

  rawLines.forEach((line, index) => {
    const rowNumber = index + 1;
    const parts = line
      .split(/\s*(?:,|\||;|\t|\s-\s)\s*/)
      .map((part) => part.trim())
      .filter((part, idx) => part.length > 0 || idx < 3);

    if (parts.length < 3) {
      errors.push({
        row: rowNumber,
        message: 'Expected "Name, qty, price" (e.g., "Amul Milk, 12, 62").',
      });
      return;
    }

    const name = cleanText(parts[0], 80);
    if (!name) errors.push({ row: rowNumber, message: "Product name is required." });

    const stock = parseInteger(parts[1], "Quantity", 0, 1_000_000, rowNumber, errors);
    const price = parseMoney(parts[2], "Price", 1, 10_000_000, rowNumber, errors);

    let expiryDate = defaultExpiry;
    if (parts[3]) {
      if (isValidISODate(parts[3])) {
        const offset = daysUntil(parts[3], today);
        if (!Number.isFinite(offset) || offset < -3_650 || offset > 3_650) {
          errors.push({
            row: rowNumber,
            message: "Expiry date must be within 10 years of today.",
          });
        } else {
          expiryDate = parts[3];
        }
      } else {
        errors.push({ row: rowNumber, message: "4th column must be YYYY-MM-DD expiry date." });
      }
    } else {
      warnings.push({
        row: rowNumber,
        message: `${name || "Item"} had no expiry date — defaulted to ${defaultExpiry}.`,
      });
    }

    const category = cleanText(parts[4] ?? "General", 40) || "General";

    if (name && stock !== null && price !== null && errors.every((e) => e.row !== rowNumber)) {
      items.push({
        id: `bill-${rowNumber}`,
        name,
        category,
        unit: "units",
        batchCode: `BILL-${rowNumber}`,
        stock,
        unitCost: Math.round(price * 0.8 * 100) / 100,
        price,
        expiryDate,
        unitsSold30d: Math.max(10, stock * 2),
        daysSinceLastSale: 0,
        leadTimeDays: 2,
      });
    }
  });

  return {
    ok: errors.length === 0 && items.length > 0,
    items: errors.length === 0 ? items : [],
    errors: errors.slice(0, CSV_LIMITS.maxErrors),
    warnings: warnings.slice(0, CSV_LIMITS.maxErrors),
  };
}
