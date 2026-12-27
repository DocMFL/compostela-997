// Exporta los datos reales de Compostela 997 (web) a JSON compatibles con DataTables de Unreal Engine 5
// y al plano 3D que consume Content/Python/setup_compostela_level.py.
// Escala: Web usa metros (X=este, Z=sur, Y=arriba); Unreal usa centímetros (X=este, Y=sur, Z=arriba).

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITEMS, NPCS, CROWD, FOES, ROT, SKILLS, PERKS } from '../src/game/data.js';
import { QUESTS, CODEX, PROLOGO } from '../src/game/story.js';
import { PLACES, WALL, GATES, HOUSES, MARKERS, SQUARES, ROADS, STREETS, RIVERS, CITY_H, WATER_Y, WORLD } from '../src/world/layout.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(__dirname, '..', 'unreal', 'Compostela997', 'Content', 'Data');
mkdirSync(OUT_DIR, { recursive: true });

const CM = 100; // 1 metro web = 100 cm Unreal
const toUEPos = (x, z, y = CITY_H) => ({
  X: Math.round(x * CM),
  Y: Math.round(z * CM),
  Z: Math.round(y * CM),
});

// 1. DT_Items.json (compatible con FCompostelaItemRow en UE5)
const itemsTable = Object.entries(ITEMS).map(([id, it]) => ({
  Name: id,
  DisplayName: it.n || id,
  Category: it.t || 'util',
  Description: it.d || '',
  Damage: it.dmg || 0,
  Defense: it.def || 0,
  Speed: it.vel || 1.0,
  ReachCm: Math.round((it.alc || 1.8) * CM),
  WeightKg: it.w || 0,
  ValueSilver: it.v || 0,
  FoodRestore: it.food || 0,
  HealthRestore: it.hp || 0,
  StaminaRestore: it.sta || 0,
  bIsQuestItem: it.t === 'mision',
}));

// 2. DT_Quests.json (compatible con FCompostelaQuestRow en UE5)
const questsTable = Object.entries(QUESTS).map(([id, q]) => {
  const stages = Object.entries(q.st || {}).map(([num, s]) => ({
    StageId: Number(num),
    Objective: s.obj || '',
    JournalEntry: s.txt || '',
    TargetNpcId: s.npc || '',
    MarkerLocationCm: Array.isArray(s.mark) ? toUEPos(s.mark[0], s.mark[1], CITY_H) : { X: 0, Y: 0, Z: 0 },
  }));
  return {
    Name: id,
    Title: q.n || id,
    bIsMainQuest: Boolean(q.main),
    Stages: stages,
  };
});

// 3. DT_NPCs.json (compatible con FCompostelaNpcRow en UE5 — incluye personajes clave + multitud)
const factionMap = {
  guardia: 'Guard',
  iglesia: 'Church',
  ciudad: 'Citizen',
  moros: 'Cordoban',
  bandidos: 'Bandit',
  aldea: 'Villager',
};

const npcToRow = (n, isCrowd = false) => {
  const firstRut = n.rut?.[0]?.[1];
  const firstRonda = n.ronda?.[0];
  const x = firstRut ? firstRut[0] : firstRonda ? firstRonda[0] : 0;
  const z = firstRut ? firstRut[1] : firstRonda ? firstRonda[1] : 0;
  const yawDeg = firstRut ? Math.round(((firstRut[2] || 0) * 180) / Math.PI) : 0;
  return {
    Name: n.id,
    DisplayName: n.name || n.id,
    Title: n.title || (isCrowd ? 'Vecino de Compostela' : ''),
    Faction: factionMap[n.fac] || 'Citizen',
    bIsKeyCharacter: Boolean(n.key),
    bIsCrowdAmbient: isCrowd,
    WeaponId: n.arma || '',
    bHasShield: Boolean(n.escudo),
    CombatSkill: n.skill || 3,
    MaxHealth: n.hp || 90,
    GoldSilver: n.oro || 0,
    SpawnLocationCm: toUEPos(x, z, CITY_H),
    SpawnYawDeg: yawDeg,
    PatrolPointsCm: (n.ronda || []).map(([px, pz]) => toUEPos(px, pz, CITY_H)),
  };
};

const npcsTable = [
  ...NPCS.map((n) => npcToRow(n, false)),
  ...FOES.map((f) => npcToRow(f, false)),
  ...CROWD.map((c) => npcToRow(c, true)),
];

// 4. DT_Locations.json (compatible con FCompostelaLocationRow en UE5)
const markerById = Object.fromEntries(MARKERS.map((m) => [m.id, m]));
const locationsTable = Object.entries(PLACES).map(([id, [x, z]]) => {
  const m = markerById[id];
  const rotDeg = Math.round(((ROT[id] || 0) * 180) / Math.PI);
  const insideWall = Math.hypot(x, z) < 88;
  return {
    Name: id,
    DisplayName: m?.name || id,
    Icon: m?.icon || '',
    bKnownAtStart: Boolean(m?.known),
    bInsideCityWalls: insideWall,
    LocationCm: toUEPos(x, z, insideWall ? CITY_H : CITY_H * 0.5),
    RotationYawDeg: rotDeg,
  };
});

// 5. WorldLayout.json (plano completo para setup_compostela_level.py en Unreal Editor)
const worldLayout = {
  meta: {
    project: 'Compostela 997 — La campana de Airas',
    scaleCmPerMeter: CM,
    worldHalfSizeCm: WORLD * CM,
    cityPlateauHeightCm: CITY_H * CM,
    waterLevelCm: WATER_Y * CM,
  },
  wallVerticesCm: WALL.map(([x, z]) => toUEPos(x, z, CITY_H)),
  gates: Object.entries(GATES).map(([id, g]) => ({
    id,
    name: g.name,
    seg: g.seg,
    locationCm: toUEPos(g.x, g.z, CITY_H),
    rotationYawDeg: Math.round((g.rot * 180) / Math.PI),
  })),
  squares: SQUARES.map(([x, z, r], i) => ({
    id: i === 0 ? 'plaza_basilica' : 'mercado',
    locationCm: toUEPos(x, z, CITY_H),
    radiusCm: Math.round(r * CM),
  })),
  houses: HOUSES.map(([x, z, rot, w, d, style], idx) => ({
    id: `house_${idx + 1}`,
    locationCm: toUEPos(x, z, Math.hypot(x, z) < 88 ? CITY_H : CITY_H * 0.55),
    rotationYawDeg: Math.round((rot * 180) / Math.PI),
    widthCm: Math.round(w * CM),
    depthCm: Math.round(d * CM),
    style,
  })),
  places: locationsTable,
  roadsCount: Object.keys(ROADS).length,
  streetsCount: STREETS.length,
  riversCount: RIVERS.length,
  codex: CODEX.map(([title, body]) => ({ title, body })),
  prologue: PROLOGO,
  skills: Object.entries(SKILLS).map(([id, [name, desc]]) => ({ id, name, desc })),
  perks: Object.entries(PERKS).map(([id, [name, desc]]) => ({ id, name, desc })),
};

const writeJson = (file, data) => {
  const p = resolve(OUT_DIR, file);
  writeFileSync(p, JSON.stringify(data, null, 2) + '\n', 'utf8');
  return p;
};

writeJson('DT_Items.json', itemsTable);
writeJson('DT_Quests.json', questsTable);
writeJson('DT_NPCs.json', npcsTable);
writeJson('DT_Locations.json', locationsTable);
writeJson('WorldLayout.json', worldLayout);

console.log(
  `[UE5 Export] OK -> ${OUT_DIR}\n` +
  `  Items: ${itemsTable.length} | Quests: ${questsTable.length} | NPCs: ${npcsTable.length} (${NPCS.length} clave + ${CROWD.length} multitud) | Locations: ${locationsTable.length} | Houses: ${worldLayout.houses.length}`
);
