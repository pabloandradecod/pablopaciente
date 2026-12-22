# Monta o personagem (malha, pesos, roupas, cabelo, tênis) a partir dos recursos CC0 do MakeHuman.
# uso: python3 preparar_modelo.py <makehuman/data> <makehuman-data/public/data>
import sys, json, os, shutil
import numpy as np
from PIL import Image
MH, PX = sys.argv[1], sys.argv[2]
SAI = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'modelo')

# ---------------------------------------------------------------- malha base
V, VT, faces, grupo = [], [], [], None
for l in open(f'{MH}/3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': grupo = p[1]
    elif p[0] == 'f' and grupo == 'body':
        q = [tuple(int(k or 0) for k in x.split('/')[:2]) for x in p[1:]]
        faces.append(([a[0] - 1 for a in q], [a[1] - 1 for a in q]))
V = np.array(V); VT = np.array(VT)
def alvo(nome, k):
    for l in open(f'{MH}/targets/macrodetails/{nome}.target'):
        if l[0] == '#' or not l.strip(): continue
        p = l.split(); V[int(p[0])] += k * np.array([float(x) for x in p[1:4]])
alvo('caucasian-male-young', 1.0)
alvo('universal-male-young-maxmuscle-averageweight', 0.42)
alvo('universal-male-young-maxmuscle-minweight', 0.18)
alvo('proportions/male-young-averagemuscle-averageweight-idealproportions', 0.2)
V *= 10.0                                    # decímetros -> cm
rig = json.load(open(f'{MH}/rigs/default.mhskel'))
pesos = json.load(open(f'{MH}/rigs/default_weights.mhw'))['weights']
junta = {k: V[v].mean(0) for k, v in rig['joints'].items()}
ossos = {k: dict(pai=b['parent'], a=junta[b['head']], b=junta[b['tail']]) for k, b in rig['bones'].items()}

# ---------------------------------------------------------------- agrupa os 163 ossos nos que o motor move
def grupo_osso(n):
    s = '.' + n[-1] if n[-2:] in ('.L', '.R') else ''
    b = n[:-2] if s else n
    if b in ('root', 'spine05', 'pelvis'): return 'pelvis'
    if b in ('spine04', 'spine03', 'spine02', 'spine01'): return b
    if b == 'breast': return 'spine02'
    if b in ('neck01', 'neck02', 'neck03'): return b
    if b in ('clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist', 'upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot'): return b + s
    if b.startswith('metacarpal'): return 'wrist' + s
    if b.startswith('finger'): return b + s
    if b.startswith('toe'): return 'dedos' + s
    p = n
    while p:                                     # tudo o que pende da mandíbula abre junto
        if p == 'jaw': return 'jaw'
        p = rig['bones'][p]['parent']
    return 'head'
nomes = []; idx = {}
W = {}
for n, lst in pesos.items():
    g = grupo_osso(n)
    if g not in idx: idx[g] = len(nomes); nomes.append(g)
    for v, w in lst: W.setdefault(v, {}); W[v][idx[g]] = W[v].get(idx[g], 0) + w
NB = len(nomes)
Wm = np.zeros((len(V), NB))
for v, d in W.items():
    for b, w in d.items(): Wm[v, b] = w
s = Wm.sum(1, keepdims=True); Wm = np.where(s > 0, Wm / np.maximum(s, 1e-9), 0)

# ---------------------------------------------------------------- subdivisão (Catmull-Clark) do corpo
def subdividir(P, W_, F, UV, FT):
    n = len(P); ed = {}; fp = np.array([P[f].mean(0) for f in F]); fw = np.array([W_[f].mean(0) for f in F])
    ef = {}
    for i, f in enumerate(F):
        for k in range(len(f)):
            e = tuple(sorted((f[k], f[(k + 1) % len(f)]))); ef.setdefault(e, []).append(i)
    en = {e: i for i, e in enumerate(ef)}
    EP = np.zeros((len(ef), 3)); EW = np.zeros((len(ef), W_.shape[1]))
    soma = np.zeros((n, 3)); val = np.zeros(n); borda = {}
    for e, fs in ef.items():
        m = (P[e[0]] + P[e[1]]) / 2; i = en[e]
        EP[i] = m if len(fs) != 2 else (m * 2 + fp[fs[0]] + fp[fs[1]]) / 4
        EW[i] = (W_[e[0]] + W_[e[1]]) / 2
        for v in e: soma[v] += m; val[v] += 1
        if len(fs) != 2:
            for v in e: borda.setdefault(v, []).append(m)
    fs_ = np.zeros((n, 3)); fc = np.zeros(n)
    for i, f in enumerate(F):
        for v in f: fs_[v] += fp[i]; fc[v] += 1
    NP = P.copy()
    for v in range(n):
        if v in borda: NP[v] = P[v] * .75 + np.mean(borda[v], 0) * .25
        elif val[v] > 0:
            k = val[v]; NP[v] = (fs_[v] / fc[v] + 2 * soma[v] / k + (k - 3) * P[v]) / k
    P2 = np.vstack([NP, EP, fp]); W2 = np.vstack([W_, EW, fw])
    # UV (linear, por costura)
    nt = len(UV); et = {}; T2 = [UV]; extra = []
    def et_i(a, b):
        e = tuple(sorted((a, b)))
        if e not in et: et[e] = nt + len(extra); extra.append((UV[a] + UV[b]) / 2)
        return et[e]
    F2, FT2 = [], []
    for i, (f, t) in enumerate(zip(F, FT)):
        c = nt + len(extra); extra.append(np.mean([UV[x] for x in t], 0)); k = len(f)
        for j in range(k):
            e1 = n + en[tuple(sorted((f[j], f[(j + 1) % k])))]; e0 = n + en[tuple(sorted((f[j - 1], f[j])))]
            F2.append([f[j], e1, n + len(ef) + i, e0]); FT2.append([t[j], et_i(t[j], t[(j + 1) % k]), c, et_i(t[j - 1], t[j])])
    return P2, W2, F2, np.vstack([UV, np.array(extra)]), FT2
F = [f[0] for f in faces]; FT = [f[1] for f in faces]
usados = sorted({v for f in F for v in f}); rem = {v: i for i, v in enumerate(usados)}
P0 = V[usados]; W0 = Wm[usados]; F0 = [[rem[v] for v in f] for f in F]
P, Wb, F2, UV, FT2 = subdividir(P0, W0, F0, VT, FT)
Q = np.array(F2)

def normais(P, Q):
    n = np.cross(P[Q[:, 2]] - P[Q[:, 0]], P[Q[:, 3]] - P[Q[:, 1]]); N = np.zeros_like(P)
    for k in range(4): np.add.at(N, Q[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
def arestas(Q): return np.unique(np.sort(np.vstack([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]]]), 1), axis=0)
def lapl(P, A, it, k=0.5, m=None):
    g = np.bincount(A.ravel(), minlength=len(P)).clip(1)[:, None]
    for _ in range(it):
        S = np.zeros_like(P); np.add.at(S, A[:, 0], P[A[:, 1]]); np.add.at(S, A[:, 1], P[A[:, 0]])
        d = (S / g - P) * k; P = P + (d if m is None else d * m)
    return P
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
A = arestas(Q); N = normais(P, Q)

# ---------------------------------------------------------------- parâmetros da roupa (coordenadas da pose de repouso)
def somaW(W_, *pref): return W_[:, [i for i, n in enumerate(nomes) if n.startswith(pref)]].sum(1)
ombro, cot = ossos['upperarm01.L']['a'], ossos['lowerarm01.L']['a']
quad, joe = ossos['upperleg01.L']['a'], ossos['lowerleg01.L']['a']
pesc = ossos['neck01']['a']
def params(P, W_):
    ab = np.c_[np.abs(P[:, 0]), P[:, 1:]]; d = cot - ombro
    u = ((ab - ombro) @ d) / (d @ d)
    arm = somaW(W_, 'upperarm', 'lowerarm', 'wrist', 'finger')
    leg = (quad[1] - P[:, 1]) / (quad[1] - joe[1])     # 0 no quadril, 1 no joelho
    e = ossos['head']['a'] - pesc; e = e / np.linalg.norm(e); r = P - pesc
    d = np.linalg.norm(r - np.clip(r @ e, -3, 30)[:, None] * e, axis=1)     # distância ao eixo do pescoço
    col = np.where(P[:, 1] > pesc[1] - 17, 7.9 - d + 3 * np.clip(P[:, 1] - pesc[1] - 3, 0, 20), -9)  # gola redonda: > 0 é pescoço
    cabw = somaW(W_, 'neck', 'head', 'jaw')
    col = np.where(somaW(W_, 'head', 'jaw') > .25, 9, np.minimum(col, 9))
    return u, arm, leg, col, cabw
u, arm, leg, col, cabw = params(P, Wb)

# camiseta: casca do corpo, alisada (sem marcar músculo/umbigo) e afastada da pele
def casca(sel, it, folga):
    fq = np.array([all(sel[v] for v in q) for q in Q]); q = Q[fq]; us = np.unique(q); r = -np.ones(len(P), int); r[us] = np.arange(len(us))
    q2 = r[q]; p = P[us]; a = arestas(q2); cnt = {}
    for e in np.sort(np.vstack([q2[:, [0, 1]], q2[:, [1, 2]], q2[:, [2, 3]], q2[:, [3, 0]]]), 1).tolist(): cnt[tuple(e)] = cnt.get(tuple(e), 0) + 1
    mov = np.ones(len(p)); 
    for e, c in cnt.items():
        if c == 1: mov[list(e)] = 0
    n0 = N[us]; s = lapl(p, a, it, .5, mov[:, None]); n1 = normais(s, q2)
    f = folga(us)
    for _ in range(4):                       # garante a folga mínima sobre a pele
        d = ((s - p) * n0).sum(1); s = s + n0 * np.maximum(0, f - d)[:, None]; s = lapl(s, a, 3, .5, mov[:, None])
    d = ((s - p) * n0).sum(1); s = s + n0 * np.maximum(0, f * .75 - d)[:, None]
    return s, us, q2, a
BAINHA = 0.10
folga_c = lambda i: 0.55 + 1.15 * smooth(quad[1] + 34, quad[1] + 6, P[i, 1]) * (arm[i] < .5) + 0.75 * smooth(.1, .75, u[i]) * (arm[i] > .5)
Pc, uc, Qc, Ac = casca(((arm < .5) | (u < .95)) & (leg < .34) & (col < 2.2), 26, folga_c)
folga_s = lambda i: 0.7 + 1.5 * smooth(0.0, .62, leg[i])
Ps, us_, Qs, As = casca((leg < .92) & (leg > -.55) & (arm < .5), 34, folga_s)

partes = {}
def add(nome, P, W_, tri_v, tri_t, UV, extra, A):
    o = np.argsort(-W_, 1)[:, :4]; w = np.take_along_axis(W_, o, 1); w = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
    chaves = np.unique(np.c_[tri_v.ravel(), tri_t.ravel()], axis=0, return_inverse=True)
    rv, inv = chaves[0], chaves[1].reshape(-1)
    partes[nome] = dict(P=P.astype('f4'), I=o.astype('u1'), W=w.astype('f4'), X=extra.astype('f4'), RV=rv[:, 0].astype('u4'), UV=UV[rv[:, 1]].astype('f4'), T=inv.astype('u4'), A=A.astype('u4'))
def tris(Q): Q = np.asarray(Q); return np.vstack([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
# dentro da boca: a "gola" (9 na cabeça) guarda também a profundidade atrás dos lábios, para escurecer
for i in np.where((np.abs(P[:, 0]) < 4.4) & (P[:, 1] > np.where(np.abs(P[:, 0]) > 2.6, 73.8, 72)) & (P[:, 1] < 77.5) & (P[:, 2] > 7.5) & (N[:, 1] > -.75))[0]:
    d = (np.abs(P[:, 0] - P[i, 0]) < .35) & (np.abs(P[:, 1] - P[i, 1]) < .35); col[i] = 9 + max(0, P[d, 2].max() - P[i, 2], 1.6 if N[i, 0] * np.sign(P[i, 0]) < -.4 and P[i, 2] < 14 else 0)
X = np.c_[u, arm, leg, col]
Ps, Ws, Fs, _, _ = subdividir(Ps, Wb[us_], Qs.tolist(), np.zeros((len(Ps), 2)), Qs.tolist()); Qs = np.array(Fs); As = arestas(Qs); Xs = np.stack(params(Ps, Ws)[:4], 1)
add('corpo', P, Wb, tris(Q), tris(FT2), UV, X, A)
add('camisa', Pc, Wb[uc], tris(Qc), tris(Qc), np.zeros((len(Pc), 2)), X[uc], Ac)
add('short', Ps, Ws, tris(Qs), tris(Qs), np.zeros((len(Ps), 2)), Xs, As)

# ---------------------------------------------------------------- acessórios presos à malha base (mhclo)
def proxy(nome, cam, tex=None, sub=False, inf=0.0, preso=None):
    j = json.load(open(f'{PX}/proxies/{cam}')); R_, w, off = np.array(j['ref_vIdxs']), np.array(j['weights']), np.array(j['offsets']) * 10
    p = (V[R_] * w[..., None]).sum(1) + off; ww = np.clip((Wm[R_] * w[..., None]).sum(1), 0, None); ww /= np.maximum(ww.sum(1, keepdims=True), 1e-9)
    if preso: ww[:] = 0; ww[:, idx[preso]] = 1
    uv = np.array(j['uvs'][0]).reshape(-1, 2); f = j['faces']; i = 0; qv, qt = [], []
    while i < len(f):
        t = f[i]; i += 1; n = 4 if t & 1 else 3; v = f[i:i + n]; i += n
        if t & 2: i += 1
        if t & 4: i += 1
        k = v
        if t & 8: k = f[i:i + n]; i += n
        if t & 16: i += 1
        if t & 32: i += n
        if t & 64: i += 1
        if t & 128: i += n
        if n == 3: v, k = v + v[2:], k + k[2:]
        qv.append(v); qt.append(k)
    if nome == 'dentes':                          # cada arcada presa inteira ao seu osso
        g = np.arange(len(p))
        lig = [(v[k], v[(k + 1) % len(v)]) for v in qv for k in range(len(v))]; A_ = np.array(lig)
        while True:                               # componentes ligados: cada dente ou gengiva por inteiro
            n = g.copy(); np.minimum.at(n, A_[:, 0], g[A_[:, 1]]); np.minimum.at(n, A_[:, 1], g[A_[:, 0]])
            if (n == g).all(): break
            g = n
        q = p[:, 1] + .18 * (p[:, 2] - 10.2); cima = q > 76.05   # plano de mordida, um pouco inclinado (vale para a gengiva)
        for k in np.unique(g):
            if (g == k).sum() < 500: cima[g == k] = q[g == k].min() > 75.45
        ww[:] = 0; ww[cima, idx['head']] = 1; ww[~cima, idx['jaw']] = 1
    if sub:
        p, ww, qv, uv, qt = subdividir(p, ww, [list(dict.fromkeys(v)) for v in qv], uv, [t[:len(set(v))] for v, t in zip(qv, qt)])
    qv, qt = np.array(qv), np.array(qt)
    if inf: p = p + normais(p, qv) * inf
    T_v, T_t = tris(qv), tris(qt); ok = (T_v[:, 0] != T_v[:, 1]) & (T_v[:, 1] != T_v[:, 2]) & (T_v[:, 0] != T_v[:, 2])
    add(nome, p, ww, T_v[ok], T_t[ok], uv, np.zeros((len(p), 4)), arestas(qv))
    if tex: Image.open(f'{PX}/{tex}').convert('RGBA').save(f'{SAI}/{nome}.png')
os.makedirs(SAI, exist_ok=True)
proxy('tenis', 'clothes/shoes05/shoes05.json', sub=True)
proxy('cabelo', 'hair/short02/short02.json', 'proxies/hair/short02/textures/short02_diffuse.png')
proxy('olhos', 'eyes/HighPolyEyes/HighPolyEyes.json', 'proxies/eyes/HighPolyEyes/textures/brown_eye.png')
proxy('sobrancelha', 'eyebrows/eyebrow001/eyebrow001.json', 'proxies/eyebrows/eyebrow001/textures/eyebrow001.png')
proxy('dentes', 'teeth/Teeth_Base/Teeth_Base.json', 'proxies/teeth/Teeth_Base/textures/teeth.png')
proxy('lingua', 'tongue/tongue01/tongue01.json', preso='head')      # língua no céu da boca: fica com a parte de cima
Image.open(f'{PX}/skins/young_caucasian_male/textures/young_lightskinned_male_diffuse.png').convert('RGB').save(f'{SAI}/pele.jpg', quality=93)

# ---------------------------------------------------------------- grava
buf = b''; cab = dict(ossos=nomes, partes={}, juntas={k: [round(float(x), 3) for x in o['a']] + [round(float(x), 3) for x in o['b']] for k, o in ossos.items() if grupo_osso(k) not in ('head', 'jaw') or k in ('head', 'jaw')})
for n, d in partes.items():
    c = {}
    for k, a in d.items():
        if len(buf) % 4: buf += b'\0' * (4 - len(buf) % 4)
        c[k] = [len(buf), a.size, a.dtype.str[1:]]; buf += a.tobytes()
    cab['partes'][n] = c
open(f'{SAI}/personagem.bin', 'wb').write(buf); json.dump(cab, open(f'{SAI}/personagem.json', 'w'))
print(NB, {n: len(d['P']) for n, d in partes.items()}, round(len(buf) / 1e6, 1), 'MB', 'altura', P[:, 1].max() - P[:, 1].min())
for k in ('upperarm01.L', 'lowerarm01.L', 'wrist.L', 'upperleg01.L', 'lowerleg01.L', 'foot.L', 'toe1-1.L', 'neck01', 'head', 'spine05', 'spine01', 'clavicle.L'): print(k, ossos[k]['a'].round(1), ossos[k]['b'].round(1))
print('min y', P[:, 1].min(), 'topo', P[:, 1].max())
