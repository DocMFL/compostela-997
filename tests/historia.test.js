// Recorre todos los diálogos en cada etapa de la historia: sin errores, sin callejones y sin objetos o etapas inexistentes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { QUESTS, talk, almanzorTalk, epilogo } from '../src/game/story.js';
import { ITEMS, SKILLS, NPCS, FOES, CHESTS, SLOTS } from '../src/game/data.js';
import { MARKERS, PLACES } from '../src/world/layout.js';

const src = ['story', 'game', 'player', 'minigames'].map((f) => fs.readFileSync(new URL(`../src/game/${f}.js`, import.meta.url), 'utf8')).join('\n');

/** Partida de mentira: apunta lo que hace el diálogo sin necesitar gráficos. */
function fake(quests = {}, flags = {}, inv = {}) {
  const noop = () => {}, any = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any()), apply: () => any(), set: () => true });
  const actors = new Map([...NPCS, ...FOES].map((d) => [d.id, { ...d, alive: true, dead: false, ko: false, gone: false, d: 1, pos: { x: 0, y: 0, z: 0 }, def: d, go: noop, place: noop, calm: noop, stock: {}, loot: {} }]));
  const g = {
    quests: { ...quests }, flags: { ...flags }, reput: { ciudad: 0, guardia: 0, iglesia: 0 }, bounty: 50, day: 1, hour: 12, siege: null,
    player: { inv: { ...inv }, oro: 500, equip: {}, perks: new Set(), points: 0, hp: 100, maxHp: 100, skills: {}, lvl: () => 5, xp: (k) => assert.ok(SKILLS[k], `habilidad ${k}`), has(id, n = 1) { assert.ok(ITEMS[id], `objeto ${id}`); return (this.inv[id] || 0) >= n; }, give(id, n = 1) { assert.ok(ITEMS[id], `objeto ${id}`); this.inv[id] = (this.inv[id] || 0) + n; }, take(id, n = 1) { if (!this.has(id, n)) return false; this.inv[id] -= n; return true; }, use: noop },
    stage(q, v) { assert.ok(QUESTS[q], `misión ${q}`); if (v !== undefined && v > (this.quests[q] || 0)) { assert.ok(QUESTS[q].st[v], `etapa ${q}:${v}`); this.quests[q] = v; } return this.quests[q] || 0; },
    npc: (id) => actors.get(id), pick: (l) => l[0], clues() { return ['pistaLacre', 'pistaLetra', 'pistaSello', 'pistaRumor'].filter((k) => this.flags[k]).length; }, clue(k) { this.flags[k] = 1; }, rep: noop, later: noop, ui: any(),
  };
  return new Proxy(g, { get: (t, k) => (k in t ? t[k] : noop) });
}

function walk(make, open, label) {
  const seen = new Set(); let nodes = 0;
  const go = (path, depth) => {
    const g = make(), step = (n) => { assert.ok(n && Array.isArray(n.l) && n.l.length, `${label}: nodo vacío en ${path.join('>')}`); for (const l of n.l) assert.equal(typeof l, 'string'); return n; };
    let n = step(open(g)), trail = '';
    for (const [i, fail] of path) { const o = n.o.filter((q) => !q.if || q.if())[i]; if (fail) n = step(o.no()); else { o.f?.(); if (o.end || o.trade) return; n = o.to ? step(o.to()) : null; if (!n) return; } }
    trail = n.l.join('|') + JSON.stringify([g.quests, g.flags]); if (seen.has(trail) || depth > 9) return; seen.add(trail); nodes++;
    const opts = n.o.filter((q) => !q.if || q.if()); assert.ok(opts.length, `${label}: sin salida en «${n.l.at(-1)}»`);
    opts.forEach((o, i) => { assert.ok(o.t, `${label}: opción sin texto`); if (o.k) { assert.ok(SKILLS[o.k[0]], o.k[0]); assert.equal(typeof o.no, 'function'); go([...path, [i, true]], depth + 1); } go([...path, [i, false]], depth + 1); });
  };
  go([], 0); return nodes;
}

const FASES = [];
{
  const orden = ['cenizas', 'pastor', 'niebla', 'judas', 'exodo', 'campanas'], hecho = {};
  for (const q of orden) { for (const v of Object.keys(QUESTS[q].st).map(Number)) if (v < 100) FASES.push({ ...hecho, [q]: v }); hecho[q] = 100; }
}
const FLAGS = [{}, { pistaLacre: 1, pistaLetra: 1, pistaSello: 1, pistaLibrea: 1, pistaCapas: 1, elvira: 'ciudad', elviraSalvada: 1, cartaCogida: 1 }];

test('todos los diálogos se pueden recorrer en cualquier etapa', () => {
  let n = 0; for (const f of FASES) for (const F of FLAGS) for (const inv of [{}, { carta: 1, concha: 1, balsamo: 3, hierro_sar: 1, hidromiel: 1, anillo: 1, espada_airas: 1 }]) for (const { id } of NPCS) n += walk(() => fake(f, F, inv), (g) => talk(g, id), `${id} ${JSON.stringify(f)}`);
  assert.ok(n > 1000, `solo ${n} nodos`);
});
test('Almanzor ofrece tres finales y cada uno tiene epílogo', () => {
  walk(() => fake({ campanas: 50 }), almanzorTalk, 'almanzor');
  const fin = ['silencio', 'duelo', 'cautivo', 'badajo'].map((final) => { const e = epilogo(fake({}, { final, guardiasVivos: 5, traidor: 'gonzalo' })); for (const l of e) assert.equal(typeof l, 'string'); return e[1]; }); assert.equal(new Set(fin).size, 4);
});
test('arcas y tiendas solo contienen objetos que existen', () => {
  for (const [k, c] of Object.entries(CHESTS)) for (const id in c) assert.ok(id === '_oro' || ITEMS[id], `${k}: ${id}`);
  for (const d of [...NPCS, ...FOES]) { for (const id in d.tienda || {}) assert.ok(ITEMS[id], `${d.id}: ${id}`); for (const id in d.botin || {}) assert.ok(ITEMS[id], `${d.id}: ${id}`); }
});
test('las etapas y objetos citados en el código existen', () => {
  for (const [, q, v] of src.matchAll(/stage\('(\w+)', (\d+)\)/g)) assert.ok(QUESTS[q]?.st[v], `${q}:${v}`);
  for (const [, id] of src.matchAll(/\.(?:give|take)\('(\w+)'/g)) assert.ok(ITEMS[id], id);
  for (const m of MARKERS) assert.ok(PLACES[m.id], m.id); assert.ok(Object.keys(SLOTS).length >= 9);
});
