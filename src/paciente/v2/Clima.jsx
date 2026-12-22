import { CordaoLuzes, Neve } from '../Natal.jsx'

// O que passa pelo céu em cada época. Tudo some com "reduzir movimento".
const LISTA = Array.from({ length: 16 }, (_, i) => ({ x: (i * 41.3) % 100, t: 9 + ((i * 7) % 7), d: -((i * 1.9) % 14), s: (i % 2 ? 1 : -1) * (18 + ((i * 11) % 30)), k: i % 3 }))
const FORMAS = {
  // folha de café, folha seca e pétala de ipê
  outono: { cores: ['#D98A3A', '#B9652B', '#8A8B4A'], d: 'M8 0C14 4 15 12 8 18C1 12 2 4 8 0Z' },
  primavera: { cores: ['#FFCD53', '#FFD978', '#F7B733'], d: 'M8 2C13 0 16 5 13 10C11 14 9 16 8 17C7 16 5 14 3 10C0 5 3 0 8 2Z' }
}

function Caindo({ forma }) {
  const f = FORMAS[forma]
  return LISTA.map((p, i) => (
    <svg key={i} viewBox="0 0 16 18" className="clima-folha absolute -top-5" style={{ left: `${p.x}%`, width: 9 + p.k * 3, animationDuration: `${p.t}s`, animationDelay: `${p.d}s`, '--deriva': `${p.s}px` }}><path d={f.d} fill={f.cores[p.k]} /></svg>
  ))
}

function Fogos() {
  return [[16, 30, 0, '#FFCD53'], [47, 14, 1.3, '#fff'], [84, 22, 2.2, '#FFB454'], [62, 40, 3.1, '#7FE7DC']].map(([x, y, d, cor], i) => (
    <svg key={i} viewBox="-50 -50 100 100" className="clima-fogo absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%`, top: `${y}%` }}>
      <g className="clima-estouro" style={{ animationDelay: `${d}s` }} stroke={cor} strokeWidth="2.4" strokeLinecap="round">{Array.from({ length: 12 }, (_, k) => <line key={k} x1="0" y1="-16" x2="0" y2="-42" transform={`rotate(${k * 30})`} />)}</g>
    </svg>
  ))
}

export default function Clima({ epoca }) {
  if (epoca === 'natal') return <div className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden"><CordaoLuzes /><Neve /></div>
  if (epoca === 'verao' || epoca === 'inverno') return epoca === 'inverno' ? <div className="clima pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true"><span className="clima-nevoa absolute bottom-16 -left-1/4 h-14 w-[90%] rounded-full bg-white/40 blur-xl" /><span className="clima-nevoa absolute bottom-28 left-1/3 h-10 w-[80%] rounded-full bg-white/30 blur-xl" style={{ animationDelay: '-9s' }} /></div> : null
  return <div className="clima pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">{epoca === 'anonovo' ? <Fogos /> : <Caindo forma={epoca} />}</div>
}
