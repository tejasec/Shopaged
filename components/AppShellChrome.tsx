"use client";

import type { ReactNode } from "react";
import { ImportDialog } from "./ImportDialog";
import { PosterPreview } from "./PosterPreview";
import { useShopContext } from "./ShopProvider";
import { TopNav } from "./TopNav";
import { BrandMark, Icon } from "./icons";

export function AppShellChrome({ children }: { children: ReactNode }) {
  const {
    today,
    mode,
    t,
    store,
    promo,
    toast,
    importOpen,
    setImportOpen,
    handleApplyImport,
    handleAddQuickItem,
    handleResetDemo,
    handleClearMyShop,
  } = useShopContext();

  return (
    <>
      <div className="app-shell">
        <a className="skip-link" href="#main">
          {t.skipToContent}
        </a>

        <TopNav />

        <main id="main" className="shell">
          {children}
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
            {mode === "demo" ? (
              <button type="button" className="text-button" onClick={handleResetDemo}>
                Reset demo data
              </button>
            ) : (
              <button type="button" className="text-button" onClick={handleClearMyShop}>
                Clear My Shop stock
              </button>
            )}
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
