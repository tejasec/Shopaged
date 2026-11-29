import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ShopSense — AI-assisted inventory triage for local shops",
  description:
    "Turn daily shop inventory into an action list: near-expiry batches, dead stock, restock alerts, and ready-to-share WhatsApp or in-store promos.",
  applicationName: "ShopSense",
  keywords: [
    "inventory management",
    "local shops",
    "near-expiry",
    "dead stock",
    "WhatsApp promo",
    "hyperlocal",
  ],
  openGraph: {
    title: "ShopSense — your shop, triaged before lunch",
    description:
      "Deterministic stock triage plus one-tap WhatsApp and print-ready promos for independent shops.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#14532d",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
