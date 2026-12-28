export type ZipEntry = { name: string; read: () => Promise<Blob> };

/**
 * Liste les fichiers d'une archive ZIP (CBZ) à partir de son index final, sans la charger
 * en entier : chaque image n'est lue et décompressée qu'au moment de la dessiner.
 */
export async function openArchive(file: Blob): Promise<ZipEntry[]> {
  const bad = () => new Error("Archive illisible ou abîmée.");
  const tailAt = Math.max(0, file.size - 65_557);
  const tail = new DataView(await file.slice(tailAt).arrayBuffer());
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw bad();
  const count = tail.getUint16(end + 10, true);
  const size = tail.getUint32(end + 12, true);
  const start = tail.getUint32(end + 16, true);
  const index = new DataView(await file.slice(start, start + size).arrayBuffer());

  const entries: ZipEntry[] = [];
  let at = 0;
  for (let i = 0; i < count; i++) {
    if (at + 46 > index.byteLength || index.getUint32(at, true) !== 0x02014b50) throw bad();
    const method = index.getUint16(at + 10, true);
    const packed = index.getUint32(at + 20, true);
    const nameLength = index.getUint16(at + 28, true);
    const offset = index.getUint32(at + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(index.buffer, at + 46, nameLength));
    at += 46 + nameLength + index.getUint16(at + 30, true) + index.getUint16(at + 32, true);
    entries.push({
      name,
      read: async () => {
        // L'en-tête local a ses propres longueurs, parfois différentes de l'index.
        const head = new DataView(await file.slice(offset, offset + 30).arrayBuffer());
        const from = offset + 30 + head.getUint16(26, true) + head.getUint16(28, true);
        const data = file.slice(from, from + packed);
        if (method === 0) return data;
        if (method !== 8) throw bad();
        return new Response(
          data.stream().pipeThrough(new DecompressionStream("deflate-raw")),
        ).blob();
      },
    });
  }
  return entries;
}
