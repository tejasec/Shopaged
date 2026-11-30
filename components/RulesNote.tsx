import { TRIAGE_RULES } from "@/lib/triage";
import type { TriageRulesConfig } from "@/lib/types";
import { Icon } from "./icons";

interface RulesNoteProps {
  rules?: TriageRulesConfig;
  onChange?: (next: TriageRulesConfig) => void;
  onReset?: () => void;
}

export function RulesNote({ rules = TRIAGE_RULES, onChange, onReset }: RulesNoteProps) {
  function updateField(key: keyof TriageRulesConfig, raw: string, min: number, max: number) {
    if (!onChange) return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.min(max, Math.max(min, Math.round(parsed)));
    const next = { ...rules, [key]: clamped };
    if (next.criticalExpiryDays > next.expiringDays) {
      if (key === "criticalExpiryDays") next.expiringDays = clamped;
      else next.criticalExpiryDays = clamped;
    }
    onChange(next);
  }

  return (
    <details className="rules-note">
      <summary>
        <span className="rules-summary-main">
          <Icon name="leaf" size={18} />
          How triage works
        </span>
        <span className="rules-summary-meta">Deterministic thresholds · tunable</span>
      </summary>
      <div className="rules-body">
        <div className="rules-grid">
          <div>
            <span className="rule-chip">≤ {rules.expiringDays} days</span>
            <strong>Expiring</strong>
            <p>
              Flagged for a time-boxed offer. {rules.criticalExpiryDays} days or less gets a
              deeper 30% clearance discount.
            </p>
          </div>
          <div>
            <span className="rule-chip">≥ {rules.deadStockDays} days</span>
            <strong>Dead stock</strong>
            <p>
              No sale for {rules.deadStockDays} days with stock on hand. Bundled into a
              neighborhood promo instead of collecting dust.
            </p>
          </div>
          <div>
            <span className="rule-chip">≤ lead time</span>
            <strong>Restock</strong>
            <p>
              Days of cover at current velocity fall below the supplier lead time. Shopaged
              suggests an order quantity, not a discount.
            </p>
          </div>
          <div>
            <span className="rule-chip">&gt; {rules.overstockCoverDays} days</span>
            <strong>Overstock</strong>
            <p>Slow but selling. Promoted this week before it becomes dead capital.</p>
          </div>
        </div>

        {onChange && (
          <div className="rules-tuner" role="group" aria-label="Customize triage thresholds">
            <label className="field">
              <span>Critical expiry (d)</span>
              <input
                type="number"
                min={1}
                max={7}
                value={rules.criticalExpiryDays}
                onChange={(e) => updateField("criticalExpiryDays", e.target.value, 1, 7)}
              />
            </label>
            <label className="field">
              <span>Expiry window (d)</span>
              <input
                type="number"
                min={1}
                max={30}
                value={rules.expiringDays}
                onChange={(e) => updateField("expiringDays", e.target.value, 1, 30)}
              />
            </label>
            <label className="field">
              <span>Dead stock idle (d)</span>
              <input
                type="number"
                min={7}
                max={90}
                value={rules.deadStockDays}
                onChange={(e) => updateField("deadStockDays", e.target.value, 7, 90)}
              />
            </label>
            <label className="field">
              <span>Overstock cover (d)</span>
              <input
                type="number"
                min={14}
                max={180}
                value={rules.overstockCoverDays}
                onChange={(e) => updateField("overstockCoverDays", e.target.value, 14, 180)}
              />
            </label>
            {onReset && (
              <button type="button" className="text-button" onClick={onReset}>
                Reset defaults
              </button>
            )}
          </div>
        )}

        <p className="rules-foot">
          Expired batches are never promoted. Low-stock items are reordered, never discounted.
          Every threshold is testable in <code>lib/triage.ts</code>.
        </p>
      </div>
    </details>
  );
}
