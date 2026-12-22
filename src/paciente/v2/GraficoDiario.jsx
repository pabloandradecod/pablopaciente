import { isoLocal } from './comum.jsx'

// Dor anotada no diário, dia a dia. Dias sem anotação ficam vazios: a linha só liga dias anotados.
export default function GraficoDiario({ diario, dias = 30 }) {
  const hoje = new Date()
  const eixo = Array.from({ length: dias }, (_, i) => isoLocal(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - (dias - 1 - i))))
  const por = Object.fromEntries(diario.map((d) => [d.dia, d]))
  const W = 340, H = 150, e = 24, b = 24
  const x = (i) => e + (i / (dias - 1)) * (W - e - 8)
  const y = (v) => 8 + (1 - v / 10) * (H - b - 8)
  const pts = eixo.map((d, i) => ({ i, d, r: por[d] })).filter((p) => p.r?.dor != null)
  const br = (d) => `${d.slice(8)}/${d.slice(5, 7)}`
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Dor anotada: ${pts.map((p) => `${br(p.d)}, ${p.r.dor}`).join('; ')}`}>
      {[0, 5, 10].map((v) => <g key={v}><line x1={e} x2={W - 4} y1={y(v)} y2={y(v)} stroke="#E4E8E7" /><text x={e - 7} y={y(v) + 4} textAnchor="end" fontSize="11" fontWeight="600" fill="#5B6768">{v}</text></g>)}
      {eixo.map((d, i) => por[d]?.feitos > 0 && <rect key={d} x={x(i) - 3} y={H - b + 3} width="6" height="6" rx="1.5" fill="#FFCD53" />)}
      <polyline points={pts.map((p) => `${x(p.i)},${y(p.r.dor)}`).join(' ')} fill="none" stroke="#006B68" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((p) => <circle key={p.d} cx={x(p.i)} cy={y(p.r.dor)} r="4" fill="#006B68" stroke="#fff" strokeWidth="2"><title>{`${br(p.d)}: dor ${p.r.dor}/10`}</title></circle>)}
      <text x={e} y={H - 1} fontSize="11" fontWeight="600" fill="#5B6768">{br(eixo[0])}</text>
      <text x={W - 4} y={H - 1} textAnchor="end" fontSize="11" fontWeight="600" fill="#5B6768">hoje</text>
    </svg>
  )
}
