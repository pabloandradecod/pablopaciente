# Exporta as poses (juntas 2D) de cada exercício para o motor 3D.
import sys, json
import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'desenhos'))
from boneco import montar
from catalogo import TODOS
def limpo(J):
    p = J['_p']
    return dict(j={k: [round(v[0], 3), round(v[1], 3)] for k, v in J.items() if not k.startswith('_')},
                vista=p.get('vista', 'lado'), rosto=p.get('rosto'), giro=p.get('giro'), T=p['T'], H=p.get('H', p['T']), x=p.get('x'), **(dict(meio=limpo(montar(p['meio']))) if p.get('meio') else {}))
out = []
for e in TODOS:
    c = e['cena']
    extra = dict(e.get('extra') or {})
    if extra.get('cuid'):
        q = extra['cuid']; extra['cuid'] = dict(ini=limpo(montar(q['inicio'])), fim=limpo(montar(q['fim'])), props=q.get('props', []))
    out.append(dict(**extra, slug=e['slug'], nome=e['nome'], ini=limpo(montar(c['inicio'])), fim=limpo(montar(c['fim'])),
                    props=c['props'], props_fim=c.get('props_fim', []), seta=c.get('seta', [])))
if __name__ == '__main__': json.dump(out, open('poses.json', 'w'), ensure_ascii=False)
if __name__ == "__main__": print(len(out), "exercícios")
