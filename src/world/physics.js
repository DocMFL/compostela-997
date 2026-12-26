import { WORLD } from './layout.js';

const CS = 8, GN = Math.ceil((WORLD * 2) / CS);
const cellOf = (v) => Math.max(0, Math.min(GN - 1, Math.floor((v + WORLD) / CS)));

/** Colisiones estáticas: cajas orientadas en Y dentro de una rejilla espacial. */
export class Physics {
  constructor(terrain) { this.terrain = terrain; this.cells = Array.from({ length: GN * GN }, () => []); this.all = []; this.stamp = 0; }

  add(x, z, hx, hz, rot, y0, y1, opt = {}) {
    const c = { x, z, hx, hz, c: Math.cos(rot), s: Math.sin(rot), y0, y1, on: true, q: 0, ...opt };
    const ex = Math.abs(hx * c.c) + Math.abs(hz * c.s), ez = Math.abs(hx * c.s) + Math.abs(hz * c.c);
    for (let j = cellOf(z - ez - 1); j <= cellOf(z + ez + 1); j++) for (let i = cellOf(x - ex - 1); i <= cellOf(x + ex + 1); i++) this.cells[j * GN + i].push(c);
    this.all.push(c); return c;
  }
  near(x, z) { return this.cells[cellOf(z) * GN + cellOf(x)]; }

  /** Altura del suelo pisable bajo (x,z) para unos pies a la altura `feet`. */
  ground(x, z, feet, step = 0.5, r = 0.12) {
    let g = this.terrain.heightAt(x, z);
    for (const c of this.near(x, z)) {
      if (!c.on || c.y1 <= g || c.y1 > feet + step || c.ghost) continue;
      const dx = x - c.x, dz = z - c.z, lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
      if (Math.abs(lx) < c.hx + r && Math.abs(lz) < c.hz + r) g = c.y1;
    }
    return g;
  }

  /** Empuja un cilindro fuera de los obstáculos. Modifica p {x,z}. Devuelve true si tocó algo. */
  resolve(p, r, feet, height = 1.75, step = 0.5) {
    let hit = false;
    for (let it = 0; it < 3; it++) {
      let any = false;
      for (const c of this.near(p.x, p.z)) {
        if (!c.on || c.y1 <= feet + step || c.y0 >= feet + height) continue;
        const dx = p.x - c.x, dz = p.z - c.z;
        let lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
        const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz));
        const ex = lx - qx, ez = lz - qz, d2 = ex * ex + ez * ez;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = r / d; lx = qx + ex * k; lz = qz + ez * k; }
        else { const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz); if (px < pz) lx = Math.sign(lx || 1) * (c.hx + r); else lz = Math.sign(lz || 1) * (c.hz + r); }
        p.x = c.x + lx * c.c + lz * c.s; p.z = c.z - lx * c.s + lz * c.c; any = hit = true;
      }
      if (!any) break;
    }
    return hit;
  }

  /** Primer impacto del segmento a→b (t en 0..1) contra cajas y terreno, o null. */
  ray(ax, ay, az, bx, by, bz, skip) {
    const st = ++this.stamp, len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / (CS * 0.5)));
    let best = 1.0001, who = null;
    for (let k = 0; k <= n; k++) {
      for (const c of this.near(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n)) {
        if (c.q === st || !c.on || c === skip) continue; c.q = st;
        const dx = ax - c.x, dz = az - c.z, ex = bx - ax, ez = bz - az;
        const o = [dx * c.c - dz * c.s, ay, dx * c.s + dz * c.c], d = [ex * c.c - ez * c.s, by - ay, ex * c.s + ez * c.c];
        const lo = [-c.hx, c.y0, -c.hz], hi = [c.hx, c.y1, c.hz];
        let t0 = 0, t1 = best;
        for (let i = 0; i < 3 && t0 <= t1; i++) {
          if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) t0 = 2; continue; }
          let a = (lo[i] - o[i]) / d[i], b = (hi[i] - o[i]) / d[i]; if (a > b) [a, b] = [b, a];
          t0 = Math.max(t0, a); t1 = Math.min(t1, b);
        }
        if (t0 <= t1 && t0 < best) { best = t0; who = c; }
      }
    }
    const m = Math.max(2, Math.ceil(len / 2));
    for (let k = 1; k <= m; k++) {
      const t = k / m; if (t > best) break;
      if (ay + (by - ay) * t < this.terrain.heightAt(ax + (bx - ax) * t, az + (bz - az) * t)) { best = t; who = 'suelo'; break; }
    }
    return who ? { t: best, who } : null;
  }
}

/** Rejilla de navegación con A* para los personajes. */
export class Nav {
  constructor(phys, terrain) {
    this.C = 0.8; this.n = Math.floor((WORLD * 2) / this.C); const n = this.n;
    this.block = new Uint8Array(n * n); this.g = new Float32Array(n * n); this.from = new Int32Array(n * n); this.mark = new Uint32Array(n * n); this.stamp = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = this.w(i), z = this.w(j); if (terrain.heightAt(x, z) < 1.55 || i < 6 || j < 6 || i > n - 7 || j > n - 7) this.block[j * n + i] = 1;
    }
    const R = 0.3;
    for (const c of phys.all) {
      if (c.noNav) continue;
      const g = terrain.heightAt(c.x, c.z); if (c.y1 < g + 0.55 && !c.navBlock) continue; if (c.y0 > g + 1.8) continue;
      const ex = Math.abs(c.hx * c.c) + Math.abs(c.hz * c.s) + R, ez = Math.abs(c.hx * c.s) + Math.abs(c.hz * c.c) + R;
      for (let j = this.i(c.z - ez); j <= this.i(c.z + ez); j++) for (let i = this.i(c.x - ex); i <= this.i(c.x + ex); i++) {
        const dx = this.w(i) - c.x, dz = this.w(j) - c.z;
        if (Math.abs(dx * c.c - dz * c.s) < c.hx + R && Math.abs(dx * c.s + dz * c.c) < c.hz + R) this.block[j * n + i] = 1;
      }
    }
  }
  i(v) { return Math.max(0, Math.min(this.n - 1, Math.floor((v + WORLD) / this.C))); }
  w(i) { return (i + 0.5) * this.C - WORLD; }
  free(x, z) { return !this.block[this.i(z) * this.n + this.i(x)]; }
  /** Celda libre más cercana. */
  snap(x, z) {
    const i0 = this.i(x), j0 = this.i(z);
    for (let r = 0; r < 9; r++) {
      let b = null, bd = 1e9;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const a = i0 + i, c = j0 + j;
        if (a < 0 || c < 0 || a >= this.n || c >= this.n || this.block[c * this.n + a]) continue;
        const d = i * i + j * j; if (d < bd) { bd = d; b = [a, c]; }
      }
      if (b) return b;
    }
    return null;
  }
  clear(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / (this.C * 0.45));
    for (let k = 0; k <= n; k++) if (!this.free(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n)) return false;
    return true;
  }
  path(x0, z0, x1, z1, maxExp = 60000) {
    const s = this.snap(x0, z0), e = this.snap(x1, z1); if (!s || !e) return null;
    const n = this.n, S = s[1] * n + s[0], E = e[1] * n + e[0], st = ++this.stamp;
    const heap = [], hf = []; // montículo binario
    const push = (k, f) => { let i = heap.length; heap.push(k); hf.push(f); while (i) { const p = (i - 1) >> 1; if (hf[p] <= f) break; heap[i] = heap[p]; hf[i] = hf[p]; i = p; } heap[i] = k; hf[i] = f; };
    const pop = () => { const r = heap[0], k = heap.pop(), f = hf.pop(), m = heap.length; if (m) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= m) break; if (c + 1 < m && hf[c + 1] < hf[c]) c++; if (hf[c] >= f) break; heap[i] = heap[c]; hf[i] = hf[c]; i = c; } heap[i] = k; hf[i] = f; } return r; };
    const H = (k) => { const dx = Math.abs((k % n) - e[0]), dy = Math.abs(((k / n) | 0) - e[1]); return (dx + dy - 0.586 * Math.min(dx, dy)) * 1.05; };
    this.g[S] = 0; this.from[S] = -1; this.mark[S] = st; push(S, H(S));
    let exp = 0, found = false; const done = new Set();
    while (heap.length && exp < maxExp) {
      const k = pop(); if (k === E) { found = true; break; } if (done.has(k)) continue; done.add(k); exp++;
      const x = k % n, y = (k / n) | 0, gk = this.g[k];
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        if (!i && !j) continue; const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= n || b >= n) continue;
        const m = b * n + a; if (this.block[m]) continue; if (i && j && (this.block[y * n + a] || this.block[b * n + x])) continue;
        const g = gk + (i && j ? 1.414 : 1);
        if (this.mark[m] === st && this.g[m] <= g) continue;
        this.mark[m] = st; this.g[m] = g; this.from[m] = k; push(m, g + H(m));
      }
    }
    if (!found) return null;
    const pts = []; for (let k = E; k !== -1; k = this.from[k]) pts.push([this.w(k % n), this.w((k / n) | 0)]); pts.reverse();
    const out = [pts[0]]; let a = 0;
    while (a < pts.length - 1) {
      let b = Math.min(pts.length - 1, a + 40);
      while (b > a + 1 && !this.clear(pts[a][0], pts[a][1], pts[b][0], pts[b][1])) b = b - a > 8 ? b - 4 : b - 1;
      out.push(pts[b]); a = b;
    }
    return out;
  }
}
