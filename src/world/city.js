// Composición del mundo: coloca edificios, utillaje y puntos de interacción según layout.js.
import * as THREE from 'three';
import { P, inside } from './props.js';
import { house, basilica, hall, cityWall } from './buildings.js';
import { HOUSES, PLACES, ROADS, RIVERS, CITY_H } from './layout.js';
import { distPolyline } from '../core/util.js';

const PI = Math.PI;

export function buildCity(b, api) {
  const T = b.terrain, at = (id, rot, fn, dy = 0) => b.at(PLACES[id][0], T.heightAt(...PLACES[id]) + dy, PLACES[id][1], rot, fn);
  api.gates = {}; api.nav = [];
  cityWall(b, api);
  at('basilica', 0, () => basilica(b, api));

  at('palacio', 0, () => hall(b, 18, 10, 5, 'palacio', { name: 'Palacio episcopal', inside: (_, X, Z) => {
    P.table(b, 0, -2.2, 3.4, 1.1); P.bench(b, -0.9, -3.4, 1.2); P.bench(b, 0.9, -3.4, 1.2); P.candle(b, -1.2, 0.78, -2.2, { always: true, light: 0.5 }); P.candle(b, 1.1, 0.78, -2.3, { always: true });
    P.metalJug(b, 0.25, 0.78, -2.15, 0.9); P.bookshelf(b, -X + 0.36, -1.2, PI / 2); P.bookshelf(b, -X + 0.36, 0.75, PI / 2); P.bed(b, X - 0.8, -Z + 1.3, 0, 0x7c1f1a); P.chest(b, X - 0.4, 1.6, -PI / 2);
    b.mark('chest', 'arca_obispo', X - 0.4, 0.5, 1.6, { lock: 3, owner: 'iglesia', name: 'Arca del obispo' }); b.mark('libro', 'codice', -X + 0.4, 1.1, -0.2, { name: 'Códices del obispo' });
    P.banner(b, -3, 4.4, -Z + 0.05, 0, 0x7c1f1a, 1.1, 2.6); P.banner(b, 3, 4.4, -Z + 0.05, 0, 0x7c1f1a, 1.1, 2.6); P.hearth(b, -4.6, 0.4); P.brazier(b, 4.2, 2.4, { always: true });
  } }));
  at('antealtares', -PI / 2, () => hall(b, 14, 12, 4.4, 'antealtares', { name: 'Antealtares', inside: (_, X, Z) => {
    for (let i = 0; i < 4; i++) P.bed(b, -X + 0.8 + i * 1.9, -Z + 1.2, 0, 0x8a8070); P.table(b, X - 1.2, 0.5, 2.6, 0.9, PI / 2); P.bench(b, X - 2.1, 0.5, 2.4, PI / 2); P.bookshelf(b, X - 0.36, -3, -PI / 2); P.bookshelf(b, X - 0.36, 3.4, -PI / 2);
    P.brazier(b, -2.5, 1.5, { always: true }); P.barrel(b, -X + 0.5, Z - 0.6); P.barrel(b, -X + 1.2, Z - 0.6); P.ceramicPot(b, X - 1.2, 0.78, 1.1, 0.72); P.candle(b, X - 1.2, 0.78, 0.2, { always: true, light: 0.6 }); b.mark('bed', 'cama_antealtares', -X + 0.8, 0.5, -Z + 1.2, { name: 'Jergón de peregrinos' }); b.mark('alquimia', 'mesa_antealtares', X - 1.2, 0.9, 0.5, { name: 'Mesa de botica' });
  } }));
  at('pinario', 0, () => hall(b, 16, 10, 4.2, 'pinario', { name: 'San Martín Pinario', inside: (_, X, Z) => {
    for (const x of [-4, -1.3, 1.4]) { P.table(b, x, -2, 1.5, 0.8); P.stool(b, x, -1.2); P.candle(b, x + 0.4, 0.78, -2, { always: true, light: 0.4 }); } P.bookshelf(b, -X + 0.36, 0, PI / 2); P.bookshelf(b, -3.2, -Z + 0.36, 0); P.bookshelf(b, -0.4, -Z + 0.36, 0); P.bed(b, X - 0.8, -Z + 1.3, 0, 0x8a8070);
    b.mark('libro', 'scriptorium', -1.5, 1.1, -Z + 0.3, { name: 'Pergaminos del scriptorium' });
  } }));

  at('taberna', PI, () => {
    house(b, 12, 9, 'piedra', 'taberna', { empty: true, h: 3.2, tall: true, name: 'Taberna de Aldonza', roof: 'paja' });
    P.hearth(b, -3.8, -1.6); P.pot(b, -3.8, -1.6); P.table(b, 3.6, -2.4, 3.2, 0.7); for (let i = 0; i < 4; i++) P.barrel(b, 2.3 + i * 0.8, -3.6); P.shelf(b, 0.3, -3.8);
    P.chandelier(b, 0.4, 3.08, 0.6, 0.85, { always: true, light: 0.9 });
    P.ceramicPot(b, 2.5, 0.04, -2.0, 0.85); P.metalJug(b, 3.3, 0.78, -2.4, 0.9); P.metalJug(b, 4.1, 0.78, -2.35, 0.85);
    for (const [x, z] of [[-3.6, 1.8], [0.4, 0.6], [3.7, 1.8]]) { P.table(b, x, z, 1.8, 0.85); P.bench(b, x, z + 0.75, 1.6); P.bench(b, x, z - 0.75, 1.6); P.metalJug(b, x - 0.35, 0.78, z + 0.1, 0.82); P.candle(b, x + 0.3, 0.78, z, { light: x > 0 && x < 1 ? 0.7 : 0 }); }
    P.bed(b, -5.0, -3.0, 0, 0x6b3b32); b.mark('bed', 'cama_taberna', -5.0, 0.5, -3.0, { name: 'Cama alquilada' }); b.mark('dados', 'dados', 0.4, 0.9, 0.6, { name: 'Mesa de dados' });
    P.banner(b, -2.6, 2.75, 4.65, 0, 0x7a5a20, 0.7, 0.9); P.sign(b, 3.6, 3.1, 4.55, 0, 0x6f4320); P.torch(b, 2.6, 2.0, 4.5, 0, { night: true }); P.barrel(b, 5.2, 5.1); P.crateLarge(b, 4.2, 5.1, 0.15); P.bench(b, -4.4, 5.1, 1.8); P.woodpile(b, -5.6, 4.8, 0.2);
  });

  at('herreria', -PI / 2, () => { // abierta al oeste
    for (const x of [-4.4, 0, 4.4]) for (const z of [-3.2, 3.2]) { if (!x && z > 0) continue; b.box('viga', x, 0, z, 0.24, 3.0, 0.24, { solid: true }); }
    b.wall('mamposteria', 0, 0, -3.4, 9.2, 3.0, 0.5); b.wall('mamposteria', 4.5, 0, -1.2, 4, 2.6, 0.4, PI / 2); b.roof('losa', 3.0, 9.2, 7.0, 1.7, { th: 0.2, wall: 'madera' }); b.box('viga', 0, 2.85, 3.2, 9.2, 0.22, 0.22);
    b.box('mamposteria', -2.6, 0, -2.4, 2.2, 0.85, 1.5, { solid: true, grime: 0.3 }); b.box('ascua', -2.6, 0.84, -2.3, 1.2, 0.05, 0.8, { color: 0x886655 }); b.fire(-2.6, 0.9, -2.3, 0.8, { always: true, light: 1.3, smoke: true, smokeRate: 2.2 }); b.box('mamposteria', -2.6, 1.9, -2.7, 1.8, 3.4, 0.9);
    b.cyl('viga', -0.6, 0, -0.9, 0.32, 0.3, 0.55, 12); b.box('hierro', -0.6, 0.55, -0.9, 0.62, 0.2, 0.24, { color: 0x77716a }); b.cyl('hierro', -0.15, 0.66, -0.9, 0.09, 0.02, 0.36, 8, { rz: -PI / 2, color: 0x77716a }); b.solid(-0.6, 0, -0.9, 0.7, 0.8, 0.6); b.mark('yunque', 'yunque', -0.6, 0.8, -0.9, { name: 'Yunque' });
    P.barrel(b, 0.9, -2.7); P.rack(b, 3.0, -2.8, 0); P.table(b, 3.4, 0.6, 1.8, 0.8, PI / 2); b.cyl('sillar', 1.4, 0.72, 1.9, 0.36, 0.36, 0.13, 20, { rz: PI / 2 }); for (const s of [-1, 1]) b.box('viga', 1.4 + s * 0.16, 0, 1.9, 0.07, 0.8, 0.5); b.solid(1.4, 0, 1.9, 0.5, 1, 0.7); b.mark('afilar', 'muela', 1.4, 0.9, 1.9, { name: 'Muela de afilar' });
    P.trough(b, -4.2, 4.3, 0); P.woodpile(b, 4.2, 4.2, 0.1); P.sign(b, -4.4, 2.7, 3.25, 0, 0x4a4542);
  });

  at('cuartel', PI, () => {
    b.at(-4, 0, 9, PI, () => house(b, 11, 5.6, 'piedra', 'cuartel', { empty: true, tall: false, name: 'Cuerpo de guardia' }));
    b.at(-4, 0, 9, PI, () => { for (const x of [-4.4, -2.4, 3.6]) P.bed(b, x, -1.2, 0, 0x51596b); P.chest(b, 1.2, -2.0, 0); b.mark('chest', 'arca_cuartel', 1.2, 0.5, -2.0, { lock: 2, owner: 'guardia', name: 'Arca de la guardia' }); b.mark('bed', 'cama_cuartel', -4.4, 0.5, -1.2, { name: 'Camastro de la guardia' }); P.hearth(b, -0.6, -0.6); });
    P.rack(b, -9.4, 1, PI / 2); P.rack(b, 5.5, 4.8, PI); for (const x of [-7, -5.2]) P.dummy(b, x, -5.2); P.target(b, 9.4, -3.4, -PI / 2); P.target(b, 9.4, -0.8, -PI / 2); b.mark('diana', 'dianas', 9.0, 1.2, -2.1, { name: 'Dianas' });
    P.brazier(b, 0.5, 5.6); P.hay(b, 8.6, 4.6, 0.9); P.barrel(b, 3.2, 5.0); P.crateLarge(b, 4.4, 5.1, 0.3); P.fence(b, -10.5, -7, -2.2, -7); P.fence(b, 2, -7, 10.5, -7); P.fence(b, 10.5, -7, 10.5, 6);
  });

  at('vimara', PI / 2, () => {
    house(b, 11, 8, 'piedra', 'vimara', { tall: true, locked: 2, name: 'Casa de Vímara', owner: 'vimara', roof: 'losa', chestLock: 2 });
    P.banner(b, 3.4, 4.9, 4.3, 0, 0x24506a, 0.8, 1.7); P.sign(b, -3.5, 2.8, 4.1, 0, 0x24506a); P.crateLarge(b, 4.5, 4.7, 0.2); P.crate(b, 3.5, 4.8, 0.6, -0.3); P.barrel(b, -4.8, 4.6); P.ceramicPot(b, -4.1, 0.04, 4.65, 0.9); P.sack(b, -3.5, 4.7);
  });
  at('gonzalo', PI, () => { house(b, 10, 8, 'piedra', 'gonzalo', { tall: true, locked: 1, name: 'Casa del mayordomo Gonzalo', owner: 'gonzalo', roof: 'losa', chestLock: 2 }); P.banner(b, -3.2, 4.9, 4.3, 0, 0x4c5a22, 0.8, 1.7); });

  HOUSES.forEach(([x, z, r, w, d, st], i) => b.at(x, T.heightAt(x, z) - (st === 'palloza' ? 0.05 : 0), z, r, () => {
    house(b, w, d, st, `casa${i}`, { locked: i % 3 === 0 ? 1 + (i % 2) : 0 });
    if (st !== 'palloza') {
      if (i % 3 === 0) { P.barrel(b, w / 2 - 0.5, d / 2 + 0.55); P.woodpile(b, -w / 2 + 0.8, d / 2 + 0.55, 0.1); }
      if (i % 3 === 1) { P.crateLarge(b, -w / 2 + 0.7, d / 2 + 0.62, 0.15); P.sack(b, -w / 2 + 1.5, d / 2 + 0.5); }
      if (i % 4 === 2) { P.bench(b, w / 2 - 1.0, d / 2 + 0.4, 1.3); P.ceramicPot(b, w / 2 - 0.25, 0.03, d / 2 + 0.45, 0.82); }
      if (i % 5 === 0) P.banner(b, 0, 3.1, d / 2 + 0.22, 0, [0x7c1f1a, 0x3b5870, 0x9b7a30, 0x48643a][i % 4], 0.62, 1.15);
      if (st === 'piedra' && i % 6 === 1) P.ladder(b, w / 2 + 0.48, 0.4, PI / 2, 1.15);
    }
  }));

  // Gran Mercado medieval de Compostela: 10 puestos, banderines, carros, abrevadero y faroles
  const flat = (x, z, rot, fn) => b.at(x, CITY_H, z, rot, fn);
  flat(1, 26, 0, () => {
    P.well(b, 0, 0);
    // Anillo principal de puestos en torno al pozo
    P.stall(b, -7.8, 5.6, PI * 0.74, 0xa8432f);   // telas y especias
    P.stall(b, 7.6, -5.6, -PI * 0.22, 0xb99440);  // pan y quesos
    P.stall(b, -7.8, -5.0, PI * 0.28, 0x5a6f4a);  // hierbas y frutas
    P.stall(b, 8.2, 5.2, -PI * 0.74, 0x3f5f78);   // conchas y recuerdos del Camino
    P.stall(b, -1.6, -9.8, 0.08, 0x8b3a4a);       // vinos del Ribeiro
    P.stall(b, 3.4, -9.6, -0.12, 0xc07c38);       // alfarería de barro
    P.stall(b, -10.8, 0.2, PI * 0.5, 0x4c6854);   // pescado seco y salazón
    P.stall(b, 10.6, -0.2, -PI * 0.5, 0x7c5a38);  // curtidos y correas
    P.stall(b, -3.2, 10.6, PI * 0.96, 0x9c5a2c);  // miel y cera
    P.stall(b, 3.8, 10.8, -PI * 0.94, 0x525a7a);  // lienzos de lino
    // Guirnaldas aéreas de banderines cruzando la plaza
    P.pennantLine(b, -8.5, 4.6, -6.5, 8.5, 4.6, 6.2);
    P.pennantLine(b, -8.5, 4.6, 6.5, 8.5, 4.6, -6.2);
    P.pennantLine(b, -10.8, 4.3, 0, 10.6, 4.3, 0);
    // Carros, faroles, abrevadero y pilas de mercancía fotogramétrica
    P.wagon(b, 4.2, 6.8, 1.25, 0xded2b8);
    P.cart(b, -5.6, 9.6, 2.35);
    P.trough(b, -2.8, 2.6, 0.4);
    for (const [lx, lz, lr] of [[-5.2, -3.4, 0.6], [5.4, -3.2, -2.4], [-5.0, 4.0, 0.9], [5.5, 3.6, -2.1]]) P.lanternPost(b, lx, lz, lr);
    P.crateLarge(b, -4.4, 7.6, 0.4); P.crate(b, -4.2, 7.5, 0.5, 0.1, 0.52); P.sack(b, -3.6, 8.0);
    P.ceramicPot(b, 2.5, 0.03, -8.4, 0.95); P.ceramicPot(b, 3.2, 0.03, -8.2, 0.82); P.metalJug(b, -1.2, 0.85, -9.2, 0.95);
    P.barrel(b, 6.2, 2.2); P.barrel(b, 6.8, 2.6); P.sack(b, 6.1, 3.1); P.bench(b, 2.6, -2.4, 1.7, -0.4);
  });
  // Plaza ante la Basílica con cruceiro gallego labrado, picota medieval, bancos de peregrinos y faroles
  flat(-32, -8, 0, () => {
    P.marketCross(b, 0, 0);
    P.pillory(b, -9.5, 5.5, 0.35);
    P.bench(b, -6, 8, 2.2, 0.5); P.bench(b, -6.5, -7.5, 2.2, -0.45);
    P.brazier(b, 11, 6, { always: true }); P.brazier(b, 11, -9, { always: true });
    P.lanternPost(b, -8, 2, 0); P.lanternPost(b, -8, -4, 0);
    P.pennantLine(b, -10, 4.5, -8, 10, 4.5, -8, [0x5c1412, 0x9c7b34, 0x2c2a2a]);
    P.pennantLine(b, -10, 4.5, 8, 10, 4.5, 8, [0x5c1412, 0x9c7b34, 0x2c2a2a]);
  });
  for (let i = 0; i < 14; i++) flat(24 + (i % 5) * 1.6, -27 + Math.floor(i / 5) * 2.8, 0.05 * ((i % 3) - 1), () => P.grave(b, 0, 0, 0));
  flat(-19, 46, 0, () => P.hay(b, 0, 0, 1.4)); flat(52, 44, 0, () => P.hay(b, 0, 0, 1.2)); flat(74, -8, 0, () => P.wagon(b, 0, 0, 0.3)); flat(16, 62, 0, () => { P.barrel(b, 0, 0); P.barrel(b, 0.8, 0.2); P.crate(b, 0.3, 1.0, 0.7, 0.3); });
  flat(-9, 76, 0, () => { P.brazier(b, 0, 0, { always: true }); P.lanternPost(b, 5, -2, -1.5); P.hangingCage(b, -4.5, 1.2, 0.4); }); flat(-14, -29, 0, () => P.cart(b, 0, 0, 1.6));
  // Faroles, braseros y postes de justicia en rúas y caminos
  for (const [x, z] of [[-44, -26], [18, -44], [-36, 14], [30, 10], [60, -2]]) flat(x, z, x, () => P.brazier(b, 0, 0, { night: true }));
  for (const [x, z, r] of [[-4, 52, 0], [4, 68, PI], [22, 22, -PI / 2], [-18, 22, PI / 2], [44, 0, PI], [-52, 2, 0]]) flat(x, z, r, () => P.lanternPost(b, 0, 0, 0));
  b.at(12, T.heightAt(12, 108), 108, -0.5, () => P.hangingCage(b, 0, 0, 0));

  buildOutside(b, api, at);
}

function buildOutside(b, api, at) {
  const T = b.terrain, g = (x, z, rot, fn) => b.at(x, T.heightAt(x, z), z, rot, fn);
  // aldea de Sar y molino
  at('aldea', 0, () => { P.well(b, -6, 6); P.hay(b, 4, -2, 1.5); P.hay(b, 7.6, 0.6, 1.2); P.fence(b, 10, 8, 22, 8); P.fence(b, 22, 8, 22, -4); P.fence(b, 10, 8, 10, 0); P.cart(b, -14, 12, 2.2); });
  at('molino', -PI / 2 + PI, () => {
    b.box('laja', 0, -3, 0, 7, 3.02, 6.4); house(b, 7, 6.4, 'piedra', 'molino', { tall: false, roof: 'losa', name: 'Molino de Sar', locked: 0 });
    const w = new THREE.Group(); const p = b.world(0.4, 0.3, -4.1); w.position.copy(p); w.rotation.y = b.rot; const B2 = new b.constructor(b.phys, T);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; B2.box('madera', Math.cos(a) * 1.75, Math.sin(a) * 1.75 - 0.25, 0, 0.1, 0.5, 0.9, { rz: a + PI / 2 }); B2.box('viga', Math.cos(a) * 0.9, Math.sin(a) * 0.9 - 0.9, 0.35, 0.09, 1.8, 0.07, { rz: a + PI / 2 }); }
    for (const z of [-0.42, 0.42]) B2.cyl('viga', 0, 0, z, 1.72, 1.72, 0.08, 24, { rx: PI / 2, open: true }); B2.cyl('viga', 0, 0, 0.6, 0.12, 0.12, 2.2, 8, { rx: PI / 2 });
    B2.flush(w); b.dynamic.push(w); api.wheel = w;
  });
  // A Mámoa: túmulo con dolmen
  at('mamoa', 0.5, () => {
    for (let i = 0; i < 7; i++) { const a = 0.75 + (i / 6) * (6.28 - 1.5); b.box('roca', Math.sin(a) * 1.7, -0.6, Math.cos(a) * 1.7, 1.15, 2.6 + (i % 3) * 0.12, 0.38, { ry: a, rx: -0.1, solid: true }); }
    b.box('roca', 0, 1.98, 0.1, 4.3, 0.5, 3.9, { rz: 0.05, rx: -0.04, ry: 0.2, solid: true, col: { noNav: true } }); for (const s of [1, -1]) for (let k = 0; k < 2; k++) b.box('roca', s * 1.0, -0.7, 2.7 + k * 1.2, 0.35, 1.8 - k * 0.4, 1.0, { rz: -s * 0.12, solid: true });
    P.mossBoulder(b, -3.4, 2.6, 0.85, 0.6); P.mossBoulder(b, 3.6, -1.8, 0.75, 2.1); P.fallenLog(b, -4.5, -3.6, 0.8, 0.9);
    b.box('roca', 0, 0, -0.6, 1.4, 0.35, 0.8); b.mark('mamoa', 'ofrenda', 0, 0.5, -0.6, { name: 'Losa de la moura' }); b.interiors.push(inside(b, 0, 0, 1.6, 1.8, 2));
  });
  // choza de la meiga
  at('meiga', 0.6, () => {
    house(b, 7, 7, 'palloza', 'meiga', { owner: 'xoana', empty: true }); P.hearth(b, 0, -0.4); P.pot(b, 0, -0.4); P.bed(b, -2.3, -0.8, 0.1, 0x5d6b4a); P.shelf(b, 1.2, -3.0, -0.35); P.table(b, 2.3, 0.4, 1.5, 0.7, PI / 2 + 0.2);
    P.ceramicPot(b, 1.6, 0.03, 1.4, 0.88); P.ceramicPot(b, -1.8, 0.03, 1.8, 0.75);
    b.mark('alquimia', 'mesa_meiga', 2.3, 0.95, 0.4, { name: 'Mesa de hierbas' }); for (let i = 0; i < 7; i++) b.cyl('paja', -1.5 + i * 0.5, 1.55, 1.8 - Math.abs(i - 3) * 0.25, 0.02, 0.09, 0.32, 6, { color: i % 2 ? 0x8aa04a : 0xb08a9a });
    P.fence(b, -6, 6.5, -1.5, 7.5); P.barrel(b, 3.3, 5.0); P.mossBoulder(b, -4.6, 5.2, 0.7, 0.9); P.fallenLog(b, 5.2, 3.8, 1.4, 0.85);
  });
  // guarida de bandidos
  at('bandidos', 0, () => {
    P.hearth(b, 0, 0); P.tent(b, -6, -4, 0.8, 2.0, 0x8f7a56, 0x4a3a28); P.tent(b, 5.5, -5, -0.7, 2.0, 0x7d6b4c, 0x4a3a28); P.tent(b, 6.5, 4, -1.9, 1.9, 0x87734f, 0x4a3a28);
    P.chest(b, 5.9, -5.6, -0.7); b.mark('chest', 'arca_bandidos', 5.9, 0.5, -5.6, { lock: 1, name: 'Botín de los bandidos' }); P.bench(b, -1.8, 0.4, 1.4, 1.4); P.bench(b, 0.5, -1.9, 1.4, 0.2); P.crateLarge(b, -4, 3.2, 0.3); P.barrel(b, -4.9, 3); P.rack(b, 1.5, -7, 0); P.cart(b, -8, 4, 0.5);
  });
  // campamento de la vanguardia cordobesa
  at('moros', 0, () => {
    const gy = (x, z) => { const p = b.world(x, 0, z); return T.heightAt(p.x, p.z) - b.world(0, 0, 0).y; }, put = (x, z, fn) => b.at(x, gy(x, z), z, 0, fn);
    put(0, -8, () => { P.tent(b, 0, 0, 0, 3.6, 0xe6dcc2, 0x2f6a45); P.table(b, 0, -0.9, 1.7, 0.9); P.candle(b, 0.5, 0.78, -0.9, { always: true }); P.chest(b, -1.9, -0.8, 1.2); b.mark('documento', 'carta_traidor', 0, 0.85, -0.9, { name: 'Carta lacrada' }); b.mark('chest', 'arca_caid', -1.9, 0.5, -0.8, { lock: 2, name: 'Arca del caíd' }); });
    [[-13, -4, 1.1], [-14, 5, 1.6], [-8, 12, 2.7], [1, 14, 3.1], [11, 11, -2.4], [14, 2, -1.6], [11.5, -7, -0.9]].forEach(([x, z, r], i) => put(x, z, () => P.tent(b, 0, 0, r, 2.3, i % 2 ? 0xd9ccb0 : 0xe4d9c0, [0x2f6a45, 0x8a2f22, 0x2a4a6a][i % 3])));
    for (const [x, z] of [[-5, 1], [5, 3], [0, 7]]) put(x, z, () => { P.hearth(b, 0, 0); P.pot(b, 0, 0); });
    for (const x of [-4.4, 4.4]) put(x, -6, () => { b.cyl('viga', 0, 0, 0, 0.06, 0.04, 5.6, 6); P.banner(b, 0.6, 5.4, 0, 0, 0x2f6a45, 1.1, 2.4); b.ball('oro', 0, 5.7, 0, 0.1); P.brazier(b, 0, 1, { night: true }); });
    put(-8, 5, () => P.rack(b, 0, 0, 1.2)); put(8, -2, () => { P.crate(b, 0, 0, 0.8); P.crate(b, 0.9, 0.2, 0.7, 0.4); P.sack(b, 0.2, 1); P.sack(b, 0.8, 1.1); }); put(-3, 15, () => P.cart(b, 0, 0, 0.7));
    for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283; if ((a > 0.35 && a < 0.75) || (a > 3.0 && a < 3.4)) continue; const x = Math.sin(a) * 22, z = Math.cos(a) * 22; put(x, z, () => { for (let k = 0; k < 5; k++) b.cyl('viga', Math.cos(a) * (k - 2) * 0.8, -0.3, -Math.sin(a) * (k - 2) * 0.8, 0.09, 0.02, 2.1, 5, { ry: a }); b.solid(0, 0, 0, 4.4, 1.7, 0.25, a); }); }
  });
  // granja quemada
  at('granja', 0.4, () => {
    for (const [x, z, l, r] of [[0, 3.4, 3, 0], [-4.4, 0, 6, PI / 2], [0, -3.4, 8, 0], [4.4, -1.5, 3.4, PI / 2]]) { b.wall('mamposteria', x, 0, z, l, 1.7 + b.rng(), 0.5, r, [], { color: 0x6a625a }); }
    for (let i = 0; i < 7; i++) b.box('viga', -3 + i, 0.35 + b.rng() * 0.5, b.rng() * 3 - 1.5, 0.18, 0.18, 4.5, { rx: b.rng() * 0.9 - 0.4, ry: b.rng() * 2, color: 0x2a2320 });
    b.fire(-1.5, 0.2, 0.6, 1.1, { smoke: true }); b.fire(2, 0.2, -1.4, 0.7, { smoke: true }); b.ball('ascua', -1.5, 0.05, 0.6, 0.7, 0.08, 0.6, { color: 0x885544 }); P.cart(b, 7, 4, 0.9); P.hay(b, -8, 5, 1.2);
  });
  // Castro de Lupario: poblado fortificado castrexo en la cima noroeste
  at('castro', 0.25, () => {
    const gy = (x, z) => { const p = b.world(x, 0, z); return T.heightAt(p.x, p.z) - b.world(0, 0, 0).y; };
    const put = (x, z, fn) => b.at(x, gy(x, z), z, 0, fn);
    // Muralla defensiva circular de mampostería en seco (abierta al sur)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.283;
      if (a > 2.85 && a < 3.45) continue;
      const x = Math.sin(a) * 16.5, z = Math.cos(a) * 16.5;
      put(x, z, () => b.box('mamposteria', 0, -0.35, 0, 4.4, 2.25 + (i % 3) * 0.25, 1.15, { ry: a, solid: true, grime: 0.55, color: 0x6b7064 }));
    }
    // Dos menhires flanqueando la puerta castrexa
    put(-2.8, 16.2, () => P.menhir(b, 0, 0, 2.7, 0.2));
    put(2.8, 16.2, () => P.menhir(b, 0, 0, 2.5, -0.3));
    // Cabañas circulares castrexas en ruinas + lareira central + estela con trisquel
    put(-6.8, -3.4, () => P.castroHut(b, 0, 0, 2.8, 0.7));
    put(6.4, -4.6, () => P.castroHut(b, 0, 0, 2.6, -1.1));
    put(-5.4, 6.2, () => P.castroHut(b, 0, 0, 2.4, 2.2));
    put(0, -1.2, () => {
      P.trisquelStele(b, 0, 0, 0);
      b.mark('castro', 'pedra_castro', 0, 1.25, 0.35, { name: 'Estela del Castro Lupario' });
    });
    put(0.2, 2.4, () => P.hearth(b, 0, 0));
    put(6.4, -4.6, () => { P.chest(b, 0.6, 0.4, -0.8); b.mark('chest', 'arca_castro', 0.6, 0.5, 0.4, { lock: 1, name: 'Arca de bronce del castro' }); });
    put(-10.5, 2.5, () => P.mossBoulder(b, 0, 0, 0.95, 0.8));
    put(9.8, 4.8, () => P.mossBoulder(b, 0, 0, 0.85, 2.4));
    put(3.2, -10.4, () => P.fallenLog(b, 0, 0, 0.6, 1.0));
  });
  // Pena da Serpe: afloramiento granítico con petroglifos de laberinto y serpiente
  at('petroglifos', -0.45, () => {
    const gy = (x, z) => { const p = b.world(x, 0, z); return T.heightAt(p.x, p.z) - b.world(0, 0, 0).y; };
    P.petroglyphSlab(b, 0, 0, 0);
    b.mark('petroglifo', 'pedra_serpe', 0, 0.9, 0.2, { name: 'Petroglifo da Serpe' });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283 + 0.4, r = 6.2 + (i % 2) * 1.4;
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      b.at(x, gy(x, z), z, a, () => P.menhir(b, 0, 0, 1.7 + (i % 3) * 0.45, i));
    }
    b.at(-5.2, gy(-5.2, -4.1), -4.1, 0, () => P.mossBoulder(b, 0, 0, 0.9, 1.2));
    b.at(5.8, gy(5.8, 3.6), 3.6, 0, () => P.fallenLog(b, 0, 0, 2.1, 0.95));
  });
  // Ara de Berobreo: crómlech celta y fuente sagrada en el bosque del suroeste
  at('santuario', 0.35, () => {
    const gy = (x, z) => { const p = b.world(x, 0, z); return T.heightAt(p.x, p.z) - b.world(0, 0, 0).y; };
    P.celticAltar(b, 0, 0, 0);
    b.mark('berobreo', 'ara_berobreo', 0, 1.2, 0.95, { name: 'Ara de Berobreo' });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283, r = 7.4;
      if (i === 4) continue; // entrada desde el sendero
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      b.at(x, gy(x, z), z, a, () => P.menhir(b, 0, 0, 2.35 + (i % 3) * 0.45, a * 0.5));
    }
    b.at(-4.8, gy(-4.8, -5.2), -5.2, 0, () => P.mossBoulder(b, 0, 0, 0.85, 0.4));
    b.at(4.9, gy(4.9, -4.6), -4.6, 0, () => P.mossBoulder(b, 0, 0, 0.8, 2.8));
    b.at(-6.2, gy(-6.2, 4.4), 4.4, 0, () => P.fallenLog(b, 0, 0, 0.9, 1.0));
  });
  // carro volcado junto al inicio, cruces de camino
  g(-37, 262, 2.2, () => { P.cart(b, 0, 0, 0); P.sack(b, 1.6, 0.3); P.crate(b, 1.7, -1.2, 0.6, 0.5); P.barrel(b, -1.6, 1.2); }); g(-4, 122, 0.3, () => P.cross(b, 0, 0, 3)); g(118, -18, 1.2, () => P.cross(b, 0, 0, 3)); g(-31, 196, -0.4, () => P.cross(b, 0, 0, 2.4));
  bridge(b, api, ROADS.camino, RIVERS[0], true); bridge(b, api, ROADS.meiga, RIVERS[1], false); bridge(b, api, ROADS.santuario, RIVERS[1], false);
}

/** Puente en el cruce de un camino con un río. */
function bridge(b, api, road, river, stone) {
  let best = 1e9, p = null; for (let i = 0; i < road.length - 1; i++) for (let k = 0; k < 10; k++) { const x = road[i][0] + ((road[i + 1][0] - road[i][0]) * k) / 10, z = road[i][1] + ((road[i + 1][1] - road[i][1]) * k) / 10, d = distPolyline(river, x, z).d; if (d < best) { best = d; p = [x, z, road[i + 1][0] - road[i][0], road[i + 1][1] - road[i][1]]; } }
  const L = 19, l = Math.hypot(p[2], p[3]), ux = p[2] / l, uz = p[3] / l, T = b.terrain, W = stone ? 3.6 : 2.4, n = 24;
  const ya = T.heightAt(p[0] - ux * L, p[1] - uz * L) + 0.05, yb = T.heightAt(p[0] + ux * L, p[1] + uz * L) + 0.05, Y = (t) => ya + (yb - ya) * t + Math.sin(t * PI) * 0.9;
  b.at(p[0], 0, p[1], Math.atan2(-uz, ux), () => {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = -L + t * 2 * L, y = Y(t), w = (2 * L) / n, rz = Math.atan2(Y(t + 0.5 / n) - Y(t - 0.5 / n), w);
      b.box(stone ? 'empedrado' : 'madera', x, y - 0.3, 0, w + 0.05, 0.3, W, { rz, flip: !stone }); b.solid(x, y - 0.5, 0, w, 0.5, W, 0, { deck: true });
      for (const s of [1, -1]) { if (stone) b.box('mamposteria', x, y - 0.5, s * (W / 2), w + 0.05, 1.25, 0.35, { rz }); else { b.box('viga', x, y + 0.8, s * (W / 2), w + 0.05, 0.09, 0.08, { rz }); if (i % 3 === 0) b.box('viga', x, y - 0.2, s * (W / 2), 0.1, 1.1, 0.1); } b.solid(x, y - 0.5, s * (W / 2), w, 1.4, 0.3); }
      if (i % 6 === 3) b.box(stone ? 'mamposteria' : 'viga', x, -1.5, 0, stone ? 1.6 : 0.3, y + 1.3, W * 0.95);
    }
    const a = b.world(-L, 0, 0), c = b.world(L, 0, 0); api.nav.push({ x0: a.x, z0: a.z, x1: c.x, z1: c.z, w: W - 1.2 });
  });
}
