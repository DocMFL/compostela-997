// Descarga modelos fotogramétricos CC0 ligeros (< 5 MB) de Poly Haven y los empaqueta en .glb autocontenidos en public/models/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'models');

const ASSETS = [
  'moss_01',
  'rock_moss_set_02',
  'rock_07',
  'rock_09',
  'shrub_02',
  'shrub_03',
  'dead_tree_trunk',
  'gothic_statue',
  'wooden_lantern_01',
  'lantern_chandelier_01',
  'wooden_bookshelf_worn',
  'wooden_crate_02',
  'wooden_ladder_02',
  'ceramic_pot',
  'metal_jug',
];

const pad4 = (n) => (4 - (n % 4)) % 4;
const mimeOf = (u) => (/\.png$/i.test(u) ? 'image/png' : /\.webp$/i.test(u) ? 'image/webp' : 'image/jpeg');

async function fetchBuf(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (i === tries - 1) throw e;
      await new Promise((res) => setTimeout(res, 600 * (i + 1)));
    }
  }
}

async function packAsset(id) {
  const dst = path.join(OUT, `${id}.glb`);
  if (fs.existsSync(dst) && !process.argv.includes('--force')) {
    console.log(`[skip] ${id}.glb (${Math.round(fs.statSync(dst).size / 1024)} KB)`);
    return;
  }
  const files = await fetch(`https://api.polyhaven.com/files/${id}`).then((r) => r.json());
  const entry = files.gltf?.['1k']?.gltf;
  if (!entry?.url) throw new Error(`No 1k glTF for ${id}`);

  const gltf = await fetch(entry.url).then((r) => r.json());
  const inc = entry.include || {};
  const lookup = (uri) => {
    const clean = decodeURIComponent(uri).replace(/^\.\//, '');
    if (inc[clean]?.url) return inc[clean].url;
    const base = path.basename(clean);
    for (const [k, v] of Object.entries(inc)) if (path.basename(k) === base) return v.url;
    throw new Error(`Missing include ${uri} in ${id}`);
  };

  const chunks = [];
  let binLen = 0;
  const appendBin = (buf) => {
    const offset = binLen;
    chunks.push(buf);
    binLen += buf.length;
    const p = pad4(binLen);
    if (p) { chunks.push(Buffer.alloc(p)); binLen += p; }
    return { byteOffset: offset, byteLength: buf.length };
  };

  gltf.buffers ||= [];
  gltf.bufferViews ||= [];
  const bufOffsets = [];
  for (let i = 0; i < gltf.buffers.length; i++) {
    const b = gltf.buffers[i];
    const data = b.uri ? await fetchBuf(lookup(b.uri)) : Buffer.alloc(b.byteLength || 0);
    const { byteOffset } = appendBin(data);
    bufOffsets[i] = byteOffset;
    delete b.uri;
  }
  for (const bv of gltf.bufferViews) {
    const bi = bv.buffer || 0;
    bv.byteOffset = (bv.byteOffset || 0) + (bufOffsets[bi] || 0);
    bv.buffer = 0;
  }
  if (gltf.images) {
    for (const img of gltf.images) {
      if (!img.uri) continue;
      const data = await fetchBuf(lookup(img.uri));
      const { byteOffset, byteLength } = appendBin(data);
      const bvIdx = gltf.bufferViews.length;
      gltf.bufferViews.push({ buffer: 0, byteOffset, byteLength });
      img.bufferView = bvIdx;
      img.mimeType = img.mimeType || mimeOf(img.uri);
      delete img.uri;
    }
  }
  gltf.buffers = [{ byteLength: binLen }];

  const jsonRaw = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPad = pad4(jsonRaw.length);
  const jsonBuf = jsonPad ? Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]) : jsonRaw;
  const binBuf = Buffer.concat(chunks);

  const totalLen = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const out = Buffer.alloc(totalLen);
  let off = 0;
  out.writeUInt32LE(0x46546c67, off); off += 4;
  out.writeUInt32LE(2, off); off += 4;
  out.writeUInt32LE(totalLen, off); off += 4;
  out.writeUInt32LE(jsonBuf.length, off); off += 4;
  out.writeUInt32LE(0x4e4f534a, off); off += 4;
  jsonBuf.copy(out, off); off += jsonBuf.length;
  out.writeUInt32LE(binBuf.length, off); off += 4;
  out.writeUInt32LE(0x004e4942, off); off += 4;
  binBuf.copy(out, off);

  fs.writeFileSync(dst, out);
  console.log(`[ok] ${id}.glb -> ${Math.round(out.length / 1024)} KB (meshes: ${gltf.meshes?.length || 0}, images: ${gltf.images?.length || 0})`);
}

for (const id of ASSETS) await packAsset(id);
console.log('Done.');
