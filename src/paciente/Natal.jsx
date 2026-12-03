// Clima de Natal no link do paciente: liga sozinho de 1º de dezembro a 6 de janeiro (Dia de Reis).
// Para testar fora da época: ?natal=1 (liga) ou ?natal=0 (desliga).

export function ehNatal(hoje = new Date()) {
  try {
    const p = new URLSearchParams(window.location.search).get('natal')
    if (p === '1') return true
    if (p === '0') return false
  } catch { /* sem window */ }
  const m = hoje.getMonth(), d = hoje.getDate()
  return m === 11 || (m === 0 && d <= 6)
}

export function anoNovo(hoje = new Date()) {
  return hoje.getMonth() === 11 ? hoje.getFullYear() + 1 : hoje.getFullYear()
}

// Gorrinho de Papai Noel (fica inclinado sobre o "O" do "Olá").
export function GorroNatal({ className = '' }) {
  return (
    <svg viewBox="0 0 120 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="gorro-vermelho" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E5484D" />
          <stop offset="1" stopColor="#B4232A" />
        </linearGradient>
        <radialGradient id="gorro-pele" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E6ECEC" />
        </radialGradient>
      </defs>
      {/* corpo do gorro, caindo para a direita */}
      <path d="M14 74 C20 40 44 14 74 12 C92 11 104 22 108 40 C100 32 90 30 82 34 C88 48 92 62 94 74 Z" fill="url(#gorro-vermelho)" />
      <path d="M74 12 C92 11 104 22 108 40 C102 36 96 34 90 34 C88 26 82 18 74 12 Z" fill="#000" opacity="0.12" />
      {/* pompom */}
      <circle cx="106" cy="44" r="11" fill="url(#gorro-pele)" />
      {/* barra de pelúcia */}
      <rect x="6" y="68" width="96" height="22" rx="11" fill="url(#gorro-pele)" />
      <g fill="#C9D4D4" opacity="0.7">
        <circle cx="22" cy="80" r="2" /><circle cx="38" cy="76" r="1.6" /><circle cx="54" cy="82" r="2" /><circle cx="70" cy="77" r="1.6" /><circle cx="86" cy="81" r="2" />
      </g>
    </svg>
  )
}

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
const CORES_LUZ = ['#E5484D', '#F4C542', '#2F9E68', '#4FB3D9']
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
      <path d={fio} fill="none" stroke="#0A4247" strokeWidth="1.3" opacity="0.55" />
      {pts.map((p, i) => {
        const c = CORES_LUZ[i % CORES_LUZ.length]
        return (
          <g key={i} transform={`translate(${p.x} ${p.y})`}>
            <rect x="-1.8" y="-1" width="3.6" height="3.4" rx="0.8" fill="#0A4247" opacity="0.7" />
            <ellipse className="natal-luz" cx="0" cy="7" rx="3.2" ry="4.6" fill={c} style={{ animationDelay: `${(i % 4) * 0.45 + (i % 3) * 0.2}s`, '--cor': c }} />
          </g>
        )
      })}
    </svg>
  )
}

// Recado de boas festas do Dr. Pablo.
export function BoasFestas({ nome }) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#7A1418] via-[#A51F25] to-[#C9333A] p-4 text-white shadow-[0_12px_30px_-14px_rgba(165,31,37,0.8)]">
      <svg viewBox="0 0 100 100" className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 text-white/10" aria-hidden="true">
        <g stroke="currentColor" strokeWidth="5" strokeLinecap="round" fill="none">
          {[0, 60, 120].map((a) => <line key={a} x1="50" y1="8" x2="50" y2="92" transform={`rotate(${a} 50 50)`} />)}
          {[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d="M40 22 L50 32 L60 22" transform={`rotate(${a} 50 50)`} />)}
        </g>
      </svg>
      <div className="relative flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
            <path d="M12 2 L16 8 H14 L18 13 H15.5 L19.5 18 H4.5 L8.5 13 H6 L10 8 H8 Z" fill="#7BD88F" />
            <rect x="10.6" y="18" width="2.8" height="3.4" rx="0.6" fill="#E9C46A" />
            <circle cx="12" cy="2.4" r="1.6" fill="#F4C542" />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-white/75">Boas festas</p>
          <p className="mt-0.5 text-[15px] font-bold leading-snug">
            Feliz Natal, {nome}! Obrigado por confiar no nosso cuidado este ano.
          </p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-white/80">Que {anoNovo()} chegue leve, com saúde e bons momentos. — Dr. Pablo Andrade</p>
        </div>
      </div>
    </div>
  )
}
