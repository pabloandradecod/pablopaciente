import { useEffect, useState } from 'react'
import { situacaoProtocolo } from '../lib/protocolo.js'
import { formatarTelefone, WHATSAPP_CONSULTORIO } from '../lib/whatsapp.js'
import Icone from '../components/ui/Icone.jsx'

// Imagem no formato de story (1080×1920) para o paciente indicar o Dr. Pablo.
// Sem foto e sem dado de saúde: só o progresso da escadinha (quando há protocolo) e a marca.

const W = 1080
const H = 1920
const OURO = '#FFCD53'
const CIANO = '#7FE7DC'

const carregar = (src) =>
  new Promise((ok, falha) => {
    const img = new Image()
    img.onload = () => ok(img)
    img.onerror = falha
    img.src = src
  })

function retangulo(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export async function gerarStory({ protocolo }) {
  await Promise.all(['900', '800', '700', '600'].map((p) => document.fonts?.load(`${p} 40px Montserrat`).catch(() => null)))
  const [logo, simbolo] = await Promise.all([carregar('/marca/logo-completa-branca.webp'), carregar('/marca/simbolo.webp').catch(() => null)])
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  const F = (peso, tam) => `${peso} ${tam}px Montserrat, sans-serif`

  // Fundo
  const g = ctx.createRadialGradient(W * 0.85, 0, 50, W * 0.6, H * 0.35, H * 0.95)
  g.addColorStop(0, '#16838C')
  g.addColorStop(0.45, '#0A383A')
  g.addColorStop(1, '#03181A')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = 'rgba(127,231,220,0.06)'
  ctx.lineWidth = 2
  for (let x = 0; x <= W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke() }
  for (let y = 0; y <= H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke() }
  if (simbolo) {
    ctx.globalAlpha = 0.07
    ctx.filter = 'brightness(0) invert(1)'
    const sw = 900
    ctx.drawImage(simbolo, W - sw * 0.62, 260, sw, (sw * simbolo.height) / simbolo.width)
    ctx.filter = 'none'
    ctx.globalAlpha = 1
  }
  // linha de prumo
  ctx.setLineDash([18, 16])
  ctx.strokeStyle = 'rgba(255, 205, 83,0.35)'
  ctx.lineWidth = 3
  ctx.beginPath(); ctx.moveTo(130, 470); ctx.lineTo(130, 1480); ctx.stroke()
  ctx.setLineDash([])

  // Logo
  const lw = 500
  ctx.drawImage(logo, (W - lw) / 2, 220, lw, (lw * logo.height) / logo.width)

  // Título
  ctx.fillStyle = CIANO
  ctx.font = F(800, 34)
  ctx.letterSpacing = '8px'
  ctx.fillText('MEU ACOMPANHAMENTO', 170, 560)
  ctx.letterSpacing = '0px'
  // maior tamanho de letra em que "Estou cuidando" cabe na largura
  let tam = 118
  do {
    ctx.font = F(900, tam)
    if (ctx.measureText('Estou cuidando').width <= W - 165 - 90) break
    tam -= 2
  } while (tam > 60)
  ctx.fillStyle = '#fff'
  ctx.fillText('Estou cuidando', 165, 700)
  ctx.fillText('da minha', 165, 700 + tam * 1.1)
  ctx.fillStyle = OURO
  ctx.fillText('coluna.', 165, 700 + tam * 2.2)
  ctx.fillStyle = OURO
  retangulo(ctx, 170, 1005, 150, 14, 7)
  ctx.fill()

  // Progresso ou destaques
  const st = situacaoProtocolo(protocolo)
  const cx = 110
  const cy = 1090
  const cw = W - 220
  const ch = 400
  retangulo(ctx, cx, cy, cw, ch, 44)
  ctx.fillStyle = 'rgba(255,255,255,0.07)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 2
  ctx.stroke()
  if (st && st.feitos > 0) {
    ctx.fillStyle = CIANO
    ctx.font = F(800, 28)
    ctx.letterSpacing = '6px'
    ctx.fillText('MINHA ESCADINHA', cx + 56, cy + 80)
    ctx.letterSpacing = '0px'
    ctx.fillStyle = OURO
    ctx.font = F(900, 96)
    ctx.fillText(`${st.feitos}`, cx + 56, cy + 190)
    const lar = ctx.measureText(`${st.feitos}`).width
    ctx.fillStyle = '#fff'
    ctx.font = F(700, 42)
    ctx.fillText(`de ${st.total} dias de exercícios`, cx + 56 + lar + 20, cy + 185)
    // degraus
    const n = st.semanas.length
    const gap = 16
    const bw = (cw - 112 - gap * (n - 1)) / n
    st.semanas.forEach((w, i) => {
      const bh = 40 + ((i + 1) / n) * 110
      const x = cx + 56 + i * (bw + gap)
      const y = cy + ch - 50 - bh
      retangulo(ctx, x, y, bw, bh, 14)
      ctx.fillStyle = 'rgba(255,255,255,0.10)'
      ctx.fill()
      const pct = Math.min(1, w.feitos / w.meta)
      if (pct > 0) {
        ctx.save()
        retangulo(ctx, x, y, bw, bh, 14)
        ctx.clip()
        const gg = ctx.createLinearGradient(0, y + bh, 0, y)
        gg.addColorStop(0, OURO)
        gg.addColorStop(1, '#FFE08A')
        ctx.fillStyle = gg
        ctx.fillRect(x, y + bh * (1 - pct), bw, bh * pct)
        ctx.restore()
      }
    })
  } else {
    ctx.fillStyle = CIANO
    ctx.font = F(800, 28)
    ctx.letterSpacing = '6px'
    ctx.fillText('NO MEU ACOMPANHAMENTO', cx + 56, cy + 80)
    ctx.letterSpacing = '0px'
    ;['Avaliação postural por fotos', 'Exercícios guiados para casa', 'Evolução sessão a sessão'].forEach((t, i) => {
      const y = cy + 160 + i * 88
      ctx.fillStyle = OURO
      ctx.beginPath(); ctx.arc(cx + 76, y - 14, 14, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.font = F(700, 44)
      ctx.fillText(t, cx + 112, y)
    })
  }

  // Rodapé com contato
  const fy = 1560
  retangulo(ctx, 110, fy, W - 220, 190, 40)
  ctx.fillStyle = OURO
  ctx.fill()
  ctx.fillStyle = '#0A383A'
  ctx.font = F(900, 50)
  ctx.fillText('Dr. Pablo Andrade', 160, fy + 78)
  ctx.font = F(700, 30)
  ctx.fillText('Quiropraxia e Fisioterapia · Três Pontas-MG', 160, fy + 122)
  ctx.font = F(800, 32)
  ctx.fillText(`WhatsApp ${formatarTelefone(WHATSAPP_CONSULTORIO)}`, 160, fy + 164)

  return new Promise((ok) => c.toBlob(ok, 'image/png'))
}

export default function CompartilharStory({ protocolo, aoFechar }) {
  const [url, setUrl] = useState(null)
  const [blob, setBlob] = useState(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let u
    gerarStory({ protocolo })
      .then((b) => {
        setBlob(b)
        u = URL.createObjectURL(b)
        setUrl(u)
      })
      .catch(() => setErro('Não foi possível criar a imagem agora.'))
    return () => u && URL.revokeObjectURL(u)
  }, [protocolo])

  const arquivo = blob && new File([blob], 'cuidando-da-coluna.png', { type: 'image/png' })
  const podeCompartilhar = arquivo && navigator.canShare?.({ files: [arquivo] })

  async function compartilhar() {
    try {
      await navigator.share({ files: [arquivo], text: `Estou cuidando da minha coluna com o Dr. Pablo Andrade. WhatsApp: ${formatarTelefone(WHATSAPP_CONSULTORIO)}` })
    } catch {
      /* o paciente cancelou */
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#020f11]/85 p-3 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="titulo-story" onClick={aoFechar} onKeyDown={(e) => e.key === 'Escape' && aoFechar()}>
      <div className="w-full max-w-sm rounded-[28px] bg-white p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div id="titulo-story" className="font-extrabold text-petroleo-escuro">Sua imagem para o story</div>
          <button type="button" autoFocus onClick={aoFechar} className="-m-1.5 flex h-11 w-11 items-center justify-center rounded-full text-cinza-600" aria-label="Fechar"><Icone nome="x" tamanho={20} /></button>
        </div>
        <div className="mx-auto mt-3 aspect-[9/16] w-[62%] overflow-hidden rounded-2xl bg-petroleo-escuro shadow-lg">
          {url ? <img src={url} alt="Prévia da imagem para o story" className="h-full w-full" /> : <div className="h-full w-full animate-pulse bg-gradient-to-b from-petroleo to-petroleo-escuro" />}
        </div>
        <p className="mt-3 text-center text-[12.5px] leading-snug text-cinza-600">Sem fotos e sem informações de saúde. Só o seu progresso e o contato do Dr. Pablo.</p>
        {erro && <p className="mt-2 text-center text-sm font-semibold text-alerta">{erro}</p>}
        <div className="mt-3 grid gap-2">
          {podeCompartilhar && (
            <button type="button" onClick={compartilhar} className="flex h-13 h-[52px] items-center justify-center gap-2 rounded-2xl bg-petroleo-escuro font-bold text-white">
              <Icone nome="enviar" tamanho={19} /> Compartilhar
            </button>
          )}
          {url && (
            <a href={url} download="cuidando-da-coluna.png" className={`flex h-[52px] items-center justify-center gap-2 rounded-2xl font-bold ${podeCompartilhar ? 'border-2 border-petroleo/20 text-petroleo' : 'bg-petroleo-escuro text-white'}`}>
              <Icone nome="download" tamanho={19} /> Salvar imagem
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
