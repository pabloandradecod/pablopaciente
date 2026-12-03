import { REGIOES_POSTURA } from '../../lib/assistente.js'

// Mapa do corpo com as regiões dos achados posturais acesas pela intensidade.
// Vista de frente: o lado direito do paciente fica à esquerda do desenho.
const COR = { Leve: '#F4C542', Moderada: '#FF9F43', Acentuada: '#FF5A5F' }
const ORDEM = { Leve: 1, Moderada: 2, Acentuada: 3 }
const NEUTRO = { fill: 'rgba(127,231,220,0.08)', stroke: 'rgba(127,231,220,0.38)' }

// Formas de cada região: [lado do paciente ('d', 'e' ou 'c' de central), elemento SVG]
const FORMAS = {
  'Cabeça e pescoço': [
    ['c', <ellipse key="cab" cx="100" cy="36" rx="19" ry="23" />],
    ['c', <rect key="pes" x="91" y="57" width="18" height="14" rx="5" />]
  ],
  'Ombros e escápulas': [
    ['d', <path key="od" d="M84 74 Q62 72 54 84 Q50 94 56 100 L74 96 Z" />],
    ['e', <path key="oe" d="M116 74 Q138 72 146 84 Q150 94 144 100 L126 96 Z" />]
  ],
  'Coluna torácica': [['c', <path key="tor" d="M76 78 L124 78 Q128 100 124 140 L76 140 Q72 100 76 78 Z" />]],
  'Coluna lombar': [['c', <path key="lom" d="M77 143 L123 143 Q122 162 124 180 L76 180 Q78 162 77 143 Z" />]],
  Pelve: [['c', <path key="pel" d="M75 183 L125 183 Q132 196 130 210 L70 210 Q68 196 75 183 Z" />]],
  Quadril: [
    ['d', <circle key="qd" cx="72" cy="212" r="11" />],
    ['e', <circle key="qe" cx="128" cy="212" r="11" />]
  ],
  Joelhos: [
    ['d', <ellipse key="jd" cx="84" cy="292" rx="11" ry="12" />],
    ['e', <ellipse key="je" cx="116" cy="292" rx="11" ry="12" />]
  ],
  'Pés e tornozelos': [
    ['d', <path key="pd" d="M76 352 L92 352 L94 366 Q94 374 84 374 L70 374 Q64 372 68 366 Z" />],
    ['e', <path key="pe" d="M108 352 L124 352 L132 366 Q136 372 130 374 L116 374 Q106 374 106 366 Z" />]
  ]
}
// Partes sem região própria (só contorno)
const BASE = [
  <path key="bd" d="M56 100 Q50 140 52 176 L60 178 Q62 140 70 104 Z" />,
  <path key="be" d="M144 100 Q150 140 148 176 L140 178 Q138 140 130 104 Z" />,
  <path key="md" d="M51 180 Q48 196 54 204 Q60 200 60 182 Z" />,
  <path key="me" d="M149 180 Q152 196 146 204 Q140 200 140 182 Z" />,
  <path key="cd" d="M72 214 Q70 250 76 280 L94 280 Q98 250 99 214 Z" />,
  <path key="ce" d="M128 214 Q130 250 124 280 L106 280 Q102 250 101 214 Z" />,
  <path key="pnd" d="M75 304 Q74 330 77 350 L92 350 Q95 330 94 304 Z" />,
  <path key="pne" d="M125 304 Q126 330 123 350 L108 350 Q105 330 106 304 Z" />
]

// Corpo pequeno com uma única região acesa (cartão de cada achado).
export function MiniCorpo({ regiao, lado, cor = COR.Leve }) {
  const l = lado === 'Direito' ? 'd' : lado === 'Esquerdo' ? 'e' : 'ambos'
  const geral = regiao === 'Tronco (alinhamento geral)'
  return (
    <svg viewBox="40 6 120 380" className="mx-auto block h-auto w-full" aria-hidden="true">
      <g fill={NEUTRO.fill} stroke={NEUTRO.stroke} strokeWidth="1.4">{BASE}</g>
      {Object.entries(FORMAS).map(([r, formas]) =>
        formas.map(([ld, el], i) => {
          const aceso = r === regiao && (ld === 'c' || l === 'ambos' || ld === l)
          return (
            <g key={`${r}-${i}`} fill={aceso ? cor : NEUTRO.fill} fillOpacity={aceso ? 0.85 : 1} stroke={aceso ? cor : NEUTRO.stroke} strokeWidth={aceso ? 2.4 : 1.4}>
              {el}
            </g>
          )
        })
      )}
      <line x1="100" y1="64" x2="100" y2="208" stroke={geral ? cor : 'rgba(127,231,220,0.3)'} strokeWidth={geral ? 4 : 1.2} strokeDasharray="6 4" />
    </svg>
  )
}

function porRegiao(achados) {
  const mapa = {}
  for (const a of achados || []) {
    const r = mapa[a.regiao] || (mapa[a.regiao] = { n: 0, max: null, lados: new Set() })
    r.n++
    if (!r.max || ORDEM[a.intensidade] > ORDEM[r.max]) r.max = a.intensidade
    r.lados.add(a.lado === 'Direito' ? 'd' : a.lado === 'Esquerdo' ? 'e' : 'ambos')
  }
  return mapa
}

export default function MapaAchados({ achados = [], estatico = false }) {
  const mapa = porRegiao(achados)
  if (!achados.length) return null
  const acende = (regiao, lado) => {
    const r = mapa[regiao]
    if (!r) return null
    if (lado === 'c' || r.lados.has('ambos')) return r.max
    return r.lados.has(lado) ? r.max : null
  }
  const contagem = Object.fromEntries(Object.keys(COR).map((k) => [k, achados.filter((a) => a.intensidade === k).length]))
  const geral = mapa['Tronco (alinhamento geral)']
  const comAchado = REGIOES_POSTURA.filter((r) => mapa[r])
  const semAchado = REGIOES_POSTURA.length - comAchado.length

  return (
    <div className="quebra-evitar overflow-hidden rounded-3xl bg-gradient-to-br from-[#062628] via-[#0A4247] to-[#0E5C62] p-4 text-white shadow-lg">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#7FE7DC]">Mapa dos achados</h3>
        <span className="text-[10px] font-bold text-white/50">vista de frente</span>
      </div>
      <div className="mt-3 grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-3">
        <svg viewBox="40 6 120 380" className="mx-auto w-full max-w-[170px]" role="img" aria-label="Mapa do corpo com as regiões dos achados posturais">
          <defs>
            <filter id="mapa-brilho" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3.2" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <g fill={NEUTRO.fill} stroke={NEUTRO.stroke} strokeWidth="1">{BASE}</g>
          {Object.entries(FORMAS).map(([regiao, formas]) =>
            formas.map(([lado, el], i) => {
              const int = acende(regiao, lado)
              const cor = int && COR[int]
              return (
                <g
                  key={`${regiao}-${i}`}
                  fill={cor || NEUTRO.fill}
                  fillOpacity={cor ? 0.62 : 1}
                  stroke={cor || NEUTRO.stroke}
                  strokeWidth={cor ? 1.6 : 1}
                  filter={cor && !estatico ? 'url(#mapa-brilho)' : undefined}
                  className={cor && !estatico ? 'seg-tratado' : undefined}
                >
                  {el}
                </g>
              )
            })
          )}
          {/* Alinhamento geral do tronco: eixo aceso */}
          <line x1="100" y1="64" x2="100" y2="208" stroke={geral ? COR[geral.max] : 'rgba(127,231,220,0.35)'} strokeWidth={geral ? 2.2 : 1} strokeDasharray="4 3" filter={geral && !estatico ? 'url(#mapa-brilho)' : undefined} />
          <text x="77" y="386" fontSize="9" fontWeight="800" fill="rgba(255,255,255,0.55)" textAnchor="middle">D</text>
          <text x="123" y="386" fontSize="9" fontWeight="800" fill="rgba(255,255,255,0.55)" textAnchor="middle">E</text>
        </svg>

        <div className="min-w-0 space-y-1.5">
          {comAchado.map((r) => {
            const info = mapa[r]
            return (
              <div key={r} className="flex items-center gap-2 rounded-xl bg-white/[0.06] px-2.5 py-1.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: COR[info.max], boxShadow: `0 0 10px ${COR[info.max]}` }} />
                <span className="min-w-0 flex-1 text-[11.5px] font-bold leading-tight">{r}</span>
                <span className="shrink-0 text-[10px] font-bold text-white/60">{info.n}</span>
              </div>
            )
          })}
          {semAchado > 0 && <p className="px-1 text-[10.5px] text-white/45">{semAchado} {semAchado === 1 ? 'região' : 'regiões'} sem achados</p>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/10 pt-3">
        {Object.entries(COR).map(([k, c]) => (
          <span key={k} className="flex items-center gap-1.5 rounded-full bg-white/[0.07] px-2.5 py-1 text-[11px] font-bold">
            <span className="h-2 w-2 rounded-full" style={{ background: c }} />
            {k} <span className="text-white/55">{contagem[k]}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

// Só a silhueta com as regiões acesas (sem legenda), para a capa do PDF.
export function SilhuetaAchados({ achados = [], className = '' }) {
  const mapa = porRegiao(achados)
  const acende = (regiao, lado) => {
    const r = mapa[regiao]
    if (!r) return null
    if (lado === 'c' || r.lados.has('ambos')) return r.max
    return r.lados.has(lado) ? r.max : null
  }
  return (
    <svg viewBox="40 6 120 380" className={className} aria-hidden="true">
      <g fill="rgba(127,231,220,0.07)" stroke="rgba(127,231,220,0.45)" strokeWidth="1">{BASE}</g>
      {Object.entries(FORMAS).map(([regiao, formas]) =>
        formas.map(([lado, el], i) => {
          const cor = COR[acende(regiao, lado)]
          return (
            <g key={`${regiao}-${i}`} fill={cor || 'rgba(127,231,220,0.07)'} fillOpacity={cor ? 0.75 : 1} stroke={cor || 'rgba(127,231,220,0.45)'} strokeWidth={cor ? 1.6 : 1}>
              {el}
            </g>
          )
        })
      )}
      <line x1="100" y1="10" x2="100" y2="380" stroke="#F4C542" strokeWidth="1" strokeDasharray="4 4" opacity="0.6" />
    </svg>
  )
}
