const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrCompact = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  maximumFractionDigits: 1,
});

const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

export function formatINR(value: number): string {
  if (!Number.isFinite(value)) return "₹0";
  return inr.format(Math.round(value));
}

/** Compact currency for KPI cards: ₹4.2k, ₹1.2L. */
export function formatINRCompact(value: number): string {
  if (!Number.isFinite(value)) return "₹0";
  if (Math.abs(value) < 10_000) return inr.format(Math.round(value));
  return inrCompact.format(value).replace(/\s/g, "");
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return number.format(value);
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return "0%";
  return `${Math.round(value)}%`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`;
}

/** "2 days", "1 day", "Today", "Expired 2 days ago". */
export function formatExpiry(days: number): string {
  if (!Number.isFinite(days)) return "Unknown";
  if (days < 0) return `Expired ${Math.abs(days)}d ago`;
  if (days === 0) return "Expires today";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}
