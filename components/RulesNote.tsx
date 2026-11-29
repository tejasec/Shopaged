import { TRIAGE_RULES } from "@/lib/triage";
import { Icon } from "./icons";

export function RulesNote() {
  return (
    <details className="rules-note">
      <summary>
        <span className="rules-summary-main">
          <Icon name="leaf" size={18} />
          How triage works
        </span>
        <span className="rules-summary-meta">Deterministic thresholds</span>
      </summary>
      <div className="rules-body">
        <div className="rules-grid">
          <div>
            <span className="rule-chip">≤ {TRIAGE_RULES.expiringDays} days</span>
            <strong>Expiring</strong>
            <p>
              Flagged for a time-boxed offer. Two days or less gets a deeper 30% clearance
              discount.
            </p>
          </div>
          <div>
            <span className="rule-chip">≥ {TRIAGE_RULES.deadStockDays} days</span>
            <strong>Dead stock</strong>
            <p>
              No sale for three weeks with stock on hand. Bundled into a neighborhood promo
              instead of collecting dust.
            </p>
          </div>
          <div>
            <span className="rule-chip">≤ lead time</span>
            <strong>Restock</strong>
            <p>
              Days of cover at current velocity fall below the supplier lead time. ShopSense
              suggests an order quantity, not a discount.
            </p>
          </div>
          <div>
            <span className="rule-chip">&gt; {TRIAGE_RULES.overstockCoverDays} days</span>
            <strong>Overstock</strong>
            <p>Slow but selling. Promoted this week before it becomes dead capital.</p>
          </div>
        </div>
        <p className="rules-foot">
          Expired batches are never promoted. Low-stock items are reordered, never discounted.
          Every threshold is testable in <code>lib/triage.ts</code>.
        </p>
      </div>
    </details>
  );
}
