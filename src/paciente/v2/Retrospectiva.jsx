import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Pablo, RostoPablo } from './Pablo.jsx'
import Icone from '../../components/ui/Icone.jsx'
import { Letras } from './arte.jsx'
import { BotaoGrande, comemorar, semMovimento, Sobre, useTelaCheia } from './comum.jsx'

const DIA = 86400000
const soDia = (d) => String(d).slice(0, 10)
const longa = (d) => new Date(`${soDia(d)}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })

// De 15 de dezembro a 31 de janeiro é a retrospectiva do ano; no resto do ano, a história até aqui.
export function anoDaRetrospectiva(h = new Date()) {
  if (h.getMonth() === 11 && h.getDate() >= 15) return h.getFullYear()
  if (h.getMonth() === 0) return h.getFullYear() - 1
  return null
}
export function resumoRetrospectiva({ sessoes, exercicios, protocolo, extras }, h = new Date()) {
  const quer = anoDaRetrospectiva(h)
  const doAno = (d) => !quer || soDia(d).startsWith(String(quer))
  let s = sessoes.filter((x) => doAno(x.data))
  const ano = quer && s.length ? quer : null
  if (!ano) s = sessoes
  if (!s.length) return null
  const cuidado = new Set([...(protocolo?.dias || []).map(soDia), ...(extras?.diario || []).filter((d) => d.feitos > 0).map((d) => d.dia)].filter((d) => !ano || d.startsWith(String(ano))))
  const comDor = s.filter((x) => x.dor_antes != null)
  // Só conta a história da dor quando ela de fato diminuiu.
  let dor = null
  if (comDor.length > 1 && comDor[0].dor_antes > comDor.at(-1).dor_antes) dor = { de: comDor[0].dor_antes, para: comDor.at(-1).dor_antes, texto: 'na chegada, da primeira à última consulta' }
  else if (comDor.length === 1 && comDor[0].dor_depois != null && comDor[0].dor_antes > comDor[0].dor_depois) dor = { de: comDor[0].dor_antes, para: comDor[0].dor_depois, texto: 'entre chegar e sair da sua consulta' }
  const segs = [...new Set(s.flatMap((x) => x.segmentos || []))]
  return { ano, consultas: s.length, inicio: s[0].data, dias: Math.max(0, Math.round((h - new Date(`${soDia(sessoes[0].data)}T12:00:00`)) / DIA)), cuidado: cuidado.size, exercicios: exercicios.length, dor, regioes: segs.length }
}

export function BannerRetrospectiva({ r, aoAbrir }) {
  return (
    <button type="button" data-tour="retrospectiva" onClick={aoAbrir} className="relative mt-4 flex w-full items-center gap-5 overflow-hidden rounded-[18px] bg-destaque p-5 text-left text-petroleo-escuro transition active:scale-[0.99] max-[350px]:gap-4">
      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-petroleo-escuro text-destaque"><Icone nome="play" tamanho={26} className="translate-x-0.5 fill-current" /></span>
      <span className="min-w-0 flex-1">
        {r.ano
          ? <span className="titulo block text-[20px]">Sua retrospectiva <span className="block text-[52px] leading-[1.12]">{r.ano}</span></span>
          : <span className="titulo block text-[27px]">Sua história até aqui</span>}
        <span className="apoio mt-1 block text-balance text-[16px] leading-snug text-petroleo-escuro/85">{r.ano ? `Preparei para você antes de ${r.ano + 1} começar de vez.` : 'Um minuto para ver o que você já fez.'}</span>
      </span>
    </button>
  )
}

function telas(r, nome) {
  const p = (n, um, v) => (n === 1 ? um : v)
  return [
    { pose: 'acena', fundo: 'linear-gradient(170deg,#0A383A,#041b1d)', sobre: r.ano ? `Retrospectiva ${r.ano}` : 'Sua história', grande: `${nome}, isso é sobre você.`, texto: 'Toque na tela para passar.' },
    { fundo: 'linear-gradient(170deg,#FFCD53,#FFB93B)', escuro: true, sobre: longa(r.inicio), grande: 'Foi o dia em que você decidiu se cuidar.', texto: r.dias >= 14 ? `De lá para cá, já são ${r.dias} dias.` : 'E já deu o primeiro passo, que costuma ser o mais difícil.' },
    { fundo: 'linear-gradient(170deg,#006B68,#0A383A)', sobre: 'No consultório', numero: r.consultas, grande: p(r.consultas, 'consulta comigo', 'consultas comigo'), texto: r.regioes > 0 ? p(r.regioes, 'Um segmento da sua coluna recebeu cuidado.', `${r.regioes} segmentos da sua coluna receberam cuidado.`) : 'Cada uma pensada para o seu caso.' },
    r.dor && { fundo: 'linear-gradient(170deg,#DEF2E9,#A8DCCB)', escuro: true, sobre: 'A dor', de: r.dor.de, numero: r.dor.para, grande: `De ${r.dor.de} para ${r.dor.para}`, texto: `${r.dor.texto[0].toUpperCase()}${r.dor.texto.slice(1)}. Cada caso tem seu tempo, e esse é o seu.` },
    (r.cuidado > 0 || r.exercicios > 0) && (r.cuidado > 0
      ? { fundo: 'linear-gradient(170deg,#0A383A,#041b1d)', sobre: 'Em casa', numero: r.cuidado, grande: p(r.cuidado, 'dia de exercício registrado', 'dias de exercício registrados'), texto: 'Ninguém fez isso por você. Foi você.' }
      : { fundo: 'linear-gradient(170deg,#0A383A,#041b1d)', sobre: 'Em casa', numero: r.exercicios, grande: p(r.exercicios, 'exercício escolhido para você', 'exercícios escolhidos para você'), texto: 'Estão aqui, esperando você. Que tal começar hoje?' }),
    { fim: true, pose: 'carinho', fundo: 'linear-gradient(170deg,#006B68,#041b1d)', sobre: r.ano ? `Que venha ${r.ano + 1}` : 'Seguimos juntos', grande: `Obrigado por confiar em mim, ${nome}.`, texto: 'Aqui você não é mais um. Quando precisar, é só me chamar.' }
  ].filter(Boolean)
}

export default function Retrospectiva({ r, nome, aoFechar }) {
  const lista = useMemo(() => telas(r, nome), [r, nome])
  const [i, setI] = useState(0)
  const [pausa, setPausa] = useState(() => !!semMovimento())
  const toqueEm = useRef(0)
  useTelaCheia(aoFechar)
  const t = lista[i]
  const ir = useCallback((d) => setI((k) => Math.max(0, Math.min(lista.length - 1, k + d))), [lista.length])
  useEffect(() => {
    if (t.fim) return void comemorar(true)
    if (pausa) return
    const x = setTimeout(() => ir(1), 5500)
    return () => clearTimeout(x)
  }, [i, pausa, t.fim, ir])
  useEffect(() => {
    const f = (e) => (e.key === 'ArrowRight' ? ir(1) : e.key === 'ArrowLeft' && ir(-1))
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [ir])
  const cor = t.escuro ? 'text-petroleo-escuro' : 'text-white'
  return createPortal(
    <div className={`fixed inset-0 z-50 transition-colors ${cor}`} style={{ background: t.fundo }} role="dialog" aria-modal="true" aria-label="Retrospectiva">
      {t.pose && <div className="luz-janela" aria-hidden="true" />}
      <img src="/marca/simbolo.webp" alt="" className={`pointer-events-none absolute -bottom-[8vh] -right-[22vw] h-[62vh] w-auto max-w-none opacity-[0.07] brightness-0 ${t.escuro ? '' : 'invert'}`} />
      <div className="relative mx-auto flex h-full max-w-lg flex-col">
        <div className="relative z-20 px-6 pt-[max(16px,env(safe-area-inset-top))]">
          <div className="flex gap-1.5" aria-hidden="true">
            {lista.map((_, k) => (
              <span key={k} className="h-1 flex-1 overflow-hidden rounded-full bg-current/25"><span key={`${k}-${i}`} className={`block h-full rounded-full bg-current ${k < i ? 'w-full' : k > i ? 'w-0' : pausa || t.fim ? 'w-full' : 'story-barra'}`} /></span>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <span className="flex items-center gap-2.5 text-[15px] font-bold"><RostoPablo tamanho={40} /> Dr. Pablo</span>
            <span className="-mr-2.5 flex">
              {!t.fim && <button type="button" onClick={() => setPausa(!pausa)} aria-label={pausa ? 'Continuar' : 'Pausar'} className="flex h-11 w-11 items-center justify-center"><Icone nome={pausa ? 'play' : 'pausa'} tamanho={22} /></button>}
              <button type="button" autoFocus onClick={aoFechar} aria-label="Fechar" className="flex h-11 w-11 items-center justify-center"><Icone nome="x" tamanho={22} /></button>
            </span>
          </div>
        </div>
        <div key={i} className="relative flex flex-1 flex-col justify-center px-6" aria-live="polite">
          {t.pose && (
            <div className={`mb-5 ${t.fim ? '[@media(max-height:799px)]:hidden' : ''}`}>
              <div className={`relative w-fit overflow-hidden pr-6 ${t.fim ? 'h-[clamp(150px,24vh,240px)]' : 'h-[clamp(150px,30vh,280px)]'}`}>
                <span className="ceu-astro absolute bottom-[8%] left-1/2 aspect-square h-[72%] -translate-x-1/2 rounded-full bg-destaque" />
                <Pablo pose={t.pose} className="relative -mb-[10%] h-[112%] w-auto max-w-none" />
              </div>
              <span aria-hidden="true" className="fio block" />
            </div>
          )}
          <div className="tela-entra flex items-center gap-3">
            <Sobre className="!text-[17px]">{t.sobre}</Sobre>
            {!t.pose && <span aria-hidden="true" className="fio w-12" style={t.escuro ? { background: 'currentColor' } : undefined} />}
          </div>
          {t.numero != null && (
            <p className={`tela-entra titulo mt-2 flex items-baseline gap-3 text-[clamp(130px,44vw,210px)] !leading-none ${t.de == null ? '-ml-[0.025em]' : ''} ${t.escuro ? '' : 'text-destaque'}`} style={{ animationDelay: '.12s' }}>
              {t.de != null && <><span className="text-[0.42em] opacity-60">{t.de}</span><svg width="40" height="24" viewBox="0 0 40 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 self-center opacity-60"><path d="M3 12h33M27 3l9 9-9 9" /></svg></>}{t.numero}
            </p>
          )}
          <h2 className={`titulo ${t.pose ? 'mt-2' : 'tela-entra mt-3'} ${t.numero != null ? 'text-[38px]' : t.fim ? 'text-[clamp(38px,11.8vw,48px)]' : 'text-[clamp(42px,13.3vw,56px)]'}`} style={t.pose ? undefined : { animationDelay: '.24s' }}>{t.pose ? <Letras texto={t.grande} atraso={0.24} passo={0.02} /> : t.grande}</h2>
          <p className={`tela-entra apoio mt-3 max-w-sm text-balance leading-snug ${t.fim ? 'text-[19px]' : 'text-[21px]'}`} style={{ animationDelay: '.5s' }}>{t.texto}</p>
        </div>
        {!t.fim ? (
          <div className="absolute inset-0 z-10 grid grid-cols-[1fr_2fr]" aria-hidden="true" onPointerDown={() => { toqueEm.current = Date.now() }}>
            <span onClick={() => Date.now() - toqueEm.current < 500 && ir(-1)} /><span onClick={() => Date.now() - toqueEm.current < 500 && ir(1)} />
          </div>
        ) : (
          <div className="relative z-20 space-y-3 px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-6">
            <Compartilhar ano={r.ano} />
            <BotaoGrande tom="vidro" onClick={aoFechar}>Voltar ao início</BotaoGrande>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}

// Imagem para o story, sem nome e sem dado de saúde.
function Compartilhar({ ano }) {
  const [estado, setEstado] = useState('')
  const pronta = useRef(null)
  useEffect(() => { gerarImagem(ano).then((b) => { pronta.current = b }).catch(() => {}) }, [ano])
  async function compartilhar() {
    try {
      const b = pronta.current || (await gerarImagem(ano))
      const arq = new File([b], 'cuidei-de-mim.png', { type: 'image/png' })
      if (navigator.canShare?.({ files: [arq] })) return await navigator.share({ files: [arq] })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(b)
      a.download = arq.name
      a.click()
      setEstado('Imagem salva no aparelho.')
    } catch (e) {
      if (e?.name !== 'AbortError') setEstado('Não consegui criar a imagem agora.')
    }
  }
  return (
    <>
      <BotaoGrande icone="compartilhar" onClick={compartilhar}>Postar no story</BotaoGrande>
      <p className="text-balance text-center text-[13px] font-semibold text-white/75" role="status">{estado || 'A imagem não mostra seu nome nem nada do seu tratamento.'}</p>
    </>
  )
}
async function gerarImagem(ano) {
  await Promise.all(['900', '700'].map((p) => document.fonts?.load(`${p} 40px Montserrat`).catch(() => null)))
  const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
  const [logo, pablo] = await Promise.all(['/marca/logo-completa-branca.webp', '/pablo/comemora.webp'].map(img))
  const c = document.createElement('canvas')
  c.width = 1080; c.height = 1920
  const g = c.getContext('2d')
  const f = g.createLinearGradient(0, 0, 400, 1920)
  f.addColorStop(0, '#0F7A78'); f.addColorStop(0.55, '#0A383A'); f.addColorStop(1, '#041b1d')
  g.fillStyle = f; g.fillRect(0, 0, 1080, 1920)
  // sol e serra
  g.fillStyle = '#FFCD53'; g.beginPath(); g.arc(720, 1300, 250, 0, 7); g.fill()
  for (const [cor, y] of [['#1F8580', 0], ['#0E5A5A', 110], ['#062A2C', 230]]) {
    g.fillStyle = cor; g.beginPath(); g.moveTo(0, 1330 + y)
    g.bezierCurveTo(150, 1270 + y, 250, 1290 + y, 350, 1170 + y); g.bezierCurveTo(400, 1120 + y, 430, 1190 + y, 480, 1240 + y)
    g.bezierCurveTo(520, 1100 + y, 570, 1080 + y, 630, 1200 + y); g.bezierCurveTo(700, 1140 + y, 760, 1160 + y, 830, 1270 + y); g.bezierCurveTo(930, 1310 + y, 1000, 1290 + y, 1080, 1320 + y)
    g.lineTo(1080, 1920); g.lineTo(0, 1920); g.fill()
  }
  g.drawImage(pablo, 440, 1130, 616, 770)
  g.fillStyle = '#FFCD53'; g.font = '900 250px Montserrat, sans-serif'; if (ano) g.fillText(String(ano), 78, 560)
  g.fillStyle = '#fff'; g.font = '900 112px Montserrat, sans-serif'
  const linhas = ano ? ['O ano em que', 'eu cuidei', 'de mim.'] : ['Eu escolhi', 'cuidar', 'de mim.']
  linhas.forEach((l, k) => g.fillText(l, 88, (ano ? 730 : 560) + k * 122))
  g.drawImage(logo, 88, 1740, (110 * logo.width) / logo.height, 110)
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error())), 'image/png'))
}
