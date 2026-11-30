"use client";

import { useEffect, useMemo, useState } from "react";
import { copyToClipboard, downloadTextFile } from "@/lib/download";
import { formatDateLong } from "@/lib/date";
import { itemsToCsv } from "@/lib/csv";
import { downloadPosterPng } from "@/lib/poster-canvas";
import { buildPromo, buildSupplierRestockMessage, getPromoEligible } from "@/lib/promo";
import { assessStore, TRIAGE_RULES } from "@/lib/triage";
import type {
  InventoryItem,
  PromoChannel,
  PromoTone,
  SortKey,
  Store,
  TriageRulesConfig,
  TriageTab,
} from "@/lib/types";
import { BrandMark, Icon } from "./icons";
import { ImportDialog } from "./ImportDialog";
import { KpiCards } from "./KpiCards";
import { PosterPreview } from "./PosterPreview";
import { PromoStudio } from "./PromoStudio";
import { RulesNote } from "./RulesNote";
import { TriageBoard } from "./TriageBoard";

interface DashboardProps {
  initialStores: Store[];
  today: string;
}

export default function Dashboard({ initialStores, today }: DashboardProps) {
  const [stores, setStores] = useState<Store[]>(initialStores);
  const [storeId, setStoreId] = useState(initialStores[0].id);
  const [tab, setTab] = useState<TriageTab>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("priority");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tone, setTone] = useState<PromoTone>("friendly");
  const [channel, setChannel] = useState<PromoChannel>("whatsapp");
  const [discount, setDiscount] = useState(20);
  const [floorAtCost, setFloorAtCost] = useState(false);
  const [customText, setCustomText] = useState<string | null>(null);
  const [aiText, setAiText] = useState<string | null>(null);
  const [aiState, setAiState] = useState<"idle" | "loading">("idle");
  const [rules, setRules] = useState<TriageRulesConfig>(TRIAGE_RULES);
  const [importOpen, setImportOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const store = stores.find((entry) => entry.id === storeId) ?? stores[0];
  const assessment = useMemo(() => assessStore(store, today, rules), [store, today, rules]);
  const selected = selectedId
    ? (assessment.items.find((entry) => entry.item.id === selectedId) ?? null)
    : null;
  const selectedEligible = selected
    ? getPromoEligible(assessment.items).some((entry) => entry.item.id === selected.item.id)
    : false;

  const promo = useMemo(
    () =>
      buildPromo({
        store,
        assessments: assessment.items,
        tone,
        discount,
        selectedId,
        floorAtCost,
      }),
    [store, assessment.items, tone, discount, selectedId, floorAtCost],
  );

  const restockOrder = useMemo(
    () => buildSupplierRestockMessage(store, assessment.items),
    [store, assessment.items],
  );

  const displayText = customText ?? aiText ?? promo.whatsappText;

  useEffect(() => {
    setAiText(null);
    setCustomText(null);
  }, [tone, discount, selectedId, storeId, floorAtCost]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4_000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    try {
      const savedRules = window.localStorage.getItem("shopaged-rules");
      if (savedRules) {
        const parsed = JSON.parse(savedRules) as Partial<TriageRulesConfig>;
        if (
          typeof parsed.expiringDays === "number" &&
          typeof parsed.criticalExpiryDays === "number" &&
          typeof parsed.deadStockDays === "number" &&
          typeof parsed.overstockCoverDays === "number"
        ) {
          setRules({ ...TRIAGE_RULES, ...parsed });
        }
      }
      const saved = window.localStorage.getItem("shopaged-theme");
      if (saved === "dark" || saved === "light") {
        setTheme(saved);
        return;
      }
      if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
        setTheme("dark");
      }
    } catch {
      // Ignore storage access errors in restricted contexts.
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem("shopaged-theme", theme);
    } catch {
      // Ignore storage access errors.
    }
  }, [theme]);

  function toggleTheme() {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }

  function announce(message: string) {
    setToast(message);
  }

  function handleStoreChange(nextId: string) {
    setStoreId(nextId);
    setTab("all");
    setQuery("");
    setSelectedId(null);
    setAiText(null);
  }

  async function handleCopy() {
    const text = channel === "poster" ? promo.posterText : displayText;
    const copied = await copyToClipboard(text);
    announce(
      copied
        ? channel === "poster"
          ? "Poster text copied. Paste it anywhere."
          : "Message copied — paste it into WhatsApp."
        : "Copy failed. Select the preview text and copy it manually.",
    );
  }

  function handleExport() {
    downloadTextFile(
      `shopaged-${store.id}-${today}.csv`,
      itemsToCsv(assessment.items),
      "text/csv;charset=utf-8",
    );
    announce("Triage CSV exported.");
  }

  async function handlePolish() {
    if (promo.lines.length === 0) return;
    setAiState("loading");
    try {
      const response = await fetch("/api/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName: store.name,
          area: store.area,
          address: store.address,
          hours: store.hours,
          tone,
          channel: "whatsapp",
          lines: promo.lines.map((line) => ({
            name: line.name,
            offerPrice: line.offerPrice,
            price: line.price,
            discount: line.discount,
            expiryLabel: line.expiryLabel,
          })),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        text?: unknown;
        error?: unknown;
      };
      if (!response.ok || typeof payload.text !== "string") {
        announce(
          typeof payload.error === "string"
            ? payload.error
            : "AI polish unavailable — template kept.",
        );
        return;
      }
      setAiText(payload.text);
      announce("AI polish applied. Review the copy before sending.");
    } catch {
      announce("AI polish unavailable — template kept.");
    } finally {
      setAiState("idle");
    }
  }

  function handleApplyImport(items: InventoryItem[]) {
    setStores((previous) =>
      previous.map((entry) => (entry.id === store.id ? { ...entry, items } : entry)),
    );
    setSelectedId(null);
    setTab("all");
    setQuery("");
    setAiText(null);
    announce(`${items.length} products imported. Triage refreshed.`);
  }

  function handleAddQuickItem(item: InventoryItem) {
    setStores((previous) =>
      previous.map((entry) =>
        entry.id === store.id ? { ...entry, items: [item, ...entry.items] } : entry,
      ),
    );
    setSelectedId(item.id);
    setTab("all");
    setQuery("");
    setAiText(null);
    announce(`Added ${item.name}. Triage refreshed.`);
  }

  function handleRulesChange(next: TriageRulesConfig) {
    setRules(next);
    try {
      window.localStorage.setItem("shopaged-rules", JSON.stringify(next));
    } catch {
      // Ignore storage access errors.
    }
  }

  function handleResetRules() {
    handleRulesChange(TRIAGE_RULES);
    announce("Triage rules restored to defaults.");
  }

  function handleAdjustStock(id: string, delta: number) {
    const target = store.items.find((entry) => entry.id === id);
    if (!target) return;
    const nextStock = Math.max(0, target.stock + delta);
    if (nextStock === target.stock) return;
    setStores((previous) =>
      previous.map((entry) =>
        entry.id === store.id
          ? {
              ...entry,
              items: entry.items.map((item) =>
                item.id === id
                  ? {
                      ...item,
                      stock: nextStock,
                      unitsSold30d:
                        delta < 0 ? item.unitsSold30d + Math.abs(delta) : item.unitsSold30d,
                      daysSinceLastSale: delta < 0 ? 0 : item.daysSinceLastSale,
                    }
                  : item,
              ),
            }
          : entry,
      ),
    );
    setAiText(null);
    setCustomText(null);
    announce(
      delta < 0
        ? `Sold 1 ${target.name} (${nextStock} ${target.unit} left).`
        : `Restocked +${delta} ${target.name} (${nextStock} ${target.unit} left).`,
    );
  }

  function handleDownloadPng() {
    const saved = downloadPosterPng(store, promo);
    announce(
      saved
        ? "Poster PNG downloaded — ready for WhatsApp Status."
        : "Could not render PNG poster in this browser.",
    );
  }

  function handleDeleteItem(id: string) {
    const target = store.items.find((entry) => entry.id === id);
    if (!target) return;
    setStores((previous) =>
      previous.map((entry) =>
        entry.id === store.id
          ? { ...entry, items: entry.items.filter((item) => item.id !== id) }
          : entry,
      ),
    );
    if (selectedId === id) setSelectedId(null);
    setAiText(null);
    announce(`Removed ${target.name} from triage.`);
  }

  async function handleCopyRestock() {
    if (!restockOrder.text) return;
    const copied = await copyToClipboard(restockOrder.text);
    announce(
      copied
        ? "Supplier restock order copied — paste it into WhatsApp."
        : "Copy failed. Use Order via WhatsApp instead.",
    );
  }

  function handleResetDemo() {
    const original = initialStores.find((entry) => entry.id === store.id);
    if (!original) return;
    setStores((previous) =>
      previous.map((entry) => (entry.id === store.id ? original : entry)),
    );
    setSelectedId(null);
    setTab("all");
    setQuery("");
    setAiText(null);
    announce("Sample shop restored.");
  }

  return (
    <>
      <div className="app-shell">
        <a className="skip-link" href="#main">
          Skip to main content
        </a>

        <header className="site-header">
          <div className="shell header-inner">
            <a className="brand" href="#main" aria-label="Shopaged — go to main content">
              <BrandMark />
              <span className="brand-text">
                <strong>Shopaged</strong>
                <small>Inventory, made local.</small>
              </span>
            </a>

            <div className="header-tools">
              <label className="store-picker">
                <span>Demo shop</span>
                <select
                  value={store.id}
                  onChange={(event) => handleStoreChange(event.target.value)}
                >
                  {stores.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name} · {entry.area}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                className="button button-secondary button-small header-button"
                onClick={() => setImportOpen(true)}
              >
                <Icon name="upload" size={16} />
                Import CSV
              </button>
              <button
                type="button"
                className="button button-secondary button-small header-button"
                onClick={handleExport}
              >
                <Icon name="download" size={16} />
                Export triage
              </button>
              <button
                type="button"
                className="button button-secondary button-small header-button theme-toggle"
                onClick={toggleTheme}
                aria-pressed={theme === "dark"}
                aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              >
                <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
                <span>{theme === "dark" ? "Light" : "Dark"}</span>
              </button>
            </div>
          </div>
        </header>

        <main id="main" className="shell">
          <section className="hero" aria-labelledby="hero-heading">
            <div className="hero-copy">
              <p className="eyebrow hero-eyebrow">
                <span className="live-dot" aria-hidden="true" />
                {formatDateLong(today)} · {store.area}
              </p>
              <h1 id="hero-heading">
                Your shop, <span className="highlight">triaged</span> before lunch.
              </h1>
              <p className="lede">
                {store.tagline} Shopaged turns today&apos;s stock into a short action list —
                what to clear, what to reorder, and a promo you can send in one tap.
              </p>
              <ul className="hero-tags">
                <li>
                  <Icon name="check" size={15} />
                  No login
                </li>
                <li>
                  <Icon name="check" size={15} />
                  Works without an API key
                </li>
                <li>
                  <Icon name="check" size={15} />
                  WhatsApp + print-ready
                </li>
              </ul>
            </div>

            <aside className="brief" aria-labelledby="brief-heading">
              <p className="eyebrow light">Today&apos;s brief</p>
              <h2 id="brief-heading">Today&apos;s short list</h2>
              <ol>
                {assessment.brief.map((line, index) => (
                  <li key={line}>
                    <span className="brief-num" aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <p>{line}</p>
                  </li>
                ))}
              </ol>
              <p className="brief-foot">
                {store.name} · {store.hours}
              </p>
            </aside>
          </section>

          <KpiCards assessment={assessment} />

          <div className="workspace">
            <div className="workspace-main">
              <TriageBoard
                assessment={assessment}
                tab={tab}
                onTabChange={setTab}
                query={query}
                onQueryChange={setQuery}
                sort={sort}
                onSortChange={setSort}
                selectedId={selectedId}
                onSelect={(id) => setSelectedId(id === selectedId ? null : id)}
                onAdjustStock={handleAdjustStock}
                onDelete={handleDeleteItem}
              />
              <RulesNote
                rules={rules}
                onChange={handleRulesChange}
                onReset={handleResetRules}
              />
            </div>

            <div className="workspace-side">
              <PromoStudio
                store={store}
                promo={promo}
                restockOrder={restockOrder}
                selected={selected}
                selectedEligible={selectedEligible}
                tone={tone}
                onToneChange={setTone}
                channel={channel}
                onChannelChange={setChannel}
                discount={discount}
                onDiscountChange={setDiscount}
                floorAtCost={floorAtCost}
                onToggleFloorAtCost={() => setFloorAtCost((prev) => !prev)}
                customText={customText}
                onCustomTextChange={setCustomText}
                aiText={aiText}
                aiState={aiState}
                onPolish={() => void handlePolish()}
                onResetAi={() => setAiText(null)}
                onCopy={() => void handleCopy()}
                onCopyRestock={() => void handleCopyRestock()}
                onDownloadPng={handleDownloadPng}
                onPrint={() => window.print()}
              />
            </div>
          </div>
        </main>

        <footer className="site-footer">
          <div className="shell footer-inner">
            <div className="footer-brand">
              <BrandMark size={30} />
              <p>
                <strong>Shopaged</strong>
                <span>PromptWars × TechVanza · 2026</span>
              </p>
            </div>
            <p className="footer-note">
              No login. No tracking. Stock data stays in your browser.
            </p>
            <button type="button" className="text-button" onClick={handleResetDemo}>
              Reset demo data
            </button>
          </div>
        </footer>

        <div className="toast-region" role="status" aria-live="polite" aria-atomic="true">
          {toast && (
            <p className="toast">
              <Icon name="check" size={16} />
              {toast}
            </p>
          )}
        </div>

        <ImportDialog
          open={importOpen}
          onClose={() => setImportOpen(false)}
          onApply={handleApplyImport}
          onAddItem={handleAddQuickItem}
          today={today}
          storeName={store.name}
        />
      </div>

      <div className="print-sheet" aria-hidden="true">
        <PosterPreview store={store} promo={promo} id="print-poster" showCaption={false} />
      </div>
    </>
  );
}
