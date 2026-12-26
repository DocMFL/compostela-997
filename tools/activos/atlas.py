import sys,numpy as np
from PIL import Image
from scipy import ndimage as nd
S,O=sys.argv[1:3]
for n in ['hojas1','hojas2','hierba']:
    c=np.asarray(Image.open(f'{S}/{n}_c.png').convert('RGBA')).astype('f4'); a=c[...,3]>127
    i=nd.distance_transform_edt(~a,return_distances=False,return_indices=True)
    rgb=c[...,:3][i[0],i[1]]; far=nd.distance_transform_edt(~a)>40; rgb[far]=c[...,:3][a].mean(0)
    al=c[...,3]
    out=np.dstack([rgb,al]).clip(0,255).astype('u1'); m=Image.fromarray(out,'RGBA')
    m.save(f'{O}/f_{n}_c.webp',quality=86,method=6,exact=True,alpha_quality=90)
    k=np.asarray(Image.open(f'{S}/{n}_n.png').convert('RGBA')).astype('f4')[...,:3][i[0],i[1]]; k[far]=(128,128,255)
    Image.fromarray(k.astype('u1')).resize((1024,1024),Image.LANCZOS).save(f'{O}/f_{n}_n.webp',quality=82,method=6)
    print(n,a.mean(),c[...,:3][a].mean(0))
