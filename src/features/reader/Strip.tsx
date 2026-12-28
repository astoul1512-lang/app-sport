import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { pageBox } from "../../domain/spreads";
import type { Volume } from "../../domain/types";
import { PageImage } from "./PageImage";
import type { ViewHandle } from "./Reader";
import { useSize } from "./useSize";

const atBottom = (el: HTMLElement) => el.scrollTop + el.clientHeight >= el.scrollHeight - 3;

/** Lecture en bande verticale. Seules les pages proches de l'écran existent dans le document. */
export function Strip({
  ref,
  ...props
}: {
  ref: Ref<ViewHandle>;
  volume: Volume;
  page: number;
  crop: boolean;
  width: number;
  gap: number;
  /** Pixels par seconde, 0 à l'arrêt. */
  speed: number;
  onPage: (page: number) => void;
  /** Affiché sous la dernière page ; en défiler le bout appelle `onEnd`. */
  footer: ReactNode;
  chain: boolean;
  onEnd: () => void;
  onMenu: () => void;
  onActivity: () => void;
}) {
  const { volume, page, crop, gap, speed, onPage, onEnd, onActivity } = props;
  const box = useRef<HTMLDivElement>(null);
  const size = useSize(box);
  const width = Math.min(props.width, size.width);
  const [top, setTop] = useState(0);
  const seen = useRef(-1);
  const left = useRef(false);
  const press = useRef({ x: 0, y: 0, at: 0, top: 0 });

  const { tops, heights, total } = useMemo(() => {
    const heights = volume.pages.map((p) => {
      const b = pageBox(p, crop);
      return (width * b.height) / b.width;
    });
    const tops: number[] = [];
    let y = 0;
    for (const h of heights) {
      tops.push(y);
      y += h + gap;
    }
    return { tops, heights, total: Math.max(0, y - gap) };
  }, [volume.pages, crop, width, gap]);

  // Se placer sur la page demandée (ouverture, curseur, marque-page) ou la retrouver après
  // un changement de largeur. Un défilement normal a déjà mis `seen` à jour : rien à faire.
  const layoutKey = `${width}/${gap}/${crop}`;
  const placed = useRef("");
  useLayoutEffect(() => {
    if (!width || (seen.current === page && placed.current === layoutKey)) return;
    seen.current = page;
    placed.current = layoutKey;
    box.current!.scrollTop = tops[page] ?? 0;
    setTop(box.current!.scrollTop);
  }, [page, width, tops, layoutKey]);

  const onScroll = () => {
    const el = box.current!;
    setTop(el.scrollTop);
    if (placed.current !== layoutKey) return;
    const middle = el.scrollTop + el.clientHeight / 2;
    let i = tops.length - 1;
    while (i > 0 && tops[i]! > middle) i--;
    if (el.scrollTop + el.clientHeight >= total - 4) i = tops.length - 1;
    if (i >= 0 && i !== seen.current) {
      seen.current = i;
      onPage(i);
    }
    onActivity();
    // Tout l'espace de fin a défilé : on enchaîne, une seule fois.
    if (props.chain && !left.current && el.scrollTop > 0 && atBottom(el)) {
      left.current = true;
      onEnd();
    }
  };

  useEffect(() => {
    if (!speed) return;
    let last = performance.now();
    let y = box.current!.scrollTop;
    let frame = 0;
    const tick = (now: number) => {
      const el = box.current;
      if (!el) return;
      // Un coup de doigt pendant le défilement automatique reprend de là.
      if (Math.abs(el.scrollTop - y) > 4) y = el.scrollTop;
      y += (speed * Math.min(100, now - last)) / 1000;
      last = now;
      el.scrollTop = y;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [speed]);

  useImperativeHandle(ref, () => ({
    step: (delta) => {
      const el = box.current!;
      if (delta > 0 && atBottom(el)) return onEnd();
      el.scrollBy({ top: delta * el.clientHeight * 0.85, behavior: "smooth" });
    },
    zoom: () => {},
  }));

  const from = top - size.height * 1.5;
  const to = top + size.height * 2.5;
  return (
    <div
      ref={box}
      className="strip"
      data-testid="bande"
      onScroll={onScroll}
      onPointerDown={(e) => {
        press.current = {
          x: e.clientX,
          y: e.clientY,
          at: e.timeStamp,
          top: box.current!.scrollTop,
        };
      }}
      onClick={(e) => {
        const p = press.current;
        const still = Math.hypot(e.clientX - p.x, e.clientY - p.y) < 9;
        if (still && Math.abs(box.current!.scrollTop - p.top) < 4) props.onMenu();
      }}
    >
      <div style={{ height: total, width }}>
        {tops.map((t, i) =>
          t + heights[i]! > from && t < to ? (
            <PageImage
              key={i}
              volume={volume}
              page={i}
              crop={crop}
              width={width}
              height={heights[i]!}
              style={{ position: "absolute", top: t }}
            />
          ) : null,
        )}
      </div>
      <div className="strip-end">{props.footer}</div>
    </div>
  );
}
