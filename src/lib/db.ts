import type { Bookmark, Progress, ReadingDay, Series, Volume } from "../domain/types";

/** `dirty` : modifié ici, pas encore envoyé au serveur. */
export type Local<T> = T & { dirty?: boolean };
export type StoredBlob = { d: ArrayBuffer; t: string };

type Stores = {
  series: Local<Series>;
  volumes: Local<Volume>;
  progress: Local<Progress>;
  bookmarks: Local<Bookmark>;
  days: Local<ReadingDay>;
  pages: StoredBlob;
  thumbs: StoredBlob;
  covers: StoredBlob;
  meta: unknown;
};
type Name = keyof Stores;
const ROWS: Name[] = ["series", "volumes", "progress", "bookmarks", "days"];
const BLOBS: Name[] = ["pages", "thumbs", "covers", "meta"];

const result = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, ko) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error ?? new Error("Stockage indisponible"));
  });

/** IndexedDB avec des promesses. Une écriture est tenue pour faite quand la transaction l'est. */
class Database {
  constructor(private raw: IDBDatabase) {}

  private store = (name: Name) => this.raw.transaction(name).objectStore(name);
  private write(name: Name, work: (s: IDBObjectStore) => void): Promise<void> {
    return new Promise((ok, ko) => {
      // « strict » : terminé veut dire écrit sur le disque, pas seulement en attente.
      const tx = this.raw.transaction(name, "readwrite", { durability: "strict" });
      tx.oncomplete = () => ok();
      tx.onerror = tx.onabort = () => ko(tx.error ?? new Error("Écriture impossible"));
      work(tx.objectStore(name));
    });
  }

  get = <N extends Name>(name: N, key: IDBValidKey) =>
    result(this.store(name).get(key) as IDBRequest<Stores[N] | undefined>);
  getAll = <N extends Name>(name: N) =>
    result(this.store(name).getAll() as IDBRequest<Stores[N][]>);
  /** Clés [tome, page] des pages présentes. */
  pageKeys = (range?: IDBKeyRange) =>
    result(this.store("pages").getAllKeys(range) as unknown as IDBRequest<[string, number][]>);
  put = <N extends Name>(name: N, value: Stores[N], key?: IDBValidKey) =>
    this.write(name, (s) => s.put(value, key));
  putAll = <N extends Name>(name: N, values: Stores[N][]) =>
    this.write(name, (s) => values.forEach((v) => s.put(v)));
  delete = (name: Name, key: IDBValidKey | IDBKeyRange) => this.write(name, (s) => s.delete(key));
  clearAll = () => Promise.all([...ROWS, ...BLOBS].map((n) => this.write(n, (s) => s.clear())));
}

let opening: Promise<Database> | undefined;
export function db(): Promise<Database> {
  opening ??= (async () => {
    const r = indexedDB.open("tanko", 1);
    r.onupgradeneeded = () => {
      for (const n of ROWS) r.result.createObjectStore(n, { keyPath: "id" });
      for (const n of BLOBS) r.result.createObjectStore(n);
    };
    return new Database(await result(r));
  })();
  return opening;
}

export const getMeta = async <T>(key: string) =>
  (await (await db()).get("meta", key)) as T | undefined;
export const removeMeta = async (key: string) => (await db()).delete("meta", key);
export const setMeta = async (key: string, value: unknown) => (await db()).put("meta", value, key);

export const pageRange = (id: string) => IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]);
export const localPageNumbers = async (volumeId: string) =>
  new Set((await (await db()).pageKeys(pageRange(volumeId))).map((k) => k[1]));

export const toStored = async (b: Blob): Promise<StoredBlob> => ({
  d: await b.arrayBuffer(),
  t: b.type,
});
export const toBlob = (s: StoredBlob) => new Blob([s.d], { type: s.t });
