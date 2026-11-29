import { describe, expect, it } from "vitest";
import { addDaysISO, daysUntil, isValidISODate, todayISO } from "@/lib/date";

describe("calendar date helpers", () => {
  it("rolls over at midnight in the shop timezone, not the server timezone", () => {
    expect(todayISO(new Date("2026-11-28T18:29:00Z"))).toBe("2026-11-28");
    expect(todayISO(new Date("2026-11-28T18:30:00Z"))).toBe("2026-11-29");
  });

  it("rejects impossible and malformed dates", () => {
    expect(isValidISODate("2026-02-29")).toBe(false);
    expect(isValidISODate("2024-02-29")).toBe(true);
    expect(isValidISODate("29-11-2026")).toBe(false);
    expect(isValidISODate("2026-11-31")).toBe(false);
  });

  it("counts whole days across month boundaries", () => {
    expect(daysUntil("2026-12-01", "2026-11-29")).toBe(2);
    expect(daysUntil("2026-11-27", "2026-11-29")).toBe(-2);
    expect(addDaysISO("2026-11-29", 3)).toBe("2026-12-02");
  });
});
