import { useEffect, useRef, useState } from 'react'
import { urlFoto } from '../../lib/api.js'
import { ehVideoGuiado } from '../../components/VideoGuiado.jsx'
import Icone from '../../components/ui/Icone.jsx'

// Peças da direção de arte do portal: as mesmas do vídeo (título em Anton, apoio em Lora com fio dourado, luz de janela).

// Título que sobe letra por letra. O leitor de tela lê a frase inteira.
export function Letras({ texto, atraso = 0, passo = 0.028 }) {
  let n = 0
  return (
    <>
      <span className="sr-only">{texto}</span>
      <span aria-hidden="true">
        {texto.split(' ').map((p, i, l) => (
          <span key={i}>
            <span className="inline-block whitespace-nowrap">
              {[...p].map((c, k) => <span key={k} className="letra"><span style={{ animationDelay: `${(atraso + n++ * passo).toFixed(3)}s` }}>{c}</span></span>)}
            </span>
            {i < l.length - 1 && ' '}
          </span>
        ))}
      </span>
    </>
  )
}

// Linha de apoio com um fio dourado de cada lado.
export function Apoio({ children, className = '' }) {
  return (
    <p className={`apoio flex items-center gap-3 ${className}`}>
      <span aria-hidden="true" className="fio min-w-4 flex-1" style={{ '--lado': '100% 50%' }} />
      <span className="max-w-[82%] text-center">{children}</span>
      <span aria-hidden="true" className="fio min-w-4 flex-1" />
    </p>
  )
}

// Abertura de cada aba.
export function Capa({ titulo, sub }) {
  return (
    <header className="relative -mx-5 -mt-6 mb-5 overflow-hidden px-6 pb-8 pt-[calc(34px+env(safe-area-inset-top))] text-center text-white sm:mx-[calc(50%-50vw)] sm:pb-12 sm:pt-14">
      <div className="luz-janela" aria-hidden="true" />
      <div className="relative">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-destaque">Dr. Pablo Andrade</p>
        <h1 className="titulo mt-2 text-[clamp(42px,13vw,60px)]"><Letras texto={titulo} atraso={0.1} /></h1>
        {sub && <Apoio className="mx-auto mt-1.5 max-w-md text-[17px] text-white/90">{sub}</Apoio>}
      </div>
    </header>
  )
}

// Abas em linha, com o fio dourado embaixo da escolhida. Cabem as quatro sem cortar.
export function Abas({ itens, atual, aoEscolher, ...p }) {
  const tabs = atual !== undefined
  return (
    <div className="sem-barra -mx-5 mb-5 flex justify-between gap-1 overflow-x-auto border-b border-cinza-200 px-4" {...(tabs ? { role: 'tablist' } : { 'aria-label': 'Ir para' })} {...p}>
      {itens.map(([id, t]) => {
        const sel = atual === id
        return (
          <button key={id} type="button" {...(tabs ? { role: 'tab', 'aria-selected': sel } : {})} onClick={() => aoEscolher(id)} className={`relative h-12 shrink-0 whitespace-nowrap px-1.5 text-[14.5px] max-[350px]:px-1 max-[350px]:text-[12.5px] font-bold transition-colors ${sel ? 'text-petroleo-escuro' : tabs ? 'text-cinza-600' : 'text-petroleo'}`}>
            {t}
            {sel && <span aria-hidden="true" className="fio absolute inset-x-1.5 -bottom-px !h-[3px]" />}
          </button>
        )
      })}
    </div>
  )
}

// Fio dourado no topo, que anda conforme a leitura.
export function FioDaLeitura() {
  const ref = useRef(null)
  useEffect(() => {
    let q = 0
    const f = () => {
      cancelAnimationFrame(q)
      q = requestAnimationFrame(() => {
        const total = document.documentElement.scrollHeight - window.innerHeight
        if (ref.current) ref.current.style.transform = `scaleX(${total > 40 ? Math.min(1, window.scrollY / total) : 0})`
      })
    }
    f()
    window.addEventListener('scroll', f, { passive: true })
    window.addEventListener('resize', f)
    return () => { cancelAnimationFrame(q); window.removeEventListener('scroll', f); window.removeEventListener('resize', f) }
  }, [])
  return <div ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[3px] origin-left bg-destaque" style={{ transform: 'scaleX(0)' }} />
}

// "Retração cervical (queixo para trás)" vira título e linha de apoio.
export function partesNome(nome = '') {
  const m = /^(.+?)\s*\(([^()]+)\)\s*$/.exec(nome)
  return m ? [m[1], m[2]] : [nome, '']
}

// Quadro parado do exercício: a capa do vídeo guiado ou a primeira foto.
export function capaDe(e) {
  if (e?.video_path) return ehVideoGuiado(e.video_path) ? `/${e.video_path.replace(/\.mp4$/, '.webp')}` : null
  return e?.fotos?.length ? urlFoto(e.fotos[0]) : null
}
export function Quadro({ e, n, feito, className = '' }) {
  const [falhou, setFalhou] = useState(false)
  const src = falhou ? null : capaDe(e)
  return (
    <span className={`relative block shrink-0 overflow-hidden rounded-[10px] ${src ? 'bg-[#e9efee]' : 'bg-petroleo-escuro'} ${className}`}>
      {src ? <img src={src} alt="" loading="lazy" draggable="false" onError={() => setFalhou(true)} className={`absolute inset-0 h-full w-full object-cover ${e.video_path ? 'scale-[1.45]' : ''}`} /> : <span className="titulo absolute inset-0 flex items-center justify-center text-[26px] text-destaque">{n}</span>}
      {feito && <span className="absolute inset-0 flex items-center justify-center bg-petroleo-escuro/35"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-destaque text-petroleo-escuro"><Icone nome="check" tamanho={18} espessura={3} /></span></span>}
    </span>
  )
}

// A rotina em cenas, como uma tira de filme. Tocar numa cena abre a rotina nela.
export function Tira({ exercicios, feitos, aoAbrir }) {
  const ref = useRef(null)
  // Para com a última cena feita ao lado da próxima.
  useEffect(() => {
    const tira = ref.current
    const prox = exercicios.findIndex((e) => !feitos.includes(e.nome))
    if (!tira?.scrollTo || prox < 2) return
    const calmo = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    tira.scrollTo({ left: tira.children[prox - 1].offsetLeft - tira.children[0].offsetLeft, behavior: calmo ? 'auto' : 'smooth' })
  }, [exercicios, feitos])
  return (
    <ol ref={ref} className="sem-barra -mx-6 flex snap-x gap-2 overflow-x-auto scroll-px-6 px-6" aria-label="Exercícios de hoje">
      {exercicios.map((e, k) => {
        const feito = feitos.includes(e.nome)
        return (
          <li key={k} className="snap-start">
            <button type="button" onClick={() => aoAbrir(k)} aria-label={`${e.nome}${feito ? ', feito' : ''}`} className="block text-left transition active:scale-95">
              <Quadro e={e} n={k + 1} feito={feito} className="h-[66px] w-[88px]" />
              <span aria-hidden="true" className="mt-2 flex items-center gap-2">
                <span className={`titulo text-[15px] leading-none ${feito ? 'text-destaque' : exercicios.findIndex((x) => !feitos.includes(x.nome)) === k ? 'text-white' : 'text-white/60'}`}>{k + 1}</span>
                <span className={`block h-[2px] flex-1 rounded-full transition-colors ${feito ? 'bg-destaque' : exercicios.findIndex((x) => !feitos.includes(x.nome)) === k ? 'bg-white' : 'bg-white/20'}`} />
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

// Cartão de capítulo: abre cada exercício por um instante e sai sozinho. Um toque dispensa.
export function Capitulo({ n, nome, linha }) {
  const [fora, setFora] = useState(() => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  if (fora) return null
  const [t] = partesNome(nome)
  return (
    <div className="capitulo fixed inset-0 z-[55] flex flex-col items-center justify-center overflow-hidden px-8 text-center text-white" aria-hidden="true" onPointerDown={() => setFora(true)} onAnimationEnd={(e) => e.animationName === 'capitulo' && setFora(true)}>
      <div className="luz-janela" />
      <div className="relative w-full max-w-md">
        <p className="titulo text-[92px] leading-none text-destaque"><Letras texto={String(n).padStart(2, '0')} passo={0.08} /></p>
        <p className="titulo mt-3 text-[36px]"><Letras texto={t} atraso={0.18} passo={0.016} /></p>
        <Apoio className="mt-3 text-[18px] text-white/90">{linha}</Apoio>
      </div>
    </div>
  )
}
