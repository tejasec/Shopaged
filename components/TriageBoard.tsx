"use client";

import { useMemo, useRef, type KeyboardEvent } from "react";
import { formatINR, formatNumber } from "@/lib/format";
import { getDictionary } from "@/lib/i18n";
import type { SortKey, StoreAssessment, TriageAssessment, TriageTab } from "@/lib/types";
import { useOptionalShopContext } from "./ShopProvider";
import { Icon } from "./icons";

interface TabDefinition {
  id: TriageTab;
  label: string;
  count: number;
}

interface TriageBoardProps {
  assessment: StoreAssessment;
  tab: TriageTab;
  onTabChange: (tab: TriageTab) => void;
  query: string;
  onQueryChange: (query: string) => void;
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdjustStock: (id: string, delta: number) => void;
  onDelete: (id: string) => void;
}

function categoryTone(category: string): number {
  let hash = 0;
  for (const char of category) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % 5;
}

function categoryInitials(category: string): string {
  const words = category.trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return category.slice(0, 2).toUpperCase();
}

function matchesTab(entry: TriageAssessment, tab: TriageTab): boolean {
  switch (tab) {
    case "expired":
      return entry.flags.expired;
    case "expiring":
      return entry.flags.expiring;
    case "dead":
      return entry.flags.deadStock;
    case "low":
      return entry.flags.lowStock;
    case "overstock":
      return entry.flags.overstock;
    default:
      return true;
  }
}

function expiryShort(days: number): string {
  if (days < 0) return `${Math.abs(days)}d ago`;
  if (days === 0) return "today";
  return `${days}d`;
}

function coverShort(coverDays: number): string {
  if (!Number.isFinite(coverDays)) return "no sales";
  if (coverDays >= 999) return "999d+";
  return `${Math.max(0, Math.round(coverDays))}d`;
}

export function TriageBoard({
  assessment,
  tab,
  onTabChange,
  query,
  onQueryChange,
  sort,
  onSortChange,
  selectedId,
  onSelect,
  onAdjustStock,
  onDelete,
}: TriageBoardProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const tabs: TabDefinition[] = [
    { id: "all", label: "All items", count: assessment.items.length },
    ...(assessment.counts.expired > 0
      ? [{ id: "expired" as const, label: "Expired", count: assessment.counts.expired }]
      : []),
    { id: "expiring", label: "Expiring", count: assessment.counts.expiring },
    { id: "dead", label: "Dead stock", count: assessment.counts.deadStock },
    { id: "low", label: "Restock", count: assessment.counts.lowStock },
    { id: "overstock", label: "Overstock", count: assessment.counts.overstock },
  ];

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const base = assessment.items.filter((entry) => {
      if (!matchesTab(entry, tab)) return false;
      if (!needle) return true;
      return (
        entry.item.name.toLowerCase().includes(needle) ||
        entry.item.category.toLowerCase().includes(needle) ||
        entry.item.batchCode.toLowerCase().includes(needle)
      );
    });

    if (sort === "priority") return base;
    const sorted = [...base];
    if (sort === "value") sorted.sort((a, b) => b.retailValue - a.retailValue);
    if (sort === "expiry") sorted.sort((a, b) => a.daysToExpiry - b.daysToExpiry);
    if (sort === "name") sorted.sort((a, b) => a.item.name.localeCompare(b.item.name));
    return sorted;
  }, [assessment.items, tab, query, sort]);

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabs.length - 1;
    else return;
    event.preventDefault();
    onTabChange(tabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  const t = useOptionalShopContext()?.t ?? getDictionary("en");

  return (
    <section className="triage-panel" aria-labelledby="triage-heading">
      <div className="panel-head">
        <div>
          <p className="eyebrow">{t.sections.triageEyebrow}</p>
          <h2 id="triage-heading">{t.sections.triageTitle}</h2>
        </div>
        <p className="panel-meta">
          {formatNumber(filtered.length)} of {formatNumber(assessment.items.length)}
        </p>
      </div>

      <div className="triage-controls">
        <div className="search-wrap">
          <Icon name="search" size={18} />
          <label className="sr-only" htmlFor="triage-search">
            Search products, categories or batches
          </label>
          <input
            id="triage-search"
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search products, categories, batches"
            autoComplete="off"
          />
        </div>
        <div className="sort-wrap">
          <label htmlFor="triage-sort">Sort</label>
          <select
            id="triage-sort"
            value={sort}
            onChange={(event) => onSortChange(event.target.value as SortKey)}
          >
            <option value="priority">Priority</option>
            <option value="value">Retail value</option>
            <option value="expiry">Expiry</option>
            <option value="name">Name</option>
          </select>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Filter inventory by triage status">
        {tabs.map((entry, index) => (
          <button
            key={entry.id}
            ref={(node) => {
              tabRefs.current[index] = node;
            }}
            id={`tab-${entry.id}`}
            type="button"
            role="tab"
            aria-selected={tab === entry.id}
            aria-controls="triage-panel"
            tabIndex={tab === entry.id ? 0 : -1}
            className={`tab ${tab === entry.id ? "is-active" : ""}`}
            onClick={() => onTabChange(entry.id)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {entry.label}
            <span className="tab-count">{formatNumber(entry.count)}</span>
          </button>
        ))}
      </div>

      <div
        id="triage-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        tabIndex={0}
        className="triage-panel-body"
      >
        <p className="sr-only" aria-live="polite">
          {filtered.length} {filtered.length === 1 ? "item" : "items"} shown.
        </p>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">
              <Icon name="leaf" size={24} />
            </span>
            <h3>{query ? "No matching items" : "Nothing urgent here"}</h3>
            <p>
              {query
                ? "Try a product name, category or batch code."
                : "This shelf looks healthy. Check another tab or view all items."}
            </p>
            <button
              type="button"
              className="button button-secondary button-small"
              onClick={() => {
                if (query) onQueryChange("");
                else onTabChange("all");
              }}
            >
              {query ? "Clear search" : "Show all items"}
            </button>
          </div>
        ) : (
          <ul className="triage-list">
            {filtered.map((entry) => {
              const selected = selectedId === entry.item.id;
              const barWidth = entry.flags.expired
                ? 100
                : Math.max(6, Math.min(100, (entry.daysToExpiry / 5) * 100));
              return (
                <li key={entry.item.id}>
                  <div className="triage-row">
                    <button
                      type="button"
                      data-status={entry.status}
                      className={`triage-card status-card-${entry.status} ${selected ? "is-selected" : ""}`}
                      aria-pressed={selected}
                      onClick={() => onSelect(entry.item.id)}
                    >
                      <span className="triage-main">
                        <span className="triage-top">
                          <span
                            className={`category-tile tone-${categoryTone(entry.item.category)}`}
                            aria-hidden="true"
                          >
                            {categoryInitials(entry.item.category)}
                          </span>
                          <span className="triage-title">
                            <span className="triage-name">{entry.item.name}</span>
                            <span className="triage-sub">
                              {entry.item.category} · {entry.item.batchCode}
                            </span>
                          </span>
                          <span className={`status-chip status-${entry.status}`}>
                            {entry.statusLabel}
                          </span>
                        </span>

                        <span className="triage-metrics">
                          <span>
                            <strong>{formatNumber(entry.item.stock)}</strong> {entry.item.unit}{" "}
                            left
                          </span>
                          <span>
                            <strong>{expiryShort(entry.daysToExpiry)}</strong> to expiry
                          </span>
                          <span>
                            <strong>{coverShort(entry.coverDays)}</strong> cover
                          </span>
                        </span>

                        {(entry.flags.expiring || entry.flags.expired) && (
                          <span className="expiry-track" aria-hidden="true">
                            <span
                              className={entry.flags.expired ? "is-expired" : ""}
                              style={{ width: `${barWidth}%` }}
                            />
                          </span>
                        )}

                        <span className={`triage-action action-${entry.status}`}>
                          <span className="action-label">{entry.actionLabel}</span>
                          <span className="action-detail">{entry.actionDetail}</span>
                        </span>
                      </span>

                      <span className="triage-side">
                        <span className="triage-value">{formatINR(entry.retailValue)}</span>
                        <span className="triage-value-label">retail value</span>
                        <span className="triage-chevron" aria-hidden="true">
                          <Icon name="arrow-right" size={16} />
                        </span>
                      </span>
                    </button>

                    <div className="triage-row-actions">
                      <button
                        type="button"
                        className="triage-step"
                        aria-label={`Record 1 sold for ${entry.item.name}`}
                        title="Record 1 sold (-1)"
                        disabled={entry.item.stock <= 0}
                        onClick={() => onAdjustStock(entry.item.id, -1)}
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        className="triage-step"
                        aria-label={`Restock 5 units of ${entry.item.name}`}
                        title="Quick restock (+5)"
                        onClick={() => onAdjustStock(entry.item.id, 5)}
                      >
                        +5
                      </button>
                      <button
                        type="button"
                        className="triage-delete"
                        aria-label={`Delete ${entry.item.name}`}
                        title={`Delete ${entry.item.name}`}
                        onClick={() => onDelete(entry.item.id)}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
