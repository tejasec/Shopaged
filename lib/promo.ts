import { formatDateShort } from "./date";
import { formatINR } from "./format";
import type { PromoContent, PromoLine, PromoTone, Store, TriageAssessment } from "./types";

const TONE_COPY: Record<PromoTone, { headline: string; subhead: string; emoji: string }> = {
  friendly: {
    headline: "Fresh picks, neighborhood prices",
    subhead: "A little love for your local shop today.",
    emoji: "🧺",
  },
  urgent: {
    headline: "Today only — clear the shelf, not the quality",
    subhead: "Limited batches. First come, first served.",
    emoji: "⏳",
  },
  premium: {
    headline: "Handpicked for your table",
    subhead: "Small-batch finds from around the corner.",
    emoji: "✨",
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

export interface PromoOptions {
  store: Store;
  assessments: TriageAssessment[];
  tone: PromoTone;
  discount: number;
  selectedId?: string | null;
}

export function buildPromo({
  store,
  assessments,
  tone,
  discount,
  selectedId,
}: PromoOptions): PromoContent {
  const chosen = selectPromoItems(assessments, selectedId);
  const percent = clampDiscount(discount);
  const copy = TONE_COPY[tone];
  const footer = "While stocks last · Prices in ₹";

  if (chosen.length === 0) {
    const headline = "Everything looks fresh today";
    const subhead = "No urgent batches on the shelf — come say hello.";
    const whatsappText = [
      `*${store.name}* · ${store.area}`,
      headline,
      "",
      `${store.tagline} Drop by for today's fresh picks.`,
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
      footer,
      whatsappText,
      posterText,
      charCount: whatsappText.length,
      itemCount: 0,
    };
  }

  const lines: PromoLine[] = chosen.map((entry) => {
    const offerPrice = Math.max(1, Math.round(entry.item.price * (1 - percent / 100)));
    const actualDiscount =
      entry.item.price > 0 ? Math.round((1 - offerPrice / entry.item.price) * 100) : percent;
    return {
      name: entry.item.name,
      unit: entry.item.unit,
      price: entry.item.price,
      offerPrice,
      discount: actualDiscount,
      expiryLabel: expiryLabel(entry),
      stock: entry.item.stock,
    };
  });

  const headline = copy.headline;
  const subhead = copy.subhead;

  const whatsappLines = lines.map(
    (line) =>
      `• ${line.name} — ${formatINR(line.offerPrice)} (was ${formatINR(line.price)}) · ${line.discount}% off · ${line.expiryLabel}`,
  );

  const whatsappText = [
    `*${store.name}* · ${store.area}`,
    `${headline} ${copy.emoji}`,
    "",
    ...whatsappLines,
    "",
    footer,
    `📍 ${store.address}`,
    `🕒 ${store.hours}`,
    "Reply to reserve · walk-ins welcome",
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
    "",
    `${store.address} · ${store.hours}`,
    footer,
  ].join("\n");

  return {
    headline,
    subhead,
    lines,
    footer,
    whatsappText,
    posterText,
    charCount: whatsappText.length,
    itemCount: lines.length,
  };
}
