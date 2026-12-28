# Exercícios que só tinham foto parada (ou nada): completam o catálogo para todos terem animação 3D.
# "x" são os extras da pose, no mesmo formato no início e no fim:
#   ar (respiração), boca (graus), bacia (graus), giroT (giro do tronco), cai (joelhos para o lado), maoN/maoF (mão presa ao corpo), pernaN/pernaF.
from poses import *
from boneco import A, T, J
TAP = ('tapete', -95, 80)
BANCO = ('banco', -26, 26, 47)
def C(slug, nome, inicio, fim, props=(), props_fim=(), **extra):
    return dict(slug=slug, nome=nome, extra=extra, cena=dict(inicio=inicio, fim=fim, props=list(props), props_fim=list(props_fim), seta=[]))

# mãos apoiadas no próprio corpo (coordenadas do corpo em repouso: lado, altura, frente)
def mao(osso, p, palma=(0, 0, -1), dedos=(-1, .1, .1), polo=(1, -.5, -.3), curva=14):
    return dict(osso=osso, p=list(p), palma=list(palma), dedos=list(dedos), polo=list(polo), curva=curva)
barriga = lambda y=25, x=8.5: mao('spine04', (x, y, 17.2), dedos=(-1, .15, .05))
peito = lambda: mao('spine02', (8.5, 45, 18.4), dedos=(-1, .35, .0), polo=(1, -.7, -.1))
cintura_atras = lambda: mao('pelvis', (13.5, 19, -11.5), palma=(-.25, 0, 1), dedos=(-.75, -.65, -.1), polo=(.75, .1, -1))
quadril = lambda: mao('pelvis', (19.5, 18, 2), palma=(-1, 0, 0), dedos=(-.1, -.45, 1), polo=(1, .1, -.45), curva=22)
solta = lambda p, palma, dedos, polo=None, curva=12, de=None: {k: v for k, v in dict(p=list(p), palma=list(palma), dedos=list(dedos), polo=polo and list(polo), curva=curva, de=de).items() if v is not None}
RESP = [0.3, 1.9, 0.5, 2.3]
def dois(f, a, b): return f(x=a), f(x=b)

COMPLEMENTO = [
 # ---- respiração e báscula
 C('bascula-pelvica', 'Báscula pélvica deitada', costas(x=dict(bacia=-26, ar=.15, maoN=barriga(20), maoF=barriga(20))), costas(x=dict(bacia=20, ar=-.35, maoN=barriga(20), maoF=barriga(20))), [TAP], foco=[-50, 10, 112], tempo=[.5, 1.3, .9, 1.3]),
 C('bascula-pelvica-curta', 'Báscula pélvica curta (dias de crise)', costas(x=dict(bacia=-12, ar=.2)), costas(x=dict(bacia=9, ar=-.2)), [TAP], foco=[-50, 10, 112], tempo=[.5, 1.5, .8, 1.5]),
 C('respiracao-ativacao-centro', 'Respiração com ativação do centro', costas(x=dict(ar=.8, maoN=barriga(18), maoF=barriga(18))), costas(x=dict(ar=-.75, maoN=barriga(18), maoF=barriga(18))), [TAP, ('travesseiro_cabeca', 4)], tempo=RESP),
 C('respiracao-diafragmatica', 'Respiração diafragmática com relaxamento do assoalho pélvico', costas(x=dict(ar=-.2, maoN=barriga(24, 5))), costas(x=dict(ar=1.25, maoN=barriga(24, 5))), [TAP], tempo=RESP),
 C('respiracao-sentado', 'Respiração sentado (pausa no trabalho)', sentado(x=dict(ar=-.2, maoN=barriga(24, 4), maoF=peito())), sentado(x=dict(ar=1.25, maoN=barriga(24, 4), maoF=peito())), [('cadeira', -2)], tempo=RESP, az=.75),
 C('descanso-pernas-cadeira', 'Descanso com pernas apoiadas na cadeira', *[costas(pN=A(92, 178, pe=95), pF=A(92, 178, pe=95), x=dict(ar=a)) for a in (-.1, 1.0)], [('tapete', -60, 80), ('cadeira_pernas', -34, 46)], tempo=RESP),
 C('descanso-de-lado', 'Descanso deitado de lado (dias de crise)', *[de_lado(H=6, x=dict(ar=a,
     pernaN=dict(joelho=[-27, 27, 33], torn=[-60, 25, 12]), pernaF=dict(joelho=[-27, 8, 31], torn=[-60, 8, 10]),
     maoF=solta((73, 6, 20), (0, -1, 0), (.8, 0, -.6), (0, -.2, 1)), maoN=solta((30, 5, 36), (0, -1, 0), (.8, -.1, .5), (-.5, .7, .6)))) for a in (-.1, .9)],
   [TAP, ('travesseiro_cabeca', 5), ('travesseiro_joelhos', 11)], tempo=RESP),
 # ---- deitado
 C('dead-bug', 'Dead bug', costas(bN=A(90, 90), bF=A(91, 91), pN=A(90, 180, pe=95), pF=A(92, 180, pe=95)),
   costas(bN=A(90, 90), bF=A(20, 16), pN=A(162, 166, pe=80), pF=A(92, 180, pe=95)), [TAP]),
 C('joelho-ao-peito', 'Joelho ao peito deitado', costas(), costas(pN=A(64, 200, pe=180), bN=J('joelhoN', -3, -6, 'baixo'), bF=J('joelhoN', -5, -7, 'baixo')), [TAP], tempo=[.5, 1.3, 1.2, 1.3]),
 C('joelho-ao-peito-parcial', 'Joelho ao peito parcial (dias de crise)', costas(pF=A(180, 180, pe=90)), costas(pF=A(180, 180, pe=90), pN=A(100, 206, pe=180), bN=J('joelhoN', -1, -6, 'baixo'), bF=J('joelhoN', -3, -7, 'baixo')), [TAP], tempo=[.5, 1.4, 1.1, 1.4]),
 C('rotacao-lombar', 'Rotação lombar deitado', *[costas(x=dict(cai=c, maoN=solta((44, 5, 62), (0, -1, 0), (.15, 0, 1), (0, .3, .2)), maoF=solta((44, 5, -62), (0, -1, 0), (.15, 0, -1), (0, .3, -.2)))) for c in (0, 52)], [('tapete', -80, 80)], tempo=[.5, 1.4, .8, 1.4], elev=.32),
 C('quadriceps-rolo', 'Isometria de quadríceps com rolo sob o joelho',
   *[dict(pelvis=(0, 10), T=180, H=180, rosto=90, f=-1, bN=A(-2, 0), bF=A(-2, 0), pN=A(a, -a2, pe=p), pF=A(0, 0, pe=90)) for a, a2, p in ((9.5, 12, 80), (7.5, 3, 98))],
   [('tapete', -80, 95), ('toalha_rolo', 41, 6)], [('aperto', 'joelhoN')], tempo=[.6, .9, 1.4, .9]),
 # ---- em pé e sentado
 C('anjo-na-parede', 'Anjo na parede', *[em_pe_frente(x={k: solta((sx * px, py, -7), (0, 0, 1), (sx * .06, 1, 0), (sx * .9, -.6, -.1)) for k, sx in (('maoN', 1), ('maoF', -1))}) for px, py in ((47, 150), (33, 183))], [('parede_fundo', -12.5)], az=.3),
 C('extensao-lombar-em-pe', 'Extensão lombar em pé (pausa no trabalho)', em_pe(x=dict(maoN=cintura_atras(), maoF=cintura_atras())), em_pe(pelvis=(5, 83), T=108, H=116, rosto=24, pN=T(0, 2, 'dir'), pF=T(0, 2, 'dir'), x=dict(maoN=cintura_atras(), maoF=cintura_atras()))),
 C('inclinacao-lateral-em-pe', 'Inclinação lateral em pé (pausa no trabalho)', *[em_pe_frente(T=t, H=h, pN=T(14, 2, 'dir', pe=330), pF=T(-14, 2, 'esq', pe=210), bN=A(*b), x=dict(maoF=quadril())) for t, h, b in ((90, 90, (92, 96)), (112, 118, (124, 162)))]),
 C('rotacao-tronco-sentado', 'Rotação de tronco sentado (pausa no trabalho)', *[sentado_frente(x=dict(giroT=g, maoN=mao('spine02', (-5, 46, 19), dedos=(-1, .35, 0), polo=(.8, -.5, .6)), maoF=mao('spine02', (-5, 41, 20.5), dedos=(-1, .35, 0), polo=(.8, -.5, .6)))) for g in (0, 42)], [BANCO], elev=.24),
 C('sentar-levantar', 'Sentar e levantar da cadeira',
   sentado(pN=T(33, 4, 'dir', pe=0), pF=T(33, 4, 'dir', pe=0), bN=A(300, 330), bF=A(300, 330), meio=em_pe(pelvis=(6, 54), T=48, H=62, rosto=335, pN=T(33, 4, 'dir'), pF=T(33, 4, 'dir'), bN=A(330, 350), bF=A(330, 350))),
   em_pe(pelvis=(31, 85), pN=T(33, 4, 'dir'), pF=T(33, 4, 'dir')), [('cadeira', -2)], tempo=[.5, 1.5, .6, 1.8]),
 C('caminhada-curta', 'Caminhada curta (dias de crise)', em_pe(), em_pe(), [('chao_anda',)], ciclo=1.4),
 # ---- mandíbula (câmera perto do rosto)
 C('abertura-boca', 'Abertura controlada da boca com língua no céu da boca', *[sentado_frente(x=dict(boca=b)) for b in (0, 19)], [BANCO], foco=[0, -9, 62], tempo=[.6, 1.6, .6, 1.6]),
 C('relaxamento-mandibula', 'Relaxamento da mandíbula com respiração', *[sentado_frente(x=dict(boca=b, ar=a, maoN=barriga(24, 4), maoF=peito())) for b, a in ((1, 1.0), (4.5, -.2))], [BANCO], foco=[0, -30, 100], tempo=RESP),
 # ---- com ajuda do cuidador
 C('panturrilha-passiva', 'Alongamento passivo de panturrilha deitado',
   *[costas(joelhos=False, pelvis=(0, 62), pN=A(180, 180, pe=p), pF=A(180, 180, pe=100)) for p in (112, 68)], [('cama', -76, 80, 52)],
   cuid=dict(inicio=sentado(pelvis=(-137, 44), T=76, H=66, rosto=328, x=dict(maoN=solta((-7, -13, 2), (1, .3, 0), (-.25, 1, 0), (-.3, -.7, .8), 10, de='peN'), maoF=solta((-12, -8, -2), (.25, 1, 0), (1, .1, .2), (-.4, -1, -.6), 32, de='tornN'))),
             fim=sentado(pelvis=(-137, 44), T=70, H=62, rosto=326, x=dict(maoN=solta((-9.5, -11, 2), (1, -.1, 0), (.15, 1, 0), (-.3, -.7, .8), 10, de='peN'), maoF=solta((-12, -8, -2), (.25, 1, 0), (1, .1, .2), (-.4, -1, -.6), 32, de='tornN'))), props=[('cadeira', -139)]), foco=[-134, 12, 110], tempo=[.6, 1.4, 1.2, 1.4]),
 C('punho-dedos-passivo', 'Alongamento passivo de punho, dedos e cotovelo',
   *[sentado(pelvis=(36, 44), f=-1, rosto=180, T=88, H=88, pN=A(178, 270, pe=180), pF=A(180, 270, pe=180), bF=T(4, 50, 'baixo'), bN=A(*b), x=dict(maoN=dict(palma=list(pl), dedos=list(dd), curva=cv))) for b, pl, dd, cv in (((236, 172), (0, -1, 0), (-1, -.25, 0), 48), ((208, 186), (-.93, -.35, 0), (-.35, .93, 0), 4))], [('cadeira', 38, -1)],
   cuid=dict(inicio=sentado(pelvis=(-74, 44), T=80, H=74, rosto=335, x=dict(maoN=solta((-9, -4, 2), (.4, 1, 0), (1, 0, .1), (-.2, -.8, -.6), 30, de='maoN'), maoF=solta((1, -9, -4), (.1, 1, .1), (.85, .1, .5), (-.3, -1, -.5), 35, de='maoN'))),
             fim=sentado(pelvis=(-74, 44), T=74, H=68, rosto=332, x=dict(maoN=solta((-9, 1, 0), (.93, .35, 0), (-.3, .95, 0), (-.2, -.8, -.6), 8, de='maoN'), maoF=solta((1, -9, -4), (.1, 1, .1), (.85, .1, .5), (-.3, -1, -.5), 35, de='maoN'))), props=[('cadeira', -76)]), foco=[-43, -31, 92], tempo=[.6, 1.5, 1.2, 1.5]),
 C('ponta-do-pe', 'Levantar a ponta do pé com ajuda',
   *[sentado(pelvis=(36, 44), f=-1, rosto=200, bN=T(4, 50, 'baixo'), bF=T(8, 50, 'baixo'), pN=A(178, 270, pe=p), pF=A(180, 270, pe=180)) for p in (180, 146)], [('cadeira', 38, -1)],
   cuid=dict(inicio=em_pe(pelvis=(-86, 32), T=27, H=48, rosto=336, pN=A(-42, 180, pe=180), pF=A(-42, 180, pe=180), x=dict(maoN=solta((-6, 5.5, 2), (0, -1, 0), (1, 0, 0), (-.4, .3, .9), 30, de='peN'), maoF=solta((-2, 8, -7), (0, -.2, 1), (1, -.5, .3), (-.4, .5, -.8), 24, de='tornN'))),
             fim=em_pe(pelvis=(-86, 32), T=28, H=48, rosto=336, pN=A(-42, 180, pe=180), pF=A(-42, 180, pe=180), x=dict(maoN=solta((-2.3, 7.5, 2), (-.55, -.83, 0), (.83, -.56, 0), (-.4, .3, .9), 30, de='peN'), maoF=solta((-2, 8, -7), (0, -.2, 1), (1, -.5, .3), (-.4, .5, -.8), 24, de='tornN')))), foco=[-54, -96, 84], tempo=[.6, 1.5, .5, 1.5]),
]
