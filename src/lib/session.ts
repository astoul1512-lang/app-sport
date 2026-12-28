import { getMeta, removeMeta, setMeta } from "./db";

/**
 * Où la connexion est gardée. L'iPhone n'écrit `localStorage` sur le disque qu'après coup :
 * fermer l'app juste après s'être connecté suffisait à être déconnecté. IndexedDB, lui,
 * confirme l'écriture. On garde les deux, et la connexion la plus récente l'emporte :
 * un jeton de renouvellement déjà utilisé serait refusé par le serveur.
 */
const expiry = (raw: string | null) => {
  try {
    return (JSON.parse(raw ?? "null") as { expires_at?: number } | null)?.expires_at ?? 0;
  } catch {
    return 0;
  }
};
const quick = {
  get: (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string | null) => {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // Stockage refusé : IndexedDB suffit.
    }
  },
};

export const sessionStore = {
  async getItem(key: string): Promise<string | null> {
    const fast = quick.get(key);
    const safe = (await getMeta<string>(`session:${key}`).catch(() => undefined)) ?? null;
    if (!safe) {
      // Connexion d'avant ce changement : la mettre à l'abri dès maintenant.
      if (fast) await setMeta(`session:${key}`, fast).catch(() => {});
      return fast;
    }
    return expiry(fast) > expiry(safe) ? fast : safe;
  },
  async setItem(key: string, value: string): Promise<void> {
    quick.set(key, value);
    await setMeta(`session:${key}`, value).catch(() => {});
  },
  async removeItem(key: string): Promise<void> {
    quick.set(key, null);
    await removeMeta(`session:${key}`).catch(() => {});
  },
};
