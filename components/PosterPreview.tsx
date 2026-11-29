import { useMemo } from "react";
import { formatINR } from "@/lib/format";
import { generateQrMatrix, qrMatrixToSvgPath } from "@/lib/qr";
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
  const { qrSize, qrPath } = useMemo(() => {
    const reserveUrl = `https://wa.me/?text=${encodeURIComponent(
      `Hi ${store.name}, I'd like to reserve today's offer!`,
    )}`;
    const matrix = generateQrMatrix(reserveUrl);
    return { qrSize: matrix.size, qrPath: qrMatrixToSvgPath(matrix) };
  }, [store.name]);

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

          {promo.comboHint && <p className="poster-combo">{promo.comboHint}</p>}

          <div className="poster-foot poster-foot-row">
            <div className="poster-foot-info">
              <p className="poster-address">{store.address}</p>
              <p className="poster-hours">{store.hours} · While stocks last</p>
              <p className="poster-tag">Fresh · Local · Yours</p>
            </div>
            <div
              className="poster-qr"
              aria-label={`WhatsApp reservation QR code for ${store.name}`}
            >
              <svg
                width="68"
                height="68"
                viewBox={`-2 -2 ${qrSize + 4} ${qrSize + 4}`}
                role="img"
                aria-label={`QR code to reserve at ${store.name} on WhatsApp`}
                shapeRendering="crispEdges"
              >
                <rect x={-2} y={-2} width={qrSize + 4} height={qrSize + 4} fill="#ffffff" />
                <path d={qrPath} fill="#0f172a" />
              </svg>
              <span>Scan to reserve</span>
            </div>
          </div>
        </div>
      </article>
      {showCaption && (
        <p className="poster-caption">A4 preview · print styles + WhatsApp QR included</p>
      )}
    </div>
  );
}
