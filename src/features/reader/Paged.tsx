import { flushSync } from "react-dom";
import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type PointerEvent as RPointerEvent,
  type Ref,
} from "react";
import { layoutSpread, pageBox, type Fit } from "../../domain/spreads";
import type { Volume } from "../../domain/types";
import { PageImage } from "./PageImage";
import type { ViewHandle } from "./Reader";
import { useSize } from "./useSize";

type Props = {
  ref: Ref<ViewHandle>;
  volume: Volume;
  spreads: number[][];
  index: number;
  rtl: boolean;
  fit: Fit;
  crop: boolean;
  animate: boolean;
  swapTaps: boolean;
  onTurn: (delta: 1 | -1) => void;
  onMenu: () => void;
  onActivity: () => void;
};

type View = { z: number; x: number; y: number };
const MAX_ZOOM = 6;

/** Lecture page par page : glisser, toucher les bords, pincer, double-toucher. */
export function Paged({ ref, ...props }: Props) {
  const { volume, spreads, index, rtl, fit, crop, animate, onTurn, onActivity } = props;
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLDivElement>(null);
  const size = useSize(stage);
  const view = useRef<View>({ z: 1, x: 0, y: 0 });
  const cameBack = useRef(false);
  const turning = useRef<{ timer: ReturnType<typeof setTimeout>; finish: () => void } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({
    moved: false,
    at: 0,
    x: 0,
    y: 0,
    dx: 0,
    mode: "",
  });
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wheel = useRef({ sum: 0, at: 0 });

  const layoutOf = (spread: number[] | undefined) => {
    const pages = (spread ?? []).map((p) => pageBox(volume.pages[p]!, crop));
    // Planche double sur un écran vertical : une moitié à la fois, sinon le texte est trop petit.
    const wide = pages.length === 1 && pages[0]!.width > pages[0]!.height * 1.1;
    if (wide && fit === "page" && size.height > size.width)
      return layoutSpread(pages, { width: size.width * 2, height: size.height }, "page");
    return layoutSpread(pages, size, fit);
  };
  /** Position d'une vue voisine : prête du côté par lequel on y entre. */
  const restOf = (list: { width: number; height: number }[], side: number) => {
    const width = list.reduce((n, b) => n + b.width, 0);
    const x = Math.max(0, (width - size.width) / 2) * (rtl ? -1 : 1) * side;
    const y = Math.max(0, ((list[0]?.height ?? 0) - size.height) / 2) * side;
    return `translate(${x}px, ${y}px)`;
  };
  const boxes = layoutOf(spreads[index]);
  const content = {
    width: boxes.reduce((n, b) => n + b.width, 0),
    height: boxes[0]?.height ?? 0,
  };
  const bounds = (z: number) => ({
    x: Math.max(0, (content.width * z - size.width) / 2),
    y: Math.max(0, (content.height * z - size.height) / 2),
  });

  const apply = (next: View, smooth = false) => {
    const b = bounds(next.z);
    view.current = {
      z: next.z,
      x: Math.min(b.x, Math.max(-b.x, next.x)),
      y: Math.min(b.y, Math.max(-b.y, next.y)),
    };
    const el = current.current;
    if (!el) return;
    const { z, x, y } = view.current;
    el.style.transition = smooth && animate ? "transform 180ms ease-out" : "none";
    el.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
  };
  const slide = (x: number, smooth: boolean) => {
    const el = track.current;
    if (!el) return;
    el.style.transition = smooth ? "transform 180ms ease-out" : "none";
    el.style.transform = `translateX(${x}px)`;
  };

  // Nouvelle vue : on part du haut, côté début de lecture (ou de la fin en revenant en arrière).
  useLayoutEffect(() => {
    const b = bounds(1);
    const start = rtl ? -b.x : b.x;
    apply({ z: 1, x: cameBack.current ? -start : start, y: cameBack.current ? -b.y : b.y });
    cameBack.current = false;
    slide(0, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, size.width, size.height, fit, crop, rtl, content.width, content.height]);

  /** Termine tout de suite un glissement en cours : un toucher rapide n'est jamais perdu. */
  const settle = () => {
    const t = turning.current;
    if (!t) return false;
    clearTimeout(t.timer);
    flushSync(t.finish);
    return true;
  };

  const turn = (delta: 1 | -1, glide = false): void => {
    if (settle()) return latest.current.turn(delta, glide);
    const target = spreads[index + delta];
    cameBack.current = delta < 0;
    if (!target || !glide || !animate) {
      slide(0, glide);
      onTurn(delta);
      return;
    }
    slide((rtl ? delta : -delta) * size.width, true);
    const finish = () => {
      turning.current = null;
      onTurn(delta);
    };
    turning.current = { finish, timer: setTimeout(finish, 180) };
  };
  useEffect(
    () => () => {
      if (turning.current) clearTimeout(turning.current.timer);
      clearTimeout(tapTimer.current);
    },
    [],
  );

  /** Avance dans la page si elle dépasse de l'écran, sinon tourne. */
  const step = (delta: 1 | -1): void => {
    if (settle()) return latest.current.step(delta);
    const { z, x, y } = view.current;
    const b = bounds(z);
    // Vers la fin de la page : vers la gauche de l'image dans un manga, vers la droite sinon.
    const along = (rtl ? 1 : -1) * delta;
    if (z <= 1.02 && b.x > 2 && along * x < b.x - 2)
      return apply({ z, x: x + along * size.width, y }, true);
    const more = delta > 0 ? y > -b.y + 2 : y < b.y - 2;
    if (b.y > 2 && more) apply({ z, x, y: y - delta * size.height * 0.85 }, true);
    else turn(delta, true);
  };

  const latest = useRef({ turn, step });
  useLayoutEffect(() => {
    latest.current = { turn, step };
  });

  const zoomAt = (z: number, cx: number, cy: number, smooth = false) => {
    const v = view.current;
    const next = Math.min(MAX_ZOOM, Math.max(1, z));
    // Le point sous le doigt reste sous le doigt.
    const px = cx - size.width / 2;
    const py = cy - size.height / 2;
    const k = next / v.z;
    apply({ z: next, x: px - (px - v.x) * k, y: py - (py - v.y) * k }, smooth);
  };

  useImperativeHandle(ref, () => ({
    step,
    zoom: (factor) =>
      zoomAt(factor === 0 ? 1 : view.current.z * factor, size.width / 2, size.height / 2, true),
  }));

  // Molette : React l'écoute en passif, il faut un écouteur direct pour bloquer le zoom du navigateur.
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    onActivity();
    if (e.ctrlKey || e.metaKey) {
      const r = stage.current!.getBoundingClientRect();
      return zoomAt(
        view.current.z * Math.exp(-e.deltaY / 200),
        e.clientX - r.left,
        e.clientY - r.top,
      );
    }
    const v = view.current;
    const b = bounds(v.z);
    const atEnd = e.deltaY > 0 ? v.y <= -b.y + 1 : v.y >= b.y - 1;
    if (b.x > 1 || (b.y > 1 && !atEnd)) {
      apply({ z: v.z, x: v.x - e.deltaX, y: v.y - e.deltaY });
      if (!atEnd || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        wheel.current = { sum: 0, at: e.timeStamp };
        return;
      }
    }
    // Une impulsion de molette = une page ; l'inertie du pavé tactile ne compte pas deux fois.
    if (e.timeStamp - wheel.current.at > 250) wheel.current.sum = 0;
    const before = wheel.current.sum;
    wheel.current.sum += e.deltaY;
    wheel.current.at = e.timeStamp;
    if (Math.abs(before) < 60 && Math.abs(wheel.current.sum) >= 60) turn(e.deltaY > 0 ? 1 : -1);
  };
  const wheelRef = useRef(onWheel);
  useEffect(() => {
    wheelRef.current = onWheel;
  });
  useEffect(() => {
    const el = stage.current!;
    const fn = (e: WheelEvent) => wheelRef.current(e);
    el.addEventListener("wheel", fn, { passive: false });
    return () => el.removeEventListener("wheel", fn);
  }, []);

  const down = (e: RPointerEvent) => {
    if (e.button !== 0) return;
    settle();
    onActivity();
    stage.current!.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1)
      gesture.current = {
        moved: false,
        at: e.timeStamp,
        x: e.clientX,
        y: e.clientY,
        dx: 0,
        mode: "",
      };
    else {
      gesture.current.mode = "pinch";
      gesture.current.moved = true;
      slide(0, false);
    }
  };

  const move = (e: RPointerEvent) => {
    const before = pointers.current.get(e.pointerId);
    if (!before) return;
    const g = gesture.current;
    const dx = e.clientX - before.x;
    const dy = e.clientY - before.y;
    if (g.mode === "pinch" && pointers.current.size === 2) {
      const other = [...pointers.current].find(([id]) => id !== e.pointerId)![1];
      const d0 = Math.hypot(before.x - other.x, before.y - other.y);
      const d1 = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      const r = stage.current!.getBoundingClientRect();
      zoomAt(
        view.current.z * (d1 / Math.max(1, d0)),
        (e.clientX + other.x) / 2 - r.left,
        (e.clientY + other.y) / 2 - r.top,
      );
      const v = view.current;
      apply({ ...v, x: v.x + dx / 2, y: v.y + dy / 2 });
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      return;
    }
    const tx = e.clientX - g.x;
    const ty = e.clientY - g.y;
    if (!g.moved && Math.hypot(tx, ty) < 9) return;
    if (!g.moved) {
      g.moved = true;
      const b = bounds(view.current.z);
      const sideways = Math.abs(tx) > Math.abs(ty);
      const room = tx > 0 ? view.current.x < b.x - 1 : view.current.x > -b.x + 1;
      g.mode = sideways && !room ? "swipe" : "pan";
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (g.mode === "pan") {
      const v = view.current;
      apply({ ...v, x: v.x + dx, y: v.y + dy });
    } else if (g.mode === "swipe") {
      g.dx = tx;
      // Résistance quand il n'y a rien de ce côté.
      const delta = tx > 0 === rtl ? 1 : -1;
      slide(spreads[index + delta] ? tx : tx / 3, false);
    }
  };

  const up = (e: RPointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    if (pointers.current.size) return;
    if (e.type === "pointercancel") return slide(0, true);
    if (g.mode === "swipe") {
      const speed = Math.abs(g.dx) / Math.max(1, e.timeStamp - g.at);
      const enough = Math.abs(g.dx) > size.width * 0.22 || (speed > 0.45 && Math.abs(g.dx) > 24);
      if (enough) turn(g.dx > 0 === rtl ? 1 : -1, true);
      else slide(0, true);
      return;
    }
    // Planche en deux moitiés : un glissement va jusqu'à l'autre moitié, pas entre les deux.
    const { z, x: at, y: top } = view.current;
    if (g.mode === "pan" && z <= 1.02 && bounds(z).x > 2) {
      const tx = e.clientX - g.x;
      const side = Math.abs(tx) > 30 ? Math.sign(tx) : Math.sign(at) || 1;
      return apply({ z, x: side * bounds(z).x, y: top }, true);
    }
    if (g.moved || e.timeStamp - g.at > 500) return;

    const r = stage.current!.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const zoomed = view.current.z > 1.02;
    const zone = x / r.width;
    if (!zoomed && (zone < 0.3 || zone > 0.7)) {
      const forward = zone < 0.3 === rtl;
      step(forward !== props.swapTaps ? 1 : -1);
      return;
    }
    if (e.timeStamp - lastTap.current < 280) {
      clearTimeout(tapTimer.current);
      lastTap.current = 0;
      zoomAt(zoomed ? 1 : 2.4, x, y, true);
      return;
    }
    lastTap.current = e.timeStamp;
    tapTimer.current = setTimeout(props.onMenu, 280);
  };

  return (
    <div
      ref={stage}
      className="stage"
      data-testid="scene"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <div ref={track} className="track">
        {[index - 1, index, index + 1].map((i) => {
          const spread = spreads[i];
          if (!spread || !size.width) return null;
          const at = (i - index) * (rtl ? -1 : 1) * size.width;
          const list = i === index ? boxes : layoutOf(spread);
          return (
            <div key={spread[0]} className="slot" style={{ transform: `translateX(${at}px)` }}>
              <div
                ref={i === index ? current : undefined}
                className="spread"
                style={{
                  flexDirection: rtl ? "row-reverse" : "row",
                  ...(i === index ? {} : { transform: restOf(list, i > index ? 1 : -1) }),
                }}
              >
                {spread.map((p, k) => (
                  <PageImage
                    key={p}
                    volume={volume}
                    page={p}
                    crop={crop}
                    width={list[k]!.width}
                    height={list[k]!.height}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
