import { formatINR } from "./format";
import { generateQrMatrix } from "./qr";
import type { PromoContent, Store } from "./types";

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

/**
 * Renders an in-store display poster to an offscreen HTML5 Canvas and downloads
 * it as a crisp PNG for WhatsApp Status or counter printing (zero dependencies).
 */
export function downloadPosterPng(store: Store, promo: PromoContent): boolean {
  if (typeof document === "undefined") return false;
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 1280;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  // Crisp paper background + cobalt border
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#1d4ed8";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

  // Header band
  const bandHeight = 200;
  const grad = ctx.createLinearGradient(0, 0, canvas.width, bandHeight);
  grad.addColorStop(0, "#1e3a8a");
  grad.addColorStop(1, "#1d4ed8");
  ctx.fillStyle = grad;
  ctx.fillRect(10, 10, canvas.width - 20, bandHeight);

  ctx.fillStyle = "#fbbf24";
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("NEIGHBOURHOOD SPECIAL", 56, 76);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 46px Georgia, serif";
  ctx.fillText(store.name, 56, 144, canvas.width - 112);

  // Area & headline
  ctx.fillStyle = "#475569";
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${store.area.toUpperCase()}  ·  ${store.tagline.toUpperCase()}`, 56, 266, 848);

  ctx.fillStyle = "#0f172a";
  ctx.font = "700 54px Georgia, serif";
  const headlineLines = wrapLines(ctx, promo.headline, 848, 2);
  let y = 338;
  for (const line of headlineLines) {
    ctx.fillText(line, 56, y);
    y += 62;
  }

  ctx.fillStyle = "#334155";
  ctx.font = "500 26px system-ui, -apple-system, sans-serif";
  ctx.fillText(promo.subhead, 56, y + 6, 848);
  y += 56;

  // Divider
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(56, y);
  ctx.lineTo(canvas.width - 56, y);
  ctx.stroke();
  ctx.setLineDash([]);
  y += 44;

  // Promo item rows
  if (promo.lines.length === 0) {
    ctx.fillStyle = "#334155";
    ctx.font = "500 28px system-ui, -apple-system, sans-serif";
    ctx.fillText("Everything on our shelves is fresh today. Drop in!", 56, y + 20, 848);
  } else {
    for (const line of promo.lines.slice(0, 4)) {
      ctx.fillStyle = "#0f172a";
      ctx.font = "700 32px system-ui, -apple-system, sans-serif";
      ctx.fillText(line.name, 56, y, 520);

      const offerText = formatINR(line.offerPrice);
      ctx.fillStyle = "#1d4ed8";
      ctx.font = "800 34px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(offerText, canvas.width - 56, y);
      ctx.textAlign = "left";

      ctx.fillStyle = "#64748b";
      ctx.font = "600 22px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `${line.expiryLabel.toUpperCase()}  ·  MRP ${formatINR(line.price)}`,
        56,
        y + 36,
      );

      // Discount badge
      const badgeText = `${line.discount}% OFF`;
      ctx.fillStyle = "#fee2e2";
      ctx.fillRect(canvas.width - 176, y + 12, 120, 32);
      ctx.fillStyle = "#991b1b";
      ctx.font = "800 18px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(badgeText, canvas.width - 116, y + 34);
      ctx.textAlign = "left";

      y += 108;
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(56, y - 42);
      ctx.lineTo(canvas.width - 56, y - 42);
      ctx.stroke();
    }
  }

  if (promo.comboHint) {
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(56, 948, 848, 54);
    ctx.fillStyle = "#92400e";
    ctx.font = "700 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(promo.comboHint, 74, 982, 812);
  }

  // Footer divider + store info + scannable WhatsApp QR
  ctx.strokeStyle = "#1d4ed8";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(56, 1032);
  ctx.lineTo(canvas.width - 56, 1032);
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.font = "700 26px system-ui, -apple-system, sans-serif";
  ctx.fillText(store.address, 56, 1088, 630);

  ctx.fillStyle = "#475569";
  ctx.font = "500 22px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${store.hours}  ·  ${promo.footer}`, 56, 1130, 630);

  ctx.fillStyle = "#1d4ed8";
  ctx.font = "800 20px system-ui, -apple-system, sans-serif";
  ctx.fillText("FRESH  ·  LOCAL  ·  YOURS", 56, 1184);

  const reserveUrl = `https://wa.me/?text=${encodeURIComponent(
    `Hi ${store.name}, I'd like to reserve today's offer!`,
  )}`;
  const qr = generateQrMatrix(reserveUrl);
  const qrPixels = 160;
  const cell = qrPixels / (qr.size + 4);
  const qrX = canvas.width - 56 - qrPixels;
  const qrY = 1054;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(qrX, qrY, qrPixels, qrPixels);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.strokeRect(qrX, qrY, qrPixels, qrPixels);
  ctx.fillStyle = "#0f172a";
  for (let r = 0; r < qr.size; r += 1) {
    for (let c = 0; c < qr.size; c += 1) {
      if (qr.modules[r][c]) {
        ctx.fillRect(
          Math.floor(qrX + (c + 2) * cell),
          Math.floor(qrY + (r + 2) * cell),
          Math.ceil(cell),
          Math.ceil(cell),
        );
      }
    }
  }
  ctx.fillStyle = "#475569";
  ctx.font = "700 15px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SCAN TO RESERVE", qrX + qrPixels / 2, qrY + qrPixels + 22);
  ctx.textAlign = "left";

  const dataUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `shopaged-${store.id}-poster.png`;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  return true;
}
