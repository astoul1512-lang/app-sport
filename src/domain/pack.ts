/** Range plusieurs images dans un seul fichier : [taille de l'index][index JSON][images]. */
export function packBlobs(parts: Uint8Array[]): Uint8Array {
  const index = new TextEncoder().encode(JSON.stringify(parts.map((p) => p.byteLength)));
  const total = parts.reduce((n, p) => n + p.byteLength, 4 + index.byteLength);
  const out = new Uint8Array(total);
  new DataView(out.buffer).setUint32(0, index.byteLength);
  out.set(index, 4);
  let at = 4 + index.byteLength;
  for (const p of parts) {
    out.set(p, at);
    at += p.byteLength;
  }
  return out;
}

export function unpackBlobs(data: Uint8Array): Uint8Array[] {
  const size = new DataView(data.buffer, data.byteOffset).getUint32(0);
  const sizes = JSON.parse(new TextDecoder().decode(data.subarray(4, 4 + size))) as number[];
  let at = 4 + size;
  return sizes.map((n) => {
    const part = data.subarray(at, at + n);
    at += n;
    return part;
  });
}
