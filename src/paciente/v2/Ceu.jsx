import { useMemo } from 'react'
import { GorroNatal } from '../Natal.jsx'

// Céu da tela Hoje: muda com a hora do dia, atrás das três pontas da serra que dá nome à cidade.
export function periodo(h = new Date().getHours()) {
  if (h >= 5 && h < 12) return 'manha'
  if (h >= 12 && h < 18) return 'tarde'
  return 'noite'
}
export const CEU = {
  manha: { ola: 'Bom dia', texto: 'text-petroleo-escuro', sub: 'text-petroleo-escuro/75', fundo: 'linear-gradient(180deg,#FFE9B0 0%,#FFF3D6 34%,#D9F0E6 78%,#BFE4DA 100%)', serras: ['#A9D8CC', '#6FB9AE', '#2F8C86'], claro: true },
  tarde: { ola: 'Boa tarde', texto: 'text-petroleo-escuro', sub: 'text-petroleo-escuro/75', fundo: 'linear-gradient(180deg,#A9E3DA 0%,#D3F1E7 45%,#FFF0C9 100%)', serras: ['#A5D9CC', '#5FB0A6', '#1F7F7A'], claro: true },
  noite: { ola: 'Boa noite', texto: 'text-white', sub: 'text-white/75', fundo: 'linear-gradient(180deg,#041b1d 0%,#0A383A 55%,#12585A 100%)', serras: ['#0F4B4D', '#0A3B3D', '#062A2C'], claro: false }
}

export default function Ceu({ qual, natal }) {
  const c = CEU[qual]
  const estrelas = useMemo(() => Array.from({ length: 34 }, (_, i) => ({ x: (i * 61.8) % 100, y: (i * 37.3) % 62, r: 0.8 + (i % 3) * 0.5, d: (i % 7) * 0.45 })), [])
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: c.fundo }} aria-hidden="true">
      {qual === 'noite' ? (
        <>
          <svg className="absolute inset-0 h-full w-full">
            {estrelas.map((e, i) => <circle key={i} className="ceu-estrela" style={{ animationDelay: `${e.d}s` }} cx={`${e.x}%`} cy={`${e.y}%`} r={e.r} fill="#fff" />)}
          </svg>
          <div className="ceu-astro absolute right-8 top-24 h-14 w-14 rounded-full bg-[#FFF4D1] shadow-[0_0_50px_12px_rgba(255,244,209,0.28)]">
            <span className="absolute left-3 top-4 h-2.5 w-2.5 rounded-full bg-[#EBDDB0]" /><span className="absolute left-7 top-8 h-2 w-2 rounded-full bg-[#EBDDB0]" />
            {natal && <GorroNatal className="natal-gorro absolute -left-3 -top-6 w-12" />}
          </div>
        </>
      ) : (
        <div className={`ceu-astro absolute h-20 w-20 rounded-full bg-destaque ${qual === 'manha' ? 'right-10 top-28' : 'right-8 top-20'} shadow-[0_0_80px_26px_rgba(255,205,83,0.45)]`}>{natal && <GorroNatal className="natal-gorro absolute -left-4 -top-9 w-[68px]" />}</div>
      )}
      <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[42%] w-full">
        <path className="ceu-serra" fill={c.serras[0]} d="M0 78 C40 66 62 70 92 54 L122 30 C130 24 136 26 143 33 L166 52 L190 20 C198 11 206 11 214 20 L240 50 L264 30 C271 24 279 25 286 31 L318 58 C346 70 370 62 400 70 V120 H0Z" />
        <path className="ceu-serra" style={{ animationDelay: '.1s' }} fill={c.serras[1]} d="M0 92 C52 74 94 86 142 78 C198 68 238 90 292 80 C334 73 368 78 400 88 V120 H0Z" />
        <path className="ceu-serra" style={{ animationDelay: '.2s' }} fill={c.serras[2]} d="M0 108 C70 92 130 104 200 98 C272 92 330 108 400 100 V120 H0Z" />
      </svg>
    </div>
  )
}
