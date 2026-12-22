import { useEffect, useRef, useState } from 'react'

// O Dr. Pablo em personagem (public/pablo): recebe na entrada, comemora a rotina e acompanha os cartões.
// Poses: acena, guia, carinho, comemora, aniversario e as épocas (natal, anonovo, verao, outono, inverno, primavera).
// Estas têm também o aceno em movimento ("<pose>-mov.webp"), que entra depois da imagem parada, sem atrasar a tela.
const COM_MOVIMENTO = ['acena', 'verao']

function podeMover() {
  try {
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData
  } catch {
    return false
  }
}

export function Pablo({ pose = 'acena', className = '' }) {
  const [vivo, setVivo] = useState(null)
  useEffect(() => {
    if (!COM_MOVIMENTO.includes(pose) || !podeMover()) return
    let ativo = true
    const img = new Image()
    img.onload = () => ativo && setVivo(pose)
    img.src = `/pablo/${pose}-mov.webp`
    return () => { ativo = false }
  }, [pose])
  const mexe = vivo === pose
  return <img src={`/pablo/${pose}${mexe ? '-mov' : ''}.webp`} alt="" draggable="false" className={`pablo-chega pointer-events-none select-none ${mexe ? 'pablo-vivo' : ''} ${className}`} />
}

// Pablo que responde ao toque: dá um pulinho e fala uma frase curta, uma diferente por vez.
export function PabloFala({ pose, falas, className = '' }) {
  const [n, setN] = useState(0)
  const [aberta, setAberta] = useState(false)
  const relogio = useRef(null)
  useEffect(() => () => clearTimeout(relogio.current), [])
  const falar = () => {
    setN((v) => v + 1)
    setAberta(true)
    clearTimeout(relogio.current)
    relogio.current = setTimeout(() => setAberta(false), 4200)
  }
  return (
    <div className={`absolute ${className}`}>
      <button type="button" onClick={falar} aria-label="Ouvir um recado do Dr. Pablo" className="block h-full rounded-[40px]">
        <span key={n} className={`block h-full ${n ? 'pablo-pulo' : ''}`}><Pablo pose={pose} className="block h-full w-auto max-w-none" /></span>
      </button>
      <p role="status" className="pointer-events-none absolute bottom-10 right-2 z-10 w-[190px]">
        {aberta && <span key={n} className="abre-suave relative block rounded-[20px] bg-white px-4 py-3 text-[15px] font-bold leading-snug text-petroleo-escuro shadow-[0_14px_34px_-12px_rgba(4,27,29,0.5)] before:absolute before:-top-1.5 before:right-16 before:h-4 before:w-4 before:rotate-45 before:rounded-[4px] before:bg-white">{falas[(n - 1) % falas.length]}</span>}
      </p>
    </div>
  )
}

// foto: a foto de verdade do Dr. Pablo, usada nos recados. No resto, o personagem.
export function RostoPablo({ tamanho = 48, foto = false, className = '' }) {
  return <img src={`/pablo/${foto ? 'foto' : 'rosto'}.webp`} alt="" width={tamanho} height={tamanho} style={{ width: tamanho, height: tamanho }} className={`shrink-0 rounded-full object-cover ${className}`} />
}
