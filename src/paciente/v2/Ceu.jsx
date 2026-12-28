import { useMemo } from 'react'
import { EPOCAS } from './epoca.js'

// Céu da tela Hoje: muda com a hora do dia, atrás das três pontas da serra que dá nome à cidade.
export function periodo(h = new Date().getHours()) {
  if (h >= 5 && h < 12) return 'manha'
  if (h >= 12 && h < 18) return 'tarde'
  return 'noite'
}
export const CEU = {
  manha: { ola: 'Bom dia', texto: 'text-petroleo-escuro', sub: 'text-petroleo-escuro/75', claro: true },
  tarde: { ola: 'Boa tarde', texto: 'text-petroleo-escuro', sub: 'text-petroleo-escuro/75', claro: true },
  noite: { ola: 'Boa noite', texto: 'text-white', sub: 'text-white/75', fundo: 'linear-gradient(180deg,#041b1d 0%,#0A383A 55%,#12585A 100%)', serras: ['#0F4B4D', '#0A3B3D', '#062A2C'], claro: false }
}

const NOITE = CEU.noite.serras
const TRES_PONTAS = 'M0 78 C40 66 62 70 92 54 L122 30 C130 24 136 26 143 33 L166 52 L190 20 C198 11 206 11 214 20 L240 50 L264 30 C271 24 279 25 286 31 L318 58 C346 70 370 62 400 70 V120 H0Z'
// Ipês floridos na serra (só na primavera).
const IPES = [[38, 88, 5], [64, 96, 6.5], [118, 84, 5], [250, 90, 6], [292, 86, 5], [352, 92, 7]]

function Serra({ cores, ipes, espelho }) {
  return (
    <svg viewBox="0 0 400 120" preserveAspectRatio="none" className={`h-full w-full max-w-[640px] shrink-0 ${espelho ? '-scale-x-100' : ''}`}>
      <path className="ceu-serra" fill={cores[0]} d={TRES_PONTAS} />
      <path className="ceu-serra" style={{ animationDelay: '.1s' }} fill={cores[1]} d="M0 92 C52 74 94 86 142 78 C198 68 238 90 292 80 C334 73 368 78 400 88 V120 H0Z" />
      {ipes && IPES.map(([x, y, r]) => <g key={x}><path d={`M${x} ${y} v${r * 1.7}`} stroke="#5B4630" strokeWidth="1.2" /><ellipse cx={x} cy={y - 1} rx={r} ry={r * 0.8} fill="#FFCD53" /><ellipse cx={x + r * 0.5} cy={y - r * 0.5} rx={r * 0.6} ry={r * 0.5} fill="#FFDF8A" /></g>)}
      <path className="ceu-serra" style={{ animationDelay: '.2s' }} fill={cores[2]} d="M0 108 C70 92 130 104 200 98 C272 92 330 108 400 100 V120 H0Z" />
    </svg>
  )
}

// O sol (ou a lua) fica atrás do Pablo, como uma auréola.
export function Astro({ qual, className = '' }) {
  return qual === 'noite'
    ? <span aria-hidden="true" className={`ceu-astro absolute rounded-full bg-[#FFF4D1] shadow-[0_0_70px_18px_rgba(255,244,209,0.26)] ${className}`} />
    : <span aria-hidden="true" className={`ceu-astro absolute rounded-full bg-destaque shadow-[0_0_80px_26px_rgba(255,205,83,0.45)] ${className}`} />
}

export default function Ceu({ qual, epoca }) {
  const e = EPOCAS[epoca]
  const noite = qual === 'noite'
  const estrelas = useMemo(() => Array.from({ length: 34 }, (_, i) => ({ x: (i * 61.8) % 100, y: (i * 37.3) % 62, r: 0.8 + (i % 3) * 0.5, d: (i % 7) * 0.45 })), [])
  const fundo = noite ? CEU.noite.fundo : `${qual === 'manha' ? 'radial-gradient(75% 60% at 78% 42%,rgba(255,233,170,.85),rgba(255,240,205,0)),' : ''}linear-gradient(180deg,${e.dia})`
  const cores = noite ? NOITE : e.serras
  return (
    <div className="absolute -inset-px overflow-hidden" style={{ background: fundo }} aria-hidden="true">
      {noite && (
        <svg className="absolute inset-0 h-full w-full">
          {estrelas.map((s, i) => <circle key={i} className="ceu-estrela" style={{ animationDelay: `${s.d}s` }} cx={`${s.x}%`} cy={`${s.y}%`} r={s.r} fill="#fff" />)}
        </svg>
      )}
      {/* A serra repete espelhada para os lados: em tela larga as três pontas não esticam. */}
      <div className="absolute inset-x-0 bottom-0 flex h-[42%] justify-center">
        {[-2, -1, 0, 1, 2].map((k) => <Serra key={k} cores={cores} ipes={epoca === 'primavera' && !noite} espelho={k % 2 !== 0} />)}
      </div>
    </div>
  )
}
