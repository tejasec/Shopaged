"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatDateLong } from "@/lib/date";
import { formatINR, formatNumber } from "@/lib/format";
import { getPromoEligible } from "@/lib/promo";
import { useShopContext } from "./ShopProvider";
import { KpiCards } from "./KpiCards";
import { PromoStudio } from "./PromoStudio";
import { RulesNote } from "./RulesNote";
import { TriageBoard } from "./TriageBoard";
import { Icon } from "./icons";

function PageStockToolbar() {
  const { mode, t, setImportOpen, handleExport, handleResetDemo } = useShopContext();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen && !confirmOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setConfirmOpen(false);
      }
    }
    function onPointerDown(event: MouseEvent) {
      if (
        menuOpen &&
        menuWrapRef.current &&
        !menuWrapRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [menuOpen, confirmOpen]);

  return (
    <>
      <div className="page-toolbar-actions">
        <button
          type="button"
          className="button button-primary button-small"
          onClick={() => setImportOpen(true)}
        >
          <Icon name="upload" size={16} />
          {t.controls.importCsv}
        </button>
        <button
          type="button"
          className="button button-secondary button-small"
          onClick={handleExport}
        >
          <Icon name="download" size={16} />
          {t.controls.exportTriage}
        </button>
        {mode === "demo" && (
          <div className="overflow-menu-wrap" ref={menuWrapRef}>
            <button
              type="button"
              className="button button-ghost button-small overflow-trigger"
              aria-label={t.controls.moreActions}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <Icon name="more" size={16} />
            </button>
            {menuOpen && (
              <div className="overflow-menu" role="menu" aria-label={t.controls.moreActions}>
                <button
                  type="button"
                  role="menuitem"
                  className="overflow-menu-item is-danger"
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmOpen(true);
                  }}
                >
                  <Icon name="refresh" size={15} />
                  {t.controls.resetDemo}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {confirmOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setConfirmOpen(false);
          }}
        >
          <div
            className="modal-card confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-reset-title"
          >
            <div className="modal-head">
              <div>
                <p className="eyebrow">Demo workspace</p>
                <h2 id="confirm-reset-title">Reset demo inventory?</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Close dialog"
                onClick={() => setConfirmOpen(false)}
              >
                <Icon name="close" size={18} />
              </button>
            </div>
            <p className="confirm-copy">
              This discards any edits or added SKUs in the demo stores and restores the original
              seeded catalog.
            </p>
            <div className="confirm-actions">
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={() => setConfirmOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button-danger button-small"
                onClick={() => {
                  handleResetDemo();
                  setConfirmOpen(false);
                }}
              >
                <Icon name="refresh" size={15} />
                {t.controls.resetDemo}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OverviewView() {
  const {
    today,
    mode,
    setMode,
    t,
    store,
    assessment,
    tab,
    setTab,
    query,
    setQuery,
    sort,
    setSort,
    selectedId,
    setSelectedId,
    selected,
    selectedEligible,
    tone,
    setTone,
    channel,
    setChannel,
    discount,
    setDiscount,
    floorAtCost,
    toggleFloorAtCost,
    customText,
    setCustomText,
    aiText,
    setAiText,
    aiState,
    promo,
    restockOrder,
    rules,
    setImportOpen,
    handleSeedMyShopFromDemo,
    handlePolish,
    handleCopy,
    handleCopyRestock,
    handleDownloadPng,
    handleAdjustStock,
    handleDeleteItem,
    handleRulesChange,
    handleResetRules,
  } = useShopContext();

  return (
    <>
      <section className="hero" aria-labelledby="hero-heading">
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow">
            <span className="live-dot" aria-hidden="true" />
            {formatDateLong(today)} · {store.area}
          </p>
          <h1 id="hero-heading">
            {t.hero.headingLead}
            <span className="highlight">{t.hero.headingHighlight}</span>
            {t.hero.headingTail}
          </h1>
          <p className="lede">
            {store.tagline} Shopaged turns today&apos;s stock into a short action list — what to
            clear, what to reorder, and a promo you can send in one tap.
          </p>
          <ul className="hero-tags">
            <li>
              <Icon name="check" size={15} />
              {t.hero.tagNoLogin}
            </li>
            <li>
              <Icon name="check" size={15} />
              {t.hero.tagNoKey}
            </li>
            <li>
              <Icon name="check" size={15} />
              {t.hero.tagReady}
            </li>
          </ul>
        </div>

        <aside className="brief" aria-labelledby="brief-heading">
          <p className="eyebrow light">{t.sections.briefEyebrow}</p>
          <h2 id="brief-heading">{t.sections.briefTitle}</h2>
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

      {mode === "myshop" && store.items.length === 0 && (
        <section className="myshop-empty" aria-label="My Shop onboarding">
          <div>
            <p className="eyebrow">My Shop workspace</p>
            <h2>Your live shop ledger is empty</h2>
            <p>
              Import a CSV, paste a WhatsApp supplier bill, add an item from a paper slip, or
              load a sample catalog to start triaging.
            </p>
          </div>
          <div className="myshop-empty-actions">
            <button
              type="button"
              className="button button-primary button-small"
              onClick={() => setImportOpen(true)}
            >
              <Icon name="upload" size={16} />
              Import / Quick add
            </button>
            <button
              type="button"
              className="button button-secondary button-small"
              onClick={handleSeedMyShopFromDemo}
            >
              Load sample stock
            </button>
            <button type="button" className="text-button" onClick={() => setMode("demo")}>
              Back to Demo
            </button>
          </div>
        </section>
      )}

      <div className="overview-toolbar">
        <PageStockToolbar />
      </div>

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
          <RulesNote rules={rules} onChange={handleRulesChange} onReset={handleResetRules} />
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
            onToggleFloorAtCost={toggleFloorAtCost}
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
    </>
  );
}

export function InventoryView() {
  const {
    mode,
    store,
    assessment,
    tab,
    setTab,
    query,
    setQuery,
    sort,
    setSort,
    selectedId,
    setSelectedId,
    setImportOpen,
    handleSeedMyShopFromDemo,
    handleAdjustStock,
    handleDeleteItem,
  } = useShopContext();

  return (
    <div className="subpage-stack">
      <section className="subpage-head" aria-labelledby="inventory-page-heading">
        <div>
          <p className="eyebrow">Catalog & stock ledger</p>
          <h1 id="inventory-page-heading">Inventory management</h1>
          <p className="subpage-sub">
            {formatNumber(store.items.length)} SKUs tracked for <strong>{store.name}</strong>.
            Record counter sales (-1), quick restocks (+5), or import a new sheet.
          </p>
        </div>
        <div className="subpage-actions">
          <PageStockToolbar />
        </div>
      </section>

      {mode === "myshop" && store.items.length === 0 && (
        <section className="myshop-empty" aria-label="My Shop onboarding">
          <div>
            <p className="eyebrow">Empty ledger</p>
            <h2>Start tracking your own inventory</h2>
            <p>Upload a spreadsheet CSV, paste a supplier bill, or seed sample items.</p>
          </div>
          <div className="myshop-empty-actions">
            <button
              type="button"
              className="button button-primary button-small"
              onClick={() => setImportOpen(true)}
            >
              Add products
            </button>
            <button
              type="button"
              className="button button-secondary button-small"
              onClick={handleSeedMyShopFromDemo}
            >
              Load sample stock
            </button>
          </div>
        </section>
      )}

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
    </div>
  );
}

export function TriageView() {
  const {
    t,
    store,
    assessment,
    urgentCount,
    tab,
    setTab,
    query,
    setQuery,
    sort,
    setSort,
    selectedId,
    setSelectedId,
    rules,
    handleAdjustStock,
    handleDeleteItem,
    handleRulesChange,
    handleResetRules,
  } = useShopContext();

  return (
    <div className="subpage-stack">
      <section className="subpage-head" aria-labelledby="triage-page-heading">
        <div>
          <p className="eyebrow">{t.sections.triageEyebrow}</p>
          <h1 id="triage-page-heading">
            {t.nav.triage} — {formatNumber(urgentCount)} needing action
          </h1>
          <p className="subpage-sub">
            Deterministic shelf triage for <strong>{store.name}</strong>. Select any batch to
            pin it in Promo Studio.
          </p>
        </div>
        <div className="subpage-actions">
          <PageStockToolbar />
          <Link href="/promo" className="button button-secondary button-small">
            <Icon name="megaphone" size={16} />
            Open {t.nav.promo}
          </Link>
        </div>
      </section>

      <div className="overview-toolbar">
        <PageStockToolbar />
      </div>

      <KpiCards assessment={assessment} />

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

      <RulesNote rules={rules} onChange={handleRulesChange} onReset={handleResetRules} />
    </div>
  );
}

export function PromoView() {
  const {
    t,
    store,
    assessment,
    selectedId,
    setSelectedId,
    selected,
    selectedEligible,
    tone,
    setTone,
    channel,
    setChannel,
    discount,
    setDiscount,
    floorAtCost,
    toggleFloorAtCost,
    customText,
    setCustomText,
    aiText,
    setAiText,
    aiState,
    promo,
    restockOrder,
    handlePolish,
    handleCopy,
    handleCopyRestock,
    handleDownloadPng,
  } = useShopContext();

  const eligible = getPromoEligible(assessment.items);

  return (
    <div className="subpage-stack">
      <section className="subpage-head" aria-labelledby="promo-page-heading">
        <div>
          <p className="eyebrow">{t.sections.promoEyebrow}</p>
          <h1 id="promo-page-heading">{t.nav.promo}</h1>
          <p className="subpage-sub">
            Turn near-expiry, dead stock, and overstock batches into ready-to-share WhatsApp
            messages, printable A4 QR posters, and PNG cards.
          </p>
        </div>
        <div className="subpage-actions">
          <Link href="/triage" className="button button-secondary button-small">
            <Icon name="sparkle" size={16} />
            Back to {t.nav.triage}
          </Link>
        </div>
      </section>

      {eligible.length > 0 && (
        <section className="pin-strip" aria-label="Pin a priority item to the promotion">
          <span className="pin-strip-label">Pin priority item:</span>
          <div className="pin-strip-pills">
            {eligible.slice(0, 8).map((entry) => {
              const active = selectedId === entry.item.id;
              return (
                <button
                  key={entry.item.id}
                  type="button"
                  className={`tab ${active ? "is-active" : ""}`}
                  aria-pressed={active}
                  onClick={() => setSelectedId(active ? null : entry.item.id)}
                >
                  {entry.item.name}
                  <span className="tab-count">{entry.suggestedDiscount}%</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <div className="promo-page-grid">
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
          onToggleFloorAtCost={toggleFloorAtCost}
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
  );
}

export function ReportsView() {
  const { t, store, assessment, handleExport } = useShopContext();

  const totalRetail = assessment.items.reduce((sum, entry) => sum + entry.retailValue, 0);
  const totalCost = assessment.items.reduce(
    (sum, entry) => sum + entry.item.stock * entry.item.unitCost,
    0,
  );

  const byCategory = Array.from(
    assessment.items.reduce((map, entry) => {
      const current = map.get(entry.item.category) ?? { retail: 0, risk: 0, count: 0 };
      current.retail += entry.retailValue;
      current.risk += entry.valueAtRisk;
      current.count += 1;
      map.set(entry.item.category, current);
      return map;
    }, new Map<string, { retail: number; risk: number; count: number }>()),
  ).sort((a, b) => b[1].retail - a[1].retail);

  const maxCategoryRetail = Math.max(1, ...byCategory.map(([, val]) => val.retail));
  const restockItems = assessment.items.filter((entry) => entry.flags.lowStock);
  const clearanceItems = assessment.items.filter(
    (entry) => entry.flags.expiring || entry.flags.deadStock,
  );

  return (
    <div className="subpage-stack">
      <section className="subpage-head" aria-labelledby="reports-page-heading">
        <div>
          <p className="eyebrow">{t.sections.reportsEyebrow}</p>
          <h1 id="reports-page-heading">{t.sections.reportsTitle}</h1>
          <p className="subpage-sub">
            Capital exposure, category distribution, and exportable stock summary for{" "}
            <strong>{store.name}</strong>.
          </p>
        </div>
        <div className="subpage-actions">
          <button
            type="button"
            className="button button-primary button-small"
            onClick={handleExport}
          >
            <Icon name="download" size={16} />
            Download triage CSV
          </button>
        </div>
      </section>

      <div className="kpi-grid">
        <article className="kpi">
          <div className="kpi-top">
            <span className="kpi-label">Total shelf value</span>
          </div>
          <p className="kpi-value">{formatINR(totalRetail)}</p>
          <p className="kpi-sub">Cost value {formatINR(totalCost)}</p>
        </article>
        <article className="kpi kpi-risk">
          <div className="kpi-top">
            <span className="kpi-label">Value at risk</span>
          </div>
          <p className="kpi-value">{formatINR(assessment.valueAtRisk)}</p>
          <p className="kpi-sub">
            Expiring {formatINR(assessment.expiringValue)} · Dead{" "}
            {formatINR(assessment.deadCapital)} cost
          </p>
        </article>
        <article className="kpi kpi-restock">
          <div className="kpi-top">
            <span className="kpi-label">Est. recoverable</span>
          </div>
          <p className="kpi-value">{formatINR(assessment.recoverableCash)}</p>
          <p className="kpi-sub">At suggested clearance markdowns</p>
        </article>
        <article className="kpi">
          <div className="kpi-top">
            <span className="kpi-label">Shelf health</span>
          </div>
          <p className="kpi-value">{assessment.healthScore}/100</p>
          <p className="kpi-sub">{formatNumber(assessment.counts.healthy)} healthy SKUs</p>
        </article>
      </div>

      <div className="reports-grid">
        <section className="triage-panel" aria-labelledby="category-mix-heading">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Capital allocation</p>
              <h2 id="category-mix-heading">Category breakdown</h2>
            </div>
            <span className="panel-meta">{byCategory.length} categories</span>
          </div>
          {byCategory.length === 0 ? (
            <p className="subpage-sub">No inventory loaded yet.</p>
          ) : (
            <ul className="cat-bars">
              {byCategory.map(([category, stats]) => {
                const widthPct = Math.max(
                  4,
                  Math.round((stats.retail / maxCategoryRetail) * 100),
                );
                return (
                  <li key={category} className="cat-bar-row">
                    <div className="cat-bar-meta">
                      <strong>
                        {category} ({stats.count})
                      </strong>
                      <span>
                        {formatINR(stats.retail)}
                        {stats.risk > 0 ? ` · ${formatINR(stats.risk)} at risk` : ""}
                      </span>
                    </div>
                    <div className="cat-bar-track" aria-hidden="true">
                      <span style={{ width: `${widthPct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="triage-panel" aria-labelledby="action-summary-heading">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Daily execution</p>
              <h2 id="action-summary-heading">Clearance &amp; reorder list</h2>
            </div>
            <span className="panel-meta">
              {clearanceItems.length} clear · {restockItems.length} reorder
            </span>
          </div>
          {clearanceItems.length === 0 && restockItems.length === 0 ? (
            <p className="subpage-sub">No urgent clearance or reorder items right now.</p>
          ) : (
            <ul className="report-list">
              {clearanceItems.slice(0, 5).map((entry) => (
                <li key={entry.item.id}>
                  <strong>{entry.item.name}</strong>
                  <span>
                    {entry.statusLabel} · {entry.actionLabel} ({formatINR(entry.retailValue)})
                  </span>
                </li>
              ))}
              {restockItems.slice(0, 5).map((entry) => (
                <li key={entry.item.id}>
                  <strong>{entry.item.name}</strong>
                  <span>
                    Reorder {formatNumber(entry.reorderQty)} {entry.item.unit} (
                    {entry.item.stock} left)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export function SettingsView() {
  const {
    t,
    mode,
    setMode,
    uiLang,
    setUiLang,
    theme,
    toggleTheme,
    store,
    rules,
    handleUpdateMyShop,
    handleSeedMyShopFromDemo,
    handleClearMyShop,
    handleResetDemo,
    handleRulesChange,
    handleResetRules,
  } = useShopContext();

  const [name, setName] = useState(store.name);
  const [area, setArea] = useState(store.area);
  const [address, setAddress] = useState(store.address);
  const [hours, setHours] = useState(store.hours);
  const [tagline, setTagline] = useState(store.tagline);

  return (
    <div className="subpage-stack">
      <section className="subpage-head" aria-labelledby="settings-page-heading">
        <div>
          <p className="eyebrow">{t.sections.settingsEyebrow}</p>
          <h1 id="settings-page-heading">{t.sections.settingsTitle}</h1>
          <p className="subpage-sub">
            Switch between Demo and My Shop workspaces, tune triage thresholds, and customize UI
            preferences.
          </p>
        </div>
      </section>

      <div className="reports-grid">
        <section className="triage-panel" aria-labelledby="workspace-settings-heading">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Workspace &amp; preferences</p>
              <h2 id="workspace-settings-heading">Workspace &amp; display</h2>
            </div>
          </div>

          <div className="settings-stack">
            <div className="setting-row">
              <div>
                <strong>Active workspace</strong>
                <p>Demo uses 4 sample shops; My Shop stores your own catalog in the browser.</p>
              </div>
              <div className="nav-seg" role="group" aria-label="Select workspace">
                <button
                  type="button"
                  className={`nav-seg-btn ${mode === "demo" ? "is-active-dark" : ""}`}
                  onClick={() => setMode("demo")}
                >
                  {t.controls.demo}
                </button>
                <button
                  type="button"
                  className={`nav-seg-btn ${mode === "myshop" ? "is-active-dark" : ""}`}
                  onClick={() => setMode("myshop")}
                >
                  {t.controls.myShop}
                </button>
              </div>
            </div>

            <div className="setting-row">
              <div>
                <strong>Display language</strong>
                <p>Switch interface labels between English, Hindi, and Marathi.</p>
              </div>
              <div className="nav-seg" role="group" aria-label="Select language">
                {(
                  [
                    { code: "en", label: "EN" },
                    { code: "hi", label: "हिं" },
                    { code: "mr", label: "म" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    className={`nav-seg-btn ${uiLang === opt.code ? "is-active" : ""}`}
                    onClick={() => setUiLang(opt.code)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="setting-row">
              <div>
                <strong>Color theme</strong>
                <p>Persisted locally and synced with your system preference.</p>
              </div>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={toggleTheme}
              >
                <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
                {theme === "dark" ? "Switch to Light" : "Switch to Dark"}
              </button>
            </div>

            <div className="setting-row">
              <div>
                <strong>Workspace data actions</strong>
                <p>Restore seeded demo data or reset your local My Shop ledger.</p>
              </div>
              <div className="subpage-actions">
                {mode === "demo" ? (
                  <button
                    type="button"
                    className="button button-secondary button-small"
                    onClick={handleResetDemo}
                  >
                    {t.controls.resetDemo}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="button button-secondary button-small"
                      onClick={handleSeedMyShopFromDemo}
                    >
                      Load sample stock
                    </button>
                    <button
                      type="button"
                      className="button button-secondary button-small"
                      onClick={handleClearMyShop}
                    >
                      Clear My Shop
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="triage-panel" aria-labelledby="shop-profile-heading">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Storefront metadata</p>
              <h2 id="shop-profile-heading">My Shop profile</h2>
            </div>
            <span className="panel-meta">
              {mode === "myshop" ? "Live" : "Applies to My Shop"}
            </span>
          </div>

          <form
            className="quick-form"
            onSubmit={(event) => {
              event.preventDefault();
              handleUpdateMyShop({ name, area, address, hours, tagline });
            }}
          >
            <div className="quick-grid">
              <label className="field quick-span">
                <span>Shop name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                />
              </label>
              <label className="field">
                <span>Area / locality</span>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  maxLength={40}
                />
              </label>
              <label className="field">
                <span>Hours</span>
                <input
                  type="text"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  maxLength={60}
                />
              </label>
              <label className="field quick-span">
                <span>Address</span>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  maxLength={160}
                />
              </label>
              <label className="field quick-span">
                <span>Tagline</span>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  maxLength={120}
                />
              </label>
            </div>
            <button type="submit" className="button button-primary button-small">
              Save My Shop profile
            </button>
          </form>
        </section>
      </div>

      <RulesNote rules={rules} onChange={handleRulesChange} onReset={handleResetRules} />
    </div>
  );
}
