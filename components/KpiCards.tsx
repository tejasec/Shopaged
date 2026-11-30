import { formatINR, formatNumber } from "@/lib/format";
import type { StoreAssessment } from "@/lib/types";
import { Icon, type IconName } from "./icons";

interface Kpi {
  label: string;
  value: string;
  sub: string;
  icon: IconName;
  tone: string;
}

export function KpiCards({ assessment }: { assessment: StoreAssessment }) {
  const {
    counts,
    valueAtRisk,
    expiringValue,
    deadCapital,
    restockUnits,
    expiredValue,
    healthScore,
    recoverableCash,
  } = assessment;

  const healthTone = healthScore >= 75 ? "is-good" : healthScore >= 45 ? "is-watch" : "is-risk";

  const cards: Kpi[] = [
    {
      label: "Value at risk",
      value: formatINR(valueAtRisk),
      sub: `${formatNumber(counts.expiring + counts.deadStock)} batches need action`,
      icon: "alert",
      tone: "risk",
    },
    {
      label: "Expiring in 5 days",
      value: formatNumber(counts.expiring),
      sub: `${formatINR(expiringValue)} retail value`,
      icon: "clock",
      tone: "expiry",
    },
    {
      label: "Dead stock",
      value: formatNumber(counts.deadStock),
      sub: `${formatINR(deadCapital)} capital at cost`,
      icon: "box",
      tone: "dead",
    },
    {
      label: "Restock now",
      value: formatNumber(counts.lowStock),
      sub: `${formatNumber(restockUnits)} units suggested`,
      icon: "refresh",
      tone: "restock",
    },
  ];

  return (
    <section className="kpi-section" aria-labelledby="snapshot-heading">
      <div className="section-heading">
        <div>
          <h2 id="snapshot-heading">Today&apos;s shelf snapshot</h2>
          <p>Rules run on your stock data — no model call needed.</p>
        </div>
        <div className="snapshot-pills">
          <span className={`health-pill ${healthTone}`}>
            Shelf health <strong>{healthScore}/100</strong>
          </span>
          <span className="recover-pill">
            Est. recoverable <strong>{formatINR(recoverableCash)}</strong>
          </span>
        </div>
      </div>

      {counts.expired > 0 && (
        <div className="alert-banner" role="alert">
          <Icon name="alert" size={18} />
          <span>
            <strong>
              {formatNumber(counts.expired)} expired{" "}
              {counts.expired === 1 ? "batch" : "batches"}
            </strong>{" "}
            worth {formatINR(expiredValue)} should be pulled before opening.
          </span>
        </div>
      )}

      <div className="kpi-grid">
        {cards.map((card) => (
          <article className={`kpi kpi-${card.tone}`} key={card.label}>
            <div className="kpi-top">
              <span className="kpi-label">{card.label}</span>
              <span className="kpi-icon">
                <Icon name={card.icon} size={18} />
              </span>
            </div>
            <p className="kpi-value">{card.value}</p>
            <p className="kpi-sub">{card.sub}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
