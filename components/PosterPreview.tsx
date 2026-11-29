import { formatINR } from "@/lib/format";
import type { PromoContent, Store } from "@/lib/types";

interface PosterPreviewProps {
  store: Store;
  promo: PromoContent;
  id?: string;
  showCaption?: boolean;
}

export function PosterPreview({
  store,
  promo,
  id = "promo-poster",
  showCaption = true,
}: PosterPreviewProps) {
  return (
    <div className="poster-wrap">
      <article
        id={id}
        className="poster"
        aria-label={`Printable in-store poster for ${store.name}`}
      >
        <div className="poster-band">
          <span className="poster-kicker">Neighbourhood special</span>
          <span className="poster-brand">{store.name}</span>
        </div>

        <div className="poster-body">
          <p className="poster-area">
            {store.area} · {store.tagline}
          </p>
          <h3 className="poster-headline">{promo.headline}</h3>
          <p className="poster-subhead">{promo.subhead}</p>

          {promo.lines.length > 0 ? (
            <ul className="poster-lines">
              {promo.lines.map((line) => (
                <li key={line.name}>
                  <span className="poster-line-name">{line.name}</span>
                  <span className="poster-line-price">
                    <strong>{formatINR(line.offerPrice)}</strong>
                    <s>{formatINR(line.price)}</s>
                    <span className="poster-discount">{line.discount}% off</span>
                  </span>
                  <span className="poster-line-meta">{line.expiryLabel}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="poster-empty">
              Everything on our shelves is fresh and fully stocked today. Drop in and say hello.
            </p>
          )}

          <div className="poster-foot">
            <p className="poster-address">{store.address}</p>
            <p className="poster-hours">{store.hours} · While stocks last</p>
            <p className="poster-tag">Fresh · Local · Yours</p>
          </div>
        </div>
      </article>
      {showCaption && <p className="poster-caption">A4 preview · print styles included</p>}
    </div>
  );
}
