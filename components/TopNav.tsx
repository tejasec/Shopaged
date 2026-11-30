"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, type KeyboardEvent } from "react";
import { formatDateLong } from "@/lib/date";
import type { UiLanguage } from "@/lib/i18n";
import { useShopContext } from "./ShopProvider";
import { BrandMark, Icon, type IconName } from "./icons";

export interface NavItemDef {
  href: string;
  label: string;
  icon: IconName;
  badge?: number;
}

const LANG_OPTIONS: ReadonlyArray<{ code: UiLanguage; label: string; name: string }> = [
  { code: "en", label: "EN", name: "English" },
  { code: "hi", label: "हिं", name: "Hindi" },
  { code: "mr", label: "म", name: "Marathi" },
];

export function TopNav() {
  const pathname = usePathname() ?? "/";
  const [menuOpen, setMenuOpen] = useState(false);
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const {
    today,
    mode,
    setMode,
    uiLang,
    setUiLang,
    t,
    theme,
    toggleTheme,
    demoStores,
    store,
    urgentCount,
    handleStoreChange,
    handleResetDemo,
    handleExport,
    setImportOpen,
  } = useShopContext();

  const navItems: NavItemDef[] = [
    { href: "/", label: t.nav.overview, icon: "grid" },
    { href: "/inventory", label: t.nav.inventory, icon: "box" },
    {
      href: "/triage",
      label: t.nav.triage,
      icon: "sparkle",
      badge: urgentCount > 0 ? urgentCount : undefined,
    },
    { href: "/promo", label: t.nav.promo, icon: "megaphone" },
    { href: "/reports", label: t.nav.reports, icon: "chart" },
    { href: "/settings", label: t.nav.settings, icon: "sliders" },
  ];

  function isCurrent(href: string): boolean {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function handleNavKeyDown(event: KeyboardEvent<HTMLAnchorElement>, index: number) {
    let nextIndex = index;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % navItems.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + navItems.length) % navItems.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = navItems.length - 1;
    else return;

    event.preventDefault();
    linkRefs.current[nextIndex]?.focus();
  }

  return (
    <>
      <header className="site-header">
        <div className="shell header-inner topnav-bar">
          <div className="topnav-brand-row">
            <Link
              className="brand"
              href="/"
              aria-label={`Shopaged — ${t.nav.overview}`}
              onClick={() => setMenuOpen(false)}
            >
              <BrandMark />
              <span className="brand-text">
                <strong>Shopaged</strong>
                <small>{t.brandSub}</small>
              </span>
            </Link>

            <button
              type="button"
              className="button button-secondary button-small nav-menu-toggle"
              aria-expanded={menuOpen}
              aria-controls="primary-nav-links"
              aria-label={t.controls.menuToggleLabel}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <Icon name={menuOpen ? "close" : "menu"} size={18} />
            </button>
          </div>

          <nav
            id="primary-nav-links"
            className={`topnav-links ${menuOpen ? "is-open" : ""}`}
            aria-label={t.navLabel}
          >
            {navItems.map((item, index) => {
              const active = isCurrent(item.href);
              return (
                <Link
                  key={item.href}
                  ref={(node) => {
                    linkRefs.current[index] = node;
                  }}
                  href={item.href}
                  className={`nav-pill-link ${active ? "is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                  onKeyDown={(event) => handleNavKeyDown(event, index)}
                >
                  <Icon name={item.icon} size={15} />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="nav-count-badge" aria-label={`${item.badge} needing action`}>
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className={`topnav-controls ${menuOpen ? "is-open" : ""}`}>
            <div className="nav-seg" role="group" aria-label={t.controls.langGroupLabel}>
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  className={`nav-seg-btn ${uiLang === opt.code ? "is-active" : ""}`}
                  aria-pressed={uiLang === opt.code}
                  aria-label={`${opt.name} (${opt.label})`}
                  title={opt.name}
                  onClick={() => setUiLang(opt.code)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="nav-seg" role="group" aria-label={t.controls.modeGroupLabel}>
              <button
                type="button"
                className={`nav-seg-btn ${mode === "demo" ? "is-active-dark" : ""}`}
                aria-pressed={mode === "demo"}
                onClick={() => setMode("demo")}
              >
                {t.controls.demo}
              </button>
              <button
                type="button"
                className={`nav-seg-btn ${mode === "myshop" ? "is-active-dark" : ""}`}
                aria-pressed={mode === "myshop"}
                onClick={() => setMode("myshop")}
              >
                {t.controls.myShop}
              </button>
            </div>

            <button
              type="button"
              className="button button-secondary button-small header-button theme-toggle"
              onClick={toggleTheme}
              aria-pressed={theme === "dark"}
              aria-label={theme === "dark" ? t.controls.switchToLight : t.controls.switchToDark}
              title={theme === "dark" ? t.controls.switchToLight : t.controls.switchToDark}
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
              <span>{theme === "dark" ? t.controls.light : t.controls.dark}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="sub-strip">
        <div className="shell sub-strip-inner">
          <div className="sub-strip-meta">
            <strong>{store.name}</strong>
            <span className="sub-sep" aria-hidden="true">
              ·
            </span>
            <span>{store.area}</span>
            <span className={`mode-pill ${mode === "demo" ? "is-demo" : "is-live"}`}>
              {mode === "demo" ? t.controls.demoBadge : t.controls.liveBadge}
            </span>
            <span className="sub-date">{formatDateLong(today)}</span>
          </div>

          <div className="sub-strip-tools">
            {mode === "demo" && (
              <>
                <label className="store-picker">
                  <span>{t.controls.demoShopLabel}</span>
                  <select
                    value={store.id}
                    onChange={(event) => handleStoreChange(event.target.value)}
                  >
                    {demoStores.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.name} · {entry.area}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="button button-secondary button-small header-button"
                  onClick={handleResetDemo}
                >
                  <Icon name="refresh" size={15} />
                  {t.controls.resetDemo}
                </button>
              </>
            )}

            <button
              type="button"
              className="button button-secondary button-small header-button"
              onClick={() => setImportOpen(true)}
            >
              <Icon name="upload" size={16} />
              {t.controls.importCsv}
            </button>
            <button
              type="button"
              className="button button-secondary button-small header-button"
              onClick={handleExport}
            >
              <Icon name="download" size={16} />
              {t.controls.exportTriage}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
