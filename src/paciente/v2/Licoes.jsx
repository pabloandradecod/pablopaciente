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
    <section data-tour="licoes" className="mt-12">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="titulo whitespace-nowrap text-[31px] text-petroleo-escuro">Entenda seu corpo</h2>
        <span className="apoio shrink-0 text-[16px] text-petroleo">{lidas.length ? `${lidas.length} de ${lista.length} lidas` : '1 minuto cada'}</span>
      </div>
      <div className="sem-barra -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 sm:[mask-image:linear-gradient(90deg,transparent,#000_20px,#000_calc(100%-20px),transparent)]">
        {lista.map((l) => {
          const t = TONS[l.tom]
          return (
            <button key={l.id} type="button" onClick={() => { toque(); setAberta(l) }} className={`relative flex min-h-60 w-[200px] shrink-0 snap-start flex-col justify-between gap-6 overflow-hidden rounded-[18px] p-5 text-left transition active:scale-[0.97] ${t.capa}`}>
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${t.icone}`}><Icone nome={l.icone} tamanho={22} /></span>
              <span>
                <span className="titulo block text-[25px]">{l.titulo}</span>
                <span className={`apoio mt-2 flex items-center gap-1 text-[15px] ${t.sub}`}>{l.lida ? <><Icone nome="check" tamanho={14} espessura={2.8} /> Lida</> : l.pontos > 0 ? 'Combina com você' : '1 minuto'}</span>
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
    <div className="fixed inset-0 isolate z-50 flex flex-col bg-petroleo-escuro text-white" role="dialog" aria-modal="true" aria-label={l.titulo}>
      <div className="luz-janela -z-10 opacity-60" aria-hidden="true" />
      <div className="mx-auto flex w-full max-w-lg items-center gap-3 px-5 pt-[max(16px,env(safe-area-inset-top))]">
        <div className="flex flex-1 gap-1.5" aria-hidden="true">
          {telas.map((_, k) => <span key={k} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${k <= i ? 'bg-destaque' : 'bg-white/20'}`} />)}
        </div>
        <button type="button" autoFocus onClick={aoFechar} aria-label="Fechar" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-white"><Icone nome="x" tamanho={22} /></button>
      </div>
      <div key={i} className="tela-entra sem-barra mx-auto flex w-full max-w-lg flex-1 flex-col [justify-content:safe_center] overflow-y-auto px-5 py-6">
        {!ultima ? (
          <>
            {i === 0 && <h2 className="titulo mb-6 text-[39px] text-destaque">{l.titulo}</h2>}
            <p className={`serifa leading-[1.5] ${i === 0 ? 'text-[21px] text-white/90' : 'text-[25px]'}`}>{l.partes[i]}</p>
          </>
        ) : (
          <>
            <Sobre className="!text-[17px] text-white/85">{l.titulo}</Sobre>
            <h2 className="titulo mt-1.5 text-[39px] text-destaque">Na prática</h2>
            <span aria-hidden="true" className="fio mt-4 block shrink-0" />
            <ul className="divide-y divide-white/15">
              {l.pratica.map((p) => (
                <li key={p} className="flex gap-4 py-5 text-[18px] font-semibold leading-snug">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-destaque text-petroleo-escuro"><Icone nome="check" tamanho={14} espessura={3} /></span><span className="min-w-0 text-pretty">{p}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-pretty text-[13px] leading-relaxed text-white/75">Base: {l.fonte}. Leitura educativa, não substitui a sua consulta.</p>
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
