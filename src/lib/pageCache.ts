import { useEffect, useState } from "react";
import { unpackBlobs } from "../domain/pack";
import type { Volume } from "../domain/types";
import { loadExtra, loadPage } from "./cloud";
import { useSync } from "./sync";

type Entry = { url: Promise<string>; refs: number; used: number };
const entries = new Map<string, Entry>();
const KEEP = 12;
const revoke = (url: string) => URL.revokeObjectURL(url);
let clock = 0;

function trim(): void {
  const idle = [...entries].filter(([, e]) => e.refs === 0).sort((a, b) => a[1].used - b[1].used);
  for (const [key, e] of idle.slice(0, Math.max(0, idle.length - KEEP))) {
    entries.delete(key);
    e.url.then(revoke, () => {});
  }
}

function acquire(v: Volume, n: number): Entry {
  const key = `${v.id}/${n}`;
  let e = entries.get(key);
  if (!e) {
    e = { url: loadPage(v, n).then((b) => URL.createObjectURL(b)), refs: 0, used: 0 };
    const mine = e;
    e.url.catch(() => entries.get(key) === mine && entries.delete(key));
    entries.set(key, e);
  }
  e.refs++;
  e.used = ++clock;
  return e;
}

export function preload(v: Volume, n: number): void {
  if (n < 0 || n >= v.page_count) return;
  acquire(v, n).refs--;
  trim();
}

export type PageUrl = { url: string | null; error: string | null; retry: () => void };

export function usePageUrl(v: Volume, n: number): PageUrl {
  const [attempt, setAttempt] = useState(0);
  const key = `${v.id}/${n}/${attempt}`;
  const [got, setGot] = useState<{ key: string; url?: string; error?: string }>({ key: "" });
  useEffect(() => {
    let alive = true;
    const e = acquire(v, n);
    e.url.then(
      (url) => alive && setGot({ key, url }),
      (err: unknown) =>
        alive &&
        setGot({
          key,
          error: navigator.onLine
            ? err instanceof Error
              ? err.message
              : "Page illisible."
            : "Hors connexion, et cette page n'est pas sur l'appareil.",
        }),
    );
    return () => {
      alive = false;
      e.refs--;
      trim();
    };
    // Seuls l'identifiant et la page comptent, pas l'objet tome qui change à chaque synchro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const ok = got.key === key;
  return {
    url: (ok && got.url) || null,
    error: (ok && got.error) || null,
    retry: () => setAttempt((a) => a + 1),
  };
}

const covers = new Map<string, Promise<string | null>>();
export function useCover(v: Volume | undefined): string | null {
  const { session } = useSync();
  const id = v?.id;
  const [got, setGot] = useState<{ id: string; url: string | null }>({ id: "", url: null });
  useEffect(() => {
    if (!v || !id) return;
    let alive = true;
    let p = covers.get(id);
    if (!p) {
      p = loadExtra("covers", v).then((b) => (b ? URL.createObjectURL(b) : null));
      covers.set(id, p);
      const forget = () => covers.delete(id);
      p.then((url) => url ?? forget(), forget);
    }
    p.then(
      (url) => alive && setGot({ id, url }),
      () => {},
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, v?.in_cloud, session?.user.id]);
  return got.id === id ? got.url : null;
}

/** Vignettes de toutes les pages, libérées à la fermeture du panneau. */
export function useThumbs(v: Volume): string[] | null {
  const [urls, setUrls] = useState<string[] | null>(null);
  useEffect(() => {
    let made: string[] = [];
    let alive = true;
    void loadExtra("thumbs", v)
      .then(async (b) => {
        if (!b || !alive) return;
        const parts = unpackBlobs(new Uint8Array(await b.arrayBuffer()));
        made = parts.map((p) => URL.createObjectURL(new Blob([p.slice()], { type: "image/jpeg" })));
        if (alive) setUrls(made);
        else made.forEach(revoke);
      })
      .catch(() => {});
    return () => {
      alive = false;
      made.forEach(revoke);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.id]);
  return urls;
}
