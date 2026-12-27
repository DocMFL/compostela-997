import * as THREE from 'three';
import { P, inside } from './props.js';
import { WALL, GATES, CITY_H } from './layout.js';

const PI = Math.PI;

/** Hueco con arco de herradura centrado en (cx, y) y de radio r. */
function horseshoe(cx, y, r, base, w = r * 0.86) {
  const path = new THREE.Path();
  path.moveTo(cx - w, base); path.lineTo(cx - w, y - r * 0.42); path.absarc(cx, y, r, PI + 0.45, -0.45, true); path.lineTo(cx + w, base); path.closePath();
  return path;
}
const rect = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); return s; };

/** Casa habitable con interior. Fachada en +z. */
export function house(b, w, d, style, id, o = {}) {
  const r = b.rng;
  if (style === 'palloza') return palloza(b, Math.min(w, d) / 2 + 0.4, id, o);
  const h = o.h ?? 2.9, stone = style === 'piedra', t = stone ? 0.5 : 0.3, tall = o.tall ?? r() < 0.4, H = tall ? h + 2.3 : h, rise = 1.7 + r() * 0.6;
  const doorW = 1.25, dc = r.range(-0.15, 0.15) * w, win = Math.sign(-dc || 1) * w * 0.3, low = stone ? r.pick(['mamposteria', 'laja', 'laja']) : 'revoco';
  const tint = stone ? r.pick([0xffffff, 0xefe6d8, 0xe6e2da]) : r.pick([0xffffff, 0xf3ddc0, 0xe2cdb0]);
  const openings = [{ c: dc, w: doorW, y0: 0, y1: 2.15 }, { c: win, w: 0.55, y0: 1.25, y1: 1.95 }].sort((a, c) => a.c - c.c);
  b.wall(low, 0, 0, d / 2 - t / 2, w, h, t, 0, openings, { color: tint });
  b.wall(low, 0, 0, -d / 2 + t / 2, w, h, t, 0, [{ c: 0, w: 0.5, y0: 1.35, y1: 1.95 }], { color: tint });
  for (const s of [1, -1]) b.wall(low, s * (w / 2 - t / 2), 0, 0, d - t * 2, h, t, PI / 2, [], { color: tint });
  // zócalo de mampostería en torno a la base (respetando el hueco de la puerta)
  b.box('mamposteria', 0, -0.35, -d / 2 - 0.04, w + 0.2, 0.78, 0.16, { grime: 0.45, color: 0xb8aea0 });
  for (const s of [1, -1]) b.box('mamposteria', s * (w / 2 + 0.04), -0.35, 0, 0.16, 0.78, d + 0.16, { grime: 0.45, color: 0xb8aea0 });
  const leftW = (dc - doorW / 2) - (-w / 2), rightW = (w / 2) - (dc + doorW / 2);
  if (leftW > 0.3) b.box('mamposteria', -w / 2 + leftW / 2, -0.35, d / 2 + 0.04, leftW + 0.08, 0.78, 0.16, { grime: 0.45, color: 0xb8aea0 });
  if (rightW > 0.3) b.box('mamposteria', dc + doorW / 2 + rightW / 2, -0.35, d / 2 + 0.04, rightW + 0.08, 0.78, 0.16, { grime: 0.45, color: 0xb8aea0 });
  if (tall) { // planta alta en voladizo (sólo exterior)
    const j = 0.28;
    b.box('revoco', 0, h + 0.18, 0, w + j, H - h - 0.18, d + j, { color: tint, solid: true });
    for (const s of [1, -1]) {
      b.box('viga', 0, h, s * (d / 2 + j / 2 - 0.1), w + j + 0.1, 0.2, 0.22);
      for (let i = 0; i <= 4; i++) {
        const px = -w / 2 + (w * i) / 4;
        b.box('viga', px, h + 0.18, s * (d / 2 + j / 2), 0.17, H - h - 0.18, 0.08);
        // ménsulas escalonadas de madera bajo el voladizo
        b.box('viga', px, h - 0.22, s * (d / 2 + 0.08), 0.14, 0.24, 0.24);
        b.box('viga', px, h - 0.44, s * (d / 2 + 0.03), 0.12, 0.22, 0.14);
      }
      b.box('viga', 0, H - 0.2, s * (d / 2 + j / 2), w + j, 0.18, 0.09);
      b.box('viga', 0, h + 0.85, s * (d / 2 + j / 2 + 0.01), w + j, 0.12, 0.07);
      for (const i of [-0.375, 0.375]) b.box('viga', i * w, h + 0.1, s * (d / 2 + j / 2 + 0.005), 0.12, 2.3, 0.06, { rz: s * i > 0 ? 0.62 : -0.62 });
      const wx = s * w * 0.125, wz = d / 2 + j / 2 + 0.02;
      b.box('hierro', wx, h + 0.9, wz, 0.54, 0.74, 0.05, { color: 0x15110d });
      b.box('viga', wx, h + 0.9, wz + 0.02, 0.055, 0.74, 0.04); // parteluz central
      b.box('viga', wx, h + 1.24, wz + 0.02, 0.54, 0.055, 0.04); // travesaño
      b.box('sillar', wx, h + 0.84, wz + 0.04, 0.68, 0.08, 0.16, { color: 0xd0c6b4 }); // alféizar
      b.box('viga', wx, h + 1.64, wz + 0.03, 0.72, 0.1, 0.12); // dintel
      for (const sh of [-1, 1]) b.box('porton', wx + sh * 0.43, h + 0.88, wz + 0.05, 0.3, 0.74, 0.04, { ry: -sh * 0.18 });
    }
  } else if (!stone) {
    for (const s of [1, -1]) {
      for (let i = 0; i <= 4; i++) {
        const px = -w / 2 + (w * i) / 4; if (s > 0 && (Math.abs(px - dc) < 0.7 || Math.abs(px - win) < 0.36)) continue;
        b.box('viga', px, 0, s * (d / 2), 0.16, h, 0.07);
      }
      b.box('viga', 0, h - 0.18, s * (d / 2), w, 0.17, 0.08); b.box('viga', s * (w / 2), 0, 0, 0.07, h, 0.17); b.box('viga', s * (w / 2), h - 0.18, 0, 0.08, 0.17, d);
    }
  } else {
    // sillares de esquina alternos (cadena de esquinal) en casas de piedra
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('sillar', sx * (w / 2 + 0.02), 0, sz * (d / 2 + 0.02), 0.38, h, 0.38, { color: 0xe2d8c8, grime: 0.35 });
  }
  // portalada con umbral de granito, jambas, dintel y tejaroz de madera sobre la puerta
  b.box('sillar', dc, -0.02, d / 2 + 0.18, doorW + 0.42, 0.12, 0.45, { color: 0xd4cab8 });
  b.box('viga', dc, 2.15, d / 2 - t / 2 + 0.03, doorW + 0.56, 0.22, t + 0.14);
  for (const s of [1, -1]) b.box('viga', dc + s * (doorW / 2 + 0.04), 0, d / 2 - t / 2 + 0.02, 0.11, 2.15, t + 0.08);
  if (stone || tall) {
    b.box('losa', dc, 2.42, d / 2 + 0.28, doorW + 0.75, 0.11, 0.68, { rx: 0.32 });
    for (const s of [-1, 1]) b.box('viga', dc + s * (doorW / 2 + 0.22), 2.12, d / 2 + 0.18, 0.09, 0.34, 0.42, { rx: 0.55 });
  }
  // ventana de planta baja con alféizar de piedra, parteluz y contraventanas batientes
  b.box('sillar', win, 1.17, d / 2 + 0.04, 0.8, 0.09, 0.22, { color: 0xd2c8b6 });
  b.box('viga', win, 1.95, d / 2 + 0.02, 0.84, 0.11, 0.16);
  b.box('viga', win, 1.25, d / 2 + 0.01, 0.055, 0.7, 0.06);
  b.box('viga', win, 1.58, d / 2 + 0.01, 0.55, 0.05, 0.06);
  for (const sh of [-1, 1]) b.box('porton', win + sh * 0.42, 1.22, d / 2 + 0.06, 0.3, 0.76, 0.04, { ry: -sh * 0.22 });
  if (stone && (tall || r() < 0.42)) {
    const lx = dc + (win > dc ? -1 : 1) * (doorW / 2 + 0.45);
    if (Math.abs(lx) < w / 2 - 0.35) P.wallLantern(b, lx, 2.28, d / 2 + 0.02, 0, { night: true, light: tall ? 0.6 : 0 });
  }
  const rm = o.roof ?? (stone && r() < 0.65 ? 'losa' : 'paja'), j = tall ? 0.28 : 0;
  b.roof(rm, H, w + j, d + j, rise + (rm === 'losa' ? 0 : 0.5), { wall: low, wcolor: tint, th: rm === 'losa' ? 0.22 : 0.36 });
  if (stone && r() < 0.55) P.chimney(b, -Math.sign(dc || 1) * (w * 0.24), H + rise * 0.45, -d * 0.18, r() < 0.6);
  // interior
  b.box('tierra', 0, 0.02, 0, w - t * 2, 0.02, d - t * 2, { color: 0xd0c0a8 });
  b.box('tablon', 0, h - 0.06, 0, w - t, 0.07, d - t, { solid: true });
  for (let i = 0; i < 4; i++) b.box('viga', -w / 2 + (w * (i + 0.5)) / 4, h - 0.24, 0, 0.17, 0.18, d - t);
  b.door(dc - doorW / 2, 0.02, d / 2 - t / 2, doorW, 2.1, 0, { dir: 1, locked: o.locked || 0, name: o.name ?? 'Puerta', owner: o.owner });
  b.interiors.push(inside(b, 0, 0, w / 2, d / 2, h, { id }));
  if (o.empty) return;
  const X = w / 2 - t, Z = d / 2 - t, s = dc > 0 ? 1 : -1;
  P.hearth(b, -s * X * 0.35, -Z * 0.25, b.fires.length % 2 === 0); P.pot(b, -s * X * 0.35, -Z * 0.25);
  P.bed(b, s * (X - 0.6), -Z + 1.1, 0, r.pick([0x7d5b42, 0x5d6b4a, 0x6b3b32, 0x51596b]));
  P.table(b, -s * (X - 0.6), Z * 0.35, 1.5, 0.75, PI / 2); P.stool(b, -s * (X - 1.35), Z * 0.35);
  P.metalJug(b, -s * (X - 0.6), 0.78, Z * 0.35 + 0.22, 0.82);
  if (r() < 0.65) P.ceramicPot(b, -s * X * 0.35 + 0.55, 0.04, -Z * 0.25 + 0.52, 0.78);
  P.chest(b, s * (X - 0.35), Z * 0.2, -s * PI / 2);
  b.mark('chest', `arca_${id}`, s * (X - 0.35), 0.5, Z * 0.2, { lock: o.chestLock ?? r.int(0, 2), owner: o.owner ?? 'vecinos', name: 'Arca' });
  P.shelf(b, -s * X * 0.3, -Z + 0.17); P.barrel(b, -s * (X - 0.4), -Z + 0.4); if (r() < 0.6) P.sack(b, -s * (X - 0.4), -Z + 1.1);
}

function palloza(b, R, id, o) {
  const n = 18, h = 1.9, r = b.rng;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2; if (i === 0) continue;
    b.box('laja', Math.sin(a) * R, -0.3, Math.cos(a) * R, ((2 * PI * R) / n) * 1.12, h + 0.3, 0.5, { ry: a, solid: true, uo: i * 1.7, grime: 0.3 });
  }
  b.box('viga', 0, h - 0.05, R, 1.7, 0.18, 0.62);
  const g = new THREE.ConeGeometry(R + 0.85, R * 1.25, 26, 1, true), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 9, uv.getY(i) * 2.6);
  b.geo('paja', g, new THREE.Matrix4().makeTranslation(0, h + R * 0.62 - 0.35, 0)); b.ball('paja', 0, h + R * 1.2 - 0.35, 0, 0.42, 0.35, 0.42);
  b.solid(0, h + 0.5, 0, R * 1.5, R * 0.9, R * 1.5, 0, { noNav: true }); b.cyl('tierra', 0, 0, 0, R - 0.2, R - 0.2, 0.03, 20);
  b.door(-0.6, 0, R, 1.2, 1.85, 0, { name: 'Puerta', locked: o.locked || 0 }); b.interiors.push(inside(b, 0, 0, R * 0.85, R * 0.85, h + 1, { id }));
  if (o.empty) return;
  P.hearth(b, 0, 0, r() < 0.5); P.pot(b, 0, 0); P.bed(b, -R + 1.1, -0.6, 0.2); P.barrel(b, R - 0.9, 0.7); P.sack(b, R - 0.9, -0.1); P.chest(b, 0.7, -R + 0.8, -0.2);
  b.mark('chest', `arca_${id}`, 0.7, 0.5, -R + 0.8, { lock: r.int(0, 1), owner: o.owner ?? 'vecinos', name: 'Arca' });
}

/** Basílica de Alfonso III. Eje este-oeste: fachada en -x, cabecera en +x. */
export function basilica(b, api) {
  const L = 34, Wd = 18, na = 8, hN = 10.5, hA = 5.4, t = 0.85, x0 = -L / 2, warm = 0xfff4e2;
  b.box('enlosado', 0, -0.2, 0, L, 0.32, Wd, { solid: true, uo: 0.3 });
  const bay = 5.0, n = 6, st = -L / 2 + 2.0;
  for (const s of [1, -1]) {
    // naves laterales con saeteras, contrafuertes y cornisas labradas
    const S = rect(L, hA); for (let i = 0; i < 6; i++) S.holes.push(horseshoe(-L / 2 + 4 + i * 5.2, 3.55, 0.42, 2.0));
    b.shape('sillar', S, t, 0, 0, s * (Wd / 2 - t / 2), 0, { color: warm, grime: 0.3 }); b.solid(0, 0, s * (Wd / 2 - t / 2), L, hA, t);
    b.box('sillar', 0, hA - 0.14, s * (Wd / 2 + 0.14), L + 0.8, 0.24, 0.45, { color: 0xf2e4cc });
    for (let i = 0; i < 7; i++) {
      const bx = -L / 2 + 1.3 + i * 5.2;
      b.box('sillar', bx, -0.5, s * (Wd / 2 + 0.35), 0.9, hA - 0.2, 0.75, { solid: true, grime: 0.35 });
      b.box('sillar', bx, hA - 0.75, s * (Wd / 2 + 0.4), 1.05, 0.22, 0.88, { color: 0xd8cdb8 });
      P.gothicSpire(b, bx, hA - 0.52, s * (Wd / 2 + 0.4), 1.55);
    }
    const aw = (Wd - na) / 2, an = 0.4;
    b.box('losa', 0, hA + aw * 0.21, s * (na / 2 + aw / 2 + 0.05), L + 0.6, 0.2, (aw + 0.9) / Math.cos(an), { rx: s * an }); b.solid(0, hA, s * (na / 2 + aw / 2), L, 2.2, aw, 0, { noNav: true });
    b.box('tablon', 0, hA - 0.12, s * (na / 2 + aw / 2), L - 1, 0.1, aw - 0.6);
    // arquería y claristorio
    const A = new THREE.Shape(), T = 3.0; A.moveTo(-L / 2, 0); A.lineTo(st, 0); A.lineTo(st, T);
    for (let i = 0; i < n; i++) { const c = st + bay * (i + 0.5); A.lineTo(c - 2.0, T); A.absarc(c, T + 0.85, 2.18, PI + 0.4, -0.4, true); A.lineTo(st + bay * (i + 1), T); }
    A.lineTo(st + bay * n, 0); A.lineTo(L / 2, 0); A.lineTo(L / 2, hN); A.lineTo(-L / 2, hN); A.closePath();
    for (let i = 0; i < n; i++) A.holes.push(horseshoe(st + bay * (i + 0.5), 8.9, 0.5, 7.5));
    b.shape('sillar', A, 0.7, 0, 0, s * (na / 2 + 0.35), 0, { color: warm }); b.solid(0, 5.9, s * (na / 2 + 0.35), L, hN - 5.9, 0.7);
    for (let i = 1; i < n; i++) {
      const cx = st + bay * i, cz = s * (na / 2 + 0.35);
      b.box('sillar', cx, 0.1, cz, 0.85, 0.35, 0.85); b.cyl('marmol', cx, 0.45, cz, 0.3, 0.27, 2.1, 22, { color: 0xf4ece0 });
      b.cyl('marmol', cx, 2.55, cz, 0.28, 0.5, 0.3, 12, { color: 0xe8c98a }); b.box('sillar', cx, 2.82, cz, 1.0, 0.2, 0.9, { color: 0xf0dcb8 }); b.solid(cx, 0, cz, 0.75, 3, 0.75);
      if (i % 2) P.torch(b, cx, 3.4, s * (na / 2 - 0.02), s > 0 ? PI : 0, { always: true });
    }
    for (const e of [-1, 1]) b.solid(e * (L / 2 - 1), 0, s * (na / 2 + 0.35), 2, 6, 0.7);
    for (let i = 0; i < n; i++) { const c = b.world(st + bay * (i + 0.5), 8.3, (s * na) / 2); b.shafts.push({ x: c.x, y: c.y, z: c.z, s }); }
  }
  // fachada oeste con portada, imposta, pilastras, esculturas góticas, pináculos y estandartes jacobeos
  const outline = () => { const F = new THREE.Shape(); [[-Wd / 2, 0], [Wd / 2, 0], [Wd / 2, hA], [na / 2 + 0.7, hA + 2.1], [na / 2 + 0.7, hN + 0.08], [0, hN + 3.04], [-na / 2 - 0.7, hN + 0.08], [-na / 2 - 0.7, hA + 2.1], [-Wd / 2, hA]].forEach(([x, y], i) => (i ? F.lineTo(x, y) : F.moveTo(x, y))); F.closePath(); return F; };
  const F = outline(); F.holes.push(horseshoe(0, 3.3, 1.55, 0.001), horseshoe(0, 8.4, 0.75, 6.6), horseshoe(2.1, 8.0, 0.45, 6.6), horseshoe(-2.1, 8.0, 0.45, 6.6));
  b.shape('sillar', F, t, x0 + t / 2, 0, 0, -PI / 2, { color: warm, grime: 0.35 });
  b.box('sillar', x0 - 0.14, 5.55, 0, 0.34, 0.24, na + 2.4, { color: 0xdccbb2 });
  for (const s of [1, -1]) {
    b.solid(x0 + t / 2, 0, s * (Wd / 4 + 0.68), t, hA, Wd / 2 - 1.36);
    b.box('sillar', x0 - 0.22, 0, s * 2.45, 0.52, 5.65, 0.55, { color: 0xdacbb0 });
    b.box('sillar', x0 - 0.22, 0, s * (na / 2 + 0.5), 0.58, hN + 0.1, 0.62, { color: 0xd8cab0 });
    b.box('sillar', x0 - 0.36, -0.25, s * (na / 2 + 0.5), 0.82, 1.15, 0.88, { color: 0xcabca6, grime: 0.45 });
    P.gothicSpire(b, x0 - 0.22, hN + 0.1, s * (na / 2 + 0.5), 2.35);
    P.gothicStatue(b, x0 - 1.55, 0, s * 4.4, -PI / 2, 0.92);
    P.wallLantern(b, x0 - 0.06, 3.1, s * 2.0, -PI / 2, { always: true, light: 0.7 });
    P.banner(b, x0 - 0.25, 8.4, s * 4.2, -PI / 2, 0x5c1412, 1.15, 3.4);
    P.brazier(b, x0 - 1.4, s * 2.9, { always: true });
  }
  b.box('enlosado', x0 - 0.85, -0.04, 0, 1.8, 0.16, 5.2, { solid: true, color: 0xe6dbc8 });
  b.solid(x0 + t / 2, 4.9, 0, t, 8, Wd);
  for (let i = 0; i < 17; i++) { const a = -0.45 + ((PI + 0.9) * i) / 16; b.at(x0 - 0.06, 3.3, 0, -PI / 2, () => b.box('sillar', Math.cos(a) * 1.79, Math.sin(a) * 1.79 - 0.24, 0, 0.425, 0.48, 0.24, { rz: a - PI / 2, uo: i * 0.7, color: i % 2 ? 0xd8a48a : 0xffffff })); }
  // espadaña con las dos campanas y cruz de piedra en el remate
  const E = rect(6.4, 4.6); for (const s of [1, -1]) E.holes.push(horseshoe(s * 1.45, 2.4, 0.95, 0.7));
  b.shape('sillar', E, 0.9, x0 + 0.6, hN + 1.8, 0, -PI / 2, { color: warm }); b.at(x0 + 0.6, hN + 6.4, 0, PI / 2, () => b.roof('losa', 0, 6.4, 1, 0.7, { over: 0.25, th: 0.15, wall: 'sillar' }));
  b.box('sillar', x0 + 0.6, hN + 7.1, 0, 0.22, 1.85, 0.22, { color: 0xf4e8d2 });
  b.box('sillar', x0 + 0.6, hN + 8.15, 0, 0.22, 0.22, 1.1, { color: 0xf4e8d2 });
  api.bells = [];
  for (const s of [1, -1]) {
    const gr = new THREE.Group(), pts = [[0.02, 0], [0.14, -0.02], [0.24, -0.1], [0.29, -0.35], [0.33, -0.65], [0.44, -0.9], [0.54, -1.02], [0.5, -1.04]].map(([x, y]) => new THREE.Vector2(x, y));
    gr.position.copy(b.world(x0 + 0.6, hN + 4.85, s * 1.45));
    const bell = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), new THREE.MeshStandardMaterial({ color: 0x9a7038, metalness: 0.9, roughness: 0.42, side: THREE.DoubleSide })); bell.castShadow = true;
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.22, 1.7), new THREE.MeshStandardMaterial({ color: 0x3a2818, roughness: 1 })); yoke.position.y = 0.1; gr.add(bell, yoke); api.bells.push(gr); b.dynamic.push(gr);
  }
  // testero, cubierta de la nave central y armadura vista con lámparas araña de hierro
  b.shape('sillar', outline(), t, L / 2 - t / 2, 0, 0, -PI / 2, { color: warm }); b.solid(L / 2 - t / 2, 0, 0, t, 12, Wd);
  for (const s of [1, -1]) b.box('losa', 0, hN + 1.3, s * 2.45, L + 1, 0.22, 6.0, { rx: s * 0.56 });
  b.cyl('losa', 0, hN + 2.98, 0, 0.16, 0.16, L + 0.9, 6, { rz: PI / 2 }); b.solid(0, hN, 0, L, 3, na + 1, 0, { noNav: true });
  for (let i = 0; i <= 11; i++) {
    const x = -L / 2 + 1.2 + i * 2.9; if (x > L / 2) break;
    b.box('viga', x, hN - 0.1, 0, 0.24, 0.28, na + 0.7); b.box('viga', x, hN, 0, 0.18, 2.7, 0.18); for (const s of [1, -1]) b.box('viga', x, hN + 1.08, s * 2.2, 0.18, 0.2, 5.0, { rx: s * 0.56 });
  }
  for (const cx of [-9.5, -1.5, 6.5]) P.chandelier(b, cx, hN - 0.25, 0, 1.45, { always: true, light: 1.15 });
  // presbiterio
  const ax = L / 2 - 6.4;
  b.box('sillar', L / 2 - 4.6, 0.1, 0, 7.6, 0.2, na, { solid: true, color: 0xf0e2cc }); b.box('sillar', L / 2 - 4.3, 0.3, 0, 6.8, 0.2, na, { solid: true, color: 0xf0e2cc });
  b.box('sillar', ax, 0.5, 0, 0.95, 0.95, 2.1, { solid: true, color: 0xfff0dc }); b.box('oro', ax - 0.49, 0.6, 0, 0.03, 0.75, 1.9); b.box('tela', ax, 1.45, 0, 1.0, 0.02, 2.2, { color: 0xe9dfca });
  b.box('oro', ax, 1.47, 0, 0.06, 0.62, 0.07); b.box('oro', ax, 1.8, 0, 0.06, 0.07, 0.42); for (const s of [-0.8, -0.55, 0.55, 0.8]) P.candle(b, ax, 1.47, s, { always: true });
  // edículo del Apóstol
  b.at(L / 2 - 3.1, 0.5, 0, 0, () => {
    const S = rect(3.0, 2.5); S.holes.push(horseshoe(0, 1.45, 0.62, 0.001)); b.shape('sillar', S, 0.35, -1.3, 0, 0, -PI / 2, { color: 0xffe9cc });
    for (const s of [1, -1]) { b.box('sillar', 0.1, 0, s * 1.33, 2.6, 2.5, 0.34, { solid: true }); b.solid(-1.3, 0, s * 1.05, 0.35, 2.5, 0.9); }
    b.box('sillar', 0.05, 2.5, 0, 3.0, 0.16, 3.2, { color: 0xe8c98a }); b.roof('losa', 2.66, 2.8, 3, 0.8, { over: 0.1, th: 0.14, wall: 'sillar' });
    b.box('sillar', 0.25, 0, 0, 1.9, 0.75, 0.85, { solid: true, color: 0xf5efe4 }); b.box('sillar', 0.25, 0.75, 0, 2.05, 0.14, 1.0);
    P.candle(b, -0.6, 0.89, 0.35, { always: true, light: 0.5 }); P.candle(b, -0.6, 0.89, -0.35, { always: true });
    b.mark('tumba', 'sepulcro', -1.2, 0.8, 0, { name: 'Sepulcro del Apóstol' });
  });
  for (let i = 0; i < 5; i++) for (const s of [1, -1]) P.bench(b, -8 + i * 2.1, s * 2.0, 2.4, PI / 2);
  for (const s of [1, -1]) {
    P.brazier(b, ax - 2.2, s * 3.0, { always: true });
    P.banner(b, 2, 9.6, s * (na / 2 - 0.05), s > 0 ? PI : 0, 0x7c1f1a, 1.2, 3.0); P.banner(b, -8, 9.6, s * (na / 2 - 0.05), s > 0 ? PI : 0, 0xc9a552, 1.2, 3.0);
  }
  P.chest(b, L / 2 - 2, -Wd / 2 + 1.4, 0); b.mark('chest', 'cepillo', L / 2 - 2, 0.5, -Wd / 2 + 1.4, { lock: 3, owner: 'iglesia', name: 'Arca del tesoro' });
  b.door(x0 + 0.3, 0.12, -1.35, 1.35, 3.0, -PI / 2, { dir: -1, name: 'Portón de la basílica' }); b.door(x0 + 0.3, 0.12, 1.35, 1.35, 3.0, PI / 2, { dir: 1, name: 'Portón de la basílica' });
  b.interiors.push(inside(b, 0.3, 0, L / 2 - 0.6, Wd / 2 - 0.3, 14, { id: 'basilica', big: true }));
}

/** Salón de piedra genérico para palacio y monasterios. */
export function hall(b, w, d, h, id, o = {}) {
  const t = 0.7, S = rect(w, h); S.holes.push(horseshoe(0, 2.15, 0.95, 0.001));
  const nw = Math.floor(w / 4); for (let i = 0; i < nw; i++) { const c = -w / 2 + ((i + 0.5) * w) / nw; if (Math.abs(c) > 1.7) S.holes.push(horseshoe(c, h - 1.5, 0.45, h - 2.7)); }
  b.shape('sillar', S, t, 0, 0, d / 2 - t / 2, 0, { color: 0xfff0dc, grime: 0.3 });
  b.box('sillar', 0, h - 0.14, d / 2 + 0.08, w + 0.5, 0.22, 0.32, { color: 0xf0e0c6 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('sillar', sx * (w / 2 + 0.04), -0.35, sz * (d / 2 + 0.04), 0.5, h + 0.25, 0.5, { color: 0xe6d9c4, grime: 0.35 });
  b.box('sillar', 0, -0.02, d / 2 + 0.22, 2.8, 0.14, 0.62, { color: 0xe2d6c4 });
  for (const s of [1, -1]) {
    b.solid(s * (w / 4 + 0.42), 0, d / 2 - t / 2, w / 2 - 0.84, h, t);
    P.wallLantern(b, s * 1.6, 2.55, d / 2 + 0.02, 0, { night: true, light: 0.65 });
  }
  b.solid(0, 3.0, d / 2 - t / 2, w, h - 3, t);
  b.wall('sillar', 0, 0, -d / 2 + t / 2, w, h, t); for (const s of [1, -1]) b.wall('sillar', s * (w / 2 - t / 2), 0, 0, d - t * 2, h, t, PI / 2);
  b.roof('losa', h, w, d, 2.6, { wall: 'sillar', th: 0.24 }); b.box('enlosado', 0, 0, 0, w - 0.4, 0.05, d - 0.4); b.box('tablon', 0, h - 0.1, 0, w - 1, 0.1, d - 1, { solid: true });
  for (let i = 0; i < w / 2.4; i++) b.box('viga', -w / 2 + 1.2 + i * 2.4, h - 0.36, 0, 0.24, 0.28, d - 1);
  for (const cx of [-w * 0.22, w * 0.22]) P.chandelier(b, cx, h - 0.3, 0, 1.0, { always: true, light: 0.9 });
  const D = { name: o.name || 'Puerta', locked: o.locked || 0, owner: o.owner };
  b.door(-0.84, 0.05, d / 2 - t / 2, 0.84, 2.7, 0, { ...D, dir: 1 }); b.door(0.84, 0.05, d / 2 - t / 2, 0.84, 2.7, PI, { ...D, dir: -1 });
  b.interiors.push(inside(b, 0, 0, w / 2, d / 2, h, { id })); for (const s of [1, -1]) P.torch(b, s * (w / 2 - t), 2.0, 0, (-s * PI) / 2, { always: true });
  if (o.inside) o.inside(b, w / 2 - t, d / 2 - t);
}

/** Muralla, torres y puertas. */
export function cityWall(b, api) {
  const H = 6, T = 2.2, C = CITY_H, n = WALL.length, gateSegs = Object.values(GATES).map((g) => g.seg), nn = { noNav: true };
  for (let i = 0; i < n; i++) {
    const a = WALL[i], c = WALL[(i + 1) % n], dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz), rot = Math.atan2(-dz, dx);
    if (gateSegs.includes(i)) { b.box('laja', a[0], C - 4, a[1], T, H + 3.98, T, { solid: true, ry: rot }); continue; }
    b.at(a[0], C, a[1], rot, () => { // el exterior queda en -z local
      const parts = Math.ceil(len / 9), l = len / parts;
      for (let k = 0; k < parts; k++) {
        const x = (k + 0.5) * l;
        b.box('laja', x, -4, 0, l, 4, T + 0.3, { uo: x }); b.box('laja', x, 0, 0, l, H, T, { uo: x, grime: 0.35 });
        // zócalo en talud exterior para mayor peso monumental
        b.box('laja', x, -4, -T / 2 - 0.16, l, 4.7, 0.42, { uo: x, grime: 0.5 });
        b.box('sillar', x, H - 0.02, -T / 2 + 0.2, l, 1.0, 0.45); b.box('sillar', x, H, 0.1, l, 0.05, T - 0.3, { color: 0xc8bca8 });
        // cornisa de piedra saliente bajo el adarve
        b.box('sillar', x, H - 0.24, -T / 2 - 0.14, l, 0.24, 0.36, { color: 0xdccdb8 });
      }
      b.solid(len / 2, -4, 0, len, H + 4, T); b.solid(len / 2, H, -T / 2 + 0.2, len, 1.0, 0.45, 0, nn);
      for (let x = 0.7; x < len - 0.3; x += 1.9) {
        b.box('sillar', x, H + 0.98, -T / 2 + 0.2, 1.0, 0.75, 0.45); b.solid(x, H + 0.98, -T / 2 + 0.2, 1.0, 0.75, 0.45, 0, nn);
        // canecillos / matacanes de piedra bajo la cornisa exterior
        b.box('sillar', x, H - 0.62, -T / 2 - 0.14, 0.32, 0.38, 0.36, { color: 0xc6b8a2 });
      }
      const nearA = gateSegs.includes((i + n - 1) % n), nearB = gateSegs.includes((i + 1) % n);
      if (nearA || nearB) {
        for (let k = 0; k < 20; k++) { const y = ((k + 1) / 20) * H, x = nearA ? 13.5 - k * 0.42 : len - 13.5 + k * 0.42; b.box('sillar', x, -0.1, T / 2 + 0.85, 0.44, y + 0.1, 1.7, { solid: true, color: 0xe6dccb }); }
        b.box('sillar', nearA ? 4.0 : len - 4.0, 0, T / 2 + 0.85, 2.7, H, 1.7, { solid: true });
      }
      for (let x = 12; x < len - 6; x += 16) P.torch(b, x, 3, T / 2, 0, { night: true });
      if (len > 18) P.brazier(b, len * 0.5, 0.2, { night: true });
    });
    b.box('laja', a[0], C - 4, a[1], T, H + 3.98, T, { solid: true, ry: rot });
    if (!gateSegs.includes((i + n - 1) % n)) {
      const p = WALL[(i + n - 1) % n], rp = Math.atan2(-(a[1] - p[1]), a[0] - p[0]), m = rp + (((rot - rp + PI * 5) % (2 * PI)) - PI) / 2;
      b.at(a[0], C, a[1], m, () => tower(b, 0, -T / 2 - 1.9, 4.8, 8.6, i % 2 === 0, i % 3 === 0));
    }
  }
  for (const k in GATES) {
    const g = GATES[k];
    b.at(g.x, C, g.z, g.rot, () => {
      const half = 7, op = 2.5;
      for (const s of [1, -1]) { b.box('laja', s * ((half + op) / 2), -4, 0, half - op, H + 4, T, { solid: true, grime: 0.2 }); tower(b, s * 5.0, T / 2 + 1.6, 4.7, 10.2, false, true); b.solid(s * 2.42, 0, 0, 0.24, 5, T); }
      const S = rect(op * 2 + 0.2, H); S.holes.push(horseshoe(0, 3.05, 2.35, 0.001, 2.3)); b.shape('sillar', S, T, 0, 0, 0, 0, { color: 0xf5e8d4 }); b.solid(0, 5.2, 0, op * 2, H - 5.2, T, 0, nn);
      b.box('sillar', 0, H, 0, half * 2, 0.05, T - 0.2, { color: 0xc8bca8 }); b.box('sillar', 0, H, T / 2 - 0.2, 5.6, 1.0, 0.45, { solid: true, col: nn });
      for (const x of [-1.9, 0, 1.9]) b.box('sillar', x, H + 0.98, T / 2 - 0.2, 1.0, 0.75, 0.45, { solid: true, col: nn });
      const o = { big: true, name: g.name }; api.gates[k] = [b.door(-2.3, 0.02, -0.3, 2.28, 4.6, 0, { ...o, dir: 1 }), b.door(2.3, 0.02, -0.3, 2.28, 4.6, PI, { ...o, dir: -1 })];
      for (const s of [1, -1]) {
        P.torch(b, s * 3.0, 2.6, -T / 2, PI, { night: true });
        P.wallLantern(b, s * 2.95, 3.3, T / 2 + 0.04, 0, { night: true, light: 0.85 });
        const zf = T / 2 + 1.6 + 2.38;
        P.banner(b, s * 5, 8.6, zf, 0, 0x7c1f1a, 1.3, 3.4); b.box('tela', s * 5, 6.3, zf + 0.04, 0.16, 1.3, 0.02, { color: 0xe8cf86 }); b.box('tela', s * 5, 7.1, zf + 0.045, 0.7, 0.16, 0.02, { color: 0xe8cf86 });
      }
    });
  }
}
function tower(b, x, z, s, h, withBanner = false, withRoof = false) {
  b.box('laja', x, -4.5, z, s + 0.55, 5.1, s + 0.55, { grime: 0.45 }); b.box('laja', x, 0, z, s, h, s, { grime: 0.35 }); b.solid(x, -4.5, z, s, h + 4.5, s); b.box('sillar', x, h, z, s + 0.48, 0.32, s + 0.48);
  for (let i = 0; i < 3; i++) for (const k of [1, -1]) {
    const p = (i - 1) * (s / 2.6);
    b.box('sillar', x + p, h + 0.32, z + k * (s / 2), 0.95, 0.95, 0.4); b.box('sillar', x + k * (s / 2), h + 0.32, z + p, 0.4, 0.95, 0.95);
    b.box('sillar', x + p, h - 0.38, z + k * (s / 2 + 0.16), 0.34, 0.4, 0.34, { color: 0xcabca6 });
    b.box('sillar', x + k * (s / 2 + 0.16), h - 0.38, z + p, 0.34, 0.4, 0.34, { color: 0xcabca6 });
  }
  for (const k of [1, -1]) b.box('hierro', x, h * 0.55, z + k * (s / 2 + 0.005), 0.13, 0.95, 0.02, { color: 0x0c0a08 });
  if (withRoof) {
    // chapitel piramidal de pizarra con remate de hierro (silueta gótica medieval)
    b.cyl('losa', x, h + 1.15, z, s * 0.78, 0.1, 3.6, 4, { ry: PI / 4, color: 0xb6b0a6 });
    b.cyl('hierro', x, h + 4.75, z, 0.04, 0.02, 0.85, 6, { color: 0x262422 });
  }
  if (withBanner) P.banner(b, x, h - 0.6, z - s / 2 - 0.08, PI, 0x7c1f1a, 1.0, 2.7);
}
