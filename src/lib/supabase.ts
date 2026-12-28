import { createClient } from "@supabase/supabase-js";
import { sessionStore } from "./session";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
if (!url || !key) {
  throw new Error(
    "VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY manquent : voir .env.example.",
  );
}

/** Le nom que supabase-js utilise par défaut : les connexions existantes restent valables. */
const storageKey = `sb-${new URL(url).hostname.split(".")[0]}-auth-token`;
export const supabase = createClient(url, key, { auth: { storage: sessionStore, storageKey } });

/** Email du compte gardé sur l'appareil, même si le serveur n'a pas encore répondu. */
export async function rememberedEmail(): Promise<string | null> {
  try {
    const raw = await sessionStore.getItem(storageKey);
    return (JSON.parse(raw ?? "null") as { user?: { email?: string } } | null)?.user?.email ?? null;
  } catch {
    return null;
  }
}

export const BUCKET = "manga";
export const siteUrl = () => window.location.origin + import.meta.env.BASE_URL;
