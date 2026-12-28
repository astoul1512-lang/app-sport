export type Direction = "rtl" | "ltr" | "webtoon";
export type VolumeKind = "volume" | "chapter" | "other";

/** Une page : largeur, hauteur, puis marges à rogner (fractions gauche, haut, droite, bas). */
export type PageInfo = [number, number, number, number, number, number];

export type Series = {
  id: string;
  title: string;
  author: string;
  description: string;
  tags: string[];
  direction: Direction;
  favorite: boolean;
  cover_volume_id: string | null;
  created_at: string;
  updated_at: string;
  deleted: boolean;
};

export type Volume = {
  id: string;
  series_id: string;
  title: string;
  kind: VolumeKind;
  number: number | null;
  page_count: number;
  pages: PageInfo[];
  bytes: number;
  ext: string;
  source_hash: string;
  /** Décale les doubles pages d'une page quand les planches ne tombent pas en face. */
  shift_spreads: boolean;
  in_cloud: boolean;
  created_at: string;
  updated_at: string;
  deleted: boolean;
};

/** L'identifiant est celui du tome. */
export type Progress = {
  id: string;
  page: number;
  finished: boolean;
  times_read: number;
  last_read_at: string | null;
  updated_at: string;
};

export type Bookmark = {
  id: string;
  volume_id: string;
  page: number;
  note: string;
  created_at: string;
  updated_at: string;
  deleted: boolean;
};

/** Une ligne par jour et par appareil : deux appareils ne s'écrasent jamais. */
export type ReadingDay = {
  id: string;
  day: string;
  seconds: number;
  pages: number;
  updated_at: string;
};

export type Tables = {
  series: Series;
  volumes: Volume;
  progress: Progress;
  bookmarks: Bookmark;
  days: ReadingDay;
};
export type TableName = keyof Tables;
export const TABLES: TableName[] = ["series", "volumes", "progress", "bookmarks", "days"];
