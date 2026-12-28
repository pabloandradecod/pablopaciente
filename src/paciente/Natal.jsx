import { RostoPablo } from './v2/Pablo.jsx'

// Enfeites de Natal e recado de fim de ano. As datas ficam em v2/epoca.js.
// Neve leve caindo no topo da página (desliga com "reduzir movimento").
const FLOCOS = Array.from({ length: 26 }, (_, i) => ({
  x: (i * 37.7) % 100,
  t: 7 + ((i * 13) % 9),
  d: -((i * 1.37) % 12),
  r: 3 + ((i * 7) % 5),
  o: 0.35 + ((i * 11) % 5) / 10,
  s: (i % 2 ? 1 : -1) * (10 + ((i * 5) % 20))
}))
export function Neve() {
  return (
    <div className="natal-neve pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {FLOCOS.map((f, i) => (
        <span
          key={i}
          className="natal-floco absolute -top-3 rounded-full"
          style={{ left: `${f.x}%`, width: f.r, height: f.r, opacity: f.o, animationDuration: `${f.t}s`, animationDelay: `${f.d}s`, '--deriva': `${f.s}px` }}
        />
      ))}
    </div>
  )
}

// Cordão de luzes piscando no alto do cabeçalho.
const CORES_LUZ = ['#E5484D', '#FFCD53', '#2F9E68', '#4FB3D9']
export function CordaoLuzes() {
  const n = 15
  const pts = Array.from({ length: n }, (_, i) => {
    const x = 10 + (i * 380) / (n - 1)
    const y = 8 + Math.sin((i / (n - 1)) * Math.PI * 4) * 5 + 6
    return { x, y }
  })
  const fio = pts.reduce((d, p, i) => (i ? `${d} Q${(pts[i - 1].x + p.x) / 2},${Math.max(pts[i - 1].y, p.y) + 7} ${p.x},${p.y}` : `M${p.x},${p.y}`), '')
  return (
    <svg viewBox="0 0 400 40" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-0 h-9 w-full" aria-hidden="true">
      <path d={fio} fill="none" stroke="#0A383A" strokeWidth="1.3" opacity="0.55" />
      {pts.map((p, i) => {
        const c = CORES_LUZ[i % CORES_LUZ.length]
        return (
          <g key={i} transform={`translate(${p.x} ${p.y})`}>
            <rect x="-1.8" y="-1" width="3.6" height="3.4" rx="0.8" fill="#0A383A" opacity="0.7" />
            <ellipse className="natal-luz" cx="0" cy="7" rx="3.2" ry="4.6" fill={c} style={{ animationDelay: `${(i % 4) * 0.45 + (i % 3) * 0.2}s`, '--cor': c }} />
          </g>
        )
      })}
    </svg>
  )
}

// Recado de fim de ano do Dr. Pablo.
export function BoasFestas({ nome, epoca }) {
  const hoje = new Date()
  const virou = hoje.getMonth() === 0
  const ano = virou ? hoje.getFullYear() : hoje.getFullYear() + 1
  const [titulo, texto] = epoca === 'natal'
    ? [`Feliz Natal, ${nome}!`, `Obrigado por confiar no nosso cuidado este ano. Que ${ano} chegue leve, com saúde e gente boa por perto.`]
    : virou
      ? [`Feliz ${ano}, ${nome}!`, 'Ano novo, mesmo combinado: você faz a sua parte em casa e eu faço a minha aqui.']
      : [`${ano} está chegando, ${nome}!`, 'Obrigado por este ano. Descanse, aproveite a família, e no ano que vem a gente continua daqui.']
  return (
    <div className="relative mt-4 overflow-hidden rounded-[18px] px-6 py-9 text-center text-white">
      <div className="luz-janela" aria-hidden="true" />
      <div className="relative">
        <RostoPablo tamanho={72} foto className="mx-auto ring-2 ring-fio ring-offset-4 ring-offset-petroleo-escuro" />
        <p className="titulo mt-6 text-[34px] text-destaque max-[350px]:text-[29px]">{titulo}</p>
        <span aria-hidden="true" className="fio mx-auto mt-4 block w-14" style={{ '--lado': '50% 50%' }} />
        <p className="serifa mx-auto mt-4 max-w-sm text-balance text-[18px] leading-[1.5] text-white/90">{texto}</p>
      </div>
    </div>
  )
}
