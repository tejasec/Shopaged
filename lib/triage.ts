import { daysUntil } from "./date";
import { formatINR, formatNumber } from "./format";
import type {
  InventoryItem,
  Store,
  StoreAssessment,
  StoreCounts,
  TriageAssessment,
  TriageRulesConfig,
  TriageStatus,
} from "./types";

/**
 * Deterministic triage rules. These are intentionally simple, explainable and
 * testable: no model call is needed to decide what is expiring, dead or low.
 */
export const TRIAGE_RULES: TriageRulesConfig = {
  criticalExpiryDays: 2,
  expiringDays: 5,
  deadStockDays: 21,
  overstockCoverDays: 45,
  reorderHorizonDays: 7,
};

const STATUS_LABELS: Record<TriageStatus, string> = {
  expired: "Expired",
  expiring: "Expiring soon",
  "low-stock": "Restock now",
  "dead-stock": "Dead stock",
  overstock: "Overstock",
  healthy: "Healthy",
};

function coverLabel(coverDays: number): string {
  if (!Number.isFinite(coverDays)) return "no recent sales";
  if (coverDays >= 999) return "999+ days";
  return `${Math.max(0, Math.round(coverDays))} days`;
}

function pickStatus(flags: TriageAssessment["flags"]): TriageStatus {
  if (flags.expired) return "expired";
  if (flags.expiring) return "expiring";
  if (flags.lowStock) return "low-stock";
  if (flags.deadStock) return "dead-stock";
  if (flags.overstock) return "overstock";
  return "healthy";
}

export function assessItem(
  item: InventoryItem,
  today: string,
  rules: TriageRulesConfig = TRIAGE_RULES,
): TriageAssessment {
  const daysToExpiry = daysUntil(item.expiryDate, today);
  const safeDays = Number.isFinite(daysToExpiry) ? daysToExpiry : 3650;
  const velocity = Math.max(0, item.unitsSold30d) / 30;
  const coverDays =
    velocity > 0 ? item.stock / velocity : item.stock === 0 ? 0 : Number.POSITIVE_INFINITY;

  const expired = safeDays <= 0;
  const expiringCritical = safeDays > 0 && safeDays <= rules.criticalExpiryDays;
  const expiring = safeDays > 0 && safeDays <= rules.expiringDays;
  const lowStock = item.stock === 0 || (velocity > 0 && coverDays <= item.leadTimeDays);
  const deadStock =
    !expired && !expiring && item.stock > 0 && item.daysSinceLastSale >= rules.deadStockDays;
  const overstock =
    !expired &&
    !expiring &&
    !deadStock &&
    item.stock > 0 &&
    velocity > 0 &&
    coverDays > rules.overstockCoverDays;

  const reorderQty = lowStock
    ? Math.max(
        1,
        Math.ceil(velocity * (item.leadTimeDays + rules.reorderHorizonDays) - item.stock),
      )
    : 0;

  const flags = {
    expired,
    expiring,
    expiringCritical,
    lowStock,
    deadStock,
    overstock,
  };

  const status = pickStatus(flags);
  const suggestedDiscount = expired
    ? 0
    : expiringCritical
      ? 30
      : expiring
        ? 20
        : deadStock
          ? 25
          : overstock
            ? 15
            : 0;

  const retailValue = item.stock * item.price;
  const capitalAtCost = item.stock * item.unitCost;
  const valueAtRisk = expiring || deadStock ? retailValue : 0;

  let actionLabel = "No action";
  let actionDetail = `Selling steadily with ${coverLabel(coverDays)} of cover. No action needed.`;
  if (expired) {
    actionLabel = "Pull batch";
    actionDetail = `Remove ${formatNumber(item.stock)} ${item.unit} from the shelf and log wastage. Batch ${item.batchCode}.`;
  } else if (expiringCritical) {
    actionLabel = "Clear in 48h";
    actionDetail = `Bundle at ${suggestedDiscount}% off and clear within 48 hours. ${formatNumber(item.stock)} ${item.unit} left.`;
  } else if (expiring) {
    actionLabel = `Run ${safeDays}-day offer`;
    actionDetail = `Run a ${safeDays}-day offer at ${suggestedDiscount}% off. ${formatNumber(item.stock)} ${item.unit} left.`;
  } else if (lowStock) {
    actionLabel = `Reorder ${formatNumber(reorderQty)} ${item.unit}`;
    actionDetail = `About ${coverLabel(coverDays)} of cover at current sales; lead time is ${item.leadTimeDays} days. Order ${formatNumber(reorderQty)} ${item.unit}.`;
  } else if (deadStock) {
    actionLabel = "Bundle & clear";
    actionDetail = `No sales for ${item.daysSinceLastSale} days. ${formatNumber(item.stock)} ${item.unit} (${formatINR(capitalAtCost)} at cost) are parked on the shelf.`;
  } else if (overstock) {
    actionLabel = "Promote this week";
    actionDetail = `${coverLabel(coverDays)} of cover. Move it with a neighborhood bundle this week.`;
  }

  // Keep the tiers ordered: an expiring batch always outranks a reorder, even
  // when the reorder quantity is very large. Value-at-risk adds a small nudge
  // inside a tier but cannot jump one.
  let severity = 0;
  if (expired) severity = 100;
  else if (expiring) severity = 90 - Math.max(0, safeDays) * 2;
  else if (lowStock) severity = 70 + Math.min(8, reorderQty / 20);
  else if (deadStock) severity = 58;
  else if (overstock) severity = 32;
  severity = Math.round((severity + Math.min(8, valueAtRisk / 1000)) * 10) / 10;

  return {
    item,
    daysToExpiry: safeDays,
    dailyVelocity: Math.round(velocity * 10) / 10,
    coverDays,
    reorderQty,
    flags,
    status,
    statusLabel: STATUS_LABELS[status],
    severity,
    actionLabel,
    actionDetail,
    suggestedDiscount,
    retailValue,
    valueAtRisk,
  };
}

export function assessStore(
  store: Store,
  today: string,
  rules: TriageRulesConfig = TRIAGE_RULES,
): StoreAssessment {
  const items = store.items
    .map((item) => assessItem(item, today, rules))
    .sort(
      (a, b) =>
        b.severity - a.severity ||
        b.retailValue - a.retailValue ||
        a.item.name.localeCompare(b.item.name),
    );

  const counts: StoreCounts = {
    expired: items.filter((entry) => entry.flags.expired).length,
    expiring: items.filter((entry) => entry.flags.expiring).length,
    deadStock: items.filter((entry) => entry.flags.deadStock).length,
    lowStock: items.filter((entry) => entry.flags.lowStock).length,
    overstock: items.filter((entry) => entry.flags.overstock).length,
    healthy: items.filter((entry) => entry.status === "healthy").length,
  };

  const expiringValue = items
    .filter((entry) => entry.flags.expiring)
    .reduce((sum, entry) => sum + entry.retailValue, 0);
  const deadValue = items
    .filter((entry) => entry.flags.deadStock)
    .reduce((sum, entry) => sum + entry.retailValue, 0);
  const expiredValue = items
    .filter((entry) => entry.flags.expired)
    .reduce((sum, entry) => sum + entry.retailValue, 0);
  const deadCapital = items
    .filter((entry) => entry.flags.deadStock)
    .reduce((sum, entry) => sum + entry.item.stock * entry.item.unitCost, 0);
  const restockUnits = items
    .filter((entry) => entry.flags.lowStock)
    .reduce((sum, entry) => sum + entry.reorderQty, 0);
  const recoverableCash = items
    .filter((entry) => entry.flags.expiring || entry.flags.deadStock || entry.flags.overstock)
    .reduce(
      (sum, entry) => sum + Math.round(entry.retailValue * (1 - entry.suggestedDiscount / 100)),
      0,
    );

  const total = Math.max(1, items.length);
  const penalty =
    (counts.expired * 35 +
      counts.expiring * 22 +
      counts.lowStock * 20 +
      counts.deadStock * 18 +
      counts.overstock * 10) /
    total;
  const healthScore =
    items.length === 0 ? 100 : Math.max(0, Math.min(100, Math.round(100 - penalty * 3)));

  const brief: string[] = [];
  const expiredTop = items.find((entry) => entry.flags.expired);
  if (counts.expired > 0 && expiredTop) {
    brief.push(
      `Pull ${formatNumber(counts.expired)} expired ${counts.expired === 1 ? "batch" : "batches"} worth ${formatINR(expiredValue)} before opening. Start with ${expiredTop.item.name}.`,
    );
  }

  const expiringTop = items.find((entry) => entry.flags.expiring);
  if (counts.expiring > 0 && expiringTop) {
    brief.push(
      `${formatNumber(counts.expiring)} ${counts.expiring === 1 ? "batch expires" : "batches expire"} within ${rules.expiringDays} days (${formatINR(expiringValue)} retail). Lead with ${expiringTop.item.name}.`,
    );
  }

  const lowTop = items.find((entry) => entry.flags.lowStock);
  if (counts.lowStock > 0 && lowTop) {
    brief.push(
      `Restock ${formatNumber(counts.lowStock)} ${counts.lowStock === 1 ? "SKU" : "SKUs"}; ${lowTop.item.name} has ${coverLabel(lowTop.coverDays)} of cover left.`,
    );
  }

  const deadTop = items.find((entry) => entry.flags.deadStock);
  if (counts.deadStock > 0 && deadTop) {
    brief.push(
      `${formatNumber(counts.deadStock)} dead ${counts.deadStock === 1 ? "SKU holds" : "SKUs hold"} ${formatINR(deadCapital)} at cost. Bundle them into a weekend promo.`,
    );
  }

  if (brief.length < 4) {
    const overstockTop = items.find((entry) => entry.flags.overstock);
    if (counts.overstock > 0 && overstockTop) {
      brief.push(
        `${formatNumber(counts.overstock)} ${counts.overstock === 1 ? "SKU is" : "SKUs are"} overstocked; ${overstockTop.item.name} has ${coverLabel(overstockTop.coverDays)} of cover.`,
      );
    }
  }

  if (brief.length === 0) {
    brief.push(
      "All clear — no urgent triage today. Keep the fresh picks moving and promote one bundle this evening.",
    );
  }

  return {
    store,
    items,
    counts,
    valueAtRisk: expiringValue + deadValue,
    expiringValue,
    deadCapital,
    expiredValue,
    restockUnits,
    healthScore,
    recoverableCash,
    brief: brief.slice(0, 4),
  };
}
