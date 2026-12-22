import { useEffect, useRef, useState } from 'react'
import Icone from '../components/ui/Icone.jsx'

// O AAC toca em qualquer celular; os outros são reserva.
const TIPOS = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']
const LIMITE = 180
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export default function GravadorVoz({ audio, aoMudar }) {
  const [gravando, setGravando] = useState(false)
  const [t, setT] = useState(0)
  const [nivel, setNivel] = useState(0)
  const [erro, setErro] = useState('')
  const r = useRef({})
  const url = useRef(null)
  if (audio && url.current?.blob !== audio.blob) url.current = { blob: audio.blob, href: URL.createObjectURL(audio.blob) }

  const soltar = () => {
    clearInterval(r.current.relogio)
    r.current.fluxo?.getTracks().forEach((x) => x.stop())
    r.current.ctx?.close().catch(() => {})
    r.current = {}
  }
  useEffect(() => () => { if (r.current.rec) r.current.rec.onstop = null; soltar(); if (url.current) URL.revokeObjectURL(url.current.href) }, [])

  async function gravar() {
    setErro('')
    aoMudar(null)
    try {
      const fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      const mimeType = TIPOS.find((x) => window.MediaRecorder?.isTypeSupported(x))
      const rec = new MediaRecorder(fluxo, { ...(mimeType && { mimeType }), audioBitsPerSecond: 64000 })
      const partes = []
      const inicio = performance.now()
      rec.ondataavailable = (e) => e.data.size && partes.push(e.data)
      rec.onstop = () => {
        const duracao = (performance.now() - inicio) / 1000
        soltar()
        setGravando(false)
        if (duracao < 1 || !partes.length) return setErro('Gravação curta demais. Tente de novo.')
        aoMudar({ blob: new Blob(partes, { type: rec.mimeType || mimeType || 'audio/mp4' }), duracao })
      }
      const ctx = new AudioContext()
      const an = ctx.createAnalyser()
      an.fftSize = 256
      ctx.createMediaStreamSource(fluxo).connect(an)
      const dados = new Uint8Array(an.frequencyBinCount)
      r.current = { fluxo, rec, ctx, relogio: setInterval(() => {
        const s = (performance.now() - inicio) / 1000
        setT(s)
        an.getByteFrequencyData(dados)
        setNivel(Math.min(1, dados.reduce((a, b) => a + b, 0) / dados.length / 90))
        if (s >= LIMITE) rec.stop()
      }, 100) }
      rec.start(1000)
      setT(0)
      setGravando(true)
    } catch (e) {
      soltar()
      setErro(e?.name === 'NotAllowedError' ? 'O microfone não foi liberado. Permita no navegador e tente de novo.' : 'Não consegui usar o microfone neste aparelho.')
    }
  }

  return (
    <div className="rounded-2xl bg-petroleo-escuro p-4 text-white">
      <div className="flex items-center gap-4">
        <button type="button" onClick={gravando ? () => r.current.rec?.stop() : gravar} aria-label={gravando ? 'Parar de gravar' : 'Gravar mensagem de voz'} className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-destaque text-petroleo-escuro">
          {gravando && <span className="absolute inset-0 rounded-full border-4 border-destaque transition-transform duration-100" style={{ transform: `scale(${1.1 + nivel * 0.5})`, opacity: 0.45 }} />}
          <Icone nome={gravando ? 'parar' : 'microfone'} tamanho={28} />
        </button>
        <div className="min-w-0 flex-1">
          {gravando ? (
            <><p className="text-2xl font-extrabold tabular-nums">{mmss(t)}</p><p className="text-sm text-white/75">Gravando. Toque para terminar.</p></>
          ) : audio ? (
            <audio src={url.current.href} controls className="w-full" />
          ) : (
            <><p className="font-extrabold">Gravar com a sua voz</p><p className="text-sm text-white/75">Até 3 minutos. Você ouve antes de enviar.</p></>
          )}
        </div>
        {audio && !gravando && <button type="button" onClick={() => aoMudar(null)} aria-label="Apagar gravação" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10"><Icone nome="lixo" tamanho={18} /></button>}
      </div>
      {erro && <p className="mt-3 text-sm font-semibold text-destaque" role="alert">{erro}</p>}
    </div>
  )
}
