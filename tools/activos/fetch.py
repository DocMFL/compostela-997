# Descarga CC0 de Poly Haven: mapas 2k para materiales y glTF 1k para modelos
import json,sys,os,urllib.request
from concurrent.futures import ThreadPoolExecutor
P=sys.argv[1]; H={'User-Agent':'asset-fetcher/1.0'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=120).read()
TEX="medieval_blocks_03 castle_wall_varriation castle_wall_slates rough_plaster_broken clay_plaster old_planks_02 weathered_brown_planks medieval_wood reed_roof_04 roof_slates_02 leafy_grass rocky_trail grass_path_3 cobblestone_floor_04 slate_floor_02 forrest_ground_01 forest_leaves_02 jolcham_oak_bark_01 rock_face_04 rough_linen caban brown_leather hessian_230 rusty_metal_02".split()
MOD="treasure_chest ornate_medieval_mace ornate_medieval_dagger wooden_axe wine_barrel_01 wooden_crate_01 wooden_table_02 wooden_stool_01 wooden_stool_02 wooden_bucket_01 wooden_bucket_02 wicker_basket_01 stone_fire_pit rock_moss_set_01 namaqualand_boulder_04 fern_02 shrub_04 grass_medium_01 grass_medium_02 dandelion_01 tree_stump_01 wooden_candlestick cross_pein_hammer food_apple_01 wooden_bowl_01 large_castle_door nettle_plant kite_shield island_tree_01 tree_small_02".split()
def tex(i):
    f=json.loads(get(f'https://api.polyhaven.com/files/{i}')); r=[]
    for k in ('Diffuse','nor_gl','arm','Rough','AO','Displacement'):
        if k in f and not (k in('Rough','AO') and 'arm' in f):
            e=f[k].get('2k') or f[k]['1k']; e=e.get('jpg') or list(e.values())[0]; o=f'{P}/tex/{i}_{k}.jpg'
            if not os.path.exists(o): open(o,'wb').write(get(e['url']))
            r.append(k)
    return i,r
def mod(i):
    f=json.loads(get(f'https://api.polyhaven.com/files/{i}'))['gltf']['1k']['gltf']; d=f'{P}/mod/{i}'; os.makedirs(d,exist_ok=True)
    fs={'m.gltf':f['url'],**{k:v['url'] for k,v in f['include'].items()}}
    for k,u in fs.items():
        o=os.path.normpath(f'{d}/{k}'); assert o.startswith(os.path.normpath(d)); os.makedirs(os.path.dirname(o),exist_ok=True)
        if not os.path.exists(o): open(o,'wb').write(get(u))
    return i,len(fs)
with ThreadPoolExecutor(8) as ex:
    for r in ex.map(lambda a:a[0](a[1]),[(tex,t) for t in TEX]+[(mod,m) for m in MOD]): print(*r)
