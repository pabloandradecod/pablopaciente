import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { pacienteCheckup } from '../../lib/api.js'
import { compararAtividades, mapaEmTexto, mediaAtividades, NIVEIS, REGIOES } from '../../lib/corpo.js'
import { TESTES } from '../../lib/movimento.js'
import Icone from '../../components/ui/Icone.jsx'
import MapaCorpo, { CorpoDuplo } from './MapaCorpo.jsx'
import { BotaoGrande, cartao, comemorar, Sobre, toque, useTelaCheia } from './comum.jsx'

const TesteCamera = lazy(() => import('./TesteCamera.jsx'))
const IDEIAS = ['Dormir a noite toda', 'Trabalhar', 'Ficar sentado', 'Caminhar', 'Pegar peso', 'Dirigir', 'Cuidar da casa', 'Brincar com as crianças', 'Treinar', 'Calçar o sapato', 'Ficar em pé', 'Levantar da cama']
const dataBR = (d) => new Date(d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '')

export default function Checkup({ acesso, nome, anterior: anteriorAoAbrir, comCamera, aoFechar, aoSalvar }) {
  // Guardado ao abrir: depois de salvar, a lista do pai já inclui o check-up novo.
  const [anterior] = useState(anteriorAoAbrir)
  const [passo, setPasso] = useState('inicio') // inicio | mapa | atividades | camera | salvando | erro | fim
  const [mapa, setMapa] = useState({})
  const [ativ, setAtiv] = useState(() => (anterior?.atividades || []).map((a) => ({ nome: a.nome, nota: null })))
  const [salvo, setSalvo] = useState(null)
  const testes = useRef({})
  const topo = useRef(null)
  useTelaCheia(aoFechar)
  useEffect(() => { topo.current?.scrollTo({ top: 0 }) }, [passo])
  const passos = ['mapa', 'atividades', ...(comCamera ? ['camera'] : [])]
  const n = passos.indexOf(passo)
  const notadas = ativ.filter((a) => a.nota != null)

  async function salvar(t = testes.current) {
    testes.current = t
    setPasso('salvando')
    try {
      const r = await pacienteCheckup(acesso.token, acesso.chave, { mapa, atividades: notadas, testes: t })
      if (!r?.ok) throw new Error(r?.erro)
      setSalvo(r.checkup)
      aoSalvar(r.checkup)
      setPasso('fim')
      comemorar()
    } catch (e) {
      setPasso(e.message === 'limite' ? 'limite' : 'erro')
    }
  }
  const seguir = () => {
    toque()
    if (passo === 'inicio') setPasso('mapa')
    else if (passo === 'mapa') setPasso('atividades')
    else if (comCamera) setPasso('camera')
    else salvar({})
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col bg-papel" role="dialog" aria-modal="true" aria-label="Check-up do Movimento">
      <div className="mx-auto flex w-full max-w-lg items-center gap-3 px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
        <button type="button" autoFocus onClick={() => (n > 0 ? setPasso(passos[n - 1]) : aoFechar())} aria-label={n > 0 ? 'Voltar' : 'Fechar'} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-petroleo-escuro"><Icone nome={n > 0 ? 'voltar' : 'x'} tamanho={20} /></button>
        <div className="flex flex-1 gap-1.5" aria-hidden="true">{n >= 0 && passos.map((p, k) => <span key={p} className={`h-1.5 flex-1 rounded-full transition-colors ${k <= n ? 'bg-petroleo' : 'bg-cinza-200'}`} />)}</div>
        <span className="w-11 text-right text-[13px] font-bold text-cinza-600">{n >= 0 ? `${n + 1}/${passos.length}` : ''}</span>
      </div>
      <div ref={topo} className="min-h-0 flex-1 overflow-y-auto">
        <div key={passo} className="tela-entra mx-auto max-w-lg px-5 pb-6 pt-2">
          {passo === 'inicio' && (
            <>
              <div className="relative h-72 overflow-hidden rounded-[30px] bg-[radial-gradient(80%_80%_at_50%_40%,#16838C_0%,#0A383A_70%)]">
                <img src="/corpo/costas.webp" alt="" className="absolute left-1/2 top-6 w-52 -translate-x-1/2" />
                <span className="varre-corpo absolute inset-x-0 top-0 h-24 border-b-2 border-destaque bg-gradient-to-b from-transparent to-destaque/25" />
              </div>
              <Sobre className="mt-6 text-petroleo">{anterior ? 'Hora de comparar' : 'Novo para você'}</Sobre>
              <h2 className="mt-1.5 text-[34px] font-extrabold leading-[1.04] tracking-tight text-petroleo-escuro">Check-up do Movimento</h2>
              <p className="mt-2 text-[17px] leading-relaxed text-cinza-600">{anterior ? `${nome}, vamos ver o que mudou desde ${dataBR(anterior.data)}?` : `${nome}, em ${comCamera ? '5' : '2'} minutos você me mostra como seu corpo está hoje. Depois a gente refaz e compara.`}</p>
              <ul className="mt-5 space-y-2.5 text-[16px] font-semibold text-petroleo-escuro">
                {[['corpo', 'Marcar no corpo onde dói'], ['alvo', 'Dar nota para o que importa no seu dia'], comCamera && ['camera', 'Três movimentos medidos pela câmera']].filter(Boolean).map(([i, t]) => (
                  <li key={t} className="flex items-center gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-petroleo-claro text-petroleo"><Icone nome={i} tamanho={21} /></span>{t}</li>
                ))}
              </ul>
            </>
          )}

          {passo === 'mapa' && (
            <>
              <h2 className="text-[30px] font-extrabold leading-[1.06] tracking-tight text-petroleo-escuro">Onde dói hoje?</h2>
              <p className="mb-4 mt-1 text-[16px] text-cinza-600">Toque no corpo. Cada toque aumenta: leve, média, forte.</p>
              <MapaCorpo mapa={mapa} aoMudar={setMapa} />
              {mapa.peito && <AvisoPeito />}
            </>
          )}

          {passo === 'atividades' && <Atividades lista={ativ} aoMudar={setAtiv} repetindo={!!anterior?.atividades?.length} />}
          {passo === 'camera' && <Suspense fallback={<p className="py-20 text-center font-bold text-petroleo">Abrindo…</p>}><TesteCamera aoTerminar={salvar} aoPular={salvar} /></Suspense>}
          {passo === 'salvando' && <div className="flex min-h-[60vh] flex-col items-center justify-center" role="status"><span className="h-14 w-14 animate-spin rounded-full border-4 border-petroleo/15 border-t-petroleo" /><p className="mt-5 text-lg font-extrabold text-petroleo-escuro">Montando seu resultado…</p></div>}
          {(passo === 'erro' || passo === 'limite') && (
            <div className="flex min-h-[60vh] flex-col justify-center text-center" role="alert">
              <p className="text-[18px] font-extrabold leading-snug text-petroleo-escuro">{passo === 'limite' ? 'Você já fez vários check-ups hoje. Tente de novo amanhã.' : 'Não consegui guardar. Suas respostas continuam aqui.'}</p>
              {passo === 'erro' && <BotaoGrande className="mt-6" onClick={() => salvar()}>Tentar de novo</BotaoGrande>}
            </div>
          )}
          {passo === 'fim' && salvo && (
            <>
              <Sobre>Resultado de hoje</Sobre>
              <h2 className="mb-1 mt-1.5 text-[30px] font-extrabold leading-[1.06] tracking-tight text-petroleo-escuro">{fraseResultado(salvo, anterior, nome)}</h2>
              <p className="mb-4 text-[15px] text-cinza-600">Já consigo ver daqui, e levo isso para a nossa próxima consulta.</p>
              <ResultadoCheckup atual={salvo} anterior={anterior} />
            </>
          )}
        </div>
      </div>
      {['inicio', 'mapa', 'atividades', 'fim'].includes(passo) && (
        <div className="mx-auto w-full max-w-lg px-5 pb-[max(18px,env(safe-area-inset-bottom))] pt-3">
          {passo === 'fim' ? <BotaoGrande tom="escuro" onClick={aoFechar}>Voltar ao início</BotaoGrande> : (
            <BotaoGrande disabled={passo === 'atividades' && notadas.length < ativ.length} onClick={seguir}>
              {passo === 'inicio' ? 'Começar' : passo === 'mapa' && !Object.keys(mapa).length ? 'Hoje não dói nada' : passo === 'atividades' && !ativ.length ? 'Nada me atrapalha' : passo === 'atividades' && !comCamera ? 'Ver meu resultado' : 'Continuar'}
            </BotaoGrande>
          )}
        </div>
      )}
    </div>,
    document.body
  )
}

function AvisoPeito() {
  return (
    <div className="mt-3 rounded-[22px] border-2 border-alerta/25 bg-white p-4" role="alert">
      <p className="text-[15px] font-extrabold text-alerta">Dor no peito pede atenção</p>
      <p className="mt-1 text-[15px] leading-relaxed text-tinta">Se veio de repente, aperta, desce para o braço ou a mandíbula, ou vem com falta de ar, suor frio ou tontura, não espere.</p>
      <a href="tel:192" className="mt-2 inline-flex h-11 items-center gap-2 font-extrabold text-alerta"><Icone nome="telefone" tamanho={18} /> Ligar 192 (SAMU)</a>
    </div>
  )
}

function Atividades({ lista, aoMudar, repetindo }) {
  const [nova, setNova] = useState('')
  const por = (nome) => {
    const t = nome.trim().slice(0, 60)
    if (!t || lista.length >= 3 || lista.some((a) => a.nome.toLowerCase() === t.toLowerCase())) return
    toque()
    aoMudar([...lista, { nome: t, nota: null }])
    setNova('')
  }
  return (
    <>
      <h2 className="text-[30px] font-extrabold leading-[1.06] tracking-tight text-petroleo-escuro">O que mais importa no seu dia?</h2>
      <p className="mt-1 text-[16px] leading-relaxed text-cinza-600">{repetindo ? 'As mesmas da outra vez. Que nota você dá para cada uma hoje?' : 'Escolha até 3 coisas que a dor está atrapalhando e dê uma nota.'}</p>
      <div className="mt-4 space-y-3">
        {lista.map((a, k) => (
          <div key={a.nome} className={`p-4 ${cartao}`}>
            <div className="flex items-start justify-between gap-2">
              <span className="text-[17px] font-extrabold leading-snug text-petroleo-escuro">{a.nome}</span>
              <button type="button" onClick={() => aoMudar(lista.filter((_, q) => q !== k))} aria-label={`Tirar ${a.nome}`} className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center text-cinza-600"><Icone nome="x" tamanho={18} /></button>
            </div>
            <div className="mt-2 grid grid-cols-11 gap-1">
              {Array.from({ length: 11 }, (_, v) => (
                <button key={v} type="button" aria-label={`${a.nome}: nota ${v}`} aria-pressed={a.nota === v} onClick={() => { toque(); aoMudar(lista.map((x, q) => (q === k ? { ...x, nota: v } : x))) }} className={`h-12 rounded-xl text-[15px] font-extrabold transition ${a.nota === v ? 'scale-110 bg-petroleo text-white shadow-lg' : a.nota != null && v < a.nota ? 'bg-petroleo-claro text-petroleo' : 'bg-papel text-petroleo-escuro'}`}>{v}</button>
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[11px] font-semibold text-cinza-600"><span>Não consigo</span><span>Faço como antes</span></div>
          </div>
        ))}
      </div>
      {lista.length < 3 && (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            {IDEIAS.filter((x) => !lista.some((a) => a.nome === x)).map((x) => <button key={x} type="button" onClick={() => por(x)} className="h-11 rounded-full bg-white px-4 text-[14px] font-bold text-petroleo-escuro shadow-sm transition active:scale-95">{x}</button>)}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); por(nova) }} className="mt-3 flex gap-2">
            <input value={nova} onChange={(e) => setNova(e.target.value)} maxLength={60} placeholder="Ou escreva a sua" aria-label="Outra atividade" className="h-12 min-w-0 flex-1 rounded-2xl border border-cinza-200 bg-white px-4 text-base" />
            <button type="submit" disabled={!nova.trim()} className="h-12 rounded-2xl bg-petroleo-escuro px-5 font-extrabold text-white disabled:opacity-30">Incluir</button>
          </form>
        </>
      )}
    </>
  )
}

export function fraseResultado(atual, anterior, nome) {
  const m = mediaAtividades(atual.atividades)
  const comp = compararAtividades(atual, anterior).filter((a) => a.antes != null)
  if (!anterior || !comp.length) return `Este é o seu ponto de partida, ${nome}.`
  const dif = mediaAtividades(comp) - mediaAtividades(comp.map((a) => ({ nota: a.antes })))
  if (dif >= 1) return `${nome}, você está conseguindo fazer mais.`
  if (dif <= -1) return `${nome}, está mais difícil que da outra vez. Estou com você.`
  return m >= 8 ? `${nome}, você segue firme.` : `${nome}, está parecido com a outra vez.`
}

// Resultado de um check-up, comparado com outro quando houver. Usado também no painel.
export function ResultadoCheckup({ atual, anterior }) {
  const difTeste = (id, k) => (anterior?.testes?.[id]?.[k] != null ? atual.testes[id][k] - anterior.testes[id][k] : null)
  const sumiram = anterior ? Object.keys(anterior.mapa || {}).filter((k) => REGIOES[k] && !atual.mapa?.[k]) : []
  const testes = Object.keys(TESTES).filter((id) => atual.testes?.[id])
  return (
    <div className="space-y-3">
      <div className={`p-5 ${cartao}`}>
        <h3 className="text-[17px] font-extrabold text-petroleo-escuro">Onde dói</h3>
        <div className={`mt-3 grid gap-3 ${anterior ? 'grid-cols-2' : ''}`}>
          {[anterior, atual].filter(Boolean).map((c, k, l) => (
            <div key={c.id || k} className={`rounded-[20px] p-2 pb-3 ${l.length === 1 || k ? 'bg-petroleo-claro' : 'bg-papel'}`}>
              {l.length > 1 && <p className="pb-1 pt-1 text-center text-[12px] font-extrabold text-petroleo-escuro">{k ? 'Agora' : 'Antes'} · {dataBR(c.data)}</p>}
              <CorpoDuplo mapa={c.mapa} className={l.length > 1 ? '' : 'mx-auto max-w-[280px]'} />
            </div>
          ))}
        </div>
        <p className="mt-3 text-[15px] leading-relaxed text-tinta">{mapaEmTexto(atual.mapa) || 'Nenhum lugar doendo hoje.'}</p>
        {sumiram.length > 0 && <p className="mt-2 flex gap-2 text-[15px] font-bold leading-snug text-petroleo"><Icone nome="check" tamanho={19} espessura={2.6} className="shrink-0" /> Não marcou mais: {sumiram.map((k) => REGIOES[k].nome.toLowerCase()).join(', ')}</p>}
        {anterior && <div className="mt-3 flex gap-4 text-[12px] font-bold text-cinza-600">{Object.values(NIVEIS).map((v) => <span key={v.nome} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: v.cor }} />{v.nome}</span>)}</div>}
      </div>
      {atual.atividades?.length > 0 && (
        <div className={`p-5 ${cartao}`}>
          <h3 className="text-[17px] font-extrabold text-petroleo-escuro">O que importa no seu dia</h3>
          <ul className="mt-3 space-y-4">
            {compararAtividades(atual, anterior).map((a) => (
              <li key={a.nome}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[15px] font-bold text-petroleo-escuro">{a.nome}</span>
                  <span className="shrink-0 text-[15px] font-extrabold tabular-nums text-petroleo-escuro">{a.antes != null && <span className="text-cinza-600">{a.antes} → </span>}{a.nota}<span className="text-[12px] text-cinza-600">/10</span></span>
                </div>
                <div className="relative mt-1.5 h-3 rounded-full bg-cinza-100">
                  <div className="h-full rounded-full bg-petroleo transition-all duration-700" style={{ width: `${a.nota * 10}%` }} />
                  {a.antes != null && <span className="absolute -top-0.5 h-4 w-1.5 -translate-x-1/2 rounded-full bg-destaque ring-2 ring-white" style={{ left: `${Math.max(1.5, a.antes * 10)}%` }} title="Antes" />}
                </div>
              </li>
            ))}
          </ul>
          {anterior && compararAtividades(atual, anterior).some((a) => a.antes != null) && <p className="mt-3 text-[12px] font-semibold text-cinza-600">O traço amarelo é a nota da outra vez.</p>}
        </div>
      )}
      {testes.length > 0 && (
        <div className={`p-5 ${cartao}`}>
          <h3 className="text-[17px] font-extrabold text-petroleo-escuro">Seus movimentos</h3>
          {testes.map((id) => {
            const r = atual.testes[id]
            if (id === 'sentar') {
              const d = difTeste(id, 'vezes')
              return <p key={id} className="mt-4 flex items-baseline justify-between border-t border-cinza-100 pt-4"><span className="text-[15px] font-bold text-petroleo-escuro">Sentar e levantar em 30 s</span><span className="text-[26px] font-extrabold text-petroleo">{r.vezes}<span className="text-sm text-cinza-600"> {r.vezes === 1 ? 'vez' : 'vezes'}{d ? ` (antes ${r.vezes - d})` : ''}</span></span></p>
            }
            return (
              <div key={id} className="mt-4 border-t border-cinza-100 pt-4">
                <p className="text-[15px] font-bold text-petroleo-escuro">{TESTES[id].titulo}</p>
                <div className="mt-2 grid grid-cols-2 gap-3 text-center">
                  {[['e', 'Esquerdo'], ['d', 'Direito']].map(([k, n]) => {
                    const d = difTeste(id, k)
                    return <div key={k} className="rounded-2xl bg-papel p-3"><p className="text-[26px] font-extrabold leading-none text-petroleo">{r[k]}°</p><p className="mt-1 text-[12px] font-bold text-cinza-600">{n}{d == null ? '' : Math.abs(d) <= 10 ? ' · parecido' : ` · antes ${r[k] - d}°`}</p></div>
                  })}
                </div>
              </div>
            )
          })}
          <p className="mt-3 text-[12px] leading-relaxed text-cinza-600">Medidas aproximadas da câmera. Diferença de até 10° pode ser só a posição do celular.</p>
        </div>
      )}
      <p className="px-1 text-[12px] leading-relaxed text-cinza-600">O check-up compara você com você mesmo. Não é diagnóstico e não substitui a consulta.</p>
    </div>
  )
}

// Cartão da aba Hoje: convida quem nunca fez ou fez há mais de 4 semanas.
export function CartaoCheckup({ checkups, aoAbrir, aoVer }) {
  const ult = checkups.at(-1)
  const dias = ult ? Math.floor((Date.now() - new Date(ult.data)) / 86400000) : null
  const hora = dias == null || dias >= 28
  return (
    <button type="button" data-tour="checkup" onClick={hora ? aoAbrir : aoVer} className="relative mt-4 flex min-h-44 w-full overflow-hidden rounded-[28px] bg-[linear-gradient(120deg,#DEF2E9_0%,#C6E7DF_100%)] p-5 text-left transition active:scale-[0.99]">
      <span className="relative z-10 flex w-[56%] flex-col items-start">
        <Sobre>{dias == null ? 'Novo' : hora ? 'Hora de comparar' : 'Seu último check-up'}</Sobre>
        <span className="mt-1.5 text-[23px] font-extrabold leading-[1.08] tracking-tight text-petroleo-escuro">Check-up do Movimento</span>
        <span className="mt-1.5 text-[14px] font-semibold leading-snug text-petroleo-escuro/75">{dias == null ? 'Mostre onde dói e o que está difícil no seu dia.' : hora ? `Já faz ${dias} dias. Vamos ver o que mudou?` : `Feito ${dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`}. O próximo é daqui a ${28 - dias} dias.`}</span>
        <span className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-full bg-petroleo-escuro px-4 text-sm font-extrabold text-white">{hora ? 'Fazer agora' : 'Ver resultado'} <Icone nome="seta" tamanho={16} /></span>
      </span>
      <span className="pointer-events-none absolute -bottom-40 right-0 w-[156px]" aria-hidden="true"><img src="/corpo/costas.webp" alt="" className="w-full" loading="lazy" /></span>
    </button>
  )
}

// Aba Evolução > Check-up
export function AbaCheckup({ checkups, aoAbrir }) {
  const [k, setK] = useState(checkups.length - 1)
  const atual = checkups[k]
  return (
    <>
      {checkups.length > 1 && (
        <div className="sem-barra -mx-5 mb-4 flex gap-2 overflow-x-auto px-5">
          {checkups.map((c, i) => <button key={c.id} type="button" aria-pressed={i === k} onClick={() => setK(i)} className={`h-11 shrink-0 rounded-full px-4 text-sm font-extrabold ${i === k ? 'bg-petroleo-escuro text-white' : 'bg-white text-petroleo-escuro'}`}>{dataBR(c.data)}</button>)}
        </div>
      )}
      <ResultadoCheckup key={atual.id} atual={atual} anterior={k > 0 ? checkups[0] : null} />
      <BotaoGrande className="mt-4" icone="corpo" onClick={aoAbrir}>Fazer novo check-up</BotaoGrande>
    </>
  )
}
