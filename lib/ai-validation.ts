import { cleanText } from "./csv";
import type { PromoChannel, PromoTone } from "./types";

export interface AiPromoLine {
  name: string;
  offerPrice: number;
  price: number;
  discount: number;
  expiryLabel: string;
}

export interface AiPromoRequest {
  storeName: string;
  area: string;
  address: string;
  hours: string;
  tone: PromoTone;
  channel: PromoChannel;
  lines: AiPromoLine[];
}

export interface ValidationResult {
  ok: boolean;
  data?: AiPromoRequest;
  errors: string[];
}

const TONES = new Set<PromoTone>(["friendly", "urgent", "premium", "hinglish"]);
const CHANNELS = new Set<PromoChannel>(["whatsapp", "poster"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function boundedText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const cleaned = cleanText(value, max);
  return cleaned.length > 0 ? cleaned : null;
}

function boundedNumber(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (value < min || value > max) return null;
  return value;
}

/** Validates and sanitises the only payload the AI route accepts. */
export function validateAiPromoRequest(body: unknown): ValidationResult {
  const errors: string[] = [];
  if (!isRecord(body)) {
    return { ok: false, errors: ["Request body must be a JSON object."] };
  }

  const storeName = boundedText(body.storeName, 80);
  const area = boundedText(body.area, 40);
  const address = boundedText(body.address, 160);
  const hours = boundedText(body.hours, 60);
  if (!storeName) errors.push("storeName is required (max 80 chars).");
  if (!area) errors.push("area is required (max 40 chars).");
  if (!address) errors.push("address is required (max 160 chars).");
  if (!hours) errors.push("hours is required (max 60 chars).");

  const tone = typeof body.tone === "string" ? body.tone : "";
  const channel = typeof body.channel === "string" ? body.channel : "";
  if (!TONES.has(tone as PromoTone)) {
    errors.push("tone must be friendly, urgent, premium or hinglish.");
  }
  if (!CHANNELS.has(channel as PromoChannel))
    errors.push("channel must be whatsapp or poster.");

  if (!Array.isArray(body.lines) || body.lines.length < 1 || body.lines.length > 5) {
    errors.push("lines must contain between 1 and 5 items.");
  }

  const lines: AiPromoLine[] = [];
  if (Array.isArray(body.lines)) {
    body.lines.slice(0, 5).forEach((entry, index) => {
      if (!isRecord(entry)) {
        errors.push(`lines[${index}] must be an object.`);
        return;
      }
      const name = boundedText(entry.name, 80);
      const expiryLabel = boundedText(entry.expiryLabel, 60);
      const price = boundedNumber(entry.price, 1, 10_000_000);
      const offerPrice = boundedNumber(entry.offerPrice, 1, 10_000_000);
      const discount = boundedNumber(entry.discount, 0, 90);
      if (!name) errors.push(`lines[${index}].name is required (max 80 chars).`);
      if (!expiryLabel) errors.push(`lines[${index}].expiryLabel is required (max 60 chars).`);
      if (price === null) errors.push(`lines[${index}].price must be a positive number.`);
      if (offerPrice === null)
        errors.push(`lines[${index}].offerPrice must be a positive number.`);
      if (discount === null) errors.push(`lines[${index}].discount must be between 0 and 90.`);
      if (price !== null && offerPrice !== null && offerPrice > price) {
        errors.push(`lines[${index}].offerPrice cannot exceed price.`);
      }
      if (name && expiryLabel && price !== null && offerPrice !== null && discount !== null) {
        lines.push({ name, expiryLabel, price, offerPrice, discount });
      }
    });
  }

  if (errors.length > 0 || !storeName || !area || !address || !hours) {
    return { ok: false, errors: errors.slice(0, 8) };
  }

  return {
    ok: true,
    errors: [],
    data: {
      storeName,
      area,
      address,
      hours,
      tone: tone as PromoTone,
      channel: channel as PromoChannel,
      lines,
    },
  };
}
