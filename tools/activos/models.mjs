import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, weld, simplify, prune, textureCompress, quantize, flatten, join } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'fs';
const [,, src, out] = process.argv; await MeshoptSimplifier.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
// nombre: [triángulos objetivo por malla, lado de textura]
const M = { treasure_chest:[5000,1024], ornate_medieval_mace:[3500,1024], ornate_medieval_dagger:[3000,1024], wooden_axe:[2200,1024], wine_barrel_01:[1600,1024], wooden_crate_01:[1600,1024], wooden_table_02:[400,1024], wooden_stool_01:[900,512], wooden_stool_02:[900,512], wooden_bucket_01:[1400,512], wooden_bucket_02:[1500,512], wicker_basket_01:[2500,512], stone_fire_pit:[2200,1024], rock_moss_set_01:[1500,1024], namaqualand_boulder_04:[1800,1024], fern_02:[1600,1024], shrub_04:[2500,1024], grass_medium_01:[1e9,1024], grass_medium_02:[1e9,1024], dandelion_01:[1200,512], nettle_plant:[1400,512], tree_stump_01:[1800,1024], wooden_candlestick:[700,512], cross_pein_hammer:[1500,512], food_apple_01:[260,256], wooden_bowl_01:[700,256], large_castle_door:[7000,1024], kite_shield:[2500,1024] };
for (const [k, [T, size]] of Object.entries(M)) {
  const d = await io.read(`${src}/${k}/m.gltf`); const cnt = m => m.listPrimitives().reduce((a, p) => a + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);
  const before = d.getRoot().listMeshes().map(m => [m.getName(), cnt(m)]); const max = Math.max(...before.map(b => b[1]));
  await d.transform(dedup(), weld(), ...(max > T ? [simplify({ simplifier: MeshoptSimplifier, ratio: T / max, error: 0.02 })] : []), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 84 }), quantize());
  await io.write(`${out}/${k}.glb`, d); console.log(k, (fs.statSync(`${out}/${k}.glb`).size / 1e6).toFixed(2) + 'MB', d.getRoot().listMeshes().map(m => m.getName() + ':' + Math.round(cnt(m))).slice(0, 14).join(' '), d.getRoot().listMaterials().map(m => m.getAlphaMode()).join());
}
