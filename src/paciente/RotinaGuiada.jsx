import { Pablo } from './v2/Pablo.jsx'
import { useEffect, useRef, useState } from 'react'
import { urlVideo } from '../lib/api.js'
import { normalizarNome, tituloSimples } from '../lib/linguagem.js'
import { linkWhatsapp, WHATSAPP_CONSULTORIO } from '../lib/whatsapp.js'
import Icone from '../components/ui/Icone.jsx'
import { comemorar, toque } from './v2/comum.jsx'
import { Capitulo, Letras, partesNome, Quadro } from './v2/arte.jsx'
import VideoLoop from '../components/VideoLoop.jsx'
import { FotosExercicio } from '../components/MidiaExercicio.jsx'
import VideoGuiado, { ehVideoGuiado } from '../components/VideoGuiado.jsx'

// ---------------------------------------------------------------- exercícios feitos hoje (neste aparelho)

export function hojeChave() {
  const d = new Date()
  return `pp_feitos_${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}
export function lerFeitos() {
  try {
    return JSON.parse(localStorage.getItem(hojeChave())) || []
  } catch {
    return []
  }
}
export function gravarFeitos(lista) {
  try {
    localStorage.setItem(hojeChave(), JSON.stringify(lista))
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
}

// "Para que serve": o texto salvo na prescrição ou, se não houver, o que a análise postural diz que o exercício trabalha.
export function paraQueServe(e, postura) {
  if (e.objetivo) return e.objetivo
  const alvos = (postura?.achados || []).filter((a) => (a.exercicios || []).some((n) => normalizarNome(n) === normalizarNome(e.nome)))
  if (!alvos.length) return ''
  const titulos = alvos.slice(0, 2).map((a) => (a.titulo_paciente || tituloSimples(a.achado)).replace(/\.$/, '').toLowerCase())
  return `Trabalha o que vimos na sua postura: ${titulos.join(' e ')}.`
}

// Rótulo da segunda medida: repetições ou duração ("30 s", "1 min").
export function rotuloReps(reps) {
  return /^\d+\s*(s|seg|segundos|min|minutos?)\b/i.test(String(reps ?? '').trim()) ? 'Duração' : 'Repetições'
}

// Animação, vídeo próprio ou fotos do exercício (o que existir).
// Com "controles", as animações ganham velocidade (lento/normal) e tela cheia.
export function MidiaDoExercicio({ e, className = '', controles = false }) {
  const caixa = useRef(null)
  const [lento, setLento] = useState(false)
  if (e.video_path) {
    const guiado = ehVideoGuiado(e.video_path)
    const video = () => caixa.current?.querySelector('video')
    const mudarVelocidade = () => {
      const v = video()
      if (v) v.playbackRate = lento ? 1 : 0.5
      setLento(!lento)
    }
    const ampliar = () => {
      const v = video()
      const el = caixa.current
      if (el?.requestFullscreen) el.requestFullscreen().catch(() => v?.webkitEnterFullscreen?.())
      else v?.webkitEnterFullscreen?.()
    }
    return (
      <div ref={caixa} className={`relative ${className}`}>
        {guiado ? (
          <VideoGuiado caminho={e.video_path} nome={e.nome} />
        ) : (
          <VideoLoop src={urlVideo(e.video_path)} proporcao={e.video_path.startsWith('galeria/') ? 'aspect-[4/3]' : 'aspect-[3/4]'} />
        )}
        {controles && !guiado && (
          <div className="absolute bottom-3 right-3 flex gap-2">
            <button type="button" onClick={mudarVelocidade} aria-pressed={lento} className={`h-10 rounded-full px-3.5 text-sm font-extrabold shadow ${lento ? 'bg-petroleo-escuro text-white' : 'bg-white/95 text-petroleo-escuro'}`}>
              {lento ? 'Lento 0,5×' : 'Velocidade 1×'}
            </button>
            <button type="button" onClick={ampliar} aria-label="Ver em tela cheia" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-petroleo-escuro shadow">
              <Icone nome="ampliar" tamanho={18} />
            </button>
          </div>
        )}
      </div>
    )
  }
  if (e.fotos?.length) {
    return (
      <div className={className}>
        <FotosExercicio fotos={e.fotos} nome={e.nome} />
      </div>
    )
  }
  return null
}

// ---------------------------------------------------------------- séries, cronômetro e descanso

// Segundos de uma série quando ela é por tempo ("30 s", "45 segundos", "1 min"); senão, null.
export function segundosPorTempo(reps) {
  const t = String(reps ?? '').trim().toLowerCase()
  const m = t.match(/^(\d+(?:[.,]\d+)?)\s*(s|seg|segundos?|min|minutos?)\b/)
  if (!m) return null
  const n = parseFloat(m[1].replace(',', '.'))
  return Math.round(m[2].startsWith('m') ? n * 60 : n)
}
const porLado = (reps) => /(cada|por)\s+(lado|perna|braço|braco)/i.test(String(reps ?? ''))
const DESCANSO = 30
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

// Um contexto de áudio só, aberto no toque do paciente: no iPhone, o que é criado fora do toque (no fim do cronômetro) nasce mudo.
let ctxBipe = null
function prepararBipe() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!ctxBipe || ctxBipe.state === 'closed') ctxBipe = new Ctx()
    if (ctxBipe.state !== 'running') ctxBipe.resume?.()?.catch?.(() => {})
  } catch { /* sem áudio */ }
  return ctxBipe
}
export function bipe() {
  try {
    const ctx = prepararBipe()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 880
    g.gain.setValueAtTime(0.18, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.36)
  } catch { /* sem áudio */ }
  navigator.vibrate?.(200)
}
export function falar(texto, ligado) {
  if (!ligado || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(texto)
    u.lang = 'pt-BR'
    window.speechSynthesis.speak(u)
  } catch { /* sem voz */ }
}

// Contagem regressiva que respeita pausa; chama aoAcabar no zero.
function useContagem(aoAcabar) {
  const [restante, setRestante] = useState(null)
  const [rodando, setRodando] = useState(false)
  const acabar = useRef(aoAcabar)
  acabar.current = aoAcabar
  // A contagem segue a hora do relógio: com a tela apagada ou o app em segundo plano o tempo continua valendo.
  const fim = useRef(0)
  const [partida, setPartida] = useState(0)
  useEffect(() => {
    if (!rodando) return
    let acabou = false
    const tique = () => {
      if (acabou) return
      const r = Math.max(0, Math.round((fim.current - Date.now()) / 1000))
      setRestante(r)
      if (r > 0) return
      acabou = true
      clearInterval(t)
      setRodando(false)
      setTimeout(() => acabar.current(), 0)
    }
    const t = setInterval(tique, 1000)
    document.addEventListener('visibilitychange', tique)
    // Tela acesa enquanto o cronômetro corre (onde o aparelho permite), para o aviso do fim chegar na hora.
    let trava = null
    let solto = false
    try {
      navigator.wakeLock?.request('screen').then((w) => { if (solto) w.release().catch(() => {}); else trava = w }).catch(() => {})
    } catch { /* aparelho sem trava de tela */ }
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', tique)
      solto = true
      trava?.release().catch(() => {})
    }
  }, [rodando, partida])
  const partir = (s) => { prepararBipe(); fim.current = Date.now() + s * 1000; setRestante(s); setRodando(true); setPartida((n) => n + 1) }
  return {
    restante,
    rodando,
    iniciar: partir,
    pausar: () => setRodando(false),
    continuar: () => partir(restante ?? 0),
    parar: () => { setRodando(false); setRestante(null) }
  }
}

// Séries uma a uma: cronômetro nas que são por tempo, descanso entre elas e voz opcional.
export function Series({ e, voz, aoTerminar, descanso = DESCANSO, aoMudarFeitas }) {
  const series = Math.max(1, parseInt(e.series, 10) || 1)
  const tempo = segundosPorTempo(e.reps)
  const lados = tempo && porLado(e.reps) ? 2 : 1
  const [feitas, setFeitas] = useState(0)
  const [lado, setLado] = useState(1)
  const [fase, setFase] = useState('pronto') // pronto | contando | descanso
  const relogio = useContagem(() => fimDoRelogio())
  const faseRef = useRef(fase)
  faseRef.current = fase

  function concluirSerie() {
    const n = feitas + 1
    setFeitas(n)
    aoMudarFeitas?.(n)
    setLado(1)
    if (n >= series) {
      relogio.parar()
      falar('Exercício concluído.', voz)
      aoTerminar()
      return
    }
    setFase('descanso')
    falar(`Série ${n} feita. Descanse.`, voz)
    relogio.iniciar(descanso)
  }
  function fimDoRelogio() {
    bipe()
    relogio.parar() // zera o anel: sem isso a próxima série aparecia com 0:00 em vez do tempo cheio
    if (faseRef.current === 'descanso') {
      setFase('pronto')
      falar(`Série ${feitas + 1}. Pode começar.`, voz)
      return
    }
    if (lados === 2 && lado === 1) {
      setLado(2)
      setFase('pronto')
      falar('Agora o outro lado.', voz)
      return
    }
    concluirSerie()
  }
  function comecarTempo() {
    setFase('contando')
    falar(lados === 2 ? `Lado ${lado}. Valendo.` : 'Valendo.', voz)
    relogio.iniciar(tempo)
  }

  const total = fase === 'descanso' ? descanso : tempo || 1
  const pct = relogio.restante == null ? 0 : 1 - relogio.restante / total

  return (
    <div className="mt-4 rounded-[18px] bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <span role="status" className="flex flex-wrap items-baseline gap-x-2 text-petroleo-escuro">
          <span className="titulo text-[23px]">{feitas >= series ? 'Séries concluídas' : `Série ${feitas + 1} de ${series}`}</span>
          {lados === 2 && feitas < series && <span className="apoio text-[17px] text-petroleo"> lado {lado}</span>}
        </span>
        <div className="flex gap-1.5" aria-hidden="true">
          {Array.from({ length: series }, (_, k) => (
            <span key={k} className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ${k < feitas ? 'bg-petroleo text-white' : k === feitas ? 'bg-destaque text-petroleo-escuro' : 'bg-cinza-100 text-cinza-600'}`}>
              {k < feitas ? <Icone nome="check" tamanho={14} espessura={3} /> : k + 1}
            </span>
          ))}
        </div>
      </div>

      {fase === 'descanso' ? (
        <div className="relative -mx-5 -mb-5 mt-4 overflow-hidden rounded-b-[16px] text-white">
          <div className="luz-janela" aria-hidden="true" />
          <div className="relative flex items-center gap-4 px-5 pb-4 pt-5">
            <Anel pct={pct} texto={mmss(relogio.restante ?? 0)} claro />
            <div className="min-w-0 flex-1">
              <div className="titulo text-[23px]">Descanso</div>
              <div className="apoio mt-0.5 text-[16px] leading-snug text-white/90">Respire. A próxima série começa em seguida.</div>
              <button type="button" onClick={() => { relogio.parar(); setFase('pronto') }} className="mt-1 flex min-h-11 items-center whitespace-nowrap text-[15px] font-bold text-destaque">Pular descanso</button>
            </div>
          </div>
        </div>
      ) : tempo ? (
        <div className="mt-4 flex items-center gap-4 max-[379px]:flex-col max-[379px]:gap-3">
          <Anel pct={pct} texto={mmss(relogio.restante ?? tempo)} />
          <div className="min-w-0 flex-1 max-[379px]:w-full max-[379px]:flex-none">
            {fase === 'pronto' && (
              <button type="button" onClick={comecarTempo} className="flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-petroleo-escuro text-[15px] font-bold text-white">
                <Icone nome="play" tamanho={18} /> {lados === 2 && lado === 2 ? 'Começar o outro lado' : 'Iniciar cronômetro'}
              </button>
            )}
            {fase === 'contando' && (
              <button
                type="button"
                onClick={relogio.rodando ? relogio.pausar : relogio.continuar}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-petroleo/25 text-[15px] font-bold text-petroleo"
              >
                <Icone nome={relogio.rodando ? 'parar' : 'play'} tamanho={18} /> {relogio.rodando ? 'Pausar' : 'Continuar'}
              </button>
            )}
            <p className="mt-2 text-balance text-[14px] leading-snug text-cinza-600 max-[379px]:text-center">{lados === 2 ? 'O cronômetro conta um lado de cada vez.' : 'Um bipe avisa quando acabar.'}</p>
          </div>
        </div>
      ) : (
        <button type="button" onClick={concluirSerie} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-petroleo-escuro px-3 py-2 text-[15px] font-bold text-white">
          <Icone nome="check" tamanho={18} espessura={2.6} className="shrink-0" /> Terminei a série {feitas + 1} ({e.reps})
        </button>
      )}
    </div>
  )
}

// Anel do tempo. Cada algarismo tem largura fixa para o número não dançar a cada segundo.
function Anel({ pct, texto, claro }) {
  return (
    <div className="relative h-24 w-24 shrink-0">
      <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="18" cy="18" r="15.5" fill="none" stroke={claro ? 'rgba(255,255,255,.22)' : '#ECEEEE'} strokeWidth="2.4" />
        <circle cx="18" cy="18" r="15.5" fill="none" stroke={claro ? '#FFCD53' : '#006B68'} strokeWidth="2.4" strokeLinecap="round" strokeDasharray={`${pct * 97.4} 97.4`} style={{ opacity: pct > 0 ? 1 : 0, transition: 'stroke-dasharray .9s linear' }} />
      </svg>
      <span className={`titulo absolute inset-0 flex items-center justify-center leading-none ${texto.length > 4 ? 'text-[25px]' : 'text-[30px]'} ${claro ? 'text-white' : 'text-petroleo-escuro'}`}>
        <span className="sr-only">{texto}</span>
        {[...texto].map((c, k) => <span key={k} aria-hidden="true" className={`inline-block text-center ${c === ':' ? 'w-[.28em]' : 'w-[.52em]'}`}>{c}</span>)}
      </span>
    </div>
  )
}

// ---------------------------------------------------------------- rotina guiada

// Tela cheia, um exercício por vez. Ao marcar todos, o dia do protocolo é marcado sozinho.
export default function RotinaGuiada({ inicio = null, exercicios, postura, nome, feitos, aoMudarFeitos, aoConcluir, aoFechar, aoSentir }) {
  const primeiroPendente = Math.max(0, exercicios.findIndex((e) => !feitos.includes(e.nome)))
  const [i, setI] = useState(inicio ?? primeiroPendente)
  const [lista, setLista] = useState(false)
  const [fim, setFim] = useState(inicio == null && exercicios.every((e) => feitos.includes(e.nome)))
  const [confirmado, setConfirmado] = useState(null) // nome do exercício recém-concluído (animação)
  const [voz, setVoz] = useState(() => {
    try {
      return localStorage.getItem('pp_voz') === '1'
    } catch {
      return false
    }
  })
  const alternarVoz = () => {
    setVoz((v) => {
      try {
        localStorage.setItem('pp_voz', v ? '0' : '1')
      } catch { /* sem armazenamento */ }
      if (v) window.speechSynthesis?.cancel()
      return !v
    })
  }
  const e = exercicios[i]
  const total = exercicios.length

  // Trava a rolagem da página por baixo e fecha com Esc.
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

  useEffect(() => {
    document.getElementById('rotina-topo')?.scrollTo?.({ top: 0 })
  }, [i, fim])

  function marcarFeito() {
    if (confirmado) return
    setConfirmado(e.nome)
    toque(25)
    setTimeout(() => {
      setConfirmado(null)
      avancar()
    }, 1000)
  }
  function avancar() {
    const novo = feitos.includes(e.nome) ? feitos : [...feitos, e.nome]
    aoMudarFeitos(novo)
    const todos = exercicios.every((x) => novo.includes(x.nome))
    if (todos) {
      // Revendo uma rotina já feita: "ir para o próximo" segue a ordem; a tela final só volta depois do último.
      if (feitos.includes(e.nome) && i < total - 1) return setI(i + 1)
      aoConcluir?.()
      comemorar(true)
      setFim(true)
      return
    }
    // Vai para o próximo que ainda falta (depois deste; se não houver, volta ao começo).
    const prox = [...exercicios.keys()].map((k) => (i + 1 + k) % total).find((k) => !novo.includes(exercicios[k].nome))
    setI(prox ?? i)
  }

  const servir = e && paraQueServe(e, postura)
  const dificuldade = e && linkWhatsapp(WHATSAPP_CONSULTORIO, `Oi, Dr. Pablo! Aqui é ${nome}. Tive dificuldade no exercício "${e.nome}".`)

  return (
    <div className="fundo-surge fixed inset-0 z-50 flex flex-col bg-papel" role="dialog" aria-modal="true" aria-label="Rotina de hoje">
      {/* Barra do topo */}
      <div className="border-b border-cinza-200 pb-2.5 pt-[max(12px,env(safe-area-inset-top))]">
        <div className="mx-auto grid max-w-lg grid-cols-[1fr_auto_1fr] items-center gap-2 px-5">
          <button type="button" onClick={aoFechar} aria-label="Fechar rotina" className="flex h-11 w-11 items-center justify-center justify-self-start rounded-full border border-cinza-200 bg-white text-petroleo-escuro">
            <Icone nome="voltar" tamanho={20} />
          </button>
          <span className="titulo whitespace-nowrap text-[19px] text-petroleo-escuro">Rotina de hoje</span>
          <button
            type="button"
            onClick={alternarVoz}
            aria-pressed={voz}
            title="Avisos falados: séries, descanso e lados"
            className={`flex h-11 items-center gap-1.5 justify-self-end whitespace-nowrap rounded-full border px-3 text-[13px] font-bold ${voz ? 'border-petroleo bg-petroleo text-white' : 'border-cinza-200 bg-white text-petroleo'}`}
          >
            <Icone nome="voz" tamanho={18} /> <span>Voz{voz && <span className="max-[379px]:sr-only"> ligada</span>}</span>
          </button>
        </div>
      </div>

      <div id="rotina-topo" className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-lg px-5 pb-10">
          {fim ? (
            <Concluida nome={nome} total={total} aoSentir={aoSentir} aoFechar={aoFechar} aoRever={() => { setFim(false); setI(0) }} />
          ) : lista ? (
            <Lista exercicios={exercicios} feitos={feitos} atual={i} aoEscolher={(k) => { setI(k); setLista(false) }} aoFechar={() => setLista(false)} />
          ) : (
            <>
              <div className="mt-1 flex items-center justify-between">
                <span className="apoio text-[17px] text-petroleo">Exercício {i + 1} de {total}</span>
                <button type="button" onClick={() => setLista(true)} className="flex h-11 items-center gap-1.5 text-[15px] font-bold text-petroleo">
                  <Icone nome="menu" tamanho={18} /> Ver lista
                </button>
              </div>
              <div className="mt-0.5 flex gap-1.5" aria-hidden="true">
                {exercicios.map((x, k) => (
                  <span key={k} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${k === i ? 'bg-fio' : feitos.includes(x.nome) ? 'bg-petroleo' : 'bg-cinza-200'}`} />
                ))}
              </div>

              <h2 key={`t-${i}`} className="mt-5 text-petroleo-escuro">
                <span className="titulo block text-[40px] max-[379px]:text-[34px]">{partesNome(e.nome)[0]}</span>
                {partesNome(e.nome)[1] && <span className="apoio block text-[19px] text-cinza-600">{partesNome(e.nome)[1]}</span>}
              </h2>
              <Capitulo key={`c-${i}`} n={i + 1} nome={e.nome} linha={`${e.series || 1} ${String(e.series || 1) === '1' ? 'série' : 'séries'} de ${e.reps || '-'}`} />

              <MidiaDoExercicio key={`m-${i}`} e={e} controles className="mt-4 overflow-hidden rounded-[18px] bg-white" />

              <div className="mt-4 grid grid-cols-2 divide-x divide-cinza-200 rounded-[18px] bg-white py-4 text-center">
                <div className="flex flex-col px-2">
                  <div className="titulo flex flex-1 items-center justify-center text-[34px] text-petroleo-escuro">{e.series || '1'}</div>
                  <div className="mt-1 text-[14px] font-semibold text-cinza-600">Séries</div>
                </div>
                <div className="flex flex-col px-2">
                  <div className={`titulo flex flex-1 items-center justify-center text-petroleo-escuro ${String(e.reps || '').length > 10 ? 'text-[23px]' : 'text-[34px]'}`}>{e.reps || '-'}</div>
                  <div className="mt-1 text-[14px] font-semibold text-cinza-600">{rotuloReps(e.reps)}</div>
                </div>
              </div>

              <Series key={`s-${i}`} e={e} voz={voz} aoTerminar={marcarFeito} />

              {(servir || e.instrucoes) && (
                <div className="mt-4 divide-y divide-cinza-200 rounded-[18px] bg-white px-5">
                  {servir && (
                    <div className="py-5">
                      <div className="titulo text-[20px] text-petroleo-escuro">Para que serve?</div>
                      <p className="serifa mt-1.5 text-pretty text-[17px] leading-relaxed text-tinta/85">{servir}</p>
                    </div>
                  )}
                  {e.instrucoes && (
                    <div className="py-5">
                      <div className="titulo text-[20px] text-petroleo-escuro">Como fazer</div>
                      <p className="serifa mt-1.5 text-pretty text-[17px] leading-relaxed text-tinta/85">{e.instrucoes}</p>
                    </div>
                  )}
                </div>
              )}
              {e.observacao && (
                <div className="mt-4 rounded-[16px] bg-petroleo-claro p-5">
                  <div className="flex items-center gap-2 text-[15px] font-bold text-petroleo">
                    <Icone nome="conversa" tamanho={18} /> Lembrete do Dr. Pablo
                  </div>
                  <p className="apoio mt-1.5 text-pretty text-[19px] leading-snug text-petroleo-escuro">{e.observacao}</p>
                </div>
              )}
              <p className="mt-5 text-balance text-center text-[14px] font-semibold leading-snug text-petroleo-escuro">Se a dor aumentar, pare e avise o Dr. Pablo.</p>

              <button
                type="button"
                onClick={marcarFeito}
                className="mt-4 flex h-14 w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-destaque text-base font-extrabold text-petroleo-escuro shadow-acao transition active:scale-[0.98] max-[350px]:text-[15px]"
              >
                <Icone nome="check" tamanho={20} espessura={2.6} />
                {feitos.includes(e.nome) ? 'Feito. Ir para o próximo' : 'Marcar exercício como feito'}
              </button>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 text-[14px] font-bold">
                <button type="button" disabled={i === 0} onClick={() => setI(i - 1)} className="flex h-12 items-center gap-1.5 text-petroleo disabled:opacity-40">
                  <Icone nome="voltar" tamanho={16} /> Anterior
                </button>
                <a href={dificuldade} target="_blank" rel="noopener noreferrer" className="flex h-12 items-center justify-center gap-1.5 whitespace-nowrap text-petroleo max-[379px]:order-last max-[379px]:w-full">
                  <Icone nome="conversa" tamanho={16} /> Tive dificuldade
                </a>
                <button type="button" disabled={i === total - 1} onClick={() => setI(i + 1)} className="flex h-12 items-center gap-1.5 text-petroleo disabled:opacity-40">
                  Pular <Icone nome="seta" tamanho={16} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      {confirmado && (
        <div className="pa-surge pointer-events-none fixed inset-0 z-[60] flex items-center justify-center overflow-hidden px-8 text-center text-white" style={{ animationDuration: '.25s' }} role="status">
          <div className="luz-janela" aria-hidden="true" />
          <div className="relative flex w-full max-w-md flex-col items-center">
            <span className="confirma-feito flex h-20 w-20 items-center justify-center rounded-full bg-destaque text-petroleo-escuro">
              <Icone nome="check" tamanho={42} espessura={2.8} />
            </span>
            <div className="titulo mt-5 text-[36px]"><Letras texto="Exercício feito!" passo={0.01} /></div>
            <span aria-hidden="true" className="fio mt-3 block w-28" style={{ '--lado': '50% 50%', animationDelay: '.1s', animationDuration: '.6s' }} />
            <div className="apoio mt-3 max-w-[18rem] text-balance text-[18px] leading-snug text-white/90">{partesNome(confirmado)[0]}</div>
          </div>
        </div>
      )}
    </div>
  )
}

function Lista({ exercicios, feitos, atual, aoEscolher, aoFechar }) {
  return (
    <div className="mt-2">
      <div className="flex items-center justify-between">
        <h2 className="titulo text-[27px] text-petroleo-escuro">Exercícios de hoje</h2>
        <button type="button" onClick={aoFechar} className="-mr-2 flex h-11 items-center px-2 text-[15px] font-bold text-petroleo">Voltar</button>
      </div>
      <ol className="mt-3 divide-y divide-cinza-200 overflow-hidden rounded-[18px] bg-white">
        {exercicios.map((x, k) => {
          const feito = feitos.includes(x.nome)
          return (
            <li key={k}>
              <button type="button" aria-current={k === atual ? 'step' : undefined} onClick={() => aoEscolher(k)} className={`flex w-full items-center gap-4 p-4 text-left ${k === atual ? 'bg-petroleo-claro' : ''}`}>
                <Quadro e={x} n={k + 1} feito={feito} className="h-[60px] w-20" />
                <span className="min-w-0 flex-1">
                  <span className="titulo block text-[19px] text-petroleo-escuro">{partesNome(x.nome)[0]}</span>
                  {partesNome(x.nome)[1] && <span className="apoio block text-[15px] leading-snug text-cinza-600">{partesNome(x.nome)[1]}</span>}
                  <span className="mt-1 block text-[14px] font-semibold leading-snug text-cinza-600">{x.series} × {x.reps}</span>
                </span>
                <Icone nome={k === atual ? 'play' : 'seta'} tamanho={18} className={`shrink-0 ${k === atual ? 'text-petroleo' : 'text-cinza-400'}`} />
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

const SENSACOES = [['leve', 'Leve'], ['certo', 'Na medida'], ['pesado', 'Pesado']]
const RESPOSTA = {
  leve: 'Que bom. Na próxima, capriche no movimento lento. Na consulta a gente vê se dá para avançar.',
  certo: 'É esse o ponto. Continue assim.',
  pesado: 'Obrigado por contar. Na próxima, faça uma série a menos. Se a dor aumentar, pare e me avise.'
}

function Concluida({ nome, total, aoFechar, aoRever, aoSentir }) {
  const [s, setS] = useState(null)
  return (
    <div className="flex min-h-[78vh] flex-col items-center justify-center text-center">
      <div className="relative h-[230px] w-[250px] overflow-hidden rounded-b-[40px]">
        <span className="confirma-feito absolute left-1/2 top-8 -ml-[88px] h-44 w-44 rounded-full bg-destaque" />
        <Pablo pose="comemora" className="absolute -bottom-10 left-1/2 -ml-[98px] h-[262px] w-auto" />
      </div>
      <span aria-hidden="true" className="fio block w-full max-w-sm" style={{ '--lado': '50% 50%' }} />
      <h2 className="titulo mt-6 text-[46px] text-petroleo-escuro"><Letras texto={`Rotina feita, ${nome}`} /></h2>
      <p className="apoio mt-2 max-w-xs text-balance text-[18px] leading-snug text-cinza-600">
        {total === 1 ? 'Você fez o exercício de hoje.' : `Você fez os ${total} exercícios.`} <span className="block">O dia de hoje já ficou marcado.</span>
      </p>
      {aoSentir && (
        <div className="mt-7 w-full max-w-sm rounded-[18px] bg-white p-5">
          <p className="titulo text-[23px] text-petroleo-escuro">Como foi hoje?</p>
          <div className="mt-3 grid grid-cols-[1fr_1.35fr_1fr] gap-2">
            {SENSACOES.map(([id, t]) => (
              <button key={id} type="button" aria-pressed={s === id} onClick={() => { toque(); setS(id); aoSentir(id) }} className={`h-12 whitespace-nowrap rounded-2xl border text-[15px] font-bold transition active:scale-95 max-[350px]:text-[13px] ${s === id ? 'border-petroleo bg-petroleo text-white' : 'border-petroleo/25 bg-white text-petroleo-escuro'}`}>{t}</button>
            ))}
          </div>
          {s && <p className="serifa abre-suave mt-4 text-pretty text-[17px] leading-relaxed text-petroleo-escuro" role="status">{RESPOSTA[s]}</p>}
        </div>
      )}
      <button type="button" onClick={aoFechar} className="mt-6 flex h-14 w-full max-w-sm items-center justify-center rounded-2xl bg-petroleo-escuro text-base font-extrabold text-white">
        Voltar ao início
      </button>
      <button type="button" onClick={aoRever} className="mt-1 h-12 text-sm font-bold text-petroleo">Rever os exercícios</button>
    </div>
  )
}
