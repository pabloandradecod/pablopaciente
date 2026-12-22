import { useId, useState } from 'react'
import { ALT, COSTAS, FRENTE, LARG, NIVEIS, REGIOES } from '../../lib/corpo.js'
import { toque } from './comum.jsx'

const lado = { frente: FRENTE, costas: COSTAS }

// Uma vista do corpo com o calor da dor pintado só em cima do corpo (a própria imagem serve de máscara).
export function Corpo({ vista, mapa = {}, aoTocar, className = '' }) {
  const id = useId().replace(/\W/g, '')
  const img = `/corpo/${vista}.webp`
  const tocar = (e) => {
    const b = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - b.left) / b.width) * LARG
    const y = ((e.clientY - b.top) / b.height) * ALT
    const [r, d] = lado[vista].map((q) => [q, Math.hypot(q.x - x, q.y - y) / q.r]).sort((a, c) => a[1] - c[1])[0]
    if (d < 1.5) aoTocar(r.id)
  }
  return (
    <div className={`relative ${className}`} style={{ aspectRatio: `${LARG} / ${ALT}` }}>
      <img src={img} alt={vista === 'frente' ? 'Corpo visto de frente' : 'Corpo visto de costas'} className="absolute inset-0 h-full w-full select-none" draggable="false" />
      <div className="pointer-events-none absolute inset-0 mix-blend-multiply" style={{ maskImage: `url(${img})`, WebkitMaskImage: `url(${img})`, maskSize: '100% 100%', WebkitMaskSize: '100% 100%' }}>
        <svg viewBox={`0 0 ${LARG} ${ALT}`} className="h-full w-full" aria-hidden="true">
          <defs>
            {Object.entries(NIVEIS).map(([n, v]) => (
              <radialGradient key={n} id={`${id}-${n}`}><stop offset="0" stopColor={v.cor} /><stop offset=".55" stopColor={v.cor} stopOpacity=".85" /><stop offset="1" stopColor={v.cor} stopOpacity="0" /></radialGradient>
            ))}
          </defs>
          {lado[vista].filter((r) => mapa[r.id]).map((r) => <circle key={`${r.id}${mapa[r.id]}`} className="pa-pop" cx={r.x} cy={r.y} r={r.r * 1.35} fill={`url(#${id}-${mapa[r.id]})`} />)}
        </svg>
      </div>
      <svg viewBox={`0 0 ${LARG} ${ALT}`} className={`absolute inset-0 h-full w-full ${aoTocar ? 'cursor-pointer touch-manipulation' : 'pointer-events-none'}`} onClick={aoTocar ? tocar : undefined} role={aoTocar ? 'group' : undefined} aria-hidden={aoTocar ? undefined : 'true'}>
        {lado[vista].filter((r) => mapa[r.id]).map((r) => (
          <g key={r.id}>
            <circle className="pa-pulso" cx={r.x} cy={r.y} r="16" fill="none" stroke={NIVEIS[mapa[r.id]].cor} strokeWidth="5" />
            <circle cx={r.x} cy={r.y} r="13" fill={NIVEIS[mapa[r.id]].cor} stroke="#fff" strokeWidth="5" />
          </g>
        ))}
        {aoTocar && lado[vista].map((r) => (
          <circle
            key={r.id} cx={r.x} cy={r.y} r={r.r * 0.8} fill="transparent" className="regiao-corpo" role="button" tabIndex={0}
            aria-label={`${r.nome}: ${mapa[r.id] ? `dor ${NIVEIS[mapa[r.id]].nome.toLowerCase()}` : 'sem dor'}`}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); aoTocar(r.id) } }}
          />
        ))}
      </svg>
    </div>
  )
}

// Frente e costas lado a lado, só para olhar.
export function CorpoDuplo({ mapa, className = '' }) {
  return (
    <div className={`flex justify-center gap-2 ${className}`}>
      <Corpo vista="frente" mapa={mapa} className="min-w-0 flex-1" />
      <Corpo vista="costas" mapa={mapa} className="min-w-0 flex-1" />
    </div>
  )
}

export default function MapaCorpo({ mapa, aoMudar }) {
  const marcadoFrente = FRENTE.some((r) => mapa[r.id])
  const marcadoCostas = COSTAS.some((r) => mapa[r.id])
  const [vista, setVista] = useState(marcadoFrente && !marcadoCostas ? 'frente' : 'costas')
  const tocar = (id) => {
    toque()
    const n = ((mapa[id] || 0) + 1) % 4
    const novo = { ...mapa }
    if (n) novo[id] = n
    else delete novo[id]
    aoMudar(novo)
  }
  const lista = Object.keys(mapa)
  return (
    <div>
      <div className="relative overflow-hidden rounded-[30px] bg-[radial-gradient(90%_60%_at_50%_35%,#ffffff_0%,#DDEEEC_60%,#C4DEDB_100%)] px-4 pb-3 pt-4">
        <div className="mx-auto flex w-52 rounded-full bg-white/70 p-1" role="tablist" aria-label="Lado do corpo">
          {['costas', 'frente'].map((v) => (
            <button key={v} type="button" role="tab" aria-selected={vista === v} onClick={() => setVista(v)} className={`relative h-10 flex-1 rounded-full text-sm font-extrabold capitalize transition ${vista === v ? 'bg-petroleo-escuro text-white shadow' : 'text-petroleo-escuro'}`}>
              {v}
              {(v === 'frente' ? marcadoFrente : marcadoCostas) && vista !== v && <span className="absolute right-4 top-2 h-2 w-2 rounded-full bg-[#E5484D]" />}
            </button>
          ))}
        </div>
        <div className="mx-auto mt-3 h-[min(54vh,520px)] w-fit">
          <Corpo key={vista} vista={vista} mapa={mapa} aoTocar={tocar} className="vira-corpo h-full" />
        </div>
        <div className="mt-2 flex justify-center gap-4 text-[12px] font-bold text-petroleo-escuro">
          {Object.values(NIVEIS).map((n) => <span key={n.nome} className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full" style={{ background: n.cor }} />{n.nome}</span>)}
        </div>
      </div>
      <div className="mt-3 flex min-h-11 flex-wrap gap-2" aria-live="polite">
        {lista.length === 0 && <p className="text-[15px] text-cinza-600">Toque uma vez para dor leve, duas para média, três para forte. Mais um toque apaga.</p>}
        {lista.map((id) => (
          <button key={id} type="button" onClick={() => { const n = { ...mapa }; delete n[id]; aoMudar(n) }} aria-label={`Tirar ${REGIOES[id].nome}`} className="flex h-11 items-center gap-2 rounded-full bg-white pl-3 pr-4 text-[14px] font-bold text-petroleo-escuro shadow-sm">
            <span className="h-3.5 w-3.5 rounded-full" style={{ background: NIVEIS[mapa[id]].cor }} />{REGIOES[id].nome}<span className="text-cinza-600">×</span>
          </button>
        ))}
      </div>
    </div>
  )
}
