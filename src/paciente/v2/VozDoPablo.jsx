import { useEffect, useRef, useState } from 'react'
import { pacienteAudio, pacienteMensagemVista } from '../../lib/api.js'
import { RostoPablo } from './Pablo.jsx'
import Icone from '../../components/ui/Icone.jsx'
import { comemorar, Sobre } from './comum.jsx'

const mmss = (s) => `${Math.floor((s || 0) / 60)}:${String(Math.floor((s || 0) % 60)).padStart(2, '0')}`
// Barrinhas do áudio: desenho fixo por mensagem (não é a onda real).
const barras = (id) => Array.from({ length: 34 }, (_, i) => 22 + ((id.charCodeAt(i % id.length) * (i + 7)) % 78))

export function TocarAudio({ id, duracao, abrir, escuro = true, aoTocar }) {
  const audio = useRef(null)
  const [tocando, setTocando] = useState(false)
  const [t, setT] = useState(0)
  const [total, setTotal] = useState(duracao || 0)
  const [estado, setEstado] = useState('')
  useEffect(() => () => audio.current?.pause(), [])

  async function alternar() {
    if (estado === 'abrindo') return
    if (audio.current) return tocando ? audio.current.pause() : audio.current.play().catch(() => setEstado('erro'))
    setEstado('abrindo')
    try {
      // Criado dentro do toque: o iPhone só deixa tocar assim.
      const a = new Audio()
      a.preload = 'auto'
      a.ontimeupdate = () => setT(a.currentTime)
      a.onloadedmetadata = () => Number.isFinite(a.duration) && setTotal(a.duration)
      a.onplay = () => setTocando(true)
      a.onpause = () => setTocando(false)
      a.onended = () => { setTocando(false); setT(0); a.currentTime = 0 }
      a.src = await abrir()
      audio.current = a
      setEstado('')
      await a.play()
      aoTocar?.()
    } catch {
      setEstado(audio.current ? 'toque' : 'erro')
    }
  }
  const pct = total ? t / total : 0
  return (
    <div>
      <div className="flex items-center gap-3">
        <button type="button" onClick={alternar} aria-label={tocando ? 'Pausar' : 'Ouvir a mensagem'} className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-destaque text-petroleo-escuro transition active:scale-95 ${escuro ? 'shadow-[0_8px_18px_-10px_rgba(3,20,21,0.9)]' : 'shadow-[0_8px_20px_-8px_rgba(255,205,83,0.9)]'} ${escuro && !tocando ? '[&_path]:fill-current' : ''}`}>
          {estado === 'abrindo' ? <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-petroleo-escuro/25 border-t-petroleo-escuro" /> : <Icone nome={tocando ? 'parar' : 'play'} tamanho={24} espessura={2.2} />}
        </button>
        <div className={`flex h-10 min-w-0 flex-1 items-center gap-[2.5px] ${escuro ? 'justify-between' : ''}`} aria-hidden="true">
          {barras(id).map((h, i) => (
            <span key={i} className={`flex-1 rounded-full transition-colors ${escuro ? 'max-w-[4px] max-[350px]:even:hidden' : ''} ${tocando ? 'onda' : ''} ${i / 34 < pct ? 'bg-destaque' : escuro ? 'bg-white/30' : 'bg-petroleo/20'}`} style={{ height: `${h}%`, animationDelay: `${(i % 7) * 0.09}s` }} />
          ))}
        </div>
        <span className={`w-10 shrink-0 text-right text-[13px] font-bold tabular-nums ${escuro ? 'text-white/80' : 'text-cinza-600'}`}>{mmss(tocando || t ? t : total)}</span>
      </div>
      {estado === 'erro' && <p className={`mt-2 text-sm font-semibold ${escuro ? 'text-destaque' : 'text-alerta'}`}>O áudio não abriu. Confira a internet e toque de novo.</p>}
      {estado === 'toque' && <p className={`mt-2 text-sm font-semibold ${escuro ? 'text-destaque' : 'text-petroleo'}`}>Pronto. Toque de novo para ouvir.</p>}
    </div>
  )
}

// Mensagem que o Dr. Pablo gravou ou escreveu só para este paciente.
export default function VozDoPablo({ mensagem: m, acesso, nome, aoMudar }) {
  const vista = useRef(m.vista)
  const marcar = (coracao = null) => pacienteMensagemVista(acesso.token, acesso.chave, m.id, coracao).catch(() => {})
  const viu = () => {
    if (vista.current) return
    vista.current = true
    marcar()
  }
  useEffect(() => { if (!m.tem_audio) viu() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const quando = new Date(m.data).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })

  return (
    <section data-tour="voz" className="relative overflow-hidden rounded-[20px] bg-petroleo-escuro p-5 text-white shadow-palco inset-ring inset-ring-white/10">
      <div className="relative flex items-center gap-3">
        <RostoPablo tamanho={56} />
        <div className="min-w-0 flex-1">
          <Sobre className="text-destaque max-[350px]:text-[14px]">{m.vista ? 'Mensagem do Dr. Pablo' : 'Mensagem nova para você'}</Sobre>
          <p className="text-[13px] font-semibold text-white/70 max-[350px]:tracking-tight">Dr. Pablo, {quando}</p>
        </div>
      </div>
      {m.texto && <p className="relative mt-4 serifa whitespace-pre-line text-[20px] leading-[1.45]">{m.texto}</p>}
      {m.tem_audio && <div className="relative mt-4"><TocarAudio id={m.id} duracao={m.duracao} abrir={() => pacienteAudio(acesso.token, acesso.chave, m.id)} aoTocar={viu} /></div>}
      <button
        type="button"
        aria-pressed={m.coracao}
        onClick={() => { const c = !m.coracao; marcar(c); aoMudar({ ...m, coracao: c, vista: true }); if (c) comemorar() }}
        className={`relative mt-4 flex h-12 items-center gap-2 rounded-full px-5 text-sm font-extrabold transition active:scale-95 ${m.coracao ? 'bg-white text-petroleo-escuro' : 'bg-white/10 text-white'}`}
      >
        <span className={m.coracao ? 'coracao-bate text-[#E5484D] [&_path]:fill-current' : ''}><Icone nome="coracao" tamanho={19} espessura={2} /></span>
        {m.coracao ? `${nome}, seu carinho chegou` : 'Mandar um carinho'}
      </button>
    </section>
  )
}
