import { describe, expect, it } from "vitest";
import { addDaysISO } from "@/lib/date";
import { assessItem, assessStore } from "@/lib/triage";
import { buildPromo, buildSupplierRestockMessage } from "@/lib/promo";
import { getSampleStore } from "@/lib/sample-data";
import type { InventoryItem, Store } from "@/lib/types";

const TODAY = "2026-11-29";

function makeItem(overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    id: "promo-1",
    name: "Test Product",
    category: "Test",
    unit: "units",
    batchCode: "P-1",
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

function makeStore(items: InventoryItem[]): Store {
  return {
    id: "test",
    name: "Test Shop",
    kind: "grocery",
    area: "Test Area",
    address: "1 Test Road",
    hours: "9 am – 9 pm",
    tagline: "Test tagline",
    items,
  };
}

describe("promo generation", () => {
  it("builds a shareable WhatsApp message from priority batches", () => {
    const store = getSampleStore(TODAY, "kirana");
    const promo = buildPromo({
      store,
      assessments: assessStore(store, TODAY).items,
      tone: "friendly",
      discount: 20,
    });

    expect(promo.itemCount).toBe(4);
    expect(promo.lines).toHaveLength(4);
    for (const line of promo.lines) {
      expect(line.offerPrice).toBeLessThan(line.price);
      expect(line.discount).toBeGreaterThanOrEqual(10);
    }
    expect(promo.whatsappText).toContain(store.name);
    expect(promo.whatsappText).toContain(store.area);
    expect(promo.whatsappText).toContain("20% off");
    expect(promo.whatsappText).toContain("While stocks last");
    expect(promo.whatsappText.length).toBe(promo.charCount);
    expect(promo.whatsappText.length).toBeLessThan(900);
  });

  it("pins the selected item to the top of the bundle", () => {
    const store = getSampleStore(TODAY, "kirana");
    const assessment = assessStore(store, TODAY);
    const dead = assessment.items.find((entry) => entry.flags.deadStock);
    expect(dead).toBeDefined();

    const promo = buildPromo({
      store,
      assessments: assessment.items,
      tone: "urgent",
      discount: 25,
      selectedId: dead?.item.id,
    });

    expect(promo.lines[0].name).toBe(dead?.item.name);
    expect(promo.headline).toContain("Today only");
  });

  it("excludes expired and low-stock items from discounts", () => {
    const expired = assessItem(
      makeItem({ id: "expired", name: "Expired Milk", expiryDate: TODAY }),
      TODAY,
    );
    const low = assessItem(
      makeItem({
        id: "low",
        name: "Low Salt",
        stock: 1,
        unitsSold30d: 30,
        expiryDate: addDaysISO(TODAY, 90),
      }),
      TODAY,
    );
    const expiring = assessItem(
      makeItem({ id: "expiring", name: "Fresh Bread", expiryDate: addDaysISO(TODAY, 2) }),
      TODAY,
    );
    const store = makeStore([expired.item, low.item, expiring.item]);

    const promo = buildPromo({
      store,
      assessments: [expired, low, expiring],
      tone: "friendly",
      discount: 20,
    });

    expect(promo.lines.map((line) => line.name)).toEqual(["Fresh Bread"]);
    expect(promo.whatsappText).not.toContain("Expired Milk");
    expect(promo.whatsappText).not.toContain("Low Salt");
  });

  it("falls back to an all-clear message when there is nothing to discount", () => {
    const healthy = assessItem(
      makeItem({ expiryDate: addDaysISO(TODAY, 90), stock: 10, unitsSold30d: 30 }),
      TODAY,
    );
    const promo = buildPromo({
      store: makeStore([healthy.item]),
      assessments: [healthy],
      tone: "premium",
      discount: 20,
    });

    expect(promo.itemCount).toBe(0);
    expect(promo.headline).toBe("Everything looks fresh today");
    expect(promo.whatsappText).toContain("Everything looks fresh today");
    expect(promo.posterText).toContain("EVERYTHING LOOKS FRESH TODAY");
  });

  it("clamps the offer depth and produces a print-ready poster text", () => {
    const store = getSampleStore(TODAY, "bakery");
    const assessments = assessStore(store, TODAY).items;
    const shallow = buildPromo({ store, assessments, tone: "friendly", discount: 1 });
    const deep = buildPromo({ store, assessments, tone: "friendly", discount: 99 });

    expect(shallow.lines[0].discount).toBe(10);
    expect(deep.lines[0].discount).toBe(40);
    expect(deep.posterText).toContain(store.name.toUpperCase());
    expect(deep.posterText).toContain("was");
    expect(deep.posterText).toContain(store.address);
  });

  it("supports Hinglish tone, dead-stock + fast-mover combos, and supplier restock orders", () => {
    const store = getSampleStore(TODAY, "kirana");
    const assessment = assessStore(store, TODAY);
    const promo = buildPromo({
      store,
      assessments: assessment.items,
      tone: "hinglish",
      discount: 25,
    });

    expect(promo.headline).toContain("taaza neighborhood deal");
    expect(promo.whatsappText).toContain("Stock khatam hone tak");
    expect(promo.comboHint).toContain("Combo: Buy");
    expect(promo.whatsappText).toContain("Combo:");

    const restock = buildSupplierRestockMessage(store, assessment.items);
    expect(restock.skuCount).toBeGreaterThan(0);
    expect(restock.totalUnits).toBeGreaterThan(0);
    expect(restock.text).toContain("Restock Order");
    expect(restock.text).toContain(store.name);
  });

  it("flags below-cost discounts and protects cost when floorAtCost is enabled", () => {
    const thinMargin = assessItem(
      makeItem({
        id: "thin",
        name: "Amul Milk 1L",
        unitCost: 54,
        price: 62,
        expiryDate: addDaysISO(TODAY, 2),
      }),
      TODAY,
    );
    const store = makeStore([thinMargin.item]);

    const deep = buildPromo({
      store,
      assessments: [thinMargin],
      tone: "urgent",
      discount: 40,
      floorAtCost: false,
    });
    expect(deep.belowCostCount).toBe(1);
    expect(deep.lines[0].belowCost).toBe(true);
    expect(deep.lines[0].offerPrice).toBe(37);

    const shielded = buildPromo({
      store,
      assessments: [thinMargin],
      tone: "urgent",
      discount: 40,
      floorAtCost: true,
    });
    expect(shielded.belowCostCount).toBe(0);
    expect(shielded.lines[0].belowCost).toBe(false);
    expect(shielded.lines[0].offerPrice).toBe(54);
  });
});
