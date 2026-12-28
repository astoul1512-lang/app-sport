import type { Session } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { TABLES, type TableName, type Tables } from "../domain/types";
import { getMeta, setMeta, type Local } from "./db";
import { getState, onLocalWrite, rowsOf, writeRows } from "./store";
import { rememberedEmail, supabase } from "./supabase";

export type SyncState = {
  session: Session | null;
  /** Compte connu de l'appareil. Sans session, c'est que le réseau manque, pas la connexion. */
  account: string | null;
  /** Faux tant qu'on n'a pas relu la connexion gardée. */
  known: boolean;
  status: "idle" | "syncing" | "error" | "other-account";
  lastSync: number | null;
  /** Arrivée depuis un lien « mot de passe oublié ». */
  recovery: boolean;
};
let state: SyncState = {
  session: null,
  account: null,
  known: false,
  status: "idle",
  lastSync: null,
  recovery: false,
};
const listeners = new Set<() => void>();
const afterSync = new Set<() => void>();
export const getSync = () => state;
export function setSync(p: Partial<SyncState>): void {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
}
export function useSync(): SyncState {
  return useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, getSync);
}
export const onSynced = (fn: () => void) => void afterSync.add(fn);

const PAGE = 500;
const time = (s: string) => Date.parse(s);

async function push<T extends TableName>(table: T): Promise<void> {
  const dirty = [...rowsOf(table).values()].filter((r) => r.dirty);
  for (let i = 0; i < dirty.length; i += 100) {
    const chunk = dirty.slice(i, i + 100);
    const rows = chunk.map(({ dirty: _dirty, ...row }) => row);
    const { error } = await supabase
      .from(`manga_${table}`)
      .upsert(rows as never, { onConflict: "user_id,id" });
    if (error) throw new Error(error.message);
    // Une ligne modifiée pendant l'envoi reste à renvoyer.
    const now = rowsOf(table);
    await writeRows(
      table,
      chunk
        .filter((r) => now.get(r.id)?.updated_at === r.updated_at)
        .map((r) => ({ ...r, dirty: false })),
    );
  }
}

async function pull<T extends TableName>(table: T): Promise<void> {
  const key = `cursor:${table}`;
  const saved = (await getMeta<string>(key)) ?? "1970-01-01T00:00:00Z";
  // Une minute de recouvrement : une écriture validée en retard n'est jamais sautée.
  let from = new Date(Math.max(0, time(saved) - 60_000)).toISOString();
  let last = saved;
  for (;;) {
    const { data, error } = await supabase
      .from(`manga_${table}`)
      .select("*")
      .gt("server_at", from)
      .order("server_at")
      .limit(PAGE);
    if (error) throw new Error(error.message);
    const rows = data as (Tables[T] & { server_at: string; user_id: string })[];
    const mine = rowsOf(table);
    await writeRows(
      table,
      rows
        .filter((r) => {
          const m = mine.get(r.id);
          return !m || time(r.updated_at) > time(m.updated_at);
        })
        .map(({ server_at: _s, user_id: _u, ...row }) => row as unknown as Local<Tables[T]>),
    );
    if (rows.length) last = from = rows[rows.length - 1]!.server_at;
    if (rows.length < PAGE) break;
  }
  await setMeta(key, last);
}

let running: Promise<void> | null = null;
export function syncNow(): Promise<void> {
  running ??= run().finally(() => (running = null));
  return running;
}

async function run(): Promise<void> {
  // Ouverture sans réseau : la connexion gardée se réveille dès qu'il revient.
  if (!state.session && state.account && navigator.onLine) {
    const { data } = await supabase.auth.getSession();
    if (data.session) setSync({ session: data.session });
  }
  const uid = state.session?.user.id;
  if (!uid || !navigator.onLine || !getState().ready) return;
  const owner = await getMeta<string>("owner");
  if (owner && owner !== uid) return setSync({ status: "other-account" });
  if (!owner) await setMeta("owner", uid);
  setSync({ status: "syncing" });
  try {
    for (const t of TABLES) await push(t);
    for (const t of TABLES) await pull(t);
    setSync({ status: "idle", lastSync: Date.now() });
    afterSync.forEach((f) => f());
  } catch (e) {
    console.warn("Synchronisation interrompue", e);
    setSync({ status: "error" });
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
export function startSync(): void {
  // Tout de suite, sans attendre le réseau : l'appareil sait déjà qui est connecté.
  void rememberedEmail().then((account) => state.known || setSync({ account, known: true }));
  onLocalWrite(() => {
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), 3000);
  });
  supabase.auth.onAuthStateChange((event, session) => {
    const woke = !state.session;
    if (session) setSync({ account: session.user.email ?? null, known: true });
    else if (event === "SIGNED_OUT") setSync({ account: null, known: true });
    else
      setTimeout(
        () => void rememberedEmail().then((account) => setSync({ account, known: true })),
        0,
      );
    setSync({ session, ...(event === "PASSWORD_RECOVERY" ? { recovery: true } : {}) });
    // Hors du rappel : supabase-js interdit d'y attendre un autre de ses appels.
    if (session && (woke || event !== "TOKEN_REFRESHED")) setTimeout(() => void syncNow(), 0);
  });
  window.addEventListener("online", () => void syncNow());
  document.addEventListener("visibilitychange", () => {
    void syncNow();
  });
}
