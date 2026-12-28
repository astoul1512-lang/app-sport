import type { CSSProperties } from "react";
import type { Volume } from "../../domain/types";
import { usePageUrl } from "../../lib/pageCache";

/** Une page à la taille voulue, marges rognées si demandé. */
export function PageImage(props: {
  volume: Volume;
  page: number;
  width: number;
  height: number;
  crop: boolean;
  style?: CSSProperties;
}) {
  const { volume, page, width, height, crop } = props;
  const { url, error, retry } = usePageUrl(volume, page);
  const [, , l, t, r, b] = crop ? volume.pages[page]! : [0, 0, 0, 0, 0, 0];
  const w = width / (1 - l - r);
  const h = height / (1 - t - b);
  return (
    <div className="page" style={{ width, height, ...props.style }}>
      {url && (
        <img
          src={url}
          alt={`Page ${page + 1}`}
          draggable={false}
          style={{ width: w, height: h, left: -l * w, top: -t * h }}
        />
      )}
      {error && (
        <div className="page-error">
          <p>{error}</p>
          <button
            className="btn"
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onClick={retry}
          >
            Réessayer
          </button>
        </div>
      )}
      {!url && !error && (
        <div className="page-wait" aria-label={`Chargement de la page ${page + 1}`} />
      )}
    </div>
  );
}
