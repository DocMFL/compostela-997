"""Genera public/models/human.{json,bin} y las texturas de piel/pelo a partir de los recursos CC0 de MakeHuman.

Uso: python tools/activos/human.py <carpeta de trabajo> <carpeta public>
La carpeta de trabajo debe contener mh/ (base.obj, weights.mhw, default.mhskel, t/*.target) y mhz/x/ (paquete de recursos).
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter

W, OUT = sys.argv[1:3]
MH, AS = W + '/mh', W + '/mhz/x'
rng = np.random.default_rng(7)

# ---------- lectura de la malla base ----------
def read_obj(p):
    v, vt, f, g = [], [], [], None
    for l in open(p, encoding='utf8', errors='ignore'):
        s = l.split()
        if not s: continue
        if s[0] == 'v': v.append([float(x) for x in s[1:4]])
        elif s[0] == 'vt': vt.append([float(x) for x in s[1:3]])
        elif s[0] == 'g': g = s[1] if len(s) > 1 else None
        elif s[0] == 'f': f.append((g, [tuple(int(k) - 1 if k else 0 for k in (t.split('/') + ['1'])[:2]) for t in s[1:]]))
    return np.array(v), np.array(vt if vt else [[0, 0]]), f

BV, BT, BF = read_obj(MH + '/base.obj')
SK = json.load(open(MH + '/default.mhskel'))
WG = json.load(open(MH + '/weights.mhw'))['weights']

def target(n):
    d = np.zeros_like(BV)
    for l in open(f'{MH}/t/{n.replace("/", "_")}.target'):
        s = l.split()
        if len(s) == 4 and s[0].isdigit(): d[int(s[0])] = [float(x) for x in s[1:]]
    return d
_tc = {}
def T(n):
    if n not in _tc: _tc[n] = target(n)
    return _tc[n]

# ---------- esqueleto reducido ----------
RIG = ['hips', 'spine', 'chest', 'neck', 'head', 'lid', 'jaw', 'eyeR', 'eyeL', 'clavR', 'armR', 'foreR', 'handR', 'clavL', 'armL', 'foreL', 'handL', 'legR', 'shinR', 'footR', 'legL', 'shinL', 'footL']
RI = {b: i for i, b in enumerate(RIG)}
def rig_of(b):
    s = b[-1] if b[-2:-1] == '.' else ''
    if b.startswith(('root', 'pelvis', 'spine05')): return 'hips'
    if b.startswith(('spine04', 'spine03')): return 'spine'
    if b.startswith(('spine02', 'spine01', 'breast')): return 'chest'
    if b.startswith(('clavicle', 'shoulder01')): return 'clav' + s
    if b.startswith('upperarm'): return 'arm' + s
    if b.startswith('lowerarm'): return 'fore' + s
    if b.startswith(('wrist', 'metacarpal', 'finger')): return 'hand' + s
    if b.startswith('neck'): return 'neck'
    if b.startswith('eye.'): return 'eye' + s
    if b.startswith('orbicularis03'): return 'lid'
    if b.startswith('upperleg'): return 'leg' + s
    if b.startswith('lowerleg'): return 'shin' + s
    if b.startswith(('foot', 'toe')): return 'foot' + s
    if b.startswith(('jaw', 'special04', 'oris06', 'oris07', 'oris05', 'tongue')): return 'jaw'
    return 'head'
WM = np.zeros((len(BV), len(RIG)))
for b, l in WG.items():
    r = RI[rig_of(b)]
    for v, w in l: WM[v, r] += w
WM /= np.maximum(WM.sum(1, keepdims=True), 1e-9)

def joint(V, name): return V[SK['joints'][name]].mean(0)
def bones(V):
    h = lambda b: joint(V, SK['bones'][b]['head'])
    j = {'spine': h('spine04'), 'chest': h('spine02'), 'neck': h('neck01'), 'head': h('head'), 'jaw': h('jaw'), 'eyeL': h('eye.L'), 'eyeR': h('eye.R')}
    for s in 'LR': j.update({'clav' + s: h('clavicle.' + s), 'arm' + s: h('upperarm01.' + s), 'fore' + s: h('lowerarm01.' + s), 'hand' + s: h('wrist.' + s), 'leg' + s: h('upperleg01.' + s), 'shin' + s: h('lowerleg01.' + s), 'foot' + s: h('foot.' + s), 'k2' + s: h('finger2-1.' + s), 'k3' + s: h('finger3-1.' + s), 'k5' + s: h('finger5-1.' + s)})
    j['hips'] = np.array([0, (j['legL'][1] + j['spine'][1]) / 2, j['spine'][2]]); j['lid'] = (j['eyeL'] + j['eyeR']) / 2
    return j

# ---------- dedos ----------
def curl(V, amount):
    """Flexiona los dedos: amount = (ángulos índice..meñique por falange, ángulos del pulgar)."""
    V = V.copy(); fa, ta = amount
    for s in 'LR':
        J = lambda b, e='head': joint(V0, SK['bones'][b + '.' + s][e]); V0 = V.copy(); wr = J('wrist'); a, c = J('finger2-1'), J('finger5-1'); n = np.cross(a - wr, c - wr); n /= np.linalg.norm(n)
        d0 = J('finger3-1', 'tail') - J('finger3-1'); d0 /= np.linalg.norm(d0); t = J('finger3-3', 'tail') - J('finger3-1'); t -= d0 * t.dot(d0)
        if t.dot(n) < 0: n = -n
        D = V.copy() * 0; Wt = np.zeros(len(V))
        for f in range(1, 6):
            M = np.eye(4)
            for k in range(1, 4):
                b = f'finger{f}-{k}'; h, tl = J(b), J(b, 'tail'); d = tl - h; d /= np.linalg.norm(d)
                if f == 1: goal = (a + c) / 2 * 0.75 + wr * 0.25 + n * 0.32 - h; ax = np.cross(d, goal); ang = ta[k - 1]
                else: ax = np.cross(d, n); ang = fa[k - 1] * [0, 0, 0.95, 1.0, 1.03, 1.06][f]
                ax /= np.linalg.norm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); R = np.eye(3) + np.sin(ang) * K + (1 - np.cos(ang)) * K @ K
                L = np.eye(4); L[:3, :3] = R; L[:3, 3] = h - R @ h; M = M @ L
                for v, w in WG[b + '.' + s]: D[v] += w * (M[:3, :3] @ V0[v] + M[:3, 3]); Wt[v] += w
        m = Wt > 0; V[m] = D[m] + V0[m] * (1 - Wt[m])[:, None]
    return V

# ---------- mallas auxiliares ajustadas (.mhclo) ----------
def read_clo(p):
    ref, sc, on = [], {}, False
    for l in open(p, encoding='utf8', errors='ignore'):
        s = l.split()
        if not s: continue
        if s[0] in ('x_scale', 'y_scale', 'z_scale'): sc[s[0][0]] = (int(s[1]), int(s[2]), float(s[3]))
        elif s[0] == 'verts': on = True
        elif on and s[0].lstrip('-').isdigit(): ref.append(([int(s[0])] * 3 + [1, 0, 0, 0, 0, 0]) if len(s) == 1 else [int(x) for x in s[:3]] + [float(x) for x in s[3:9]])
        elif on and ref: on = False
    r = np.array(ref, dtype=float); return r[:, :3].astype(int), r[:, 3:6], r[:, 6:9], sc
def fit(clo, V):
    idx, w, off, sc = clo; s = np.array([abs(V[sc[a][0], i] - V[sc[a][1], i]) / sc[a][2] if a in sc else 1 for i, a in enumerate('xyz')])
    return (V[idx] * w[:, :, None]).sum(1) + off * s
def fit_w(clo): return (WM[clo[0]] * np.clip(clo[1], 0, None)[:, :, None]).sum(1)

# ---------- utilidades de malla ----------
def tris(q):
    o = []
    for f in q: o += [[f[0], f[i], f[i + 1]] for i in range(1, len(f) - 1)]
    return np.array(o)
def normals(V, F):
    n = np.zeros_like(V); a = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def split(faces):
    """Separa vértices por costura UV: devuelve (orig, uv, tri)."""
    m, orig, uvi, F = {}, [], [], []
    for f in faces:
        q = []
        for v, t in f:
            if (v, t) not in m: m[(v, t)] = len(orig); orig.append(v); uvi.append(t)
            q.append(m[(v, t)])
        F.append(q)
    return np.array(orig), np.array(uvi), tris(F)
def top4(w):
    i = np.argsort(-w, 1)[:, :4]; x = np.take_along_axis(w, i, 1); x /= x.sum(1, keepdims=True); q = np.round(x * 255).astype(int); q[:, 0] += 255 - q.sum(1); return i.astype(np.uint8), q.astype(np.uint8)

body = [f for g, f in BF if g == 'body']; Yb = BV[:, 1]
head_w = WM[:, [RI[k] for k in ('head', 'jaw', 'lid', 'neck', 'eyeL', 'eyeR')]].sum(1); hand_w = WM[:, [RI['handL'], RI['handR']]].sum(1); fore_w = WM[:, [RI['foreL'], RI['foreR']]].sum(1)
neckY = joint(BV, SK['bones']['neck01']['head'])[1]
def keep(w_head, w_hand, y, x): return (w_head > 0.04) | (w_hand > 0.015) | ((y > neckY - 0.95) & (np.abs(x) < 1.15))
kb = keep(head_w, hand_w, Yb, BV[:, 0]); skin0 = [f for f in body if all(kb[v] for v, _ in f)]
S0 = split(skin0)

def proxy(name):
    P = f'{AS}/proxymeshes/{name}/{name}'; v, vt, f = read_obj(P + '.obj'); clo = read_clo(P + '.proxy'); w = fit_w(clo); hw = w[:, [RI[k] for k in ('head', 'jaw', 'lid', 'neck', 'eyeL', 'eyeR')]].sum(1); hn = w[:, [RI['handL'], RI['handR']]].sum(1); p = fit(clo, BV)
    k = keep(hw, hn, p[:, 1], p[:, 0]); return clo, w, vt, split([q for _, q in f if all(k[a] for a, _ in q)])
PX = {'m': proxy('male1591'), 'f': proxy('female1605')}

# prendas: la malla auxiliar "tights" cubre tronco, brazos y piernas
tg = [[v for v, _ in f] for g, f in BF if g == 'helper-tights']; leg_w = WM[:, [RI[k] for k in ('legL', 'legR', 'shinL', 'shinR', 'footL', 'footR')]].sum(1)
hipY = joint(BV, SK['bones']['upperleg01.L']['head'])[1]
top_f = [f for f in tg if np.mean([BV[v, 1] for v in f]) > hipY - 0.35 and np.mean([hand_w[v] for v in f]) < 0.6]
leg_f = [f for f in tg if np.mean([BV[v, 1] for v in f]) < hipY + 0.6 and np.mean([leg_w[v] for v in f]) > 0.2]
def compact(F):
    u = sorted({v for f in F for v in f}); m = {v: i for i, v in enumerate(u)}; return np.array(u), [[m[v] for v in f] for f in F]
def laplace(V, F, it, lam=0.5):
    nb = [set() for _ in V]
    for f in F:
        for i in range(len(f)): nb[f[i]].add(f[i - 1]); nb[f[i - 1]].add(f[i])
    a = np.array([i for i, s in enumerate(nb) for _ in s]); b = np.array([j for s in nb for j in s]); c = np.array([max(1, len(s)) for s in nb])[:, None]
    for _ in range(it): m = np.zeros_like(V); np.add.at(m, a, V[b]); V = V + (m / c - V) * lam
    return V
def catmull(F, nv):
    """Topología de una subdivisión Catmull-Clark; devuelve función aplicable a cualquier atributo."""
    E, ef, nf = {}, [], []
    for fi, f in enumerate(F):
        for i in range(len(f)):
            k = tuple(sorted((f[i], f[(i + 1) % len(f)])))
            if k not in E: E[k] = len(ef); ef.append([])
            ef[E[k]].append(fi)
    ek = np.array(list(E.keys())); B = np.array([len(x) == 1 for x in ef]); e2 = np.array([[x[0], x[-1]] for x in ef])
    for fi, f in enumerate(F):
        n = len(f)
        for i in range(n): nf.append([f[i], nv + E[tuple(sorted((f[i], f[(i + 1) % n])))], nv + len(ek) + fi, nv + E[tuple(sorted((f[i], f[i - 1])))]])
    val = np.zeros(nv); np.add.at(val, ek.ravel(), 1); bv = np.zeros(nv, bool); bv[ek[B].ravel()] = True; fl = [np.array(f) for f in F]
    def ap(P, smooth=True):
        fp = np.array([P[f].mean(0) for f in fl]); mid = (P[ek[:, 0]] + P[ek[:, 1]]) / 2; ep = np.where(B[:, None], mid, (mid + (fp[e2[:, 0]] + fp[e2[:, 1]]) / 2) / 2) if smooth else mid
        if not smooth: return np.vstack([P, ep, fp])
        Fa = np.zeros_like(P); cf = np.zeros(nv)
        for i, f in enumerate(fl): Fa[f] += fp[i]; cf[f] += 1
        Ea = np.zeros_like(P); np.add.at(Ea, ek[:, 0], mid); np.add.at(Ea, ek[:, 1], mid); n = np.maximum(val, 1)[:, None]; vp = (Fa / np.maximum(cf, 1)[:, None] + 2 * Ea / n + (n - 3) * P) / n
        Eb = np.zeros_like(P); cb = np.zeros(nv); q = ek[B]; np.add.at(Eb, q[:, 0], mid[B]); np.add.at(Eb, q[:, 1], mid[B]); np.add.at(cb, q.ravel(), 1); vb = (Eb / np.maximum(cb, 1)[:, None] + P) / 2
        return np.vstack([np.where(bv[:, None], vb, vp), ep, fp])
    return ap, nf
TU, TF = compact(top_f); LU, LF = compact(leg_f); cc, TF2 = catmull(TF, len(TU))
SKv = np.arange(18002, 18722)
sf = [[v for v, _ in f] for g, f in BF if g == 'helper-skirt']

def skirt_grid():
    """Ordena la falda auxiliar en filas (de cintura a tobillo) y columnas (ángulo)."""
    nb = {}
    for f in sf:
        for i in range(4): nb.setdefault(f[i], set()).add(f[i - 1]); nb.setdefault(f[i - 1], set()).add(f[i])
    left = set(nb); bd = [v for v in nb if len(nb[v]) == 3]; ym = np.mean([BV[v, 1] for v in bd]); row = [v for v in bd if BV[v, 1] > ym]; rows = []
    while row:
        rows.append(row); left -= set(row); row = [v for v in {n for r in row for n in nb[r]} if v in left]
    return [sorted(r, key=lambda v: np.arctan2(BV[v, 0], BV[v, 2] - 0.2)) for r in rows]
SG = skirt_grid(); print('falda', len(SG), [len(r) for r in SG][:4])

def garment(V, sex):
    P = V[TU]; t = tris(TF); P5 = laplace(P, TF, 5); P = laplace(P5, TF, 22 if sex == 'm' else 5); ch = np.clip((P5[:, 2] - 0.2) / 0.5, 0, 1)[:, None]; P = P5 * (1 - ch) + (P + [0, 0, 0.25 if sex == 'm' else 0.05]) * ch; n = normals(P, t); w = WM[TU]; arm = w[:, [RI['armL'], RI['armR'], RI['foreL'], RI['foreR'], RI['handL'], RI['handR']]].sum(1)
    P = P + n * (0.26 * (1 - arm) + 0.17 * arm)[:, None]; P2 = cc(P); L = laplace(V[LU], LF, 2); L = L + normals(L, tris(LF)) * 0.07; return P, P2, L

HAIR = ['short01', 'short02', 'short03', 'short04', 'long01', 'braid01']
Hd = {h: (read_obj(f'{AS}/hair/{h}/{h}.obj'), read_clo(f'{AS}/hair/{h}/{h}.mhclo')) for h in HAIR}
Ey = (read_obj(AS + '/eyes/low-poly/low-poly.obj'), read_clo(AS + '/eyes/low-poly/low-poly.mhclo')); La = (read_obj(AS + '/eyelashes/eyelashes01/eyelashes01.obj'), read_clo(AS + '/eyelashes/eyelashes01/eyelashes01.mhclo'))
BROW = ['eyebrow001', 'eyebrow002', 'eyebrow010', 'eyebrow012']; Br = [(read_obj(f'{AS}/eyebrows/{b}/{b}.obj'), read_clo(f'{AS}/eyebrows/{b}/{b}.mhclo')) for b in BROW]
def tile(uv, x, y, s): uv = np.clip(uv, 0.002, 0.998); return np.stack([(x + uv[:, 0] * s) / 4, 1 - (y + (1 - uv[:, 1]) * s) / 2], 1)

# ---------- variantes de personaje ----------
def m(age, fat=0, mus=0, **k): return dict(sex='m', age=age, fat=fat, mus=mus, **k)
def f(age, fat=0, **k): return dict(sex='f', age=age, fat=fat, mus=0, **k)
C2 = lambda n, v: {f'cheek/l-cheek-{n}': v, f'cheek/r-cheek-{n}': v}
E2 = lambda n, v: {f'eyes/l-eye-{n}': v, f'eyes/r-eye-{n}': v}
PRE = {
    'nuno': m(0.1, -0.15, 0.4, hair='short02', brow=0, eye=1, t={'head/head-rectangular': 0.35, 'nose/nose-scale-vert-incr': 0.2, 'chin/chin-width-incr': 0.25, **C2('bones-incr', 0.3)}),
    'mezonzo': m(0.95, -0.2, -0.2, hair='short04', brow=1, eye=1, t={'head/head-oval': 0.5, 'nose/nose-hump-incr': 0.5, 'nose/nose-scale-vert-incr': 0.4, 'head/head-age-incr': 0.4, **C2('volume-decr', 0.4), **E2('bag-incr', 0.4)}),
    'martino': m(1.0, -0.6, -0.4, hair='short03', brow=1, eye=2, t={'head/head-triangular': 0.3, 'head/head-age-incr': 0.8, 'nose/nose-point-down': 0.5, 'nose/nose-volume-incr': 0.4, **C2('inner-decr', 0.6), **C2('volume-decr', 0.7), **E2('eyefold-down', 0.5), 'ears/l-ear-scale-incr': 0.5, 'ears/r-ear-scale-incr': 0.5}),
    'ordono': m(0.5, 0.1, 0.8, hair='short01', brow=3, eye=0, t={'head/head-square': 0.7, 'chin/chin-prominent-incr': 0.4, 'chin/chin-width-incr': 0.5, 'nose/nose-greek-incr': 0.4, 'eyebrows/eyebrows-angle-down': 0.5, 'eyebrows/eyebrows-trans-down': 0.3}),
    'lope': m(0.55, 0.6, 0.3, hair='short04', brow=0, eye=0, t={'head/head-round': 0.6, 'nose/nose-volume-incr': 0.6, 'nose/nose-width3-incr': 0.4, 'head/head-fat-incr': 0.4, 'neck/neck-double-incr': 0.5}),
    'gonzalo': m(0.45, 0.0, 0, hair='short02', brow=2, eye=2, t={'head/head-invertedtriangular': 0.6, 'nose/nose-hump-incr': 0.6, 'nose/nose-scale-depth-incr': 0.4, 'mouth/mouth-upperlip-volume-decr': 0.6, 'mouth/mouth-angles-down': 0.4, **C2('bones-incr', 0.6), **E2('height2-decr', 0.4), 'forehead/forehead-trans-backward': 0.3}),
    'vimara': m(0.6, 0.85, 0, hair='short04', brow=1, eye=0, t={'head/head-round': 0.8, 'head/head-fat-incr': 0.7, 'neck/neck-double-incr': 0.8, 'nose/nose-point-up': 0.3, 'mouth/mouth-lowerlip-volume-incr': 0.4, 'mouth/mouth-angles-up': 0.4}),
    'joven': m(0.0, -0.3, -0.1, hair='short01', brow=2, eye=1, t={'head/head-diamond': 0.4, 'nose/nose-point-up': 0.3, **E2('scale-decr', 0.1)}),
    'rudo': m(0.45, 0.2, 0.7, hair='short03', brow=3, eye=0, t={'head/head-square': 0.6, 'forehead/forehead-nubian-incr': 0.3, 'nose/nose-width1-incr': 0.6, 'nose/nose-flaring-incr': 0.5, 'nose/nose-curve-concave': 0.3, 'chin/chin-jaw-drop-incr': 0.3, 'eyebrows/eyebrows-trans-forward': 0.5}),
    'flaco': m(0.35, -0.8, -0.2, hair='short02', brow=0, eye=2, t={'head/head-scale-vert-incr': 0.4, 'nose/nose-scale-vert-incr': 0.5, 'nose/nose-curve-convex': 0.5, 'mouth/mouth-scale-horiz-incr': 0.4, **C2('volume-decr', 0.6), 'chin/chin-height-incr': 0.3, 'ears/l-ear-scale-incr': 0.6, 'ears/r-ear-scale-incr': 0.6}),
    'maduro': m(0.7, 0.3, 0.1, hair='short01', brow=1, eye=1, t={'head/head-oval': 0.4, 'nose/nose-scale-horiz-incr': 0.4, 'mouth/mouth-laugh-lines-in': 0.6, 'nose/nose-base-down': 0.3, 'chin/chin-cleft-incr': 0.5}),
    'viejo': m(0.9, 0.2, -0.3, hair='short04', brow=1, eye=1, t={'head/head-rectangular': 0.4, 'head/head-age-incr': 0.4, 'nose/nose-volume-incr': 0.6, 'nose/nose-scale-vert-incr': 0.4, 'mouth/mouth-scale-horiz-decr': 0.3, **E2('corner2-down', 0.5)}),
    'moro1': m(0.35, -0.1, 0.5, race='a', hair='short01', brow=3, eye=0, t={'nose/nose-hump-incr': 0.7, 'nose/nose-scale-vert-incr': 0.5, 'nose/nose-point-down': 0.3, 'head/head-rectangular': 0.3}),
    'moro2': m(0.5, 0.2, 0.4, race='a', hair='short03', brow=0, eye=0, t={'nose/nose-curve-convex': 0.7, 'nose/nose-scale-depth-incr': 0.4, 'head/head-oval': 0.5, 'mouth/mouth-lowerlip-volume-incr': 0.3}),
    'moro3': m(0.2, -0.4, 0.3, race='b', hair='short01', brow=2, eye=0, t={'head/head-diamond': 0.5, 'nose/nose-width3-incr': 0.3, **C2('bones-incr', 0.5)}),
    'caid': m(0.65, 0.05, 0.5, race='a', hair='short04', brow=3, eye=0, t={'head/head-rectangular': 0.6, 'nose/nose-hump-incr': 0.8, 'nose/nose-scale-vert-incr': 0.6, 'eyebrows/eyebrows-angle-down': 0.4, **C2('bones-incr', 0.5), 'mouth/mouth-laugh-lines-in': 0.5}),
    'aldonza': f(0.45, 0.45, hair='braid01', brow=0, eye=0, t={'head/head-round': 0.5, 'mouth/mouth-scale-horiz-incr': 0.4, 'mouth/mouth-angles-up': 0.3}),
    'tegra': f(0.35, 0.1, hair='braid01', brow=3, eye=1, t={'head/head-square': 0.4, 'chin/chin-width-incr': 0.3, 'nose/nose-greek-incr': 0.3, **C2('bones-incr', 0.4)}),
    'xoana': f(0.95, -0.3, hair='long01', brow=1, eye=2, t={'head/head-age-incr': 0.6, 'nose/nose-hump-incr': 0.6, 'nose/nose-point-down': 0.6, 'chin/chin-prominent-incr': 0.5, **C2('volume-decr', 0.5), **C2('bones-incr', 0.4)}),
    'elvira': f(0.05, -0.2, hair='long01', brow=2, eye=1, t={'head/head-oval': 0.6, 'nose/nose-scale-vert-decr': 0.2, 'mouth/mouth-upperlip-volume-incr': 0.2}),
    'moza': f(0.15, 0.1, hair='braid01', brow=2, eye=0, t={'head/head-diamond': 0.4, 'nose/nose-point-up': 0.3, 'nose/nose-volume-incr': 0.2}),
    'vieja': f(0.9, 0.4, hair='long01', brow=1, eye=1, t={'head/head-round': 0.5, 'nose/nose-volume-incr': 0.5, 'head/head-age-incr': 0.3}),
}

def make(p):
    s = {'m': 'male', 'f': 'female'}[p['sex']]; V = BV.copy(); a = p['age']; race = p.get('race')
    for r, k in ({'a': (('caucasian', 0.62), ('african', 0.38)), 'b': (('caucasian', 0.35), ('african', 0.65))}.get(race, (('caucasian', 1),))):
        V += k * ((1 - a) * T(f'macrodetails/{r}-{s}-young') + a * T(f'macrodetails/{r}-{s}-old'))
    for ag, k in (('young', 1 - a), ('old', a)):
        U = lambda mu, we: T(f'macrodetails/universal-{s}-{ag}-{mu}muscle-{we}weight'); f0, mu = p['fat'], max(0, p['mus'])
        if s == 'male' and ag == 'young': V += k * ((1 - abs(f0)) * ((1 - mu) * U('average', 'average') + mu * U('max', 'average')) + max(0, f0) * U('average', 'max') + max(0, -f0) * U('average', 'min'))
        else: V += k * ((1 - abs(f0)) * U('average', 'average') + max(0, f0) * U('average', 'max') + (max(0, -f0) * U('average', 'min') if not (s == 'female' and ag == 'old') else max(0, -f0) * U('average', 'average')))
    for n, k in p['t'].items(): V += k * T(n)
    return V

blob, meta = bytearray(), {'rig': RIG, 'pre': {}, 'topo': {}}
def put(a):
    a = np.ascontiguousarray(a)
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size), a.dtype.name]
Q = 2.0
def qp(P): return put(np.clip(np.round(P / Q * 32767), -32767, 32767).astype(np.int16))
def qn(N): return put(np.round(N * 127).astype(np.int8))
def topo(name, w, F, uv=None):
    i, x = top4(w); meta['topo'][name] = {'n': len(w), 'si': put(i), 'sw': put(x), 'ix': put(F.astype(np.uint16).ravel())}
    if uv is not None: meta['topo'][name]['uv'] = put(uv.astype(np.float32))

topo('piel0', WM[S0[0]], S0[2], BT[S0[1]]); base_tri = tris([[v for v, _ in f] for f in body])
for s in 'mf': clo, w, vt, sp = PX[s]; topo('piel1' + s, w[sp[0]], sp[2], vt[sp[1]])
tw = WM[TU]; tw2 = np.clip(cc(tw), 0, None); topo('tunica0', tw2, tris(TF2)); topo('tunica1', tw, tris(TF)); topo('calzas', WM[LU], tris(LF))
hand_i = np.where(hand_w[S0[0]] > 0.01)[0]; meta['hand'] = put(hand_i.astype(np.uint16))

def detail(p, V, off):
    """Ojos, pestañas, cejas y pelo unidos en una sola malla con el atlas de detalles."""
    P, U, Wt, N, F, K, n = [], [], [], [], [], [], 0
    def add(o, clo, uvf, kind, wfix=None):
        nonlocal n
        v, vt, fc = o; q = fit(clo, V); sp = split([x for _, x in fc]); t0 = tris([[a for a, _ in x] for _, x in fc]); nn = normals(q, t0)
        P.append(q[sp[0]]); N.append(nn[sp[0]]); U.append(uvf(vt[sp[1]])); Wt.append((fit_w(clo) if wfix is None else wfix(q))[sp[0]]); F.append(sp[2] + n); K.append(np.full(len(sp[0]), kind, np.uint8)); n += len(sp[0])
    def eyew(q): w = np.zeros((len(q), len(RIG))); w[q[:, 0] > 0, RI['eyeL']] = 1; w[q[:, 0] <= 0, RI['eyeR']] = 1; return w
    e = p['eye']; add(*Ey, lambda u: tile(u, 3 + 0.5 * (e % 2), 0.5 * (e // 2) + 0, 0.5), 0, eyew)
    add(*La, lambda u: tile(u, 3.5, 0.5, 0.5), 1)
    b = p['brow']; add(*Br[b], lambda u: tile(u, 3 + 0.5 * (b % 2), 1 + 0.5 * (b // 2), 0.5), 2)
    h = HAIR.index(p['hair']); add(*Hd[p['hair']], lambda u: tile(u, h % 3, h // 3, 1), 3)
    return np.vstack(P), np.vstack(N), np.vstack(U), np.vstack(Wt), np.vstack(F), np.concatenate(K)

for name, p in PRE.items():
    V = make(p); H = {'m': 17.2, 'f': 16.1}[p['sex']]; lo = V[:13380, 1].min(); k = 1.0
    V = V.copy(); V[:, 1] -= lo; fist = curl(V, ((1.2, 1.45, 0.95), (0.35, 0.75, 0.7))); rel = curl(V, ((0.3, 0.42, 0.3), (0.05, 0.2, 0.2)))
    cen = lambda A: A * 0.1; j = {b: (x * 0.1).round(5).tolist() for b, x in bones(V).items()}; e = {'j': j, 'sex': p['sex'], 'hair': p['hair']}
    nr, nf = normals(rel[:13380], base_tri), normals(fist[:13380], base_tri); e['p0'] = qp(cen(rel[S0[0]])); e['n0'] = qn(nr[S0[0]]); o = S0[0][hand_i]; e['hp'] = qp(cen(fist[o])); e['hn'] = qn(nf[o])
    clo, w, vt, sp = PX[p['sex']]; q = fit(clo, fist); e['p1'] = qp(cen(q[sp[0]])); pf = tris([[a for a, _ in x] for x in [[(int(sp[0][i]), 0) for i in t] for t in sp[2]]]); e['n1'] = qn(normals(q, pf)[sp[0]])
    P, P2, L = garment(rel, p['sex']); e['t1'] = qp(cen(P)); e['tn1'] = qn(normals(P, tris(TF))); e['t0'] = qp(cen(P2)); e['tn0'] = qn(normals(P2, tris(TF2))); e['l'] = qp(cen(L)); e['ln'] = qn(normals(L, tris(LF)))
    dp, dn, du, dw, df, dk = detail(p, rel, 0); i4, w4 = top4(dw); e['d'] = {'n': len(dp), 'p': qp(cen(dp)), 'nn': qn(dn), 'uv': put(du.astype(np.float32)), 'si': put(i4), 'sw': put(w4), 'ix': put(df.astype(np.uint16).ravel()), 'k': put(dk)}
    # medidas: cráneo, perfil del torso por rayos y falda
    hv = rel[:13380][WM[:13380, RI['head']] > 0.7] * 0.1; ey = j['eyeL'][1]; cr = hv[hv[:, 1] > ey + 0.035]; e['head'] = [float(np.abs(cr[:, 0]).max()), float(cr[:, 1].max()), float(cr[:, 2].max()), float(cr[:, 2].min()), ey, float((rel[:13380][WM[:13380, RI['jaw']] > 0.6][:, 1]).min() * 0.1)]
    torso = np.array([t for t in tris(TF) if WM[TU[t]][:, [RI['armL'], RI['armR'], RI['foreL'], RI['foreR']]].sum(1).max() < 0.75]); A, B_, C_ = (cen(P)[torso[:, i]] for i in range(3)); ys = np.linspace(0.88, 1.5, 26); sc = float(j['neck'][1] / 1.49); prof = []
    for y in ys * sc:
        z0 = float(np.interp(y, [j['hips'][1], j['chest'][1], j['neck'][1]], [j['hips'][2] + 0.01, j['chest'][2] + 0.02, j['neck'][2] + 0.015])); row = [z0]
        for a in np.arange(24) / 24 * 2 * np.pi:
            d = np.array([np.sin(a), 0, np.cos(a)]); o = np.array([0, y, z0]); e1, e2 = B_ - A, C_ - A; h = np.cross(d, e2); det = (e1 * h).sum(1); det[np.abs(det) < 1e-12] = 1e-12; s_ = o - A; u = (s_ * h).sum(1) / det; qv = np.cross(s_, e1); v = qv @ d / det; t = (e2 * qv).sum(1) / det; ok = (u >= -1e-4) & (v >= -1e-4) & (u + v <= 1.0001) & (t > 0.01)
            row.append(float(t[ok].max()) if ok.any() else -1.0)
        prof.append([round(x, 4) for x in row])
    e['ys'] = (ys * sc).round(4).tolist(); e['prof'] = prof; e['sk'] = qp(cen(np.vstack([rel[r] for r in SG]))); e['shead'] = sc
    meta['pre'][name] = e; print(name, 'alto', round(float(rel[:13380, 1].max() * 0.1), 3), 'detalle', len(dp))
meta['q'] = Q; meta['skirt'] = [len(SG), len(SG[0])]
os.makedirs(OUT + '/models', exist_ok=True); open(OUT + '/models/human.bin', 'wb').write(blob); json.dump(meta, open(OUT + '/models/human.json', 'w'), separators=(',', ':'))
print('piel0', len(S0[0]), len(S0[2]), 'piel1', len(PX['m'][3][0]), len(PX['m'][3][2]), 'tunica', len(tw2), len(TF2) * 2, 'MB', len(blob) / 1e6)

if '--mallas' in sys.argv: sys.exit()
# ---------- texturas ----------
def sk(n):
    d = f'{AS}/skins/{n}'; return Image.open(d + '/' + [x for x in os.listdir(d) if x.endswith('.png')][0]).convert('RGB').resize((2048, 2048), Image.LANCZOS)
yc, mc, oc, ma = sk('young_caucasian_male'), sk('middleage_caucasian_male'), sk('old_caucasian_male'), sk('middleage_african_male'); y2 = sk('young_caucasian_male2')
SKN = {'joven': y2, 'adulto': yc, 'maduro': mc, 'viejo': oc, 'moreno': Image.blend(mc, ma, 0.42), 'oscuro': Image.blend(yc, ma, 0.68), 'moza': sk('young_caucasian_female'), 'mujer': sk('middleage_caucasian_female'), 'vieja': sk('old_caucasian_female')}
for k, im in SKN.items():
    im.save(f'{OUT}/tex/piel_{k}_c.webp', quality=88, method=5); g = np.asarray(im.convert('L'), dtype=np.float32); lowp = np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(9)), dtype=np.float32); h = np.clip(g - lowp, -28, 28)
    h = np.asarray(Image.fromarray((h + 128).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)), dtype=np.float32); dx, dy = np.roll(h, 1, 1) - np.roll(h, -1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0); n = np.stack([dx * 0.032, dy * 0.032, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8)).save(f'{OUT}/tex/piel_{k}_n.webp', quality=88, method=5)
AT = Image.new('RGBA', (4096, 2048))
def neutral(im, mean=150):
    a = np.asarray(im.convert('RGBA'), dtype=np.float32); l = a[..., :3].mean(-1); m_ = l[a[..., 3] > 128].mean(); l = np.clip((l - m_) * 1.1 + mean, 8, 255); return Image.fromarray(np.stack([l, l, l, a[..., 3]], -1).astype(np.uint8))
for i, h in enumerate(HAIR): AT.paste(neutral(Image.open(f'{AS}/hair/{h}/{h}_diffuse.png')).resize((1024, 1024), Image.LANCZOS), ((i % 3) * 1024, (i // 3) * 1024))
for i, c in enumerate(['brown', 'blue', 'green']): AT.paste(Image.open(f'{AS}/eyes/materials/{c}_eye.png').convert('RGBA').resize((512, 512), Image.LANCZOS), (3072 + 512 * (i % 2), 512 * (i // 2)))
AT.paste(Image.open(AS + '/eyelashes/eyelashes01/eyelashes01.png').convert('RGBA').resize((512, 512)), (3584, 512))
for i, b in enumerate(BROW): AT.paste(neutral(Image.open(f'{AS}/eyebrows/{b}/{b}.png'), 110).resize((512, 512), Image.LANCZOS), (3072 + 512 * (i % 2), 1024 + 512 * (i // 2)))
AT.save(OUT + '/tex/detalles.webp', quality=88, method=5, exact=True, alpha_quality=95)
