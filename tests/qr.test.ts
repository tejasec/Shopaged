import { describe, expect, it } from "vitest";
import { generateQrMatrix, qrMatrixToSvgPath } from "@/lib/qr";

describe("QR code generator", () => {
  it("generates a valid QR matrix with finder patterns, dark module, and SVG path", () => {
    const qr = generateQrMatrix("https://wa.me/?text=Hi%20Anand%20Kirana");
    expect(qr.version).toBeGreaterThanOrEqual(2);
    expect(qr.size).toBe(qr.version * 4 + 17);
    expect(qr.modules).toHaveLength(qr.size);

    // Top-left, top-right, bottom-left finder centers must be dark
    expect(qr.modules[3][3]).toBe(true);
    expect(qr.modules[3][qr.size - 4]).toBe(true);
    expect(qr.modules[qr.size - 4][3]).toBe(true);

    // Dark module per ISO/IEC 18004
    expect(qr.modules[qr.size - 8][8]).toBe(true);

    // Timing pattern alternating bits
    expect(qr.modules[6][8]).toBe(true);
    expect(qr.modules[6][9]).toBe(false);

    const path = qrMatrixToSvgPath(qr);
    expect(path.startsWith("M0,0h1v1h-1z")).toBe(true);
    expect(path.length).toBeGreaterThan(200);
  });
});
