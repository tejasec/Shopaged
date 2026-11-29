import { describe, expect, it } from "vitest";
import { validateAiPromoRequest } from "@/lib/ai-validation";
import { checkRateLimit, resetRateLimitsForTests } from "@/lib/rate-limit";

const validBody = {
  storeName: "Anand Kirana & Fresh",
  area: "Koramangala",
  address: "12, 5th Block, Koramangala",
  hours: "8 am – 9 pm",
  tone: "friendly",
  channel: "whatsapp",
  lines: [
    {
      name: "Ripe Banana",
      price: 55,
      offerPrice: 44,
      discount: 20,
      expiryLabel: "best before 2 Dec",
    },
  ],
};

describe("AI promo payload validation", () => {
  it("accepts and normalises a valid payload", () => {
    const result = validateAiPromoRequest({
      ...validBody,
      storeName: "  Anand   Kirana  ",
    });
    expect(result.ok).toBe(true);
    expect(result.data?.storeName).toBe("Anand Kirana");
    expect(result.data?.lines).toHaveLength(1);
  });

  it("rejects a missing store and an empty line list", () => {
    const result = validateAiPromoRequest({ ...validBody, storeName: "", lines: [] });
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(2);
  });

  it("rejects unknown tones and channels", () => {
    const result = validateAiPromoRequest({
      ...validBody,
      tone: "shouty",
      channel: "billboard",
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join(" ")).toMatch(/tone must be/);
    expect(result.errors.join(" ")).toMatch(/channel must be/);
  });

  it("accepts the hinglish tone", () => {
    const result = validateAiPromoRequest({ ...validBody, tone: "hinglish" });
    expect(result.ok).toBe(true);
    expect(result.data?.tone).toBe("hinglish");
  });

  it("rejects an offer price above the shelf price", () => {
    const result = validateAiPromoRequest({
      ...validBody,
      lines: [{ ...validBody.lines[0], offerPrice: 99 }],
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join(" ")).toMatch(/cannot exceed price/);
  });

  it("rejects non-numeric prices and more than five lines", () => {
    const result = validateAiPromoRequest({
      ...validBody,
      lines: Array.from({ length: 6 }, () => ({ ...validBody.lines[0], price: "free" })),
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join(" ")).toMatch(/between 1 and 5/);
  });

  it("rejects a non-object body", () => {
    expect(validateAiPromoRequest(null).ok).toBe(false);
    expect(validateAiPromoRequest(["not", "an", "object"]).ok).toBe(false);
  });

  it("caps long text instead of trusting it", () => {
    const result = validateAiPromoRequest({ ...validBody, storeName: "A".repeat(200) });
    expect(result.ok).toBe(true);
    expect(result.data?.storeName).toHaveLength(80);
  });
});

describe("AI route rate limiting", () => {
  it("allows eight requests per window and blocks the ninth", () => {
    resetRateLimitsForTests();
    const key = "test-ip";
    const now = 1_000_000;
    for (let index = 0; index < 8; index += 1) {
      expect(checkRateLimit(key, now).allowed).toBe(true);
    }
    const blocked = checkRateLimit(key, now + 1_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("resets after the window", () => {
    resetRateLimitsForTests();
    const key = "window-ip";
    const now = 2_000_000;
    for (let index = 0; index < 8; index += 1) checkRateLimit(key, now);
    expect(checkRateLimit(key, now + 60_001).allowed).toBe(true);
  });
});
