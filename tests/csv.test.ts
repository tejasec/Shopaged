import { describe, expect, it } from "vitest";
import { addDaysISO } from "@/lib/date";
import {
  buildCsvTemplate,
  CSV_LIMITS,
  escapeCsvCell,
  itemsToCsv,
  parseCsvRows,
  parseInventoryCsv,
  parseQuickBillText,
} from "@/lib/csv";
import { assessItem } from "@/lib/triage";
import type { InventoryItem } from "@/lib/types";

const TODAY = "2026-11-29";
const HEADER =
  "name,category,unit,stock,unit_cost,price,expiry_date,units_sold_30d,days_since_last_sale,lead_time_days,batch_code";

function row(overrides: Partial<Record<string, string>> = {}): string {
  const values: Record<string, string> = {
    name: "Test Item",
    category: "Test",
    unit: "packs",
    stock: "10",
    unit_cost: "20",
    price: "30",
    expiry_date: addDaysISO(TODAY, 10),
    units_sold_30d: "20",
    days_since_last_sale: "0",
    lead_time_days: "2",
    batch_code: "B-1",
    ...overrides,
  };
  return [
    values.name,
    values.category,
    values.unit,
    values.stock,
    values.unit_cost,
    values.price,
    values.expiry_date,
    values.units_sold_30d,
    values.days_since_last_sale,
    values.lead_time_days,
    values.batch_code,
  ].join(",");
}

function makeItem(overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    id: "csv-export",
    name: "Test Product",
    category: "Test",
    unit: "units",
    batchCode: "B-1",
    stock: 10,
    unitCost: 50,
    price: 100,
    expiryDate: addDaysISO(TODAY, 3),
    unitsSold30d: 20,
    daysSinceLastSale: 1,
    leadTimeDays: 3,
    ...overrides,
  };
}

describe("CSV parsing", () => {
  it("parses quoted commas and escaped quotes", () => {
    const csv = [
      HEADER,
      `"Tomato, Hybrid",Produce,kg,10,20,30,${addDaysISO(TODAY, 5)},20,0,2,B1`,
      `"Farmer's ""Best"" Atta",Staples,bags,4,200,250,${addDaysISO(TODAY, 40)},10,1,5,B2`,
    ].join("\n");

    const result = parseInventoryCsv(csv, TODAY);
    expect(result.ok).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.items).toHaveLength(2);
    expect(result.items[0].name).toBe("Tomato, Hybrid");
    expect(result.items[1].name).toBe('Farmer\'s "Best" Atta');
  });

  it("accepts header aliases and strips a BOM", () => {
    const csv = [
      "\uFEFFproduct,category,unit,qty,cost,mrp,expiry,sold_30d,last_sale_days,lead_time,batch",
      `Milk,Dairy,packs,8,40,50,${addDaysISO(TODAY, 2)},60,0,2,M-1`,
    ].join("\n");

    const result = parseInventoryCsv(csv, TODAY);
    expect(result.ok).toBe(true);
    expect(result.items[0].name).toBe("Milk");
    expect(result.items[0].price).toBe(50);
    expect(result.items[0].batchCode).toBe("M-1");
  });

  it("rejects an impossible calendar date", () => {
    const result = parseInventoryCsv(`${HEADER}\n${row({ expiry_date: "2026-02-30" })}`, TODAY);
    expect(result.ok).toBe(false);
    expect(result.items).toHaveLength(0);
    expect(result.errors[0].message).toMatch(/real date/i);
  });

  it("rejects non-numeric stock", () => {
    const result = parseInventoryCsv(`${HEADER}\n${row({ stock: "12abc" })}`, TODAY);
    expect(result.ok).toBe(false);
    expect(result.errors.some((issue) => issue.message.includes("whole number"))).toBe(true);
  });

  it("rejects rows with the wrong column count", () => {
    const result = parseInventoryCsv(`${HEADER}\n${row()},extra`, TODAY);
    expect(result.ok).toBe(false);
    expect(result.errors[0].message).toMatch(/Expected 11 columns/i);
  });

  it("reports missing required headers", () => {
    const result = parseInventoryCsv("name,category,unit\nMilk,Dairy,packs", TODAY);
    expect(result.ok).toBe(false);
    expect(result.errors[0].message).toContain("Missing required columns");
    expect(result.errors[0].message).toContain("price");
  });

  it("warns when cost is above the selling price but still imports", () => {
    const result = parseInventoryCsv(
      `${HEADER}\n${row({ unit_cost: "40", price: "30" })}`,
      TODAY,
    );
    expect(result.ok).toBe(true);
    expect(
      result.warnings.some((issue) => issue.message.includes("above the selling price")),
    ).toBe(true);
  });

  it("strips control characters from names", () => {
    const result = parseInventoryCsv(`${HEADER}\n${row({ name: "Bad\u0007Name" })}`, TODAY);
    expect(result.ok).toBe(true);
    expect(result.items[0].name).toBe("BadName");
  });

  it("enforces the row cap before parsing", () => {
    const many = Array.from({ length: CSV_LIMITS.maxRows + 1 }, (_, index) =>
      row({ name: `Item ${index}` }),
    );
    const result = parseInventoryCsv([HEADER, ...many].join("\n"), TODAY);
    expect(result.ok).toBe(false);
    expect(result.errors[0].message).toMatch(/Too many rows/);
  });

  it("enforces the byte cap", () => {
    const result = parseInventoryCsv("x".repeat(CSV_LIMITS.maxBytes + 1), TODAY);
    expect(result.ok).toBe(false);
    expect(result.errors[0].message).toMatch(/256 KB/);
  });

  it("handles an unclosed quote without throwing", () => {
    const result = parseInventoryCsv(`${HEADER}\n"Broken,Test`, TODAY);
    expect(result.ok).toBe(false);
    expect(result.errors[0].message).toMatch(/unclosed quote/i);
  });
});

describe("CSV export safety", () => {
  it("neutralises spreadsheet formulas", () => {
    expect(escapeCsvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(escapeCsvCell("+91 90000")).toBe("'+91 90000");
    expect(escapeCsvCell("@cmd")).toBe("'@cmd");
    expect(escapeCsvCell("a,b")).toBe('"a,b"');
    expect(escapeCsvCell('a"b')).toBe('"a""b"');
  });

  it("exports triage columns with a formula-safe product name", () => {
    const assessment = assessItem(makeItem({ name: "=HYPERLINK(A1)" }), TODAY);
    const csv = itemsToCsv([assessment]);
    const [header, first] = csv.split("\n");
    expect(header).toContain("days_to_expiry");
    expect(header).toContain("value_at_risk");
    expect(first).toContain("'=HYPERLINK(A1)");
    expect(first).toContain("Expiring soon");
  });

  it("keeps negative day counts numeric in exports", () => {
    const assessment = assessItem(makeItem({ expiryDate: addDaysISO(TODAY, -3) }), TODAY);
    const csv = itemsToCsv([assessment]);
    const [, first] = csv.split("\n");

    expect(first).toContain(",-3,");
    expect(first).not.toContain(",'-3");
    expect(escapeCsvCell(-3)).toBe("-3");
    expect(escapeCsvCell(" =SUM(A1)")).toBe("' =SUM(A1)");
  });

  it("builds a template with the documented headers", () => {
    const template = buildCsvTemplate(TODAY);
    const [header, example] = template.trim().split("\n");
    expect(header).toBe(`${HEADER}`);
    expect(example).toContain("Amul Taaza Milk 1L");
  });
});

describe("CSV row parser", () => {
  it("supports CRLF and blank lines", () => {
    const parsed = parseCsvRows("a,b\r\n1,2\r\n\r\n3,4\r\n");
    expect(parsed.rows).toEqual([
      ["a", "b"],
      ["1", "2"],
      ["3", "4"],
    ]);
  });
});

describe("Quick bill text parser", () => {
  it("parses shorthand WhatsApp/paper bill lines with comma or pipe separators", () => {
    const bill = [
      "Amul Taaza Milk 1L, 12, 62",
      `Sourdough Loaf | 6 | 140 | ${addDaysISO(TODAY, 1)} | Bakery`,
    ].join("\n");
    const result = parseQuickBillText(bill, TODAY);
    expect(result.ok).toBe(true);
    expect(result.items).toHaveLength(2);
    expect(result.items[0].stock).toBe(12);
    expect(result.items[1].category).toBe("Bakery");
    expect(result.warnings).toHaveLength(1);
  });

  it("rejects malformed shorthand lines cleanly", () => {
    const result = parseQuickBillText("Only Name", TODAY);
    expect(result.ok).toBe(false);
    expect(result.errors[0].message).toMatch(/Expected "Name, qty, price"/);
  });
});
