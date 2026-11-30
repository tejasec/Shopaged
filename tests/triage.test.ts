import { describe, expect, it } from "vitest";
import { addDaysISO } from "@/lib/date";
import { assessItem, assessStore, TRIAGE_RULES } from "@/lib/triage";
import { getSampleStore } from "@/lib/sample-data";
import type { InventoryItem } from "@/lib/types";

const TODAY = "2026-11-29";

function makeItem(overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    id: "test-1",
    name: "Test Product",
    category: "Test",
    unit: "units",
    batchCode: "B-1",
    stock: 10,
    unitCost: 50,
    price: 100,
    expiryDate: addDaysISO(TODAY, 30),
    unitsSold30d: 30,
    daysSinceLastSale: 1,
    leadTimeDays: 3,
    ...overrides,
  };
}

describe("expiry triage", () => {
  it("marks a batch expiring today as expired", () => {
    const result = assessItem(makeItem({ expiryDate: TODAY }), TODAY);
    expect(result.daysToExpiry).toBe(0);
    expect(result.flags.expired).toBe(true);
    expect(result.flags.expiring).toBe(false);
    expect(result.status).toBe("expired");
    expect(result.valueAtRisk).toBe(0);
    expect(result.actionLabel).toBe("Pull batch");
  });

  it("uses the 30% clearance rule for a batch with one day left", () => {
    const result = assessItem(makeItem({ expiryDate: addDaysISO(TODAY, 1) }), TODAY);
    expect(result.flags.expiringCritical).toBe(true);
    expect(result.suggestedDiscount).toBe(30);
    expect(result.status).toBe("expiring");
  });

  it("uses the 20% rule at the five-day boundary and stops at six", () => {
    const five = assessItem(makeItem({ expiryDate: addDaysISO(TODAY, 5) }), TODAY);
    const six = assessItem(makeItem({ expiryDate: addDaysISO(TODAY, 6) }), TODAY);
    expect(five.flags.expiring).toBe(true);
    expect(five.suggestedDiscount).toBe(20);
    expect(six.flags.expiring).toBe(false);
    expect(six.status).toBe("healthy");
  });

  it("does not let a healthy, fast seller trip the expiry flag", () => {
    const result = assessItem(makeItem({ expiryDate: addDaysISO(TODAY, 11) }), TODAY);
    expect(result.flags.expiring).toBe(false);
    expect(result.status).toBe("healthy");
    expect(result.valueAtRisk).toBe(0);
  });
});

describe("dead stock triage", () => {
  it("flags 21 days without a sale and values the capital", () => {
    const result = assessItem(
      makeItem({ daysSinceLastSale: TRIAGE_RULES.deadStockDays, stock: 10, unitCost: 40 }),
      TODAY,
    );
    expect(result.flags.deadStock).toBe(true);
    expect(result.status).toBe("dead-stock");
    expect(result.suggestedDiscount).toBe(25);
    expect(result.valueAtRisk).toBe(1000);
    expect(result.actionDetail).toContain("400");
  });

  it("does not flag 20 days without a sale", () => {
    const result = assessItem(makeItem({ daysSinceLastSale: 20 }), TODAY);
    expect(result.flags.deadStock).toBe(false);
  });

  it("lets expiry win when a batch is both slow and expiring", () => {
    const result = assessItem(
      makeItem({ daysSinceLastSale: 40, expiryDate: addDaysISO(TODAY, 3) }),
      TODAY,
    );
    expect(result.flags.expiring).toBe(true);
    expect(result.flags.deadStock).toBe(false);
    expect(result.status).toBe("expiring");
  });
});

describe("restock triage", () => {
  it("flags cover below lead time and suggests an order quantity", () => {
    const result = assessItem(makeItem({ stock: 3, unitsSold30d: 30, leadTimeDays: 3 }), TODAY);
    expect(result.dailyVelocity).toBe(1);
    expect(result.coverDays).toBe(3);
    expect(result.flags.lowStock).toBe(true);
    expect(result.status).toBe("low-stock");
    expect(result.reorderQty).toBe(7);
    expect(result.suggestedDiscount).toBe(0);
  });

  it("treats a zero-stock item as needing a reorder", () => {
    const result = assessItem(makeItem({ stock: 0, unitsSold30d: 0 }), TODAY);
    expect(result.flags.lowStock).toBe(true);
    expect(result.reorderQty).toBeGreaterThanOrEqual(1);
    expect(result.coverDays).toBe(0);
  });

  it("flags slow cover as overstock, not dead stock", () => {
    const result = assessItem(
      makeItem({ stock: 100, unitsSold30d: 30, daysSinceLastSale: 1 }),
      TODAY,
    );
    expect(result.coverDays).toBe(100);
    expect(result.flags.overstock).toBe(true);
    expect(result.status).toBe("overstock");
    expect(result.suggestedDiscount).toBe(15);
  });
});

describe("store assessment", () => {
  it("summarises the pre-loaded kirana shop consistently", () => {
    const store = getSampleStore(TODAY, "kirana");
    const assessment = assessStore(store, TODAY);

    expect(assessment.items).toHaveLength(store.items.length);
    expect(assessment.counts.expired).toBe(0);
    expect(assessment.counts.expiring).toBeGreaterThanOrEqual(3);
    expect(assessment.counts.deadStock).toBeGreaterThanOrEqual(1);
    expect(assessment.counts.lowStock).toBeGreaterThanOrEqual(1);

    const expectedRisk = assessment.items
      .filter((entry) => entry.flags.expiring || entry.flags.deadStock)
      .reduce((sum, entry) => sum + entry.retailValue, 0);
    expect(assessment.valueAtRisk).toBe(expectedRisk);
    expect(assessment.brief.length).toBeLessThanOrEqual(4);
    expect(assessment.brief.join(" ")).toMatch(/expire/i);
    expect(assessment.brief.join(" ")).toMatch(/dead/i);
  });

  it("keeps the action queue sorted by severity", () => {
    const assessment = assessStore(getSampleStore(TODAY, "bakery"), TODAY);
    for (let index = 1; index < assessment.items.length; index += 1) {
      expect(assessment.items[index - 1].severity).toBeGreaterThanOrEqual(
        assessment.items[index].severity,
      );
    }
  });

  it("keeps a near-expiry batch ahead of a very large reorder", () => {
    const expiring = assessItem(
      makeItem({ expiryDate: addDaysISO(TODAY, 5), stock: 10, price: 100 }),
      TODAY,
    );
    const hugeReorder = assessItem(
      makeItem({
        stock: 1,
        unitsSold30d: 3_000,
        leadTimeDays: 7,
        expiryDate: addDaysISO(TODAY, 60),
      }),
      TODAY,
    );

    expect(hugeReorder.flags.lowStock).toBe(true);
    expect(hugeReorder.reorderQty).toBeGreaterThan(1_000);
    expect(expiring.severity).toBeGreaterThan(hugeReorder.severity);
  });

  it("returns an all-clear brief when nothing is urgent", () => {
    const item = makeItem({ expiryDate: addDaysISO(TODAY, 60), unitsSold30d: 30 });
    const assessment = assessStore(
      {
        id: "calm",
        name: "Calm Shop",
        kind: "grocery",
        area: "Test",
        address: "Test",
        hours: "9–5",
        tagline: "Test",
        items: [item],
      },
      TODAY,
    );
    expect(assessment.counts.expiring).toBe(0);
    expect(assessment.counts.deadStock).toBe(0);
    expect(assessment.healthScore).toBe(100);
    expect(assessment.brief).toHaveLength(1);
    expect(assessment.brief[0]).toMatch(/all clear/i);
  });

  it("supports custom triage threshold rules and computes recoverable cash", () => {
    const tenDay = makeItem({ expiryDate: addDaysISO(TODAY, 8), price: 100, stock: 10 });
    const defaultResult = assessItem(tenDay, TODAY);
    expect(defaultResult.flags.expiring).toBe(false);

    const customRules = {
      criticalExpiryDays: 3,
      expiringDays: 10,
      deadStockDays: 14,
      overstockCoverDays: 30,
      reorderHorizonDays: 7,
    };
    const customResult = assessItem(tenDay, TODAY, customRules);
    expect(customResult.flags.expiring).toBe(true);

    const storeAssessment = assessStore(
      {
        id: "custom",
        name: "Custom Shop",
        kind: "pharmacy",
        area: "Test",
        address: "Test",
        hours: "9–9",
        tagline: "Test",
        items: [tenDay],
      },
      TODAY,
      customRules,
    );
    expect(storeAssessment.recoverableCash).toBe(800);
    expect(storeAssessment.healthScore).toBeLessThan(100);
  });
});
