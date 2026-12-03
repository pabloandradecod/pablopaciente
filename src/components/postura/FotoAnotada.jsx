import { useEffect, useId, useRef, useState } from 'react'
import { NOME_PONTO, TIPOS_MEDIVEIS, linhaReferencia, medidas, nomeVista } from '../../lib/postura.js'

const AMARELO = '#F4C542'
const ESCURO = '#0A4247'
const CIANO = '#7FE7DC'
const PAINEL = 'rgba(5,32,35,0.84)'

const semMovimento = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const numero = (v) => Math.abs(parseFloat(String(v ?? '').replace(',', '.')))

// Cor da medida pela diferença: verde (alinhado), amarelo, laranja, vermelho (maior diferença).
// Só código visual de tamanho da diferença; quem interpreta é o fisioterapeuta.
export const CORES_DIFERENCA = ['#3DDC97', '#F4C542', '#FF9F43', '#FF5A5F']
export function corMedida(m) {
  if (!m) return CIANO
  if (m.falta != null) return CORES_DIFERENCA[m.falta < 10 ? 0 : m.falta < 20 ? 1 : m.falta < 35 ? 2 : 3]
  const n = numero(m.valor)
  if (!isFinite(n)) return CIANO
  const lim = String(m.valor).endsWith('%') ? [1, 2.5, 4] : String(m.chave).includes('-') ? [4, 8, 14] : [1, 2.5, 5]
  return CORES_DIFERENCA[n < lim[0] ? 0 : n < lim[1] ? 1 : n < lim[2] ? 2 : 3]
}

const NOME_PAR = { ombro_d: 'Ombros', quadril_d: 'Pelve', joelho_d: 'Joelhos', tornozelo_d: 'Tornozelos' }
const NOME_LATERAL = { orelha: 'Orelha', ombro: 'Ombro', quadril: 'Quadril', joelho: 'Joelho' }

// Foto postural com a avaliação desenhada por cima, em estilo de painel: grade com réguas, linha de prumo,
// eixo do corpo, linhas entre os pontos coloridas pela diferença, arcos de ângulo, posição ideal (pontos vazados)
// e etiquetas nas bordas. Com `aoMudar`, os pontos podem ser arrastados para corrigir.
// `controles`: camadas liga/desliga e régua de comparação. `estatico`: sem animação nem escurecimento (PDF).
export default function FotoAnotada({ src, marcacao, aoMudar, mostrarRotulos = true, className = '', estatico = false, controles = false, escanear = false }) {
  const [tam, setTam] = useState(null) // tamanho natural da foto
  const [camadas, setCamadas] = useState({ grade: true, prumo: true, medidas: true, ideal: true })
  const [corte, setCorte] = useState(100)
  const svg = useRef(null)
  const arrastando = useRef(null)
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const animar = !estatico && !semMovimento()
  // Escaneamento: a foto espera aparecer na tela, passa a linha de luz e só então o traçado é desenhado.
  const caixa = useRef(null)
  const [fase, setFase] = useState(escanear && animar ? 'espera' : 'pronto')
  useEffect(() => {
    if (fase !== 'espera' || !tam || !caixa.current) return
    const obs = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        obs.disconnect()
        setFase('scan')
      },
      { threshold: 0, rootMargin: '0px 0px -30% 0px' }
    )
    obs.observe(caixa.current)
    return () => obs.disconnect()
  }, [fase, tam])
  useEffect(() => {
    if (fase !== 'scan') return
    const t = setTimeout(() => setFase('pronto'), 1900)
    return () => clearTimeout(t)
  }, [fase])

  const W = tam?.w || 3
  const H = tam?.h || 4
  const s = W / 360 // escala dos traços
  const P = marcacao?.pontos || {}
  const pt = (id) => P[id] && { x: (P[id].x / 1000) * W, y: (P[id].y / 1000) * H }
  const tipo = marcacao?.tipo
  const medivel = TIPOS_MEDIVEIS.includes(tipo)

  function mover(e) {
    if (!arrastando.current || !svg.current) return
    const ctm = svg.current.getScreenCTM()
    if (!ctm) return
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    const x = Math.max(0, Math.min(1000, Math.round((q.x / W) * 1000)))
    const y = Math.max(0, Math.min(1000, Math.round((q.y / H) * 1000)))
    aoMudar({ ...marcacao, pontos: { ...P, [arrastando.current]: { x, y } } })
  }

  const meds = tam && marcacao ? medidas(marcacao, { largura: W, altura: H }) : []
  const med = (chave) => meds.find((m) => m.chave === chave)
  const ref = tam ? linhaReferencia(marcacao, { largura: W, altura: H }) : null
  const prumoX = ref?.x ?? null

  // ---------- auxiliares de desenho
  const atraso = (t) => (animar ? { '--d': `${t}s` } : undefined)
  const cls = (c) => (animar ? c : '')
  const filtro = `url(#brilho-${uid})`
  const traco = (key, d, cor, larg, t, extra = {}) => (
    <path key={key} d={d} fill="none" stroke={cor} strokeWidth={larg} strokeLinecap="round" strokeLinejoin="round" pathLength={animar ? 1 : undefined} className={cls('pa-traco')} style={atraso(t)} {...extra} />
  )
  const M = (a, b) => `M${a.x},${a.y} L${b.x},${b.y}`
  const arco = (key, v, a, b, r, cor, t) => {
    // arco do ângulo entre as direções v→a e v→b, com a fatia preenchida
    const a0 = Math.atan2(a.y - v.y, a.x - v.x), a1 = Math.atan2(b.y - v.y, b.x - v.x)
    let d = a1 - a0
    while (d > Math.PI) d -= 2 * Math.PI
    while (d < -Math.PI) d += 2 * Math.PI
    const p0 = { x: v.x + r * Math.cos(a0), y: v.y + r * Math.sin(a0) }, p1 = { x: v.x + r * Math.cos(a1), y: v.y + r * Math.sin(a1) }
    const varre = d > 0 ? 1 : 0
    return (
      <g key={key} className={cls('pa-surge')} style={atraso(t)}>
        <path d={`M${v.x},${v.y} L${p0.x},${p0.y} A${r},${r} 0 0 ${varre} ${p1.x},${p1.y} Z`} fill={cor} opacity="0.22" />
        <path d={`M${p0.x},${p0.y} A${r},${r} 0 0 ${varre} ${p1.x},${p1.y}`} fill="none" stroke={cor} strokeWidth={1.6 * s} />
      </g>
    )
  }
  const fantasma = (key, p, t) => (
    <circle key={key} cx={p.x} cy={p.y} r={4.6 * s} fill="none" stroke="#fff" strokeWidth={1.3 * s} strokeDasharray={`${2 * s} ${1.6 * s}`} opacity="0.95" className={cls('pa-pop')} style={atraso(t)} pointerEvents="none" />
  )
  const seta = (key, a, b, cor, t) => {
    const ang = Math.atan2(b.y - a.y, b.x - a.x), k = 5 * s
    const c1 = { x: b.x - k * Math.cos(ang - 0.45), y: b.y - k * Math.sin(ang - 0.45) }
    const c2 = { x: b.x - k * Math.cos(ang + 0.45), y: b.y - k * Math.sin(ang + 0.45) }
    return (
      <g key={key}>
        {traco(`${key}-l`, M(a, b), cor, 2 * s, t)}
        <path d={`M${c1.x},${c1.y} L${b.x},${b.y} L${c2.x},${c2.y}`} fill="none" stroke={cor} strokeWidth={2 * s} strokeLinecap="round" strokeLinejoin="round" className={cls('pa-surge')} style={atraso(t + 0.6)} />
      </g>
    )
  }

  // ---------- conteúdo por vista
  const linhas = [] // traçados principais (com brilho)
  const finos = [] // referências finas (sem brilho)
  const etiquetas = [] // { ax, ay, titulo, valor, sub, cor }
  let t = 0.75

  if (tipo === 'frontal') {
    const pares = [['ombro_d', 'ombro_e', 'ombro_d'], ['quadril_d', 'quadril_e', 'quadril_d'], ['joelho_d', 'joelho_e', 'joelho_d'], ['tornozelo_d', 'tornozelo_e', null]]
    for (const [a, b, chave] of pares) {
      const pa = pt(a), pb = pt(b)
      if (!pa || !pb) continue
      const m = chave && med(chave)
      const cor = m ? corMedida(m) : CIANO
      const [L, R] = pa.x <= pb.x ? [pa, pb] : [pb, pa]
      const alto = pa.y <= pb.y ? pa : pb, baixo = alto === pa ? pb : pa
      const ext = 16 * s
      finos.push(<path key={`h-${a}`} d={`M${L.x - ext},${alto.y} L${R.x + ext},${alto.y}`} stroke="#fff" strokeWidth={1.1 * s} strokeDasharray={`${3 * s} ${3 * s}`} opacity="0.75" className={cls('pa-surge')} style={atraso(t)} />)
      linhas.push(traco(`l-${a}`, M(L, R), cor, 2.6 * s, t))
      if (m && numero(m.valor) >= 0.6) {
        const r = Math.min(34 * s, Math.hypot(R.x - L.x, R.y - L.y) * 0.32)
        finos.push(arco(`a-${a}`, alto, { x: baixo.x, y: alto.y }, baixo, r, cor, t + 0.5))
      }
      if (camadas.ideal && m && Math.abs(pa.y - pb.y) > 1.2 * s) {
        const yi = (pa.y + pb.y) / 2
        for (const [k, p] of [['d', pa], ['e', pb]]) {
          finos.push(<path key={`dif-${a}-${k}`} d={`M${p.x},${p.y} L${p.x},${yi}`} stroke={cor} strokeWidth={1.3 * s} strokeDasharray={`${1.6 * s} ${1.6 * s}`} className={cls('pa-surge')} style={atraso(t + 0.7)} />)
          finos.push(fantasma(`f-${a}-${k}`, { x: p.x, y: yi }, t + 0.8))
        }
      }
      if (m) etiquetas.push({ ax: R.x, ay: R.y, ax2: L.x, titulo: NOME_PAR[chave], valor: m.valor, sub: m.detalhe, cor, t: t + 0.9 })
      t += 0.14
    }
    // eixo do corpo: cabeça e os pontos médios de cada par
    const meio = (a, b) => pt(a) && pt(b) && { x: (pt(a).x + pt(b).x) / 2, y: (pt(a).y + pt(b).y) / 2 }
    const eixo = [pt('cabeca'), meio('ombro_d', 'ombro_e'), meio('quadril_d', 'quadril_e'), meio('joelho_d', 'joelho_e'), meio('tornozelo_d', 'tornozelo_e')].filter(Boolean)
    if (camadas.prumo && eixo.length > 1) {
      linhas.push(traco('eixo', 'M' + eixo.map((p) => `${p.x},${p.y}`).join(' L'), CIANO, 1.7 * s, 0.55, { strokeDasharray: animar ? undefined : `${5 * s} ${2.5 * s}`, opacity: 0.95 }))
      eixo.forEach((p, i) => finos.push(<rect key={`em-${i}`} x={p.x - 2.6 * s} y={p.y - 2.6 * s} width={5.2 * s} height={5.2 * s} transform={`rotate(45 ${p.x} ${p.y})`} fill={CIANO} className={cls('pa-surge')} style={atraso(0.9 + i * 0.06)} />))
    }
    const cab = pt('cabeca'), mc = med('Cabeça')
    if (cab && prumoX != null && mc) {
      const cor = corMedida(mc)
      if (Math.abs(cab.x - prumoX) > 1.5 * s) linhas.push(seta('cab', { x: prumoX, y: cab.y }, cab, cor, t))
      etiquetas.push({ ax: cab.x, ay: cab.y, titulo: 'Cabeça', valor: mc.valor, sub: mc.detalhe, cor, t: t + 0.4 })
    }
    const mt = med('Tronco'), mo = meio('ombro_d', 'ombro_e')
    if (mt && mo && prumoX != null) {
      const cor = corMedida(mt)
      if (Math.abs(mo.x - prumoX) > 1.5 * s) linhas.push(seta('tr', { x: prumoX, y: mo.y + 14 * s }, { x: mo.x, y: mo.y + 14 * s }, cor, t + 0.1))
      etiquetas.push({ ax: mo.x, ay: mo.y + 14 * s, titulo: 'Tronco', valor: mt.valor, sub: mt.detalhe, cor, t: t + 0.5 })
    }
  }

  if (tipo === 'lateral') {
    const cadeia = ['orelha', 'ombro', 'quadril', 'joelho', 'tornozelo'].map(pt).filter(Boolean)
    if (cadeia.length > 1) linhas.push(traco('cadeia', 'M' + cadeia.map((p) => `${p.x},${p.y}`).join(' L'), CIANO, 2.4 * s, 0.6))
    for (const id of ['orelha', 'ombro', 'quadril', 'joelho']) {
      const p = pt(id), m = med(id)
      if (!p || !m || prumoX == null) continue
      const cor = corMedida(m)
      const ideal = { x: prumoX, y: p.y }
      if (camadas.ideal) finos.push(fantasma(`f-${id}`, ideal, t + 0.4))
      if (Math.abs(p.x - prumoX) > 2 * s) linhas.push(seta(`s-${id}`, ideal, p, cor, t))
      etiquetas.push({ ax: p.x, ay: p.y, titulo: NOME_LATERAL[id], valor: m.valor, sub: m.detalhe, cor, t: t + 0.8 })
      t += 0.14
    }
    // ângulos com a vertical: cabeça (no ombro) e tronco (no quadril)
    for (const [v, a, chave] of [['ombro', 'orelha', 'orelha-ombro'], ['quadril', 'ombro', 'ombro-quadril']]) {
      const pv = pt(v), pa = pt(a), m = med(chave)
      if (!pv || !pa || !m) continue
      const cor = corMedida(m)
      const comp = Math.hypot(pa.x - pv.x, pa.y - pv.y)
      const topo = { x: pv.x, y: pv.y - comp * 0.75 }
      finos.push(<path key={`v-${v}`} d={M(pv, topo)} stroke="#fff" strokeWidth={1.1 * s} strokeDasharray={`${3 * s} ${3 * s}`} opacity="0.7" className={cls('pa-surge')} style={atraso(t)} />)
      if (numero(m.valor) >= 0.6) finos.push(arco(`ang-${v}`, pv, topo, pa, Math.min(30 * s, comp * 0.45), cor, t + 0.3))
      etiquetas.push({ ax: (pv.x + pa.x) / 2, ay: (pv.y + pa.y) / 2, titulo: chave === 'orelha-ombro' ? 'Ângulo da cabeça' : 'Ângulo do tronco', valor: m.valor, sub: m.detalhe, cor, t: t + 0.6 })
      t += 0.12
    }
  }

  if (tipo === 'agachamento') {
    // Ombros e pelve: linha entre os lados.
    for (const [a, b, titulo] of [['ombro_d', 'ombro_e', 'Ombros'], ['quadril_d', 'quadril_e', 'Pelve']]) {
      const pa = pt(a), pb = pt(b), m = med(a)
      if (!pa || !pb) continue
      const cor = m ? corMedida(m) : CIANO
      const [L, R] = pa.x <= pb.x ? [pa, pb] : [pb, pa]
      finos.push(<path key={`h-${a}`} d={`M${L.x - 14 * s},${Math.min(pa.y, pb.y)} L${R.x + 14 * s},${Math.min(pa.y, pb.y)}`} stroke="#fff" strokeWidth={1.1 * s} strokeDasharray={`${3 * s} ${3 * s}`} opacity="0.7" className={cls('pa-surge')} style={atraso(t)} />)
      linhas.push(traco(`l-${a}`, M(L, R), cor, 2.4 * s, t))
      if (m) etiquetas.push({ ax: R.x, ay: R.y, ax2: L.x, titulo, valor: m.valor, sub: m.detalhe, cor, t: t + 0.8 })
      t += 0.14
    }
    // Cada perna: quadril → joelho → tornozelo, com a linha reta ideal tracejada.
    for (const lado of ['d', 'e']) {
      const q = pt(`quadril_${lado}`), j = pt(`joelho_${lado}`), tz = pt(`tornozelo_${lado}`), m = med(`joelho-${lado}`)
      if (!q || !j || !tz) continue
      const cor = m ? corMedida(m) : CIANO
      finos.push(<path key={`ideal-${lado}`} d={M(q, tz)} stroke="#fff" strokeWidth={1.2 * s} strokeDasharray={`${3 * s} ${3 * s}`} opacity="0.8" className={cls('pa-surge')} style={atraso(t)} />)
      linhas.push(traco(`perna-${lado}`, `M${q.x},${q.y} L${j.x},${j.y} L${tz.x},${tz.y}`, cor, 2.6 * s, t))
      if (camadas.ideal && m && numero(m.valor) >= 3) {
        const yi = j.y, xi = q.x + ((tz.x - q.x) * (j.y - q.y)) / ((tz.y - q.y) || 1e-6)
        finos.push(fantasma(`f-j-${lado}`, { x: xi, y: yi }, t + 0.5))
        linhas.push(seta(`s-j-${lado}`, { x: xi, y: yi }, j, cor, t + 0.3))
      }
      if (m) etiquetas.push({ ax: j.x, ay: j.y, titulo: lado === 'd' ? 'Joelho dir.' : 'Joelho esq.', valor: m.valor, sub: m.detalhe, cor, t: t + 0.9 })
      t += 0.14
    }
  }

  if (tipo === 'elevacao') {
    const cadeia = ['tornozelo', 'joelho', 'quadril', 'ombro'].map(pt).filter(Boolean)
    if (cadeia.length > 1) linhas.push(traco('cadeia', 'M' + cadeia.map((p) => `${p.x},${p.y}`).join(' L'), CIANO, 2.4 * s, 0.6))
    const o = pt('ombro'), q = pt('quadril'), braco = ['ombro', 'cotovelo', 'punho'].map(pt).filter(Boolean)
    const mb = med('braco')
    if (o && braco.length > 1) {
      const cor = mb ? corMedida(mb) : CIANO
      linhas.push(traco('braco', 'M' + braco.map((p) => `${p.x},${p.y}`).join(' L'), cor, 2.8 * s, t))
      const fim = braco[braco.length - 1]
      if (q) {
        // linha do corpo prolongada acima do ombro: onde o braço estaria na elevação completa
        const comp = Math.hypot(fim.x - o.x, fim.y - o.y)
        const k = comp / (Math.hypot(o.x - q.x, o.y - q.y) || 1)
        const ideal = { x: o.x + (o.x - q.x) * k, y: o.y + (o.y - q.y) * k }
        finos.push(<path key="ideal-braco" d={M(o, ideal)} stroke="#fff" strokeWidth={1.2 * s} strokeDasharray={`${3 * s} ${3 * s}`} opacity="0.8" className={cls('pa-surge')} style={atraso(t)} />)
        if (camadas.ideal) finos.push(fantasma('f-braco', ideal, t + 0.5))
        if (mb && mb.falta >= 5) finos.push(arco('ang-braco', o, ideal, fim, Math.min(34 * s, comp * 0.4), cor, t + 0.4))
      }
      if (mb) etiquetas.push({ ax: fim.x, ay: fim.y, titulo: 'Braços', valor: mb.valor, sub: mb.detalhe, cor, t: t + 0.8 })
      t += 0.2
    }
    const mt = med('ombro-quadril')
    if (o && q && mt) {
      const cor = corMedida(mt)
      const comp = Math.hypot(o.x - q.x, o.y - q.y)
      const topo = { x: q.x, y: q.y - comp * 0.75 }
      finos.push(<path key="v-tronco" d={M(q, topo)} stroke="#fff" strokeWidth={1.1 * s} strokeDasharray={`${3 * s} ${3 * s}`} opacity="0.7" className={cls('pa-surge')} style={atraso(t)} />)
      if (numero(mt.valor) >= 0.6) finos.push(arco('ang-tronco', q, topo, o, Math.min(30 * s, comp * 0.45), cor, t + 0.3))
      etiquetas.push({ ax: (o.x + q.x) / 2, ay: (o.y + q.y) / 2, titulo: 'Tronco', valor: mt.valor, sub: mt.detalhe, cor, t: t + 0.6 })
    }
  }

  // ---------- etiquetas nas bordas, sem sobreposição
  const fs = 9.6 * s, fs2 = 8 * s, mg = 10 * s, altE = fs * 1.25 + fs2 * 1.35 + 6 * s
  const caixas = []
  if (mostrarRotulos && camadas.medidas && tam) {
    const lados = { esq: [], dir: [] }
    for (const e of etiquetas) {
      const largura = Math.max(e.titulo.length * fs * 0.8 + (e.valor.length + 1) * fs * 0.66, (e.sub || '').length * fs2 * 0.6) + 20 * s
      const dir = W - Math.max(e.ax, e.ax2 ?? e.ax) > Math.min(e.ax, e.ax2 ?? e.ax)
      lados[dir ? 'dir' : 'esq'].push({ ...e, largura, lado: dir ? 'dir' : 'esq', ancX: dir ? Math.max(e.ax, e.ax2 ?? e.ax) : Math.min(e.ax, e.ax2 ?? e.ax) })
    }
    for (const lista of Object.values(lados)) {
      lista.sort((a, b) => a.ay - b.ay)
      let y = 30 * s
      for (const e of lista) {
        e.y = Math.max(e.ay - altE / 2, y)
        y = e.y + altE + 5 * s
      }
      const sobra = lista.length ? lista[lista.length - 1].y + altE - (H - 34 * s) : 0
      if (sobra > 0) for (const e of lista) e.y -= sobra
      caixas.push(...lista)
    }
  }

  const hud = mostrarRotulos && !estatico && medivel
  const linhasGrade = []
  if (camadas.grade && tam) {
    const passo = W / 20
    for (let i = 0; i * passo <= W + 1; i++) linhasGrade.push(<line key={`v${i}`} x1={i * passo} y1="0" x2={i * passo} y2={H} strokeWidth={(i % 2 ? 0.5 : 0.9) * s} opacity={i % 2 ? 0.12 : 0.26} />)
    for (let i = 0; i * passo <= H + 1; i++) linhasGrade.push(<line key={`h${i}`} x1="0" y1={i * passo} x2={W} y2={i * passo} strokeWidth={(i % 2 ? 0.5 : 0.9) * s} opacity={i % 2 ? 0.12 : 0.26} />)
  }
  const cantos = [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]
  const clip = `corte-${uid}`

  return (
    <div className={className}>
      <div ref={caixa} className={`relative overflow-hidden ${estatico ? 'bg-white' : 'bg-[#061f22]'}`}>
        <img
          src={src}
          alt={nomeVista(marcacao)}
          onLoad={(e) => setTam({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="block w-full select-none"
          style={
            fase !== 'pronto'
              ? { filter: `saturate(.5) brightness(${fase === 'scan' ? 0.72 : 0.6})`, transition: 'filter .5s' }
              : estatico || !medivel
                ? undefined
                : { filter: 'saturate(.88) contrast(1.06) brightness(.94)', transition: 'filter .6s' }
          }
          draggable={false}
        />
        {fase !== 'pronto' && <Varredura ativa={fase === 'scan'} pontos={Object.keys(P).length} />}
        {tam && fase === 'pronto' && (
          <svg
            ref={svg}
            viewBox={`0 0 ${W} ${H}`}
            className="absolute inset-0 h-full w-full"
            style={{ touchAction: aoMudar ? 'none' : 'auto' }}
            onPointerMove={mover}
            onPointerUp={() => (arrastando.current = null)}
            onPointerLeave={() => (arrastando.current = null)}
            fontFamily="Montserrat, sans-serif"
          >
            <defs>
              <filter id={`brilho-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation={2.4 * s} result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
              <radialGradient id={`vinheta-${uid}`} cx="50%" cy="45%" r="75%">
                <stop offset="55%" stopColor="#041e21" stopOpacity="0" />
                <stop offset="100%" stopColor="#041e21" stopOpacity="0.6" />
              </radialGradient>
              <linearGradient id={`varredura-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CIANO} stopOpacity="0" />
                <stop offset="100%" stopColor={CIANO} stopOpacity="0.35" />
              </linearGradient>
              <linearGradient id={`topo-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#041e21" stopOpacity="0.78" />
                <stop offset="100%" stopColor="#041e21" stopOpacity="0" />
              </linearGradient>
              <clipPath id={clip}><rect x="0" y="0" width={(W * corte) / 100} height={H} /></clipPath>
            </defs>

            <g clipPath={controles ? `url(#${clip})` : undefined}>
              {!estatico && medivel && (
                <>
                  <rect width={W} height={H} fill="#0A4247" opacity="0.16" pointerEvents="none" />
                  <rect width={W} height={H} fill={`url(#vinheta-${uid})`} pointerEvents="none" />
                </>
              )}

              {/* Grade fina com réguas (simetrógrafo) */}
              {camadas.grade && medivel && (
                <g stroke={estatico ? '#fff' : CIANO} pointerEvents="none" className={cls('pa-surge')} style={atraso(0.1)}>
                  {linhasGrade}
                  {hud &&
                    Array.from({ length: 41 }, (_, i) => (
                      <g key={`r${i}`} opacity="0.8">
                        <line x1={(i * W) / 40} y1="0" x2={(i * W) / 40} y2={(i % 4 ? 4 : 9) * s} strokeWidth={0.8 * s} />
                        <line x1="0" y1={(i * W) / 40} x2={(i % 4 ? 4 : 9) * s} y2={(i * W) / 40} strokeWidth={0.8 * s} />
                      </g>
                    ))}
                </g>
              )}

              {hud &&
                cantos.map(([x, y, sx, sy], i) => (
                  <path key={`c${i}`} d={`M${x + sx * mg},${y + sy * (mg + 22 * s)} L${x + sx * mg},${y + sy * mg} L${x + sx * (mg + 22 * s)},${y + sy * mg}`} fill="none" stroke={CIANO} strokeWidth={2 * s} className={cls('pa-surge')} style={atraso(0.15)} />
                ))}

              {/* Linha de prumo (ou referência quando a foto cortou os pés) */}
              {camadas.prumo && prumoX != null && (
                <g className={cls('pa-surge')} style={atraso(0.35)} pointerEvents="none">
                  <line x1={prumoX} y1="0" x2={prumoX} y2={H} stroke={AMARELO} strokeWidth={2 * s} strokeDasharray={`${8 * s} ${5 * s}`} filter={estatico ? undefined : filtro} />
                  {ref.base != null && <path d={`M${prumoX - 7 * s},${ref.base} L${prumoX + 7 * s},${ref.base} L${prumoX},${ref.base + 9 * s} Z`} fill={AMARELO} />}
                </g>
              )}

              <g pointerEvents="none">{finos}</g>
              <g pointerEvents="none" filter={estatico ? undefined : filtro}>{linhas}</g>

              {/* Etiquetas com linha de chamada (linhas primeiro, caixas por cima) */}
              {caixas.map((e) => {
                const bx = e.lado === 'dir' ? W - mg - e.largura : mg
                const cx = e.lado === 'dir' ? bx : bx + e.largura
                const cy = e.y + altE / 2
                const cotovelo = e.lado === 'dir' ? cx - 10 * s : cx + 10 * s
                return (
                  <g key={`ch-${e.titulo}`} className={cls('pa-surge')} style={atraso(e.t)} pointerEvents="none">
                    <path d={`M${e.ancX},${e.ay} L${cotovelo},${cy} L${cx},${cy}`} fill="none" stroke={e.cor} strokeWidth={1.1 * s} opacity="0.9" />
                    <circle cx={e.ancX} cy={e.ay} r={2 * s} fill={e.cor} />
                  </g>
                )
              })}
              {caixas.map((e) => {
                const bx = e.lado === 'dir' ? W - mg - e.largura : mg
                const by = e.y
                return (
                  <g key={`e-${e.titulo}`} className={cls('pa-surge')} style={atraso(e.t)} pointerEvents="none">
                    <rect x={bx} y={by} width={e.largura} height={altE} rx={3 * s} fill={PAINEL} stroke={e.cor} strokeOpacity="0.55" strokeWidth={0.9 * s} />
                    <rect x={bx} y={by} width={3 * s} height={altE} rx={1.5 * s} fill={e.cor} />
                    <text x={bx + 9 * s} y={by + 3 * s + fs} fontSize={fs} fontWeight="800" fill="#fff" letterSpacing={0.3 * s}>
                      {e.titulo.toUpperCase()} <tspan fill={e.cor}>{e.valor}</tspan>
                    </text>
                    {e.sub && <text x={bx + 9 * s} y={by + 3 * s + fs * 1.25 + fs2} fontSize={fs2} fontWeight="600" fill="#cfe9e6">{e.sub}</text>}
                  </g>
                )
              })}

              {/* Cabeçalho do painel */}
              {hud && (
                <g className={cls('pa-surge')} style={atraso(0.2)} pointerEvents="none">
                  <rect x="0" y="0" width={W} height={mg + 32 * s} fill={`url(#topo-${uid})`} />
                  <text x={mg + 6 * s} y={mg + 18 * s} fontSize={8.4 * s} fontWeight="800" fill={CIANO} letterSpacing={1.2 * s}>
                    ANÁLISE POSTURAL · {nomeVista(marcacao).toUpperCase()}
                  </text>
                  <text x={W - mg - 6 * s} y={mg + 18 * s} fontSize={8.4 * s} fontWeight="800" fill={CIANO} letterSpacing={1.2 * s} textAnchor="end">
                    {Object.keys(P).length} PONTOS
                  </text>
                  {camadas.prumo && ref && (
                    <text x={prumoX + 5 * s} y={H - mg - 8 * s} fontSize={7.6 * s} fontWeight="800" fill={AMARELO} letterSpacing={0.8 * s}>
                      {ref.nome.toUpperCase()}
                    </text>
                  )}
                </g>
              )}

              {/* Varredura de leitura (só ao abrir) */}
              {hud && animar && (
                <g pointerEvents="none">
                  <rect x="0" y={-H * 0.14} width={W} height={H * 0.14} fill={`url(#varredura-${uid})`}>
                    <animate attributeName="y" from={-H * 0.14} to={H} dur="1.5s" fill="freeze" />
                    <animate attributeName="opacity" values="1;1;0" keyTimes="0;0.85;1" dur="1.5s" fill="freeze" />
                  </rect>
                  <line x1="0" x2={W} y1="0" y2="0" stroke={CIANO} strokeWidth={1.4 * s}>
                    <animate attributeName="y1" from="0" to={H + H * 0.14} dur="1.5s" fill="freeze" />
                    <animate attributeName="y2" from="0" to={H + H * 0.14} dur="1.5s" fill="freeze" />
                    <animate attributeName="opacity" values="1;1;0" keyTimes="0;0.85;1" dur="1.5s" fill="freeze" />
                  </line>
                </g>
              )}
            </g>

            {/* Pontos anatômicos (a ponta do nariz só orienta o lado do rosto: ponto menor, vazado) */}
            {Object.keys(P).map((id, i) => {
              const p = pt(id)
              if (id === 'nariz') return <circle key={id} cx={p.x} cy={p.y} r={2.6 * s} fill="none" stroke={AMARELO} strokeWidth={1.4 * s} pointerEvents="none" />
              return (
                <g key={id}>
                  {animar && mostrarRotulos && <circle cx={p.x} cy={p.y} r={5 * s} fill="none" stroke={AMARELO} strokeWidth={1.2 * s} className="pa-pulso" style={{ '--d': `${1.2 + i * 0.17}s` }} pointerEvents="none" />}
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={(aoMudar ? 6 : 4.2) * s}
                    fill={AMARELO}
                    stroke={ESCURO}
                    strokeWidth={1.6 * s}
                    className={cls('pa-pop')}
                    style={{ cursor: aoMudar ? 'grab' : 'default', ...(atraso(0.3 + i * 0.05) || {}) }}
                    onPointerDown={(e) => {
                      if (!aoMudar) return
                      e.preventDefault()
                      e.currentTarget.ownerSVGElement?.setPointerCapture?.(e.pointerId)
                      arrastando.current = id
                    }}
                  >
                    <title>{NOME_PONTO[id]}</title>
                  </circle>
                </g>
              )
            })}

            {controles && corte < 100 && (
              <g pointerEvents="none">
                <line x1={(W * corte) / 100} x2={(W * corte) / 100} y1="0" y2={H} stroke={CIANO} strokeWidth={2 * s} />
                <circle cx={(W * corte) / 100} cy={H / 2} r={9 * s} fill={PAINEL} stroke={CIANO} strokeWidth={2 * s} />
                {[-1, 1].map((k) => {
                  const x = (W * corte) / 100 + k * 3 * s
                  return <path key={k} d={`M${x},${H / 2 - 3.5 * s} L${x + k * 3 * s},${H / 2} L${x},${H / 2 + 3.5 * s}`} fill="none" stroke={CIANO} strokeWidth={1.6 * s} strokeLinecap="round" strokeLinejoin="round" />
                })}
              </g>
            )}
          </svg>
        )}
        {['adams', 'inadequada', 'agachamento', 'elevacao'].includes(tipo) && (
          <span className={`absolute left-2 top-2 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${tipo === 'inadequada' ? 'bg-black/60 text-white' : 'bg-destaque text-petroleo-escuro'}`}>
            {{ adams: 'Teste de Adams', inadequada: 'Sem medição', agachamento: 'Teste de agachamento', elevacao: 'Teste dos braços' }[tipo]}
          </span>
        )}
      </div>

      {controles && medivel && tam && (
        <div className="nao-imprimir mt-2 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {[['grade', 'Grade'], ['prumo', 'Prumo e eixo'], ['medidas', 'Medidas'], ['ideal', 'Posição ideal']].map(([k, nome]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCamadas({ ...camadas, [k]: !camadas[k] })}
                aria-pressed={camadas[k]}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${camadas[k] ? 'border-[#7FE7DC] bg-[#7FE7DC]/15 text-[#7FE7DC]' : 'border-white/20 text-white/45'}`}
              >
                {nome}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-[11px] font-bold text-white/70">
            <span className="shrink-0">Comparar</span>
            <input type="range" min="0" max="100" value={corte} onChange={(e) => setCorte(Number(e.target.value))} className="w-full accent-[#7FE7DC]" aria-label="Comparar foto com e sem o traçado" />
          </label>
        </div>
      )}
    </div>
  )
}

// Linha de luz que percorre a foto antes do traçado aparecer (link do paciente).
function Varredura({ ativa, pontos }) {
  const [pct, setPct] = useState(0)
  useEffect(() => {
    if (!ativa) return
    let r
    const t0 = performance.now()
    const passo = (t) => {
      const p = Math.min(100, Math.round(((t - t0) / 1700) * 100))
      setPct(p)
      if (p < 100) r = requestAnimationFrame(passo)
    }
    r = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(r)
  }, [ativa])
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(rgba(127,231,220,.35) 1px, transparent 1px), linear-gradient(90deg, rgba(127,231,220,.35) 1px, transparent 1px)', backgroundSize: '10% 7.5%' }} />
      {ativa && (
        <div className="pa-varrer absolute inset-x-0 h-[32%]" style={{ background: 'linear-gradient(180deg, rgba(127,231,220,0) 0%, rgba(127,231,220,.16) 70%, rgba(127,231,220,.5) 100%)' }}>
          <div className="absolute inset-x-0 bottom-0 h-[2px] bg-[#C9FFF8]" style={{ boxShadow: '0 0 14px 3px #7FE7DC, 0 0 34px 8px rgba(127,231,220,.55)' }} />
        </div>
      )}
      {[['left-2 top-2', 'border-l-2 border-t-2'], ['right-2 top-2', 'border-r-2 border-t-2'], ['left-2 bottom-2', 'border-l-2 border-b-2'], ['right-2 bottom-2', 'border-r-2 border-b-2']].map(([pos, b]) => (
        <span key={pos} className={`absolute h-5 w-5 border-[#7FE7DC] ${pos} ${b}`} />
      ))}
      <div className="absolute inset-x-0 bottom-3 flex justify-center">
        <span className="flex items-center gap-1.5 rounded-full bg-[#041e21]/80 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#7FE7DC] backdrop-blur">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#7FE7DC]" />
          {ativa ? (pct < 100 ? `Analisando ${pct}%` : `${pontos} pontos`) : 'Postura'}
        </span>
      </div>
    </div>
  )
}

// Lista das medidas de uma foto, com a cor da diferença.
export function ListaMedidas({ marcacao, escuro = false }) {
  const meds = medidas(marcacao)
  const fraco = escuro ? 'text-white/60' : 'text-cinza-600'
  const forte = escuro ? 'text-white' : 'text-petroleo-escuro'
  if (marcacao?.tipo === 'inadequada') return <p className={`text-xs leading-snug ${fraco}`}>Não foi possível medir nesta foto.</p>
  if (marcacao?.tipo === 'adams') {
    const a = marcacao.achados[0]
    return <p className={`line-clamp-4 text-xs leading-snug ${fraco}`}>{a ? a.achado : 'Flexão anterior do tronco para observar a simetria das costas.'}</p>
  }
  if (!meds.length) return <p className={`text-xs ${fraco}`}>Sem pontos suficientes para medir.</p>
  return (
    <ul className="space-y-1 text-xs leading-snug">
      {meds.map((m) => (
        <li key={m.chave} className="flex items-start gap-1.5">
          <span className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: corMedida(m) }} />
          <span>
            <span className={fraco}>{m.rotulo}: </span>
            <span className={`font-bold ${forte}`}>{m.valor}</span>
            {m.detalhe && <span className={fraco}> · {m.detalhe}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}
