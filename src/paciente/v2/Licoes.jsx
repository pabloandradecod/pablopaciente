import { useCallback, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { licoesPara } from '../../lib/licoes.js'
import Icone from '../../components/ui/Icone.jsx'
import { BotaoGrande, guardar, ler, Sobre, toque, useTelaCheia } from './comum.jsx'

const TONS = {
  escuro: { capa: 'bg-gradient-to-br from-petroleo to-petroleo-escuro text-white', icone: 'bg-white/15 text-destaque', sub: 'text-white/70' },
  claro: { capa: 'bg-petroleo-claro text-petroleo-escuro', icone: 'bg-white text-petroleo', sub: 'text-petroleo-escuro/70' },
  amarelo: { capa: 'bg-destaque text-petroleo-escuro', icone: 'bg-white/60 text-petroleo-escuro', sub: 'text-petroleo-escuro/75' }
}
const CHAVE = 'pp_licoes'

export default function Licoes({ itens }) {
  const [lidas, setLidas] = useState(() => ler(CHAVE, []))
  const [aberta, setAberta] = useState(null)
  const lista = useMemo(() => licoesPara(itens, lidas), [itens, lidas])
  const fechar = useCallback(() => setAberta(null), [])
  const marcar = (id) => { const n = [...new Set([...lidas, id])]; setLidas(n); guardar(CHAVE, n) }
  return (
    <section data-tour="licoes" className="mt-9">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="text-[22px] font-extrabold leading-tight tracking-tight text-petroleo-escuro">Entenda seu corpo</h2>
        <span className="shrink-0 text-[13px] font-bold text-cinza-600">{lidas.length ? `${lidas.length} de ${lista.length} lidas` : '1 minuto cada'}</span>
      </div>
      <div className="sem-barra -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2">
        {lista.map((l) => {
          const t = TONS[l.tom]
          return (
            <button key={l.id} type="button" onClick={() => { toque(); setAberta(l) }} className={`relative flex h-52 w-44 shrink-0 snap-start flex-col justify-between overflow-hidden rounded-[26px] p-4 text-left transition active:scale-[0.97] ${t.capa}`}>
              <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${t.icone}`}><Icone nome={l.icone} tamanho={22} /></span>
              <span>
                <span className="block text-[17px] font-extrabold leading-[1.15] tracking-tight">{l.titulo}</span>
                <span className={`mt-2 flex items-center gap-1 text-[12px] font-bold ${t.sub}`}>{l.lida ? <><Icone nome="check" tamanho={14} espessura={2.8} /> Lida</> : l.pontos > 0 ? 'Combina com você' : '1 minuto'}</span>
              </span>
            </button>
          )
        })}
      </div>
      {aberta && <Leitura l={aberta} aoFechar={fechar} aoLer={() => marcar(aberta.id)} />}
    </section>
  )
}

function Leitura({ l, aoFechar, aoLer }) {
  useTelaCheia(aoFechar)
  const telas = [...l.partes, null] // a última é "na prática"
  const [i, setI] = useState(0)
  const ultima = i === telas.length - 1
  const ir = (n) => { toque(); setI(n); if (n === telas.length - 1) aoLer() }
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col bg-petroleo-escuro text-white" role="dialog" aria-modal="true" aria-label={l.titulo}>
      <div className="mx-auto flex w-full max-w-lg items-center gap-3 px-5 pt-[max(16px,env(safe-area-inset-top))]">
        <div className="flex flex-1 gap-1.5" aria-hidden="true">
          {telas.map((_, k) => <span key={k} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${k <= i ? 'bg-destaque' : 'bg-white/20'}`} />)}
        </div>
        <button type="button" autoFocus onClick={aoFechar} aria-label="Fechar" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-white"><Icone nome="x" tamanho={22} /></button>
      </div>
      <div key={i} className="tela-entra mx-auto flex w-full max-w-lg flex-1 flex-col justify-center overflow-y-auto px-6 py-4">
        {!ultima ? (
          <>
            {i === 0 && <h2 className="mb-6 text-[34px] font-extrabold leading-[1.06] tracking-tight text-destaque">{l.titulo}</h2>}
            <p className={`font-semibold leading-[1.42] ${i === 0 ? 'text-[20px] text-white/90' : 'text-[24px]'}`}>{l.partes[i]}</p>
          </>
        ) : (
          <>
            <Sobre className="text-destaque">Na prática</Sobre>
            <ul className="mt-4 space-y-3">
              {l.pratica.map((p) => (
                <li key={p} className="flex gap-3 rounded-[22px] bg-white/[0.08] p-4 text-[17px] font-semibold leading-snug">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-destaque text-petroleo-escuro"><Icone nome="check" tamanho={14} espessura={3} /></span>{p}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-[12px] leading-relaxed text-white/60">Base: {l.fonte}. Leitura educativa, não substitui a sua consulta.</p>
          </>
        )}
      </div>
      <div className="mx-auto flex w-full max-w-lg gap-3 px-5 pb-[max(20px,env(safe-area-inset-bottom))]">
        {i > 0 && <button type="button" onClick={() => ir(i - 1)} aria-label="Voltar" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10"><Icone nome="voltar" tamanho={22} /></button>}
        <BotaoGrande onClick={() => (ultima ? aoFechar() : ir(i + 1))}>{ultima ? 'Entendi' : 'Continuar'}</BotaoGrande>
      </div>
    </div>,
    document.body
  )
}
