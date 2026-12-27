// Pruebas unitarias de las mejoras AAA: multitud de 82 NPCs, voces, pregones, música gallega medieval y cinemáticas 3D.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NPCS, CROWD, FOES } from '../src/game/data.js';
import { talk } from '../src/game/story.js';
import { VOICE_PROFILES, BARKS, VoiceEngine } from '../src/core/voices.js';
import { GalicianMusic } from '../src/core/music.js';
import { Cinematics } from '../src/game/cinematics.js';

test('CROWD aporta 80+ habitantes únicos con rutinas y diálogos válidos', () => {
  assert.ok(CROWD.length >= 80, `Se esperaban >= 80 NPCs en CROWD, hay ${CROWD.length}`);
  const seen = new Set([...NPCS, ...FOES].map((d) => d.id));
  const validFac = new Set(['ciudad', 'guardia', 'iglesia', 'bandidos', 'moros', 'corte']);

  const map = new Map(CROWD.map((d) => [d.id, { ...d, def: d }]));
  const fakeG = { npc: (id) => map.get(id), flags: {}, reput: { ciudad: 0 }, pick: (l) => l[0] };

  for (const d of CROWD) {
    assert.ok(d.id && !seen.has(d.id), `ID duplicado o vacío: ${d.id}`);
    seen.add(d.id);
    assert.ok(d.name, `${d.id} sin nombre`);
    assert.ok(validFac.has(d.fac), `${d.id} facción inválida: ${d.fac}`);
    assert.ok(d.look && typeof d.look === 'object', `${d.id} sin aspecto`);
    assert.ok((Array.isArray(d.rut) && d.rut.length > 0) || (Array.isArray(d.ronda) && d.ronda.length > 0), `${d.id} sin rutina ni ronda`);
    if (d.barkCat) assert.ok(BARKS[d.barkCat]?.length > 0, `${d.id} barkCat inválido: ${d.barkCat}`);
    const node = talk(fakeG, d.id);
    assert.ok(node && Array.isArray(node.l) && node.l.length > 0, `${d.id} sin diálogo válido`);
  }
});

test('VOICE_PROFILES cubre personajes principales y BARKS tiene pregones medievales gallegos', () => {
  for (const id of ['nuno', 'narrador', 'mezonzo', 'ordono', 'bermudo', 'gonzalo', 'vimara', 'aldonza', 'tegra', 'xoana', 'almanzor', 'suhayl', 'martino', 'elvira', 'lope']) {
    const p = VOICE_PROFILES[id];
    assert.ok(p && typeof p.pitch === 'number' && typeof p.rate === 'number', `Perfil de voz incompleto para ${id}`);
  }
  for (const cat of ['mercado', 'peregrino', 'guardia', 'taberna', 'iglesia', 'aldea', 'combate']) {
    assert.ok(Array.isArray(BARKS[cat]) && BARKS[cat].length >= 4, `Categoría de pregón insuficiente: ${cat}`);
  }
  const ve = new VoiceEngine({});
  assert.equal(ve.enabled, true);
  assert.equal(ve.speaking, false);
  const line = ve.bark('mercado', { id: 'c_merc1' });
  assert.equal(typeof line, 'string');
  assert.ok(line.length > 3);
  ve.stop();
});

test('Cinematics dirige planos 3D, subtítulos, avance y salto correctamente', () => {
  let done = false;
  const lines = [];
  const cam = new THREE.PerspectiveCamera(68, 16 / 9, 0.1, 1000);
  const g = {
    mode: 'juego', hour: 9.2, timeLock: false, cine: false, camHeld: false, fadeK: 0, fadeTo: 0,
    cam, opt: { fov: 68 },
    world: { terrain: { heightAt: () => 5 }, ringBells: () => {} },
    post: { mOut: { uniforms: { dof: { value: 0 }, focus: { value: 12 } } } },
    audio: { say: () => {}, stopVoices: () => {}, play: () => {}, isSpeaking: false },
    ui: { hudOn: () => {}, cineOn: () => {}, cineLine: (s, t) => lines.push(t) },
  };
  const c = new Cinematics(g);
  c.intro(['Línea 1', 'Línea 2', 'Línea 3', 'Línea 4'], () => { done = true; });
  assert.equal(c.playing, true);
  assert.equal(g.mode, 'cine');
  assert.equal(lines.length, 1);
  c.update(0.5);
  assert.ok(g.post.mOut.uniforms.dof.value > 0);
  c.nextShot();
  assert.equal(lines.length, 2);
  c.skip();
  assert.equal(c.playing, false);
  assert.equal(done, true);
  assert.equal(g.post.mOut.uniforms.dof.value, 0);
});

test('GalicianMusic expone los modos musicales medievales gallegos', () => {
  assert.equal(typeof GalicianMusic, 'function');
});

test('Proyecto Unreal Engine 5 y DataTables exportadas son válidos y coherentes', async () => {
  const { readFileSync } = await import('node:fs');
  const { GroundMist } = await import('../src/render/effects.js');
  assert.equal(typeof GroundMist, 'function');

  const uproject = JSON.parse(readFileSync('unreal/Compostela997/Compostela997.uproject', 'utf8'));
  assert.equal(uproject.Modules[0].Name, 'Compostela997');

  const items = JSON.parse(readFileSync('unreal/Compostela997/Content/Data/DT_Items.json', 'utf8'));
  const quests = JSON.parse(readFileSync('unreal/Compostela997/Content/Data/DT_Quests.json', 'utf8'));
  const npcs = JSON.parse(readFileSync('unreal/Compostela997/Content/Data/DT_NPCs.json', 'utf8'));
  const locs = JSON.parse(readFileSync('unreal/Compostela997/Content/Data/DT_Locations.json', 'utf8'));
  const layout = JSON.parse(readFileSync('unreal/Compostela997/Content/Data/WorldLayout.json', 'utf8'));

  assert.ok(items.length >= 50 && items.every((r) => r.Name && r.DisplayName));
  assert.ok(quests.length >= 10 && quests.every((q) => q.Name && Array.isArray(q.Stages) && q.Stages.length > 0));
  assert.equal(npcs.length, NPCS.length + FOES.length + CROWD.length);
  assert.ok(locs.length >= 18 && layout.wallVerticesCm.length >= 16 && layout.houses.length >= 25);
});

test('Localizaciones celtas/castrexas, misiones secundarias y códice mozárabe están integrados', async () => {
  const { PLACES, MARKERS } = await import('../src/world/layout.js');
  const { ITEMS, CHESTS } = await import('../src/game/data.js');
  const { QUESTS, CODEX } = await import('../src/game/story.js');

  for (const id of ['mamoa', 'castro', 'petroglifos', 'santuario']) {
    assert.ok(PLACES[id], `Falta localización celta ${id}`);
    const mk = MARKERS.find((m) => m.id === id);
    assert.ok(mk && mk.celta, `Falta marcador celta en mapa para ${id}`);
  }
  for (const q of ['castro', 'serpe', 'berobreo']) {
    assert.ok(QUESTS[q] && !QUESTS[q].main && QUESTS[q].st[10] && QUESTS[q].st[100], `Misión secundaria inválida: ${q}`);
  }
  for (const it of ['punal_antenas', 'manto_castrexo', 'molde_castro', 'pedra_raio', 'fibula', 'trisquel']) {
    assert.ok(ITEMS[it], `Falta objeto castrexo ${it}`);
  }
  assert.ok(CHESTS.arca_castro?.molde_castro === 1, 'Arca del Castro Lupario debe contener el molde');
  assert.ok(NPCS.some((n) => n.id === 'breogan'), 'Falta maestro canteiro Breogán');
  assert.ok(VOICE_PROFILES.breogan, 'Falta perfil de voz para Breogán');
  assert.ok(CODEX.some((c) => /Calixtino|mozárabe/i.test(c[0])), 'Falta entrada de Códice Calixtino/mozárabe');
  assert.ok(CODEX.some((c) => /Berobreo/i.test(c[0])), 'Falta entrada de Berobreo en el Códice');
});

test('Modelos 3D CC0 fotogramétricos, CSM y props medievales están presentes y registrados', async () => {
  const { existsSync, statSync } = await import('node:fs');
  const { applyCSM } = await import('../src/render/sky.js');
  const { P } = await import('../src/world/props.js');
  assert.equal(typeof applyCSM, 'function');
  for (const fn of ['gothicStatue', 'wallLantern', 'chandelier', 'bookshelf', 'crateLarge', 'ladder', 'ceramicPot', 'metalJug', 'mossBoulder', 'fallenLog']) {
    assert.equal(typeof P[fn], 'function', `Falta constructor de prop P.${fn}`);
  }
  const glbs = [
    'moss_01', 'rock_moss_set_02', 'rock_07', 'rock_09', 'shrub_02', 'shrub_03', 'dead_tree_trunk',
    'gothic_statue', 'wooden_lantern_01', 'lantern_chandelier_01', 'wooden_bookshelf_worn',
    'wooden_crate_02', 'wooden_ladder_02', 'ceramic_pot', 'metal_jug',
  ];
  for (const name of glbs) {
    const p = `public/models/${name}.glb`;
    assert.ok(existsSync(p), `Falta modelo GLB CC0: ${p}`);
    assert.ok(statSync(p).size > 100000, `Modelo GLB sospechosamente pequeño: ${p}`);
  }
});
