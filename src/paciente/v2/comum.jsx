import { useEffect } from 'react'
import Icone from '../../components/ui/Icone.jsx'

export const cartao = 'rounded-[26px] bg-white shadow-[0_1px_0_rgba(10,56,58,0.04),0_10px_30px_-24px_rgba(10,56,58,0.35)]'
export const toque = (ms = 12) => { try { navigator.vibrate?.(ms) } catch { /* sem vibração */ } }
export const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* sem armazenamento */ } }
export const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao } catch { return padrao } }
export const semMovimento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
export const isoLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// Confete nas cores da marca (canvas-confetti, licença ISC). Carregado só na hora de comemorar.
export async function comemorar(forte = false) {
  if (semMovimento()) return
  toque(30)
  try {
    const confete = (await import('canvas-confetti')).default
    const base = { colors: ['#FFCD53', '#006B68', '#7FE7DC', '#FFFFFF'], zIndex: 90, disableForReducedMotion: true, ticks: 180 }
    confete({ ...base, particleCount: forte ? 110 : 60, spread: 75, origin: { y: 0.65 }, startVelocity: 42 })
    if (forte) setTimeout(() => { confete({ ...base, particleCount: 50, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } }); confete({ ...base, particleCount: 50, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } }) }, 260)
  } catch { /* sem confete */ }
}

// Trava a rolagem de trás, fecha com Esc e devolve o foco a quem abriu.
export function useTelaCheia(aoFechar) {
  useEffect(() => {
    const antes = document.body.style.overflow
    const foco = document.activeElement
    document.body.style.overflow = 'hidden'
    const tecla = (e) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', tecla)
    return () => {
      document.body.style.overflow = antes
      window.removeEventListener('keydown', tecla)
      foco?.focus?.({ preventScroll: true })
    }
  }, [aoFechar])
}

export function BotaoGrande({ children, icone, tom = 'amarelo', className = '', ...p }) {
  const tons = {
    amarelo: 'bg-destaque text-petroleo-escuro shadow-[0_10px_24px_-12px_rgba(255,205,83,0.95)]',
    escuro: 'bg-petroleo-escuro text-white',
    contorno: 'border-2 border-petroleo/20 text-petroleo',
    vidro: 'border-2 border-white/25 text-white'
  }
  return (
    <button type="button" className={`flex h-14 w-full items-center justify-center gap-2 rounded-2xl px-5 text-base font-extrabold transition active:scale-[0.98] disabled:opacity-40 ${tons[tom]} ${className}`} {...p}>
      {icone && <Icone nome={icone} tamanho={20} espessura={2.2} />}
      {children}
    </button>
  )
}

export function Sobre({ children, className = 'text-petroleo' }) {
  return <p className={`text-[11px] font-extrabold uppercase tracking-[0.18em] ${className}`}>{children}</p>
}
