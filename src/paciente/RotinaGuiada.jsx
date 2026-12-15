import { useEffect, useState } from 'react'
import { urlVideo } from '../lib/api.js'
import { normalizarNome, tituloSimples } from '../lib/linguagem.js'
import { linkWhatsapp, WHATSAPP_CONSULTORIO } from '../lib/whatsapp.js'
import Icone from '../components/ui/Icone.jsx'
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
export function MidiaDoExercicio({ e, className = '' }) {
  if (e.video_path) {
    return (
      <div className={className}>
        {ehVideoGuiado(e.video_path) ? (
          <VideoGuiado caminho={e.video_path} nome={e.nome} />
        ) : (
          <VideoLoop src={urlVideo(e.video_path)} proporcao={e.video_path.startsWith('galeria/') ? 'aspect-[4/3]' : 'aspect-[3/4]'} />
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

// ---------------------------------------------------------------- rotina guiada

// Tela cheia, um exercício por vez. Ao marcar todos, o dia do protocolo é marcado sozinho.
export default function RotinaGuiada({ exercicios, postura, nome, feitos, aoMudarFeitos, aoConcluir, aoFechar }) {
  const primeiroPendente = Math.max(0, exercicios.findIndex((e) => !feitos.includes(e.nome)))
  const [i, setI] = useState(primeiroPendente)
  const [lista, setLista] = useState(false)
  const [fim, setFim] = useState(exercicios.every((e) => feitos.includes(e.nome)))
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
    const novo = feitos.includes(e.nome) ? feitos : [...feitos, e.nome]
    aoMudarFeitos(novo)
    const todos = exercicios.every((x) => novo.includes(x.nome))
    if (todos) {
      aoConcluir?.()
      setFim(true)
      return
    }
    // Vai para o próximo que ainda falta (depois deste; se não houver, volta ao começo).
    const prox = [...exercicios.keys()].map((k) => (i + 1 + k) % total).find((k) => !novo.includes(exercicios[k].nome))
    setI(prox ?? i)
  }

  const servir = e && paraQueServe(e, postura)
  const dificuldade = e && linkWhatsapp(WHATSAPP_CONSULTORIO, `Oi, Dr. Pablo! Aqui é ${nome}. Tive dificuldade no exercício "${e.nome}".`)
  const qtd = exercicios.filter((x) => feitos.includes(x.nome)).length

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-papel" role="dialog" aria-modal="true" aria-label="Rotina de hoje">
      {/* Barra do topo */}
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
        <button type="button" onClick={aoFechar} aria-label="Fechar rotina" className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-petroleo-escuro shadow-[0_1px_0_rgba(0,0,0,0.05)]">
          <Icone nome="voltar" tamanho={20} />
        </button>
        <span className="text-[15px] font-extrabold text-petroleo-escuro">Rotina de hoje</span>
        <span className="flex h-11 min-w-11 items-center justify-center rounded-full bg-white px-3 text-xs font-extrabold tabular-nums text-petroleo shadow-[0_1px_0_rgba(0,0,0,0.05)]">
          {qtd}/{total}
        </span>
      </div>

      <div id="rotina-topo" className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-lg px-5 pb-10">
          {fim ? (
            <Concluida nome={nome} total={total} aoFechar={aoFechar} aoRever={() => { setFim(false); setI(0) }} />
          ) : lista ? (
            <Lista exercicios={exercicios} feitos={feitos} atual={i} aoEscolher={(k) => { setI(k); setLista(false) }} aoFechar={() => setLista(false)} />
          ) : (
            <>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-petroleo">
                  Exercício {String(i + 1).padStart(2, '0')} de {String(total).padStart(2, '0')}
                </span>
                <button type="button" onClick={() => setLista(true)} className="flex items-center gap-1.5 text-sm font-bold text-petroleo">
                  <Icone nome="menu" tamanho={18} /> Ver lista
                </button>
              </div>
              <div className="mt-3 flex gap-1.5" aria-hidden="true">
                {exercicios.map((x, k) => (
                  <span key={k} className={`h-1.5 flex-1 rounded-full ${k === i ? 'bg-petroleo' : feitos.includes(x.nome) ? 'bg-petroleo/45' : 'bg-cinza-200'}`} />
                ))}
              </div>

              <h2 className="mt-5 text-[30px] font-extrabold leading-[1.08] tracking-tight text-petroleo-escuro">{e.nome}</h2>

              <MidiaDoExercicio e={e} className="mt-4 overflow-hidden rounded-[26px] bg-white" />

              <div className="mt-4 grid grid-cols-2 divide-x divide-cinza-200 rounded-[22px] bg-white py-4 text-center">
                <div>
                  <div className="text-3xl font-extrabold tracking-tight text-petroleo-escuro">{e.series || '1'}</div>
                  <div className="mt-0.5 text-xs font-semibold text-cinza-600">Séries</div>
                </div>
                <div className="px-2">
                  <div className="text-3xl font-extrabold tracking-tight text-petroleo-escuro">{e.reps || '-'}</div>
                  <div className="mt-0.5 text-xs font-semibold text-cinza-600">{rotuloReps(e.reps)}</div>
                </div>
              </div>

              {servir && (
                <div className="mt-3 rounded-[22px] bg-white p-4">
                  <div className="flex items-center gap-2 text-[15px] font-extrabold text-petroleo-escuro">
                    <span className="h-2.5 w-2.5 rounded-full bg-destaque" /> Para que serve?
                  </div>
                  <p className="mt-1 text-[15px] leading-relaxed text-cinza-600">{servir}</p>
                </div>
              )}
              {e.instrucoes && (
                <div className="mt-3 rounded-[22px] bg-white p-4">
                  <div className="text-[15px] font-extrabold text-petroleo-escuro">Como fazer</div>
                  <p className="mt-1 text-[15px] leading-relaxed text-cinza-600">{e.instrucoes}</p>
                </div>
              )}
              {e.observacao && (
                <div className="mt-3 rounded-[22px] bg-petroleo-claro p-4">
                  <div className="flex items-center gap-2 text-[15px] font-extrabold text-petroleo">
                    <Icone nome="conversa" tamanho={18} /> Lembrete do Dr. Pablo
                  </div>
                  <p className="mt-1 text-[15px] leading-relaxed text-petroleo-escuro">{e.observacao}</p>
                </div>
              )}
              <p className="mt-3 text-center text-xs text-cinza-600">Se a dor aumentar, pare e avise o Dr. Pablo.</p>

              <button
                type="button"
                onClick={marcarFeito}
                className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-destaque text-base font-extrabold text-petroleo-escuro shadow-[0_8px_22px_-10px_rgba(255,205,83,0.95)] transition active:scale-[0.98]"
              >
                <Icone nome="check" tamanho={20} espessura={2.6} />
                {feitos.includes(e.nome) ? 'Feito. Ir para o próximo' : 'Marcar como feito'}
              </button>
              <div className="mt-4 flex items-center justify-between gap-3 text-sm font-bold">
                <button type="button" disabled={i === 0} onClick={() => setI(i - 1)} className="flex items-center gap-1.5 text-petroleo disabled:opacity-30">
                  <Icone nome="voltar" tamanho={16} /> Anterior
                </button>
                <a href={dificuldade} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-petroleo">
                  <Icone nome="conversa" tamanho={16} /> Tive dificuldade
                </a>
                <button type="button" disabled={i === total - 1} onClick={() => setI(i + 1)} className="flex items-center gap-1.5 text-petroleo disabled:opacity-30">
                  Pular <Icone nome="seta" tamanho={16} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function Lista({ exercicios, feitos, atual, aoEscolher, aoFechar }) {
  return (
    <div className="mt-2">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-extrabold tracking-tight text-petroleo-escuro">Exercícios de hoje</h2>
        <button type="button" onClick={aoFechar} className="text-sm font-bold text-petroleo">Voltar</button>
      </div>
      <ol className="mt-4 divide-y divide-cinza-100 overflow-hidden rounded-[22px] bg-white">
        {exercicios.map((x, k) => {
          const feito = feitos.includes(x.nome)
          return (
            <li key={k}>
              <button type="button" onClick={() => aoEscolher(k)} className={`flex w-full items-center gap-3 p-4 text-left ${k === atual ? 'bg-petroleo-claro/60' : ''}`}>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${feito ? 'bg-petroleo text-white' : 'bg-papel text-petroleo-escuro'}`}>
                  {feito ? <Icone nome="check" tamanho={16} espessura={3} /> : k + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold leading-snug text-tinta">{x.nome}</span>
                  <span className="block text-xs font-semibold text-cinza-600">{x.series} × {x.reps}</span>
                </span>
                <Icone nome="seta" tamanho={18} className="shrink-0 text-cinza-400" />
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function Concluida({ nome, total, aoFechar, aoRever }) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-destaque text-petroleo-escuro shadow-[0_0_0_10px_rgba(255,205,83,0.25)]">
        <Icone nome="check" tamanho={40} espessura={3} />
      </span>
      <h2 className="mt-6 text-[30px] font-extrabold leading-tight tracking-tight text-petroleo-escuro">Rotina de hoje feita, {nome}!</h2>
      <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-cinza-600">
        Você fez os {total} exercícios. O dia já ficou marcado no seu plano.
      </p>
      <button type="button" onClick={aoFechar} className="mt-8 flex h-14 w-full max-w-xs items-center justify-center rounded-2xl bg-petroleo-escuro text-base font-extrabold text-white">
        Voltar ao início
      </button>
      <button type="button" onClick={aoRever} className="mt-3 text-sm font-bold text-petroleo">Rever os exercícios</button>
    </div>
  )
}
