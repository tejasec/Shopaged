"use client";

import { formatINR } from "@/lib/format";
import type {
  PromoChannel,
  PromoContent,
  PromoTone,
  Store,
  TriageAssessment,
} from "@/lib/types";
import { Icon } from "./icons";
import { PosterPreview } from "./PosterPreview";

interface PromoStudioProps {
  store: Store;
  promo: PromoContent;
  restockOrder: { text: string; skuCount: number; totalUnits: number };
  selected: TriageAssessment | null;
  selectedEligible: boolean;
  tone: PromoTone;
  onToneChange: (tone: PromoTone) => void;
  channel: PromoChannel;
  onChannelChange: (channel: PromoChannel) => void;
  discount: number;
  onDiscountChange: (discount: number) => void;
  aiText: string | null;
  aiState: "idle" | "loading";
  onPolish: () => void;
  onResetAi: () => void;
  onCopy: () => void;
  onCopyRestock: () => void;
  onPrint: () => void;
}

export function PromoStudio({
  store,
  promo,
  restockOrder,
  selected,
  selectedEligible,
  tone,
  onToneChange,
  channel,
  onChannelChange,
  discount,
  onDiscountChange,
  aiText,
  aiState,
  onPolish,
  onResetAi,
  onCopy,
  onCopyRestock,
  onPrint,
}: PromoStudioProps) {
  const displayText = aiText ?? promo.whatsappText;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(displayText)}`;
  const restockHref = `https://wa.me/?text=${encodeURIComponent(restockOrder.text)}`;

  const selectedNotice = (() => {
    if (!selected) return null;
    if (selected.flags.expired) {
      return "Expired stock is excluded from promotions. Pull it from the shelf first.";
    }
    if (selected.flags.lowStock && !selected.flags.expiring) {
      return "This item needs a reorder, not a discount. The promo uses the next best batches.";
    }
    if (selected.status === "healthy") {
      return "This item is selling steadily. The promo uses the next best batches instead.";
    }
    if (selectedEligible) {
      return `Pinned ${selected.item.name} to the top of this promo.`;
    }
    return null;
  })();

  return (
    <section className="promo-panel" aria-labelledby="promo-heading">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Ready to share</p>
          <h2 id="promo-heading">Promo studio</h2>
        </div>
        <span className="soft-badge">Rules + optional AI</span>
      </div>

      <p className="panel-sub">
        {promo.itemCount > 0
          ? `A ${promo.itemCount}-item bundle built from today's priority batches.`
          : "No urgent batches — a friendly all-clear post is ready instead."}
      </p>

      {selectedNotice && (
        <p className="notice">
          <Icon name="alert" size={16} />
          <span>{selectedNotice}</span>
        </p>
      )}

      <div className="segmented" role="group" aria-label="Promo channel">
        <button
          type="button"
          className={channel === "whatsapp" ? "is-active" : ""}
          aria-pressed={channel === "whatsapp"}
          onClick={() => onChannelChange("whatsapp")}
        >
          <Icon name="phone" size={16} />
          WhatsApp
        </button>
        <button
          type="button"
          className={channel === "poster" ? "is-active" : ""}
          aria-pressed={channel === "poster"}
          onClick={() => onChannelChange("poster")}
        >
          <Icon name="store" size={16} />
          In-store poster
        </button>
      </div>

      <div className="promo-controls">
        <label className="field">
          <span>Tone</span>
          <select
            value={tone}
            onChange={(event) => onToneChange(event.target.value as PromoTone)}
          >
            <option value="friendly">Friendly</option>
            <option value="urgent">Urgent</option>
            <option value="premium">Premium</option>
            <option value="hinglish">Hinglish (Local)</option>
          </select>
        </label>

        <div className="field range-field">
          <label htmlFor="promo-depth">
            Offer depth <output htmlFor="promo-depth">{discount}%</output>
          </label>
          <input
            id="promo-depth"
            type="range"
            min={10}
            max={40}
            step={5}
            value={discount}
            onChange={(event) => onDiscountChange(Number(event.target.value))}
            aria-describedby="promo-depth-hint"
          />
          <p id="promo-depth-hint" className="field-hint">
            Applied to every line. Start near 20%.
          </p>
        </div>
      </div>

      {channel === "whatsapp" ? (
        <div className="phone" role="group" aria-label="WhatsApp message preview">
          <div className="phone-head">
            <span className="phone-avatar" aria-hidden="true">
              {store.name.slice(0, 1)}
            </span>
            <span className="phone-title">
              <strong>{store.name}</strong>
              <small>broadcast preview · {store.area}</small>
            </span>
            {aiText && <span className="ai-pill">AI</span>}
          </div>
          <div className="phone-chat">
            <div className="bubble">
              <p className="bubble-text">{displayText}</p>
              <span className="bubble-meta">
                {displayText.length} chars <span aria-hidden="true">✓✓</span>
              </span>
            </div>
          </div>
          <p className="phone-foot">
            {aiText
              ? "AI-polished copy. Review before sending."
              : "Local template. No API key needed."}
          </p>
        </div>
      ) : (
        <PosterPreview store={store} promo={promo} />
      )}

      <div className="promo-actions">
        <button type="button" className="button button-primary" onClick={onCopy}>
          <Icon name="copy" size={18} />
          {channel === "poster" ? "Copy poster text" : "Copy message"}
        </button>

        {channel === "whatsapp" ? (
          <a
            className="button button-secondary"
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="phone" size={18} />
            Open WhatsApp
          </a>
        ) : (
          <button type="button" className="button button-secondary" onClick={onPrint}>
            <Icon name="print" size={18} />
            Print poster
          </button>
        )}
      </div>

      <div className="promo-secondary">
        {channel === "whatsapp" && (
          <button
            type="button"
            className="text-button"
            onClick={onPolish}
            disabled={aiState === "loading" || promo.lines.length === 0}
            aria-busy={aiState === "loading"}
            aria-describedby="ai-note"
          >
            <Icon name="sparkle" size={16} />
            {aiState === "loading" ? "Polishing…" : "Polish with AI"}
          </button>
        )}
        {aiText && (
          <button type="button" className="text-button" onClick={onResetAi}>
            Use template instead
          </button>
        )}
      </div>

      <p id="ai-note" className="fineprint">
        Optional AI polish uses a server-side key. Without one, the local template works exactly
        as shown. Nothing is uploaded until you click.
      </p>

      {promo.comboHint && (
        <div className="combo-box" aria-label="Dead-stock and fast-mover combo idea">
          <span className="combo-badge">Combo idea</span>
          <p>{promo.comboHint}</p>
        </div>
      )}

      {restockOrder.skuCount > 0 && (
        <div className="restock-box" aria-label="Supplier restock WhatsApp order">
          <div className="restock-box-head">
            <div>
              <strong>Supplier restock order</strong>
              <p>
                {restockOrder.skuCount} low-stock {restockOrder.skuCount === 1 ? "SKU" : "SKUs"}{" "}
                · {restockOrder.totalUnits} units to reorder
              </p>
            </div>
          </div>
          <div className="restock-box-actions">
            <button
              type="button"
              className="button button-secondary button-small"
              onClick={onCopyRestock}
            >
              <Icon name="copy" size={16} />
              Copy order
            </button>
            <a
              className="button button-secondary button-small"
              href={restockHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon name="phone" size={16} />
              Order via WhatsApp
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
