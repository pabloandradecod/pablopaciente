import { useEffect, useMemo, useState } from 'react'
import { pacienteHistoricoAcademia, pacienteRegistrarAcademia, urlVideo } from '../lib/api.js'
import { musculosDoExercicio } from '../lib/musculos.js'
import { linkWhatsapp, WHATSAPP_CONSULTORIO } from '../lib/whatsapp.js'
import Icone from '../components/ui/Icone.jsx'
import VideoLoop from '../components/VideoLoop.jsx'
import { falar, Series } from './RotinaGuiada.jsx'

// Treino de academia (A/B/C): sugestão complementar, separada dos exercícios de casa do Dr. Pablo.
// Animações da galeria (não são vídeos do Dr. Pablo). Registra carga, séries e desconforto.

const ehTempo = (reps) => /^\d+\s*(s|seg|segundos|min|minutos?)\b/i.test(String(reps ?? '').trim())
const dataCurta = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
const kg = (n) => `${Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg`
const chaveItem = (it) => it.id || it.video || it.nome

const DESCONFORTO = [
  { valor: 0, rotulo: 'Nenhum', cor: 'bg-[#2E9E6B]' },
  { valor: 3, rotulo: 'Leve', cor: 'bg-[#E9B10E]' },
  { valor: 5, rotulo: 'Moderado', cor: 'bg-[#E58A3A]' },
  { valor: 8, rotulo: 'Forte', cor: 'bg-[#D9483B]' }
]
const LOCAIS = ['Lombar', 'Pescoço', 'Ombro', 'Joelho', 'Quadril', 'Punho ou cotovelo', 'Outro lugar']
const DESCANSOS = [60, 90, 120]

// Histórico por exercício (mais recente primeiro).
function agrupar(registros) {
  const m = {}
  for (const r of registros || []) (m[r.exercicio_id] ||= []).push(r)
  return m
}

export default function TreinoAcademia({ treinos, orientacoes, token, chave, nome }) {
  const [ativo, setAtivo] = useState(treinos[0].letra)
  const [historico, setHistorico] = useState([])
  const [guiado, setGuiado] = useState(false)
  const [ampliado, setAmpliado] = useState(null)
  const [aberto, setAberto] = useState(null)
  const atual = treinos.find((t) => t.letra === ativo) || treinos[0]
  const totalSeries = atual.itens.reduce((n, it) => n + (parseInt(it.series, 10) || 0), 0)
  const porExercicio = useMemo(() => agrupar(historico), [historico])

  const recarregar = () => {
    if (!token || !chave) return
    pacienteHistoricoAcademia(token, chave)
      .then((r) => r?.ok && setHistorico(r.registros || []))
      .catch(() => {})
  }
  useEffect(recarregar, [token, chave])

  return (
    <div>
      {treinos.length > 1 && (
        <div className="mb-3 flex gap-1 rounded-[22px] bg-white p-1.5 shadow-[0_1px_0_rgba(0,0,0,0.04)]" role="tablist" aria-label="Treinos">
          {treinos.map((t) => {
            const sel = ativo === t.letra
            return (
              <button
                key={t.letra}
                role="tab"
                aria-selected={sel}
                onClick={() => setAtivo(t.letra)}
                className={`flex min-w-0 flex-1 flex-col items-start gap-1.5 rounded-2xl px-2.5 py-2 text-left transition sm:flex-row sm:items-center sm:gap-2 ${sel ? 'bg-petroleo-escuro text-white shadow-md' : 'text-tinta hover:bg-papel'}`}
              >
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-base font-extrabold ${sel ? 'bg-destaque text-petroleo-escuro' : 'bg-petroleo-claro text-petroleo'}`}>{t.letra}</span>
                <span className={`min-w-0 line-clamp-2 text-[11px] font-bold leading-tight [overflow-wrap:normal] ${sel ? 'text-white/85' : 'text-cinza-600'}`}>{t.foco || `Treino ${t.letra}`}</span>
              </button>
            )
          })}
        </div>
      )}

      <div className="overflow-hidden rounded-[28px] bg-white shadow-[0_1px_0_rgba(0,0,0,0.04)]">
        <div className="relative overflow-hidden bg-petroleo-escuro px-5 py-5 text-white">
          <span className="pointer-events-none absolute -right-3 -top-8 select-none text-[120px] font-extrabold leading-none text-white/[0.07]">{atual.letra}</span>
          <div className="relative">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-destaque">Treino {atual.letra}</div>
            <h3 className="mt-1 text-[24px] font-extrabold leading-tight">{atual.foco || `Treino ${atual.letra}`}</h3>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[12px] font-bold text-white/80">
              <span>{atual.itens.length} exercícios</span>
              {totalSeries > 0 && <span>· {totalSeries} séries</span>}
            </div>
            <button
              type="button"
              onClick={() => setGuiado(true)}
              className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-destaque text-[16px] font-extrabold text-petroleo-escuro shadow-[0_10px_24px_-12px_rgba(255,205,83,0.9)]"
            >
              Começar treino {atual.letra} <Icone nome="seta" tamanho={18} />
            </button>
          </div>
        </div>

        <ol className="divide-y divide-cinza-100">
          {atual.itens.map((it, i) => {
            const m = musculosDoExercicio(it)
            const hist = porExercicio[chaveItem(it)] || []
            const ultimo = hist.find((r) => r.carga_kg != null)
            const k = `${atual.letra}-${i}`
            return (
              <li key={k} className="p-3">
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setAmpliado(it)}
                    aria-label={`Ampliar animação: ${it.nome}`}
                    className="relative w-[40%] max-w-[160px] shrink-0 overflow-hidden rounded-2xl border border-cinza-100 bg-white"
                  >
                    <VideoLoop src={urlVideo(it.video)} proporcao="aspect-square" />
                    <span className="absolute left-1.5 top-1.5 flex h-6 min-w-6 items-center justify-center rounded-lg bg-petroleo-escuro px-1.5 text-[11px] font-extrabold text-white shadow">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="absolute bottom-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-lg bg-white/90 text-petroleo-escuro shadow">
                      <Icone nome="ampliar" tamanho={15} />
                    </span>
                  </button>
                  <div className="flex min-w-0 flex-1 flex-col justify-center py-1">
                    <div className="text-[16px] font-bold leading-snug text-tinta">{it.nome}</div>
                    <div className="mt-1 text-[14px] font-semibold text-petroleo">
                      {it.series && `${it.series} séries`}
                      {it.series && it.reps && ' × '}
                      {it.reps && `${it.reps}${ehTempo(it.reps) ? '' : ' repetições'}`}
                    </div>
                    {m && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {m.principais.map((x) => (
                          <span key={x} className="rounded-full bg-petroleo-claro px-2 py-0.5 text-[11.5px] font-bold text-petroleo-escuro">{x}</span>
                        ))}
                      </div>
                    )}
                    {ultimo && (
                      <button type="button" onClick={() => setAberto(aberto === k ? null : k)} className="mt-2 flex items-center gap-1 text-left text-[13px] font-bold text-cinza-600">
                        Última carga: <span className="text-petroleo-escuro">{kg(ultimo.carga_kg)}</span> · {dataCurta(ultimo.criado_em)}
                        <Icone nome={aberto === k ? 'cima' : 'baixo'} tamanho={14} />
                      </button>
                    )}
                  </div>
                </div>
                {it.observacao && <p className="mt-2 text-[14px] leading-snug text-cinza-600">{it.observacao}</p>}
                {aberto === k && <HistoricoCargas registros={hist} />}
              </li>
            )
          })}
        </ol>

        {orientacoes && (
          <div className="m-3 mt-0 flex gap-2.5 rounded-2xl bg-papel p-3">
            <Icone nome="conversa" tamanho={18} className="mt-0.5 shrink-0 text-petroleo" />
            <p className="text-sm leading-relaxed text-cinza-600">{orientacoes}</p>
          </div>
        )}
      </div>

      <div className="mt-4 flex gap-3 rounded-[24px] border border-destaque/50 bg-destaque-claro p-4 text-petroleo-escuro">
        <Icone nome="alerta" tamanho={22} className="mt-0.5 shrink-0" />
        <div>
          <div className="text-[16px] font-extrabold">Sugestão do fisioterapeuta</div>
          <p className="mt-1 text-[14.5px] leading-relaxed text-cinza-600">
            Este treino é uma referência, não uma obrigação. Ele não substitui o acompanhamento de um profissional de educação física. Respeite
            seus limites e pare se sentir dor. As animações são ilustrativas.
          </p>
        </div>
      </div>

      {ampliado && <Ampliar item={ampliado} aoFechar={() => setAmpliado(null)} />}
      {guiado && (
        <TreinoGuiado
          treino={atual}
          historico={porExercicio}
          token={token}
          chave={chave}
          nome={nome}
          aoFechar={() => {
            setGuiado(false)
            recarregar()
          }}
        />
      )}
    </div>
  )
}

function HistoricoCargas({ registros }) {
  const comCarga = registros.filter((r) => r.carga_kg != null).slice(0, 8)
  const max = Math.max(...comCarga.map((r) => Number(r.carga_kg)), 1)
  return (
    <div className="mt-3 rounded-2xl bg-papel p-3">
      <div className="text-[12px] font-extrabold uppercase tracking-wider text-cinza-600">Histórico de carga</div>
      <ul className="mt-2 space-y-1.5">
        {comCarga.map((r, i) => (
          <li key={i} className="flex items-center gap-2 text-[13px]">
            <span className="w-11 shrink-0 font-semibold text-cinza-600">{dataCurta(r.criado_em)}</span>
            <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-white">
              <span className="block h-full rounded-full bg-petroleo" style={{ width: `${(Number(r.carga_kg) / max) * 100}%` }} />
            </span>
            <span className="w-14 shrink-0 text-right font-extrabold text-petroleo-escuro">{kg(r.carga_kg)}</span>
            {r.desconforto > 0 && <span title="Sentiu desconforto" className="h-2 w-2 shrink-0 rounded-full bg-[#E58A3A]" />}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Ampliar({ item, aoFechar }) {
  useEffect(() => {
    const tecla = (ev) => ev.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aoFechar])
  const m = musculosDoExercicio(item)
  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-white" role="dialog" aria-modal="true" aria-label={item.nome}>
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
        <span className="min-w-0 truncate text-[16px] font-extrabold text-petroleo-escuro">{item.nome}</span>
        <button type="button" onClick={aoFechar} aria-label="Fechar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-papel text-petroleo-escuro">
          <Icone nome="x" tamanho={20} />
        </button>
      </div>
      <div className="flex flex-1 items-center justify-center p-2">
        <VideoLoop src={urlVideo(item.video)} proporcao="aspect-square" className="max-h-[70vh] w-auto max-w-full" />
      </div>
      {m && <Musculos m={m} className="px-5 pb-[max(20px,env(safe-area-inset-bottom))]" />}
    </div>
  )
}

function Musculos({ m, className = '' }) {
  return (
    <div className={className}>
      <div className="text-[12px] font-extrabold uppercase tracking-wider text-cinza-600">Músculos trabalhados</div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {m.principais.map((x) => (
          <span key={x} className="rounded-full bg-petroleo px-2.5 py-1 text-[12.5px] font-bold text-white">{x}</span>
        ))}
        {m.auxiliares.map((x) => (
          <span key={x} className="rounded-full bg-petroleo-claro px-2.5 py-1 text-[12.5px] font-bold text-petroleo-escuro">{x}</span>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- modo guiado

function TreinoGuiado({ treino, historico, token, chave, nome, aoFechar }) {
  const itens = treino.itens
  const [i, setI] = useState(0)
  const [etapa, setEtapa] = useState('series') // series | como-foi | fim
  const [feitas, setFeitas] = useState(0)
  const [registros, setRegistros] = useState({}) // por índice: { carga, series, desconforto, local }
  const [carga, setCarga] = useState('')
  const [descanso, setDescanso] = useState(() => {
    try {
      return Number(localStorage.getItem('pp_descanso_academia')) || 60
    } catch {
      return 60
    }
  })
  const [ampliado, setAmpliado] = useState(false)
  const [voz, setVoz] = useState(() => {
    try {
      return localStorage.getItem('pp_voz') === '1'
    } catch {
      return false
    }
  })
  const it = itens[i]
  const m = musculosDoExercicio(it)
  const ultimo = (historico[chaveItem(it)] || []).find((r) => r.carga_kg != null)

  // Trava a rolagem por baixo e fecha com Esc.
  useEffect(() => {
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const tecla = (ev) => ev.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', tecla)
    return () => {
      document.body.style.overflow = antes
      window.removeEventListener('keydown', tecla)
    }
  }, [aoFechar])

  // Ao trocar de exercício, sugere a última carga usada.
  useEffect(() => {
    const r = registros[i]
    setCarga(r?.carga != null ? String(r.carga).replace('.', ',') : ultimo ? String(Number(ultimo.carga_kg)).replace('.', ',') : '')
    setFeitas(r?.series ?? 0)
    setEtapa('series')
    document.getElementById('treino-topo')?.scrollTo?.({ top: 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i])

  const alternarVoz = () => {
    setVoz((v) => {
      try {
        localStorage.setItem('pp_voz', v ? '0' : '1')
      } catch { /* sem armazenamento */ }
      if (v) window.speechSynthesis?.cancel()
      return !v
    })
  }
  const mudarDescanso = (s) => {
    setDescanso(s)
    try {
      localStorage.setItem('pp_descanso_academia', String(s))
    } catch { /* sem armazenamento */ }
  }
  const ajustar = (d) => {
    const n = Math.max(0, Math.round(((parseFloat(String(carga).replace(',', '.')) || 0) + d) * 2) / 2)
    setCarga(String(n).replace('.', ','))
  }
  const cargaNum = carga === '' ? null : parseFloat(String(carga).replace(',', '.'))

  function salvar(desconforto, local) {
    const reg = { carga: Number.isFinite(cargaNum) ? cargaNum : null, series: feitas, desconforto, local }
    setRegistros((r) => ({ ...r, [i]: reg }))
    if (token && chave) {
      pacienteRegistrarAcademia(token, chave, {
        treino: treino.letra,
        exercicio_id: chaveItem(it),
        exercicio_nome: it.nome,
        carga_kg: reg.carga,
        series_feitas: reg.series,
        desconforto,
        local_desconforto: local
      }).catch(() => {})
    }
    if (i + 1 < itens.length) setI(i + 1)
    else {
      falar('Treino concluído. Muito bem.', voz)
      setEtapa('fim')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-papel" role="dialog" aria-modal="true" aria-label={`Treino ${treino.letra}`}>
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
        <button type="button" onClick={aoFechar} aria-label="Fechar treino" className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-petroleo-escuro shadow-[0_1px_0_rgba(0,0,0,0.05)]">
          <Icone nome="voltar" tamanho={20} />
        </button>
        <span className="text-[15px] font-extrabold text-petroleo-escuro">Treino {treino.letra} · academia</span>
        <button
          type="button"
          onClick={alternarVoz}
          aria-pressed={voz}
          className={`flex h-11 items-center gap-1.5 rounded-full px-3 text-xs font-extrabold shadow-[0_1px_0_rgba(0,0,0,0.05)] ${voz ? 'bg-petroleo text-white' : 'bg-white text-petroleo'}`}
        >
          <Icone nome="voz" tamanho={18} /> {voz ? 'Voz ligada' : 'Voz'}
        </button>
      </div>

      <div id="treino-topo" className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-lg px-5 pb-10">
          {etapa === 'fim' ? (
            <Resumo itens={itens} registros={registros} nome={nome} letra={treino.letra} aoFechar={aoFechar} />
          ) : (
            <>
              <div className="mt-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-petroleo">
                Exercício {String(i + 1).padStart(2, '0')} de {String(itens.length).padStart(2, '0')}
              </div>
              <div className="mt-3 flex gap-1.5" aria-hidden="true">
                {itens.map((_, k) => (
                  <span key={k} className={`h-1.5 flex-1 rounded-full ${k === i ? 'bg-petroleo' : registros[k] ? 'bg-petroleo/45' : 'bg-cinza-200'}`} />
                ))}
              </div>

              <h2 className="mt-5 text-[28px] font-extrabold leading-[1.08] tracking-tight text-petroleo-escuro">{it.nome}</h2>

              <button
                type="button"
                onClick={() => setAmpliado(true)}
                aria-label="Ampliar animação"
                className="relative mt-4 block w-full overflow-hidden rounded-[26px] bg-white"
              >
                <VideoLoop key={`v-${i}`} src={urlVideo(it.video)} proporcao="aspect-[4/3]" />
                <span className="absolute bottom-2.5 left-2.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold text-white">Animação ilustrativa</span>
                <span className="absolute bottom-2.5 right-2.5 flex h-9 items-center gap-1 rounded-full bg-white/95 px-3 text-[12px] font-extrabold text-petroleo-escuro shadow">
                  <Icone nome="ampliar" tamanho={15} /> Ampliar
                </span>
              </button>

              {m && <Musculos m={m} className="mt-4" />}

              <div className="mt-4 grid grid-cols-2 divide-x divide-cinza-200 rounded-[22px] bg-white py-4 text-center">
                <div>
                  <div className="text-3xl font-extrabold tracking-tight text-petroleo-escuro">{it.series || '1'}</div>
                  <div className="mt-0.5 text-xs font-semibold text-cinza-600">Séries</div>
                </div>
                <div className="px-2">
                  <div className="text-3xl font-extrabold tracking-tight text-petroleo-escuro">{it.reps || '-'}</div>
                  <div className="mt-0.5 text-xs font-semibold text-cinza-600">{ehTempo(it.reps) ? 'Duração' : 'Repetições'}</div>
                </div>
              </div>

              {/* Carga */}
              <div className="mt-3 rounded-[22px] bg-white p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="carga" className="text-[15px] font-extrabold text-petroleo-escuro">Carga de hoje</label>
                  {ultimo && <span className="text-[13px] font-semibold text-cinza-600">Última vez: {kg(ultimo.carga_kg)} ({dataCurta(ultimo.criado_em)})</span>}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <button type="button" onClick={() => ajustar(-2.5)} aria-label="Diminuir 2,5 kg" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-papel text-2xl font-extrabold text-petroleo-escuro">−</button>
                  <div className="relative min-w-0 flex-1">
                    <input
                      id="carga"
                      inputMode="decimal"
                      placeholder="Sem carga"
                      value={carga}
                      onChange={(ev) => setCarga(ev.target.value.replace(/[^\d.,]/g, '').slice(0, 6))}
                      className="h-12 w-full rounded-2xl border border-cinza-200 bg-white pr-10 text-center text-[22px] font-extrabold text-petroleo-escuro placeholder:text-[15px] placeholder:font-semibold placeholder:text-cinza-400 focus:border-petroleo focus:outline-none"
                    />
                    {carga !== '' && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[14px] font-bold text-cinza-600">kg</span>}
                  </div>
                  <button type="button" onClick={() => ajustar(2.5)} aria-label="Aumentar 2,5 kg" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-papel text-2xl font-extrabold text-petroleo-escuro">+</button>
                </div>
                <p className="mt-2 text-[13px] text-cinza-600">Some os dois lados quando usar halteres. Deixe vazio se for só o peso do corpo.</p>
              </div>

              {/* Descanso entre séries */}
              <div className="mt-3 flex items-center justify-between gap-2 rounded-[22px] bg-white px-4 py-3">
                <span className="text-[14px] font-extrabold text-petroleo-escuro">Descanso entre séries</span>
                <div className="flex gap-1">
                  {DESCANSOS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => mudarDescanso(s)}
                      aria-pressed={descanso === s}
                      className={`h-9 whitespace-nowrap rounded-full px-3 text-[13px] font-extrabold ${descanso === s ? 'bg-petroleo text-white' : 'bg-papel text-petroleo'}`}
                    >
                      {s}s
                    </button>
                  ))}
                </div>
              </div>

              {etapa === 'series' ? (
                <Series key={`s-${i}`} e={{ series: it.series, reps: it.reps }} voz={voz} descanso={descanso} aoMudarFeitas={setFeitas} aoTerminar={() => setEtapa('como-foi')} />
              ) : (
                <ComoFoi key={`c-${i}`} nomeExercicio={it.nome} nomePaciente={nome} aoSalvar={salvar} />
              )}

              {it.observacao && (
                <div className="mt-3 rounded-[22px] bg-white p-4">
                  <div className="text-[15px] font-extrabold text-petroleo-escuro">Orientação</div>
                  <p className="mt-1 text-[16px] leading-relaxed text-tinta/80">{it.observacao}</p>
                </div>
              )}

              <div className="mt-4 flex items-center justify-between gap-2">
                <button type="button" disabled={i === 0} onClick={() => setI(i - 1)} className="h-11 rounded-full px-4 text-[14px] font-bold text-petroleo disabled:opacity-30">
                  Anterior
                </button>
                {etapa === 'series' && (
                  <button type="button" onClick={() => setEtapa('como-foi')} className="h-11 rounded-full px-4 text-[14px] font-bold text-cinza-600">
                    Terminei este exercício
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      {ampliado && <Ampliar item={it} aoFechar={() => setAmpliado(false)} />}
    </div>
  )
}

function ComoFoi({ nomeExercicio, nomePaciente, aoSalvar }) {
  const [nivel, setNivel] = useState(null)
  const [local, setLocal] = useState(null)
  const forte = nivel === 8
  const aviso = linkWhatsapp(
    WHATSAPP_CONSULTORIO,
    `Oi, Dr. Pablo! Aqui é ${nomePaciente}. Senti um desconforto forte${local ? ` (${local.toLowerCase()})` : ''} no exercício "${nomeExercicio}" da academia.`
  )
  return (
    <div className="confirma-feito mt-4 rounded-[22px] bg-white p-5">
      <div className="flex items-center gap-2 text-[17px] font-extrabold text-petroleo-escuro">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-destaque">
          <Icone nome="check" tamanho={15} espessura={3} />
        </span>
        Exercício feito. Sentiu algum desconforto?
      </div>
      <div className="mt-4 grid grid-cols-4 gap-1.5">
        {DESCONFORTO.map((d) => (
          <button
            key={d.valor}
            type="button"
            onClick={() => {
              setNivel(d.valor)
              if (d.valor === 0) setLocal(null)
            }}
            aria-pressed={nivel === d.valor}
            className={`flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border-2 px-0.5 py-2.5 text-[12.5px] font-extrabold ${nivel === d.valor ? 'border-petroleo bg-petroleo-claro text-petroleo-escuro' : 'border-cinza-100 text-cinza-600'}`}
          >
            <span className={`h-3 w-3 rounded-full ${d.cor}`} />
            {d.rotulo}
          </button>
        ))}
      </div>
      {nivel > 0 && (
        <>
          <div className="mt-4 text-[14px] font-extrabold text-petroleo-escuro">Onde?</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {LOCAIS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLocal(local === l ? null : l)}
                aria-pressed={local === l}
                className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${local === l ? 'bg-petroleo text-white' : 'bg-papel text-petroleo-escuro'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </>
      )}
      {forte && (
        <div className="mt-4 rounded-2xl bg-[#FDECEA] p-3 text-[14px] leading-relaxed text-[#8A2A20]">
          <strong>Pare este exercício hoje.</strong> Não insista com dor forte. Avise o Dr. Pablo para ajustar o treino.
          <a href={aviso} target="_blank" rel="noopener noreferrer" className="mt-2 flex h-11 items-center justify-center gap-2 rounded-xl bg-[#D9483B] font-extrabold text-white">
            <Icone nome="whatsapp" tamanho={18} /> Avisar o Dr. Pablo
          </a>
        </div>
      )}
      <button
        type="button"
        disabled={nivel == null}
        onClick={() => aoSalvar(nivel, local)}
        className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-petroleo-escuro text-[15px] font-extrabold text-white disabled:opacity-40"
      >
        Salvar e seguir <Icone nome="seta" tamanho={18} />
      </button>
    </div>
  )
}

function Resumo({ itens, registros, nome, letra, aoFechar }) {
  const comDesconforto = itens.filter((_, k) => registros[k]?.desconforto > 0)
  return (
    <div className="pt-6 text-center">
      <div className="confirma-feito mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-destaque">
        <Icone nome="check" tamanho={38} espessura={3} className="text-petroleo-escuro" />
      </div>
      <h2 className="mt-5 text-[28px] font-extrabold leading-tight text-petroleo-escuro">Treino {letra} concluído, {nome}!</h2>
      <p className="mt-2 text-[16px] text-cinza-600">Suas cargas ficaram salvas. Na próxima vez elas aparecem como referência.</p>
      <ul className="mt-6 divide-y divide-cinza-100 rounded-[22px] bg-white text-left">
        {itens.map((it, k) => {
          const r = registros[k]
          return (
            <li key={k} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="min-w-0 text-[14.5px] font-semibold text-tinta">{it.nome}</span>
              <span className="shrink-0 text-[14px] font-extrabold text-petroleo-escuro">
                {!r ? 'pulado' : r.carga != null ? kg(r.carga) : 'peso do corpo'}
                {r?.desconforto > 0 && <span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-[#E58A3A]" title="Desconforto" />}
              </span>
            </li>
          )
        })}
      </ul>
      {comDesconforto.length > 0 && (
        <p className="mt-3 text-[14px] text-cinza-600">
          Você marcou desconforto em {comDesconforto.length} {comDesconforto.length > 1 ? 'exercícios' : 'exercício'}. O Dr. Pablo vê isso no painel.
        </p>
      )}
      <button type="button" onClick={aoFechar} className="mt-6 flex h-14 w-full items-center justify-center rounded-2xl bg-petroleo-escuro text-base font-extrabold text-white">
        Voltar ao plano
      </button>
    </div>
  )
}
