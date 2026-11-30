import { formatDateShort } from "./date";
import { formatINR } from "./format";
import type { PromoContent, PromoLine, PromoTone, Store, TriageAssessment } from "./types";

const TONE_COPY: Record<
  PromoTone,
  { headline: string; subhead: string; emoji: string; cta: string; footer: string }
> = {
  friendly: {
    headline: "Fresh picks, neighborhood prices",
    subhead: "A little love for your local shop today.",
    emoji: "🧺",
    cta: "Reply to reserve · walk-ins welcome",
    footer: "While stocks last · Prices in ₹",
  },
  urgent: {
    headline: "Today only — clear the shelf, not the quality",
    subhead: "Limited batches. First come, first served.",
    emoji: "⏳",
    cta: "Reply now to hold your pack · walk-ins welcome",
    footer: "While stocks last · Prices in ₹",
  },
  premium: {
    headline: "Handpicked for your table",
    subhead: "Small-batch finds from around the corner.",
    emoji: "✨",
    cta: "Reply to reserve · walk-ins welcome",
    footer: "While stocks last · Prices in ₹",
  },
  hinglish: {
    headline: "Aaj ki taaza neighborhood deal",
    subhead: "Fresh bachat aapke pados ki dukaan se.",
    emoji: "🛍️",
    cta: "Order ke liye reply karein · aaj hi le jaayein",
    footer: "Stock khatam hone tak · Daam ₹ mein",
  },
};

export const PROMO_MAX_ITEMS = 4;

/** Items that make sense in a discount promo. Reorders and expired stock do not. */
export function getPromoEligible(assessments: TriageAssessment[]): TriageAssessment[] {
  return assessments.filter(
    (entry) =>
      entry.status === "expiring" ||
      entry.status === "dead-stock" ||
      entry.status === "overstock",
  );
}

export function selectPromoItems(
  assessments: TriageAssessment[],
  selectedId?: string | null,
): TriageAssessment[] {
  const eligible = getPromoEligible(assessments);
  const sorted = [...eligible].sort((a, b) => {
    if (selectedId) {
      if (a.item.id === selectedId) return -1;
      if (b.item.id === selectedId) return 1;
    }
    return b.severity - a.severity || b.retailValue - a.retailValue;
  });
  return sorted.slice(0, PROMO_MAX_ITEMS);
}

function clampDiscount(value: number): number {
  if (!Number.isFinite(value)) return 20;
  return Math.min(40, Math.max(10, Math.round(value)));
}

function expiryLabel(entry: TriageAssessment): string {
  if (entry.flags.expiring) return `best before ${formatDateShort(entry.item.expiryDate)}`;
  if (entry.flags.deadStock) return "clearance batch";
  return "this week only";
}

function buildComboHint(
  assessments: TriageAssessment[],
  percent: number,
  selectedId?: string | null,
): string | null {
  const deadCandidates = assessments.filter((entry) => entry.flags.deadStock);
  if (deadCandidates.length === 0) return null;

  const pinnedDead = selectedId
    ? deadCandidates.find((entry) => entry.item.id === selectedId)
    : undefined;
  const deadItem = pinnedDead ?? deadCandidates[0];

  const fastMover = [...assessments]
    .filter(
      (entry) =>
        entry.item.id !== deadItem.item.id &&
        !entry.flags.expired &&
        entry.item.stock > 0 &&
        entry.item.unitsSold30d > 0,
    )
    .sort((a, b) => b.item.unitsSold30d - a.item.unitsSold30d)[0];

  if (!fastMover) return null;
  return `Combo: Buy ${fastMover.item.name} + get ${deadItem.item.name} at ${percent}% off`;
}

/** Builds a WhatsApp order message for low-stock SKUs to send to a wholesale supplier. */
export function buildSupplierRestockMessage(
  store: Store,
  assessments: TriageAssessment[],
): { text: string; skuCount: number; totalUnits: number } {
  const restockItems = assessments.filter((entry) => entry.flags.lowStock);
  if (restockItems.length === 0) {
    return { text: "", skuCount: 0, totalUnits: 0 };
  }

  const totalUnits = restockItems.reduce((sum, entry) => sum + entry.reorderQty, 0);
  const lines = restockItems
    .slice(0, 8)
    .map(
      (entry) =>
        `• ${entry.item.name} (${entry.item.batchCode}) — order ${entry.reorderQty} ${entry.item.unit} (${entry.item.stock} left)`,
    );

  const text = [
    `*Restock Order — ${store.name}* (${store.area})`,
    "Hi, please confirm stock & delivery for:",
    "",
    ...lines,
    "",
    `Total: ${restockItems.length} SKUs · ${totalUnits} units`,
    `Deliver to: ${store.address} (${store.hours})`,
  ].join("\n");

  return { text, skuCount: restockItems.length, totalUnits };
}

export interface PromoOptions {
  store: Store;
  assessments: TriageAssessment[];
  tone: PromoTone;
  discount: number;
  selectedId?: string | null;
  floorAtCost?: boolean;
}

export function buildPromo({
  store,
  assessments,
  tone,
  discount,
  selectedId,
  floorAtCost = false,
}: PromoOptions): PromoContent {
  const chosen = selectPromoItems(assessments, selectedId);
  const percent = clampDiscount(discount);
  const copy = TONE_COPY[tone];
  const footer = copy.footer;
  const comboHint = buildComboHint(assessments, percent, selectedId);

  if (chosen.length === 0) {
    const headline =
      tone === "hinglish" ? "Aaj sab kuch fresh aur ready hai" : "Everything looks fresh today";
    const subhead =
      tone === "hinglish"
        ? "Koi urgent clearance nahi — aaj ke fresh picks ke liye aaiye."
        : "No urgent batches on the shelf — come say hello.";
    const whatsappText = [
      `*${store.name}* · ${store.area}`,
      headline,
      "",
      `${store.tagline} ${tone === "hinglish" ? "Aaj ke fresh picks ke liye visit karein." : "Drop by for today's fresh picks."}`,
      "",
      `📍 ${store.address}`,
      `🕒 ${store.hours}`,
    ].join("\n");
    const posterText = [
      store.name.toUpperCase(),
      headline.toUpperCase(),
      subhead,
      "",
      store.tagline,
      `${store.address} · ${store.hours}`,
    ].join("\n");
    return {
      headline,
      subhead,
      lines: [],
      comboHint: null,
      belowCostCount: 0,
      footer,
      whatsappText,
      posterText,
      charCount: whatsappText.length,
      itemCount: 0,
    };
  }

  const lines: PromoLine[] = chosen.map((entry) => {
    const rawOffer = Math.max(1, Math.round(entry.item.price * (1 - percent / 100)));
    const safeCostFloor =
      floorAtCost && entry.item.unitCost > 0 && entry.item.unitCost < entry.item.price
        ? Math.ceil(entry.item.unitCost)
        : 1;
    const offerPrice = Math.max(rawOffer, safeCostFloor);
    const actualDiscount =
      entry.item.price > 0 ? Math.round((1 - offerPrice / entry.item.price) * 100) : percent;
    return {
      name: entry.item.name,
      unit: entry.item.unit,
      unitCost: entry.item.unitCost,
      price: entry.item.price,
      offerPrice,
      discount: actualDiscount,
      belowCost: offerPrice < entry.item.unitCost,
      expiryLabel: expiryLabel(entry),
      stock: entry.item.stock,
    };
  });

  const belowCostCount = lines.filter((line) => line.belowCost).length;

  const headline = copy.headline;
  const subhead = copy.subhead;

  const whatsappLines = lines.map(
    (line) =>
      `• ${line.name} — ${formatINR(line.offerPrice)} (was ${formatINR(line.price)}) · ${line.discount}% off · ${line.expiryLabel}`,
  );

  const selectedDead = selectedId
    ? assessments.some((entry) => entry.item.id === selectedId && entry.flags.deadStock)
    : false;
  const includeComboInCopy = comboHint && (selectedDead || tone === "hinglish");

  const whatsappText = [
    `*${store.name}* · ${store.area}`,
    `${headline} ${copy.emoji}`,
    "",
    ...whatsappLines,
    ...(includeComboInCopy ? ["", `🎁 ${comboHint}`] : []),
    "",
    footer,
    `📍 ${store.address}`,
    `🕒 ${store.hours}`,
    copy.cta,
  ].join("\n");

  const posterLines = lines.map(
    (line) =>
      `${line.name}\n${formatINR(line.offerPrice)}  ·  was ${formatINR(line.price)}  ·  ${line.discount}% off`,
  );

  const posterText = [
    store.name.toUpperCase(),
    headline.toUpperCase(),
    subhead,
    "",
    ...posterLines,
    ...(includeComboInCopy ? ["", comboHint] : []),
    "",
    `${store.address} · ${store.hours}`,
    footer,
  ].join("\n");

  return {
    headline,
    subhead,
    lines,
    comboHint,
    belowCostCount,
    footer,
    whatsappText,
    posterText,
    charCount: whatsappText.length,
    itemCount: lines.length,
  };
}
