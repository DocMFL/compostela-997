import sys,json
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
P,O=sys.argv[1:3]; t=json.load(open(P+'/tex.json',encoding='utf8'))
M={'sillar':('medieval_blocks_03',2048),'mamposteria':('castle_wall_varriation',2048),'laja':('castle_wall_slates',2048),'revoco':('rough_plaster_broken',2048),'barro':('clay_plaster',1024),'madera':('old_planks_02',2048),'tablon':('weathered_brown_planks',1024),'porton':('medieval_wood',1024),'paja':('reed_roof_04',2048),'losa':('roof_slates_02',2048),'hierba':('leafy_grass',2048),'tierra':('rocky_trail',2048),'suelo':('grass_path_3',2048),'empedrado':('cobblestone_floor_04',2048),'enlosado':('slate_floor_02',2048),'musgo':('forrest_ground_01',2048),'hojarasca':('forest_leaves_02',1024),'corteza':('jolcham_oak_bark_01',1024),'roca':('rock_face_04',1024),'lino':('rough_linen',1024),'lana':('caban',1024),'cuero':('brown_leather',1024),'arpillera':('hessian_230',1024),'oxido':('rusty_metal_02',1024)}
def f(k):
    i,s=M[k]; d=Image.open(f'{P}/tex/{i}_Diffuse.jpg').convert('RGB').resize((s,s),Image.LANCZOS)
    if k in('lino','lana','arpillera'): # neutro para poder teñir
        g=d.convert('L'); import PIL.ImageStat as st; m=st.Stat(g).mean[0]; d=g.point(lambda v:min(255,int(v*200/m))).convert('RGB')
    h=Image.open(f'{P}/tex/{i}_Displacement.jpg'); h=h.convert('I') if h.mode.startswith('I') else h.convert('L'); h=h.convert('L').resize((s,s),Image.LANCZOS); lo,hi=h.getextrema(); h=h.point(lambda v:int(105+150*(v-lo)/max(1,hi-lo)))
    d.putalpha(h); d.save(f'{O}/{k}_c.webp',quality=84,method=5,alpha_quality=80)
    Image.open(f'{P}/tex/{i}_nor_gl.jpg').convert('RGB').resize((s,s),Image.LANCZOS).save(f'{O}/{k}_n.webp',quality=90,method=5)
    Image.open(f'{P}/tex/{i}_arm.jpg').convert('RGB').resize((1024,1024),Image.LANCZOS).save(f'{O}/{k}_a.webp',quality=82,method=5)
    return k,t[i].get('dimensions')
with ThreadPoolExecutor(8) as ex:
    for r in ex.map(f,M): print(*r)
