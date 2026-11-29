/** Date helpers that are timezone-stable for calendar dates (YYYY-MM-DD). */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** Parse a strict ISO calendar date to UTC midnight. Returns null for invalid dates. */
export function parseISODate(value: string): number | null {
  const match = ISO_DATE.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const date = new Date(ms);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

export function isValidISODate(value: string): boolean {
  return parseISODate(value) !== null;
}

/** Today in the shop's local timezone, formatted as YYYY-MM-DD. */
export function todayISO(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysISO(iso: string, days: number): string {
  const base = parseISODate(iso);
  if (base === null) throw new Error(`Invalid ISO date: ${iso}`);
  return new Date(base + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole calendar days from `today` to `target`. Negative means the target has passed. */
export function daysUntil(targetISO: string, today: string): number {
  const target = parseISODate(targetISO);
  const from = parseISODate(today);
  if (target === null || from === null) return Number.NaN;
  return Math.round((target - from) / DAY_MS);
}

export function formatDateShort(iso: string): string {
  const ms = parseISODate(iso);
  if (ms === null) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(ms));
}

export function formatDateLong(iso: string): string {
  const ms = parseISODate(iso);
  if (ms === null) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
}
