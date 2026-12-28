// Prépare public/ avant le build : moteur PDF, polices et icônes. Rien de tout ça n'est commité.
// Les paquets viennent du registre npm, à une version figée et vérifiée par son empreinte.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const PACKAGES = JSON.parse(readFileSync("scripts/vendor.json", "utf8"));

async function vendor(name) {
  const { version, integrity } = PACKAGES[name];
  const short = name.split("/").pop();
  const dir = `node_modules/.tanko/${short}-${version}`;
  if (existsSync(`${dir}/package/package.json`)) return `${dir}/package`;
  const url = `https://registry.npmjs.org/${name}/-/${short}-${version}.tgz`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} : ${res.status}`);
  const data = Buffer.from(await res.arrayBuffer());
  const got = `sha512-${createHash("sha512").update(data).digest("base64")}`;
  if (got !== integrity) throw new Error(`Empreinte inattendue pour ${name}@${version}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/paquet.tgz`, data);
  execFileSync("tar", ["-xzf", "paquet.tgz"], { cwd: dir });
  return `${dir}/package`;
}

const pdf = await vendor("pdfjs-dist");
for (const dir of ["wasm", "cmaps", "standard_fonts", "iccs"])
  cpSync(`${pdf}/${dir}`, `public/pdfjs/${dir}`, { recursive: true });
for (const file of ["pdf.min.mjs", "pdf.worker.min.mjs"])
  cpSync(`${pdf}/legacy/build/${file}`, `public/pdfjs/${file}`);

mkdirSync("public/fonts", { recursive: true });
const dela = await vendor("@fontsource/dela-gothic-one");
const zen = await vendor("@fontsource/zen-kaku-gothic-new");
cpSync(`${dela}/files/dela-gothic-one-latin-400-normal.woff2`, "public/fonts/dela-400.woff2");
for (const w of [400, 700])
  cpSync(`${zen}/files/zen-kaku-gothic-new-latin-${w}-normal.woff2`, `public/fonts/zen-${w}.woff2`);

/* Icône : un tome ouvert, une page tramée et une page d'encre. */
const PAPER = [245, 214, 218];
const INK = [42, 33, 102];
function colorAt(x, y) {
  // Coordonnées de 0 à 512 ; les deux pages sont symétriques.
  const left = x < 256;
  const u = left ? x : 512 - x;
  if (u < 104 || u > 252) return PAPER;
  const slope = ((u - 104) / 148) * 34;
  const top = 126 + slope;
  const bottom = 368 + slope;
  if (y < top || y > bottom) return PAPER;
  if (!left) return INK;
  if (u < 122 || u > 236 || y < top + 18 || y > bottom - 18) return INK;
  const a = (x + y) / Math.SQRT2;
  const b = (x - y) / Math.SQRT2;
  const mod = (n) => ((n % 26) + 26) % 26;
  return Math.hypot(mod(a) - 13, mod(b) - 13) < 8.5 ? INK : PAPER;
}
function png(size) {
  const S = 4; // suréchantillonnage, pour des bords nets
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (let j = 0; j < S; j++)
        for (let i = 0; i < S; i++) {
          const c = colorAt(((x + (i + 0.5) / S) * 512) / size, ((y + (j + 0.5) / S) * 512) / size);
          for (let k = 0; k < 3; k++) sum[k] += c[k];
        }
      for (let k = 0; k < 3; k++) raw[y * (size * 3 + 1) + 1 + x * 3 + k] = sum[k] / (S * S);
    }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", png(192));
writeFileSync("public/icons/icon-512.png", png(512));
writeFileSync("public/icons/apple-touch-icon.png", png(180));
