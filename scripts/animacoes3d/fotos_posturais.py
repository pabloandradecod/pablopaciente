# Duas "fotos" posturais de demonstração feitas com o manequim 3D (nenhum paciente real).
import sys, json
import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'desenhos'))
from boneco import montar, A, T
from poses import em_pe, em_pe_frente
from exportar import limpo
# Frente: tronco inclinado (ombros e pelve desnivelados), cabeça deslocada; pés no chão por cinemática inversa.
fr = em_pe_frente(T=87.6, H=90.8, pelvis=(1.5, 84), pN=A(271.2, 271.2, pe=330), pF=A(268.6, 268.6, pe=210),
                  bN=A(274, 271), bF=A(268, 268))
# Perfil direito: cabeça anteriorizada, tronco levemente para trás, joelhos estendidos.
la = em_pe(T=94, H=71, rosto=-4, pelvis=(3, 84), pN=A(268, 272, pe=0), pF=A(269, 273, pe=0),
           bN=A(266, 280), bF=A(268, 282))
out = []
for slug, p in [('postura-frente', fr), ('postura-lado', la)]:
    j = limpo(montar(p))
    out.append(dict(slug=slug, nome=slug, ini=j, fim=j, props=[], props_fim=[], seta=[], camera=dict(az=0, elev=0, fov=16)))
json.dump(out, open('fotos-posturais.json', 'w'), ensure_ascii=False)
print('ok')
