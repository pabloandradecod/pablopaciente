import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import Icone from '../components/ui/Icone.jsx'
import { Pablo } from './v2/Pablo.jsx'

// Tour da primeira entrada: passa pelas abas e destaca cada parte do link com uma explicação curta.
// Partes que o paciente não tem (ex.: sem treino de academia) são puladas sozinhas.

export const CHAVE_TOUR = 'pp_tour_visto'
export function tourJaVisto() {
  try {
    return localStorage.getItem(CHAVE_TOUR) === '1'
  } catch {
    return true
  }
}
function marcarVisto() {
  try {
    localStorage.setItem(CHAVE_TOUR, '1')
  } catch { /* sem armazenamento */ }
}

const PASSOS = [
  { id: 'inicio' },
  { aba: 'hoje', alvo: 'voz', titulo: 'Mensagem minha', texto: 'Às vezes eu gravo um áudio ou escrevo só para você. Ele aparece aqui em cima.' },
  { aba: 'hoje', alvo: 'diario', titulo: 'Como você está hoje?', texto: 'Três toques e pronto. Assim eu acompanho você mesmo longe do consultório.' },
  { aba: 'hoje', alvo: 'rotina', titulo: 'Sua rotina de hoje', texto: 'Aqui ficam os seus exercícios de casa. Toque em Começar e eu te guio um por um, com as séries, o tempo e o descanso.' },
  { aba: 'hoje', alvo: 'lembrete', titulo: 'Quer um lembrete?', texto: 'Escolha a hora e eu te chamo para fazer os exercícios. Dá para mudar ou desligar quando quiser.' },
  { aba: 'hoje', alvo: 'carta-aviso', titulo: 'Uma carta minha', texto: 'Quando eu escrever sobre o seu caso, o aviso aparece aqui. Toque para ler.' },
  { aba: 'hoje', alvo: 'checkup', titulo: 'Check-up do Movimento', texto: 'Você marca no corpo onde dói e o que está difícil no dia a dia. Depois de um mês, a gente refaz e compara.' },
  { aba: 'hoje', alvo: 'recado', titulo: 'Recado da semana', texto: 'Toda semana eu deixo uma mensagem nova para você aqui.' },
  { aba: 'hoje', alvo: 'progresso', titulo: 'Seu progresso', texto: 'Os dias que você fez os exercícios nesta semana e em que ponto está o seu plano.' },
  { aba: 'hoje', alvo: 'licoes', titulo: 'Entenda seu corpo', texto: 'Leituras de 1 minuto. As primeiras combinam com o que conversamos na sua avaliação.' },
  { aba: 'hoje', alvo: 'travou', titulo: 'Travou ou a dor voltou?', texto: 'Toque aqui. São 3 perguntas rápidas e o pedido de retorno chega direto para mim.' },
  { aba: 'plano', alvo: 'carta', titulo: 'O que eu vi no seu caso', texto: 'A minha carta para você. No final tem o PDF para levar ao seu médico.' },
  { aba: 'plano', alvo: 'exercicios', titulo: 'Seus exercícios', texto: 'Cada exercício com o vídeo ou a animação, para que ele serve no seu caso e o principal cuidado.' },
  { aba: 'plano', alvo: 'academia', titulo: 'Treino na academia', texto: 'Se você treina, aqui está o treino A, B e C, com modo guiado e o registro das suas cargas.' },
  { aba: 'plano', alvo: 'pdf', titulo: 'Levar para outro profissional', texto: 'Gere um PDF para mostrar ao seu médico ou ao seu educador físico.' },
  { aba: 'evolucao', alvo: 'evolucao', titulo: 'Sua evolução', texto: 'A linha do tempo do tratamento, a dor de cada consulta e as fotos da postura, quando tiver.' },
  { aba: 'ajuda', alvo: 'ajuda', titulo: 'Falar comigo', texto: 'Dúvida num exercício, pedir retorno ou conversar pelo WhatsApp. É tudo por aqui.' },
  { aba: 'hoje', alvo: 'menu', titulo: 'O menu', texto: 'Ele fica sempre aqui embaixo. É por ele que você anda entre as quatro partes.' },
  { id: 'fim' }
]

const achar = (alvo) => document.querySelector(`[data-tour="${alvo}"]`)

export default function Tour({ nome, irPara, aoFechar }) {
  const [i, setI] = useState(0)
  const [ret, setRet] = useState(null)
  const [dir, setDir] = useState(1)
  const passo = PASSOS[i]
  const ultimo = i === PASSOS.length - 1

  const fechar = useCallback(() => {
    marcarVisto()
    irPara('hoje')
    aoFechar()
  }, [irPara, aoFechar])

  // Vai para a aba do passo, procura a parte na tela e mede onde ela está.
  useLayoutEffect(() => {
    setRet(null)
    if (!passo.alvo) return
    irPara(passo.aba)
    let vivo = true
    const t = setTimeout(() => {
      if (!vivo) return
      const el = achar(passo.alvo)
      if (!el) {
        // Esta parte não existe para este paciente: segue no mesmo sentido.
        setI((k) => Math.min(PASSOS.length - 1, Math.max(0, k + dir)))
        return
      }
      if (passo.alvo !== 'menu') el.scrollIntoView({ block: 'center' })
      setTimeout(() => vivo && setRet(el.getBoundingClientRect()), 120)
    }, 320)
    return () => {
      vivo = false
      clearTimeout(t)
    }
  }, [i]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!passo.alvo) return
    const medir = () => {
      const el = achar(passo.alvo)
      if (el) setRet(el.getBoundingClientRect())
    }
    window.addEventListener('resize', medir)
    window.addEventListener('scroll', medir, { passive: true })
    return () => {
      window.removeEventListener('resize', medir)
      window.removeEventListener('scroll', medir)
    }
  }, [passo.alvo])

  useEffect(() => {
    const tecla = (e) => e.key === 'Escape' && fechar()
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [fechar])

  const ir = (d) => {
    setDir(d)
    setI((k) => Math.min(PASSOS.length - 1, Math.max(0, k + d)))
  }

  const progresso = Math.round((i / (PASSOS.length - 1)) * 100)

  // Passos sem destaque: abertura e encerramento, no meio da tela.
  if (!passo.alvo) {
    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-petroleo-escuro/75 p-5 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="tour-titulo">
        <div className="tela-entra w-full max-w-sm overflow-hidden rounded-[30px] bg-white text-center shadow-2xl">
          <div className="relative h-[210px] overflow-hidden bg-[linear-gradient(180deg,#A9E3DA,#FFF0C9)]">
            <span className="absolute left-1/2 top-5 h-36 w-36 -translate-x-1/2 rounded-full bg-destaque/80" />
            <Pablo pose={passo.id === 'inicio' ? 'acena' : 'comemora'} className="absolute -bottom-14 left-1/2 -ml-[92px] h-[250px] w-auto" />
          </div>
          <div className="px-6 pt-5 text-petroleo-escuro">
            <h2 id="tour-titulo" className=" text-[26px] font-extrabold leading-[1.1] tracking-tight">
              {passo.id === 'inicio' ? `Que bom ter você aqui${nome ? `, ${nome}` : ''}!` : `Pronto${nome ? `, ${nome}` : ''}!`}
            </h2>
          </div>
          <div className="px-6 pb-6 pt-2">
            <p className="text-[16px] leading-relaxed text-cinza-600">
              {passo.id === 'inicio'
                ? 'Este é o seu espaço comigo. Em menos de um minuto eu te mostro onde fica cada coisa, para nada passar despercebido.'
                : 'Agora é com você. Se quiser ver este passeio de novo, é só tocar em "Ver o tour de novo" na aba Ajuda.'}
            </p>
            <button
              type="button"
              onClick={passo.id === 'inicio' ? () => ir(1) : fechar}
              className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-destaque text-base font-extrabold text-petroleo-escuro"
            >
              {passo.id === 'inicio' ? 'Me mostra' : 'Começar'} <Icone nome="seta" tamanho={19} />
            </button>
            {passo.id === 'inicio' && (
              <button type="button" onClick={fechar} className="mt-2 h-11 w-full text-[15px] font-bold text-cinza-600">
                Agora não
              </button>
            )}
            {passo.id === 'fim' && (
              <button type="button" onClick={() => ir(-1)} className="mt-2 h-11 w-full text-[15px] font-bold text-cinza-600">
                Voltar
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Recorte de luz em volta da parte destacada (limitado à tela).
  const m = 8
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const caixa = ret && {
    top: Math.max(6, ret.top - m),
    left: Math.max(6, ret.left - m),
    width: Math.min(window.innerWidth - 12, ret.width + m * 2),
    height: Math.min(vh - 12, ret.bottom + m) - Math.max(6, ret.top - m)
  }
  const cartaoEmCima = ret ? ret.top + ret.height / 2 > vh * 0.52 : false

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-labelledby="tour-titulo">
      {/* camada que segura os toques fora do cartão */}
      <div className="absolute inset-0" />
      {caixa ? (
        <div
          className="pointer-events-none absolute rounded-[22px] ring-[3px] ring-destaque transition-all duration-300"
          style={{ ...caixa, boxShadow: '0 0 0 9999px rgba(10,56,58,0.72)' }}
        />
      ) : (
        <div className="absolute inset-0 bg-petroleo-escuro/70" />
      )}

      <div
        className={`absolute inset-x-0 mx-auto w-[calc(100%-24px)] max-w-md transition-all duration-300 ${
          cartaoEmCima ? 'top-[calc(12px+env(safe-area-inset-top))]' : 'bottom-[calc(12px+env(safe-area-inset-bottom))]'
        } ${ret ? 'opacity-100' : 'opacity-0'}`}
      >
        <div className="rounded-[26px] bg-white p-5 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-cinza-100">
              <span className="block h-full rounded-full bg-destaque transition-all duration-300" style={{ width: `${progresso}%` }} />
            </span>
            <button type="button" onClick={fechar} className="text-sm font-bold text-cinza-600">
              Pular tour
            </button>
          </div>
          <h2 id="tour-titulo" className="mt-1.5 text-[21px] font-extrabold leading-tight tracking-tight text-petroleo-escuro">
            {passo.titulo}
          </h2>
          <p className="mt-1.5 text-[16px] leading-relaxed text-cinza-600">{passo.texto}</p>
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => ir(-1)} className="flex h-12 w-14 shrink-0 items-center justify-center rounded-2xl border border-cinza-200 text-petroleo" aria-label="Voltar">
              <Icone nome="voltar" tamanho={20} />
            </button>
            <button
              type="button"
              onClick={() => ir(1)}
              className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-petroleo text-[15px] font-extrabold text-white"
            >
              {ultimo ? 'Terminar' : 'Próximo'} <Icone nome="seta" tamanho={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
