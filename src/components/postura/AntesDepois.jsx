import { useMemo, useState } from 'react'
import FotoAnotada from './FotoAnotada.jsx'
import { medidas, nomeVista } from '../../lib/postura.js'

// Antes e depois: a mesma vista nas duas análises, com um controle que desliza de uma foto para a outra
// e as medidas lado a lado. Linguagem de observação, sem prometer resultado.

const numero = (v) => parseFloat(String(v).replace(',', '.')) || 0
const rotuloSimples = (r) => r.replace(/\s×.*$/, '').replace(/\s*\(.*\)$/, '')

function pares(atual, anterior) {
  const lista = []
  atual.fotos.forEach((f, i) => {
    const m = atual.marcacoes[i]
    if (!m || (m.tipo !== 'frontal' && m.tipo !== 'lateral') || !f.url) return
    const nome = nomeVista(m, f.vista)
    if (lista.some((p) => p.nome === nome)) return
    const j = anterior.fotos.findIndex((g, k) => g.url && anterior.marcacoes[k]?.tipo === m.tipo && nomeVista(anterior.marcacoes[k], g.vista) === nome)
    if (j >= 0) lista.push({ nome, depois: { url: f.url, m }, antes: { url: anterior.fotos[j].url, m: anterior.marcacoes[j] } })
  })
  return lista
}

function comparar(antes, depois) {
  const a = medidas(antes)
  return medidas(depois)
    .map((d) => {
      const x = a.find((y) => y.chave === d.chave)
      if (!x) return null
      const delta = numero(d.valor) - numero(x.valor)
      const situacao = Math.abs(delta) < 0.3 ? 'igual' : delta < 0 ? 'melhor' : 'maior'
      return { chave: d.chave, rotulo: rotuloSimples(d.rotulo), antes: x.valor, depois: d.valor, delta, situacao }
    })
    .filter(Boolean)
}

export default function AntesDepois({ atual, anterior }) {
  const lista = useMemo(() => pares(atual, anterior), [atual, anterior])
  const [sel, setSel] = useState(0)
  const [corte, setCorte] = useState(50)
  if (!lista.length) return null
  const par = lista[Math.min(sel, lista.length - 1)]
  const linhas = comparar(par.antes.m, par.depois.m)
  const todas = lista.flatMap((p) => comparar(p.antes.m, p.depois.m))
  const melhores = todas.filter((l) => l.situacao === 'melhor').length

  return (
    <div className="overflow-hidden rounded-[28px] bg-gradient-to-br from-[#041b1d] via-[#0A383A] to-[#006B68] p-4 text-white shadow-[0_18px_40px_-20px_rgba(10, 56, 58,0.9)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#7FE7DC]">Antes e depois</span>
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/75">
          {anterior.data} → {atual.data}
        </span>
      </div>
      <h3 className="mt-2 text-[22px] font-extrabold leading-tight">
        {melhores > 0 ? (
          <>
            <span className="text-[#FFCD53]">{melhores}</span> {melhores === 1 ? 'medida ficou mais perto' : 'medidas ficaram mais perto'} do alinhamento
          </>
        ) : (
          'Compare suas duas avaliações'
        )}
      </h3>
      <p className="mt-1 text-[13px] text-white/65">Arraste a linha para ver a foto de antes e a de agora.</p>

      {lista.length > 1 && (
        <div className="sem-barra -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1">
          {lista.map((p, i) => (
            <button
              key={p.nome}
              type="button"
              onClick={() => { setSel(i); setCorte(50) }}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold transition ${i === sel ? 'bg-[#FFCD53] text-[#0A383A]' : 'bg-white/10 text-white/70'}`}
            >
              {p.nome}
            </button>
          ))}
        </div>
      )}

      {/* Controle deslizante */}
      <div className="relative mt-3 select-none overflow-hidden rounded-2xl bg-[#061f22]">
        <FotoAnotada key={`d-${sel}`} src={par.depois.url} marcacao={par.depois.m} mostrarRotulos={false} />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - corte}% 0 0)` }}>
          <FotoAnotada key={`a-${sel}`} src={par.antes.url} marcacao={par.antes.m} mostrarRotulos={false} />
        </div>
        <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">Antes</span>
        <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-[#FFCD53] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0A383A]">Agora</span>
        <div className="pointer-events-none absolute inset-y-0" style={{ left: `${corte}%` }}>
          <div className="absolute inset-y-0 -translate-x-1/2 border-l-2 border-white shadow-[0_0_12px_rgba(127,231,220,0.9)]" />
          <div className="absolute top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#0A383A] text-white shadow-lg">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" /></svg>
          </div>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          value={corte}
          onChange={(e) => setCorte(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
          aria-label="Deslizar entre a foto de antes e a de agora"
        />
      </div>

      {/* Medidas */}
      {linhas.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {linhas.map((l) => (
            <li key={l.chave} className="flex items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-2">
              <span className="min-w-0 flex-1 text-[13px] font-bold">{l.rotulo}</span>
              <span className="text-[12px] font-semibold text-white/50 tabular-nums">{l.antes}</span>
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-white/40" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              <span className="text-[13px] font-extrabold tabular-nums">{l.depois}</span>
              <span
                className={`w-[84px] shrink-0 whitespace-nowrap rounded-full py-0.5 text-center text-[10px] font-extrabold ${
                  l.situacao === 'melhor' ? 'bg-[#3DDC97]/20 text-[#3DDC97]' : l.situacao === 'igual' ? 'bg-white/10 text-white/60' : 'bg-[#FF9F43]/20 text-[#FFB878]'
                }`}
              >
                {l.situacao === 'melhor' ? 'mais alinhado' : l.situacao === 'igual' ? 'igual' : 'aumentou'}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] leading-snug text-white/45">
        Comparação das medidas nas fotos. Pequenas diferenças podem vir da posição do corpo ou do celular na hora da foto.
      </p>
    </div>
  )
}
