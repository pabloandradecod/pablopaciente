# Corpo de frente e de costas (fundo transparente) para o mapa da dor, e as cenas que simulam a câmera nos testes.
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'desenhos'))
from boneco import montar, A
from poses import em_pe_frente
from exportar import limpo
from math import pi

def cena(slug, ini, fim, az=0, fov=16):
    return dict(slug=slug, nome=slug, ini=limpo(montar(ini)), fim=limpo(montar(fim)), props=[], props_fim=[], seta=[], camera=dict(az=az, elev=0, fov=fov))
PE = dict(pN=A(273, 272, pe=330), pF=A(267, 268, pe=210))
neutro = em_pe_frente(T=90, H=90, bN=A(289, 284), bF=A(251, 256), **PE)
baixo = em_pe_frente(T=90, H=90, bN=A(276, 274), bF=A(264, 266), **PE)
alto = em_pe_frente(T=90, H=90, bN=A(420, 422), bF=A(130, 128), **PE)      # abdução: 150 e 140 graus
dir_ = em_pe_frente(T=112, H=110, bN=A(276, 274), bF=A(264, 266), **PE)
esq = em_pe_frente(T=72, H=74, bN=A(276, 274), bF=A(264, 266), **PE)
json.dump([cena('corpo-frente', neutro, neutro), cena('corpo-costas', neutro, neutro, az=pi),
           cena('teste-bracos', baixo, alto), cena('teste-lado-d', baixo, dir_), cena('teste-lado-e', baixo, esq)],
          open('corpo-mapa.json', 'w'), ensure_ascii=False)
