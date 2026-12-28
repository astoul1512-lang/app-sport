import { crc32, deflateRawSync, deflateSync } from "node:zlib";

/** Une planche inventée, en niveaux de gris : cadre, trame, et la page en grand (barres). */
function pagePixels(n: number, w: number, h: number): Buffer {
  const px = Buffer.alloc(w * h, 255);
  const m = Math.round(w * 0.07);
  for (let y = m; y < h - m; y++)
    for (let x = m; x < w - m; x++) {
      const edge = x < m + 4 || x > w - m - 5 || y < m + 4 || y > h - m - 5;
      const tone = y < h * 0.4 && x % 8 < 4 && y % 8 < 4;
      const bar =
        y > h * 0.5 &&
        y < h * 0.8 &&
        x > w * 0.15 &&
        Math.floor((x - w * 0.15) / 14) < n * 2 + 2 &&
        Math.floor((x - w * 0.15) / 14) % 2 === 0;
      if (edge || tone || bar) px[y * w + x] = 0;
    }
  return px;
}

function png(px: Buffer, w: number, h: number): Buffer {
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) px.copy(raw, y * (w + 1) + 1, y * w, (y + 1) * w);
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Écrit un PDF minimal dont chaque page est une image, comme un scan. */
export function scanPdf(count: number, w = 600, h = 900): Buffer {
  const chunks: Buffer[] = [];
  const offsets: number[] = [];
  let size = 0;
  const add = (b: Buffer | string) => {
    const buf = typeof b === "string" ? Buffer.from(b, "latin1") : b;
    chunks.push(buf);
    size += buf.length;
  };
  const obj = (id: number, ...body: (Buffer | string)[]) => {
    offsets[id] = size;
    add(`${id} 0 obj\n`);
    body.forEach(add);
    add("\nendobj\n");
  };
  const ids = Array.from({ length: count }, (_, i) => 3 + i * 3);
  add("%PDF-1.4\n");
  obj(1, "<</Type/Catalog/Pages 2 0 R>>");
  obj(2, `<</Type/Pages/Count ${count}/Kids[${ids.map((i) => `${i} 0 R`).join(" ")}]>>`);
  ids.forEach((id, i) => {
    const data = deflateSync(pagePixels(i, w, h));
    const draw = `q ${w / 2} 0 0 ${h / 2} 0 0 cm /I Do Q`;
    obj(
      id,
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w / 2} ${h / 2}]/Contents ${id + 1} 0 R/Resources<</XObject<</I ${id + 2} 0 R>>>>>>`,
    );
    obj(id + 1, `<</Length ${draw.length}>>stream\n${draw}\nendstream`);
    obj(
      id + 2,
      `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceGray/BitsPerComponent 8/Filter/FlateDecode/Length ${data.length}>>stream\n`,
      data,
      "\nendstream",
    );
  });
  const xref = size;
  const total = 3 + count * 3;
  add(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let i = 1; i < total; i++) add(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  add(`trailer<</Size ${total}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return Buffer.concat(chunks);
}

/** Un CBZ : une image sur deux est compressée, pour couvrir les deux méthodes. */
export function cbz(count: number, w = 600, h = 900): Buffer {
  const files: Buffer[] = [];
  const index: Buffer[] = [];
  let at = 0;
  for (let i = 0; i < count; i++) {
    const name = Buffer.from(`page ${i + 1}.png`);
    const image = png(pagePixels(i, w, h), w, h);
    const method = i % 2 ? 8 : 0;
    const data = method ? deflateRawSync(image) : image;
    const meta = Buffer.alloc(26);
    meta.writeUInt16LE(20, 0);
    meta.writeUInt16LE(method, 4);
    meta.writeUInt32LE(crc32(image), 10);
    meta.writeUInt32LE(data.length, 14);
    meta.writeUInt32LE(image.length, 18);
    meta.writeUInt16LE(name.length, 22);
    const local = Buffer.concat([Buffer.from("PK\x03\x04"), meta, name, data]);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(at, 10);
    index.push(Buffer.concat([Buffer.from("PK\x01\x02\x14\x00"), meta, tail, name]));
    files.push(local);
    at += local.length;
  }
  const dir = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06");
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...files, dir, end]);
}
