import type { Metadata, Viewport } from "next";
import { Fraunces, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { AppShellChrome } from "@/components/AppShellChrome";
import { ShopProvider } from "@/components/ShopProvider";
import { todayISO } from "@/lib/date";
import { buildSampleStores } from "@/lib/sample-data";
import "./globals.css";

export const dynamic = "force-dynamic";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans-loaded",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700"],
  style: ["normal", "italic"],
  variable: "--font-serif-loaded",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-mono-loaded",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Shopaged — AI-assisted inventory triage for local shops",
  description:
    "Turn daily shop inventory into an action list: near-expiry batches, dead stock, restock alerts, and ready-to-share WhatsApp or in-store promos.",
  applicationName: "Shopaged",
  keywords: [
    "inventory management",
    "local shops",
    "near-expiry",
    "dead stock",
    "WhatsApp promo",
    "hyperlocal",
  ],
  openGraph: {
    title: "Shopaged — your shop, triaged before lunch",
    description:
      "Deterministic stock triage plus one-tap WhatsApp and print-ready promos for independent shops.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1d4ed8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const today = todayISO();
  const stores = buildSampleStores(today);

  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${fraunces.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <ShopProvider initialStores={stores} today={today}>
          <AppShellChrome>{children}</AppShellChrome>
        </ShopProvider>
      </body>
    </html>
  );
}
