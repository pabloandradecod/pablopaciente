import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { criarMedidor, enquadrado, LIGACOES, pontos, TESTES, textoTeste } from '../../lib/movimento.js'
import { bipe, falar } from '../RotinaGuiada.jsx'
import Icone from '../../components/ui/Icone.jsx'
import { BotaoGrande, Sobre, toque } from './comum.jsx'

// Leitor de movimento (MediaPipe Pose, licença Apache-2.0). Roda dentro do aparelho: a imagem não sai do celular.
let leitor = null
async function abrirLeitor() {
  leitor ||= (async () => {
    const { PoseLandmarker } = await import('@mediapipe/tasks-vision')
    const arquivos = { wasmLoaderPath: '/pose/vision_wasm_internal.js', wasmBinaryPath: '/pose/vision_wasm_internal.wasm' }
    const criar = (delegate) => PoseLandmarker.createFromOptions(arquivos, {
      baseOptions: { modelAssetPath: '/pose/pose_landmarker_lite.task', delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.55, minTrackingConfidence: 0.55
    })
    return criar('GPU').catch(() => criar('CPU'))
  })()
  leitor.catch(() => { leitor = null })
  return leitor
}
const ORDEM = ['bracos', 'lado', 'sentar']
const SEGURANCA = [
  'Não estou com tontura, dor forte nem mal-estar agora.',
  'Tenho espaço livre em volta e o piso está seco.',
  'Consigo ficar em pé e me movimentar sem ajuda.'
]

export default function TesteCamera({ aoTerminar, aoPular }) {
  const [ok, setOk] = useState([])
  const [i, setI] = useState(0)
  const [feitos, setFeitos] = useState({})
  const [fase, setFase] = useState('seguranca') // seguranca | abrindo | explica | posicionar | contagem | medindo | resultado | erro
  const [conta, setConta] = useState(3)
  const [resta, setResta] = useState(0)
  const [aoVivo, setAoVivo] = useState({})
  const [res, setRes] = useState(null)
  const [erro, setErro] = useState('')
  const [voz, setVoz] = useState(true)
  const video = useRef(null)
  const tela = useRef(null)
  const fluxo = useRef(null)
  const ref = useRef({})
  const id = ORDEM[i]
  const t = TESTES[id]
  ref.current = { ...ref.current, fase, id, voz }

  const desligar = useCallback(() => {
    fluxo.current?.getTracks().forEach((x) => x.stop())
    fluxo.current = null
    window.speechSynthesis?.cancel()
  }, [])
  useEffect(() => desligar, [desligar])

  async function ligar() {
    falar('Vamos começar.', voz) // libera a voz no iPhone (precisa nascer de um toque)
    setFase('abrindo')
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('sem')
      fluxo.current = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } })
      ref.current.leitor = await abrirLeitor()
      if (!fluxo.current) return // saiu enquanto abria
      setFase('explica')
    } catch (e) {
      desligar()
      setErro(e?.name === 'NotAllowedError' ? 'A câmera não foi liberada. Você pode permitir nas configurações do navegador ou seguir sem esta parte.' : 'Não consegui abrir a câmera neste aparelho. Pode seguir sem esta parte.')
      setFase('erro')
    }
  }

  // Uma única leitura por quadro; o que fazer com ela depende da fase.
  const usaCamera = ['explica', 'posicionar', 'contagem', 'medindo'].includes(fase)
  useEffect(() => {
    if (!usaCamera) return
    const v = video.current
    v.srcObject = fluxo.current
    v.play().catch(() => {})
    let raf
    let ultimo = -1
    const laco = () => {
      raf = requestAnimationFrame(laco)
      if (v.readyState < 2 || v.currentTime === ultimo || !v.videoWidth) return
      ultimo = v.currentTime
      const agora = performance.now()
      const r = ref.current.leitor.detectForVideo(v, agora)
      const m = r.landmarks?.[0]
      desenhar(tela.current, v, m, ref.current.fase === 'medindo')
      const p = m && pontos(m, v.videoWidth, v.videoHeight)
      const dentro = !!p && enquadrado(p, ref.current.id)
      const R = ref.current
      if (R.fase === 'posicionar') {
        if (!dentro) R.desde = 0
        else if (!(R.desde ||= agora)) R.desde = agora
        else if (agora - R.desde > 1200) { R.desde = 0; setFase('contagem') }
      } else if (R.fase === 'medindo' && dentro) setAoVivo({ ...R.medidor.ler(p) })
    }
    laco()
    return () => cancelAnimationFrame(raf)
  }, [usaCamera])

  useEffect(() => {
    if (fase === 'posicionar') falar(id === 'sentar' ? 'Coloque a cadeira de lado para a câmera e afaste até aparecer o corpo inteiro.' : 'Afaste até aparecer da cabeça ao quadril, com os braços livres.', voz)
    if (fase === 'contagem') {
      falar(`${t.fala} Três, dois, um.`, voz)
      setConta(3)
      let n = 3
      const x = setInterval(() => {
        n--
        toque()
        if (n > 0) return setConta(n)
        clearInterval(x)
        ref.current.medidor = criarMedidor(id)
        setAoVivo({})
        setResta(t.segundos)
        bipe()
        setFase('medindo')
      }, voz ? 1600 : 1000)
      return () => clearInterval(x)
    }
    if (fase === 'medindo') {
      const fim = performance.now() + t.segundos * 1000
      const x = setInterval(() => {
        const s = Math.ceil((fim - performance.now()) / 1000)
        setResta(Math.max(0, s))
        if (s > 0) return
        clearInterval(x)
        bipe()
        falar('Pronto. Pode relaxar.', voz)
        setRes(ref.current.medidor.resultado())
        setFase('resultado')
      }, 200)
      return () => clearInterval(x)
    }
  }, [fase]) // eslint-disable-line react-hooks/exhaustive-deps

  const proximo = (guardar) => {
    const novo = guardar ? { ...feitos, [id]: id === 'sentar' ? { vezes: res.vezes } : { e: res.e, d: res.d } } : feitos
    setFeitos(novo)
    setRes(null)
    if (i + 1 < ORDEM.length) { setI(i + 1); setFase('explica') } else { desligar(); aoTerminar(novo) }
  }

  if (fase === 'seguranca') {
    return (
      <div>
        <Sobre>Parte 3 · com a câmera</Sobre>
        <h2 className="mt-1.5 text-[30px] font-extrabold leading-[1.06] tracking-tight text-petroleo-escuro">Vamos ver seu corpo em movimento</h2>
        <p className="mt-2 text-[16px] leading-relaxed text-cinza-600">São 3 movimentos simples. A câmera acompanha e mede, e você compara com você mesmo ao longo do tempo.</p>
        <p className="mt-4 flex gap-3 rounded-[22px] bg-petroleo-claro p-4 text-[15px] font-semibold leading-snug text-petroleo-escuro"><Icone nome="cadeado" tamanho={22} className="shrink-0" /> A imagem não é gravada nem enviada. Tudo é medido dentro do seu celular, e só o número fica guardado.</p>
        <p className="mb-2 mt-6 text-[15px] font-extrabold text-petroleo-escuro">Antes, confirme:</p>
        <div className="space-y-2">
          {SEGURANCA.map((s, k) => {
            const sim = ok.includes(k)
            return (
              <button key={s} type="button" role="checkbox" aria-checked={sim} onClick={() => { toque(); setOk(sim ? ok.filter((x) => x !== k) : [...ok, k]) }} className={`flex w-full items-center gap-3 rounded-[20px] p-4 text-left text-[15px] font-semibold leading-snug transition ${sim ? 'bg-petroleo-escuro text-white' : 'bg-white text-petroleo-escuro'}`}>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${sim ? 'bg-destaque text-petroleo-escuro' : 'bg-cinza-100 text-transparent'}`}><Icone nome="check" tamanho={16} espessura={3} /></span>{s}
              </button>
            )
          })}
        </div>
        <div className="mt-6 space-y-2">
          <BotaoGrande icone="camera" disabled={ok.length < SEGURANCA.length} onClick={ligar}>Ligar a câmera</BotaoGrande>
          <button type="button" onClick={() => aoPular({})} className="h-12 w-full text-[15px] font-bold text-petroleo">Hoje não, pular esta parte</button>
        </div>
      </div>
    )
  }
  if (fase === 'abrindo') {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center text-center" role="status">
        <span className="h-14 w-14 animate-spin rounded-full border-4 border-petroleo/15 border-t-petroleo" />
        <p className="mt-5 text-lg font-extrabold text-petroleo-escuro">Preparando a câmera…</p>
        <p className="mt-1 max-w-xs text-[15px] text-cinza-600">Na primeira vez baixa cerca de 20 MB. Se puder, use o Wi-Fi.</p>
      </div>
    )
  }
  if (fase === 'erro') {
    return (
      <div className="flex min-h-[50vh] flex-col justify-center text-center">
        <p className="text-[17px] font-semibold leading-relaxed text-petroleo-escuro">{erro}</p>
        <BotaoGrande className="mt-6" onClick={() => aoPular(feitos)}>Seguir sem a câmera</BotaoGrande>
      </div>
    )
  }
  if (fase === 'resultado') {
    return (
      <div className="tela-entra flex min-h-[55vh] flex-col justify-center text-center">
        <Sobre>{t.titulo}</Sobre>
        {res.valido ? (
          id === 'sentar' ? (
            <p className="mt-3 text-[88px] font-extrabold leading-none tracking-tight text-petroleo">{res.vezes}<span className="ml-2 text-2xl text-cinza-600">{res.vezes === 1 ? 'vez' : 'vezes'}</span></p>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3">
              {[['e', 'Esquerdo'], ['d', 'Direito']].map(([k, n]) => (
                <div key={k} className="rounded-[26px] bg-white p-4">
                  <Arco valor={res[k]} max={id === 'bracos' ? 180 : 45} />
                  <p className="mt-1 text-[15px] font-extrabold text-petroleo-escuro">{n}</p>
                </div>
              ))}
            </div>
          )
        ) : (
          <p className="mx-auto mt-4 max-w-xs text-[17px] font-semibold leading-relaxed text-petroleo-escuro">Não consegui medir direito desta vez. Tente com mais luz, roupa que não esconda o corpo e o celular apoiado na altura da cintura.</p>
        )}
        <p className="mt-4 text-[13px] text-cinza-600">Medida aproximada, para comparar você com você. Não substitui o exame na consulta.</p>
        <div className="mt-6 space-y-2">
          {res.valido && <BotaoGrande onClick={() => proximo(true)}>{i + 1 < ORDEM.length ? 'Guardar e ir para o próximo' : 'Guardar e terminar'}</BotaoGrande>}
          <BotaoGrande tom={res.valido ? 'contorno' : 'amarelo'} onClick={() => setFase('posicionar')}>Repetir</BotaoGrande>
          {!res.valido && <button type="button" onClick={() => proximo(false)} className="h-12 w-full text-[15px] font-bold text-petroleo">Pular este movimento</button>}
        </div>
      </div>
    )
  }

  // Direto no body: dentro de um bloco animado, "fixed" não cobriria a tela toda.
  return createPortal(
    <div className="fixed inset-0 z-[60] flex flex-col bg-petroleo-escuro text-white" role="dialog" aria-modal="true" aria-label={t.titulo}>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <video ref={video} muted playsInline className="absolute inset-0 h-full w-full -scale-x-100 object-contain" />
        <canvas ref={tela} className="absolute inset-0 h-full w-full -scale-x-100 object-contain" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-petroleo-escuro/90 to-transparent px-4 pb-8 pt-[max(12px,env(safe-area-inset-top))]">
          <button type="button" onClick={() => { desligar(); aoPular(feitos) }} aria-label="Sair da câmera" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15"><Icone nome="x" tamanho={20} /></button>
          <span className="text-[15px] font-extrabold">{t.titulo} · {i + 1} de {ORDEM.length}</span>
          <button type="button" aria-pressed={voz} aria-label="Voz" onClick={() => { if (voz) window.speechSynthesis?.cancel(); setVoz(!voz) }} className={`flex h-11 w-11 items-center justify-center rounded-full ${voz ? 'bg-destaque text-petroleo-escuro' : 'bg-white/15'}`}><Icone nome="voz" tamanho={20} /></button>
        </div>
        {fase === 'contagem' && <div className="absolute inset-0 flex items-center justify-center"><span key={conta} className="confirma-feito text-[180px] font-extrabold leading-none text-destaque drop-shadow-2xl">{conta}</span></div>}
        {fase === 'medindo' && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-petroleo-escuro via-petroleo-escuro/80 to-transparent px-6 pb-6 pt-16">
            <div className="flex items-end justify-between">
              {id === 'sentar' ? <span className="text-[90px] font-extrabold leading-none text-destaque tabular-nums">{aoVivo.vezes || 0}</span>
                : <span className="flex gap-5 text-[44px] font-extrabold leading-none tabular-nums text-destaque">{[['e', 'esquerdo'], ['d', 'direito']].map(([k, n]) => <span key={k}>{Math.round(aoVivo[k] || 0)}°<span className="block pt-1 text-sm text-white/80">{n}</span></span>)}</span>}
              <span className="text-[44px] font-extrabold tabular-nums">{resta}<span className="text-lg text-white/70">s</span></span>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-destaque transition-all duration-200" style={{ width: `${100 - (resta / t.segundos) * 100}%` }} /></div>
          </div>
        )}
      </div>
      {fase === 'explica' && (
        <div className="relative z-10 -mt-8 max-h-[64vh] overflow-y-auto rounded-t-[32px] bg-papel px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-6 text-tinta">
          <div className="mx-auto max-w-lg">
            <h2 className="text-[26px] font-extrabold leading-tight tracking-tight text-petroleo-escuro">{t.titulo}</h2>
            {t.video && <video src={`/${t.video}`} autoPlay muted loop playsInline className="mt-3 aspect-[16/9] w-full rounded-[22px] object-cover" />}
            <p className="mt-3 text-[16px] font-semibold leading-relaxed text-petroleo-escuro">{t.como}</p>
            <p className="mt-2 text-[14px] leading-relaxed text-cinza-600">Apoie o celular em pé, na altura da cintura, e afaste uns 2 passos. Se doer mais ou der tontura, pare.</p>
            <BotaoGrande className="mt-4" onClick={() => setFase('posicionar')}>Estou pronto</BotaoGrande>
            <button type="button" onClick={() => proximo(false)} className="mt-1 h-11 w-full text-[15px] font-bold text-petroleo">Pular este</button>
          </div>
        </div>
      )}
      {fase === 'posicionar' && (
        <div className="px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-5 text-center">
          <p className="text-[22px] font-extrabold leading-tight">{id === 'sentar' ? 'De lado, com o corpo inteiro na tela' : 'Afaste até aparecer da cabeça ao quadril'}</p>
          <p className="mt-1 text-[15px] text-white/75">Começa sozinho quando eu enxergar você.</p>
        </div>
      )}
    </div>,
    document.body
  )
}

function desenhar(c, v, m, forte) {
  if (!c) return
  if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight }
  const g = c.getContext('2d')
  g.clearRect(0, 0, c.width, c.height)
  if (!m) return
  const e = c.width / 640
  g.lineCap = 'round'
  g.strokeStyle = forte ? '#FFCD53' : 'rgba(127,231,220,.9)'
  g.lineWidth = 5 * e
  for (const [a, b] of LIGACOES) {
    if ((m[a].visibility ?? 1) < 0.5 || (m[b].visibility ?? 1) < 0.5) continue
    g.beginPath(); g.moveTo(m[a].x * c.width, m[a].y * c.height); g.lineTo(m[b].x * c.width, m[b].y * c.height); g.stroke()
  }
  g.fillStyle = '#fff'
  for (const k of new Set(LIGACOES.flat())) if ((m[k].visibility ?? 1) >= 0.5) { g.beginPath(); g.arc(m[k].x * c.width, m[k].y * c.height, 6 * e, 0, 7); g.fill() }
}

export function Arco({ valor, antes, max }) {
  const L = 141.4 // meio círculo de raio 45
  return (
    <svg viewBox="0 0 110 66" className="mx-auto w-full max-w-[150px]" role="img" aria-label={`${valor} graus`}>
      <path d="M10 58a45 45 0 0 1 90 0" fill="none" stroke="#E4ECEB" strokeWidth="9" strokeLinecap="round" />
      <path d="M10 58a45 45 0 0 1 90 0" fill="none" stroke="#006B68" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${Math.min(1, valor / max) * L} 200`} style={{ transition: 'stroke-dasharray .8s ease' }} />
      {antes != null && <path d="M10 58a45 45 0 0 1 90 0" fill="none" stroke="#FFCD53" strokeWidth="9" strokeDasharray={`0 ${Math.max(0, Math.min(1, antes / max) * L - 1.5)} 3 200`} />}
      <text x="57" y="56" textAnchor="middle" fontSize="25" fontWeight="800" fill="#0A383A" fontFamily="Montserrat, sans-serif">{valor}°</text>
    </svg>
  )
}
export { textoTeste }
