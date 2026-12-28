import { useCallback, useEffect, useRef } from "react";
import { dayKey } from "../../domain/stats";
import { getState, put } from "../../lib/store";

function deviceId(): string {
  try {
    const known = localStorage.getItem("tanko-appareil");
    if (known) return known;
    const id = crypto.randomUUID().slice(0, 8);
    localStorage.setItem("tanko-appareil", id);
    return id;
  } catch {
    return "prive";
  }
}

const IDLE = 2 * 60_000;

/** Compte le temps passé à lire (pas l'écran oublié) et les pages vues. */
export function useTracker(page: number) {
  const active = useRef(0);
  const pending = useRef({ seconds: 0, pages: 0 });
  const seen = useRef(new Set<number>());

  const flush = useCallback(() => {
    const { seconds, pages } = pending.current;
    if (!seconds && !pages) return;
    pending.current = { seconds: 0, pages: 0 };
    const day = dayKey(new Date());
    const id = `${day}:${deviceId()}`;
    const old = getState().days.get(id);
    void put("days", {
      id,
      day,
      seconds: (old?.seconds ?? 0) + seconds,
      pages: (old?.pages ?? 0) + pages,
    });
  }, []);

  const touch = useCallback(() => void (active.current = Date.now()), []);

  useEffect(() => {
    touch();
    // Une page survolée en tournant vite n'est pas une page lue.
    const t = setTimeout(() => {
      if (seen.current.has(page)) return;
      seen.current.add(page);
      pending.current.pages++;
    }, 1000);
    return () => clearTimeout(t);
  }, [page, touch]);

  useEffect(() => {
    let ticks = 0;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible" || Date.now() - active.current > IDLE) return;
      pending.current.seconds += 5;
      if (++ticks % 12 === 0) flush();
    }, 5000);
    const hide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", hide);
      flush();
    };
  }, [flush]);

  return touch;
}
