// Relatório postural completo: cabeçalho com os números, alinhamento ampliado (frente e perfil),
// indicadores com faixas de cor, comparação com a avaliação anterior e achados detalhados por região.
import { REGIOES_POSTURA } from '../../lib/assistente.js'
import { linhaReferencia, medidas, nomeVista } from '../../lib/postura.js'
import { corMedida, CORES_DIFERENCA } from './FotoAnotada.jsx'
import { MiniCorpo } from './MapaAchados.jsx'
import Icone from '../ui/Icone.jsx'
import { urlFoto } from '../../lib/api.js'
import { cuidadoso, explicacaoRegiao, idExercicio, normalizarNome, simplificar, tituloSimples } from '../../lib/linguagem.js'
import { ehVideoGuiado } from '../VideoGuiado.jsx'

const CIANO = '#7FE7DC'
const AMARELO = '#FFCD53'
const COR_INT = { Leve: '#FFCD53', Moderada: '#FF9F43', Acentuada: '#FF5A5F' }
const NIVEL = { Leve: 1, Moderada: 2, Acentuada: 3 }
const num = (v) => Math.abs(parseFloat(String(v ?? '').replace(',', '.')))
const fmt = (n, casas = 1) => n.toFixed(casas).replace('.', ',')
const AMPLIA = 4
const COR_PRIORIDADE = { Alta: '#C8373C', Média: '#C2571A', Baixa: '#5C6668' }
const FUNDO_PRIORIDADE = { Alta: '#FDECEC', Média: '#FFF1E5', Baixa: '#F6F7F7' }

// ---------------------------------------------------------------- cabeçalho

export function CabecalhoRelatorio({ postura, marcacoes = [], fotos = [], data, paciente = false }) {
  const medidas_ = marcacoes.reduce((n, m) => n + (m ? medidas(m).length : 0), 0)
  const pontos = marcacoes.reduce((n, m) => n + Object.keys(m?.pontos || {}).length, 0)
  const achados = postura?.achados || []
  const por = Object.fromEntries(Object.keys(COR_INT).map((k) => [k, achados.filter((a) => a.intensidade === k).length]))
  const itens = [
    ['Fotos', fotos.length],
    ['Pontos', pontos],
    ['Medidas', medidas_],
    ['Achados', achados.length]
  ]
  return (
    <div className="quebra-evitar relative overflow-hidden rounded-3xl bg-[#04191b] p-4 text-white shadow-xl">
      {/* grade de fundo */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.18]" aria-hidden="true">
        <defs>
          <pattern id="rp-grade" width="22" height="22" patternUnits="userSpaceOnUse">
            <path d="M22 0H0V22" fill="none" stroke={CIANO} strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#rp-grade)" />
      </svg>
      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#006B68] opacity-60 blur-3xl" />
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#7FE7DC]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#7FE7DC] opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#7FE7DC]" />
            </span>
            Relatório postural
          </span>
          {data && <span className="text-[11px] font-bold text-white/50">{data}</span>}
        </div>
        <p className="mt-2 text-[22px] font-extrabold leading-tight">{paciente ? 'Sua postura, medida ponto a ponto' : 'Avaliação biomecânica por fotos'}</p>
        <div className="mt-4 grid grid-cols-4 gap-1.5">
          {itens.map(([rotulo, valor]) => (
            <div key={rotulo} className="rounded-2xl border border-white/10 bg-white/[0.04] px-1.5 py-2.5 text-center">
              <div className="text-[22px] font-extrabold leading-none text-white tabular-nums">{valor}</div>
              <div className="mt-1 text-[9.5px] font-bold uppercase leading-tight tracking-wide text-white/50">{rotulo}</div>
            </div>
          ))}
        </div>
        {achados.length > 0 && (
          <div className="mt-3">
            <div className="flex h-2 overflow-hidden rounded-full bg-white/10">
              {Object.entries(por).map(([k, n]) => n > 0 && <div key={k} style={{ width: `${(n / achados.length) * 100}%`, background: COR_INT[k] }} />)}
            </div>
            <div className="mt-1.5 flex gap-3 text-[10.5px] font-bold text-white/60">
              {Object.entries(por).map(([k, n]) => (
                <span key={k} className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: COR_INT[k] }} />{k} {n}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- alinhamento ampliado

// Pontos da foto em unidades da altura do corpo, com x relativo à linha de referência.
function pontosNormalizados(m) {
  const prop = m?.proporcao || 0.75
  const P = m?.pontos || {}
  const ref = linhaReferencia(m, { largura: prop, altura: 1 })
  if (!ref) return null
  const topo = P.topo_cabeca ? P.topo_cabeca.y / 1000 : null
  const base = ref.base ?? null
  if (topo == null || base == null || base - topo < 0.2) return null
  const h = base - topo
  const out = {}
  for (const [id, p] of Object.entries(P)) out[id] = { x: ((p.x / 1000) * prop - ref.x) / h, y: (p.y / 1000 - topo) / h }
  return out
}

function PainelEsquema({ titulo, sub, children }) {
  return (
    <div className="min-w-0 rounded-2xl border border-white/10 bg-[#06272a] p-2">
      <div className="px-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#7FE7DC]">{titulo}</div>
      <svg viewBox="0 0 200 300" className="mt-1 w-full" role="img" aria-label={`${titulo}: ${sub}`}>
        <defs>
          <filter id="esq-brilho" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {/* grade */}
        <g stroke={CIANO} strokeWidth="0.4" opacity="0.14">
          {Array.from({ length: 11 }, (_, i) => <line key={`v${i}`} x1={i * 20} x2={i * 20} y1="0" y2="300" />)}
          {Array.from({ length: 16 }, (_, i) => <line key={`h${i}`} y1={i * 20} y2={i * 20} x1="0" x2="200" />)}
        </g>
        <line x1="100" x2="100" y1="8" y2="292" stroke={AMARELO} strokeWidth="1.2" strokeDasharray="5 3.5" opacity="0.9" />
        {children}
      </svg>
      <div className="px-1 text-[10px] font-semibold leading-tight text-white/45">{sub}</div>
    </div>
  )
}

const E = 255 // escala: altura do corpo em unidades do desenho
const Y0 = 22
const tx = (x) => 100 + x * E
const ty = (y) => Y0 + y * E

function EsquemaFrontal({ m }) {
  const p = pontosNormalizados(m)
  if (!p) return null
  const meds = medidas(m)
  const cor = (chave) => corMedida(meds.find((x) => x.chave === chave))
  // pares ampliados: o ponto médio afasta da linha 4× e o desnível cresce 4×
  const par = (a, b) => {
    if (!p[a] || !p[b]) return null
    const mx = (p[a].x + p[b].x) / 2, my = (p[a].y + p[b].y) / 2
    const dx = (p[b].x - p[a].x) / 2, dy = (p[b].y - p[a].y) / 2
    // ampliado, mas sem passar de 20° (diferenças grandes já aparecem bem sem exagero)
    const lim = Math.abs(dx) * Math.tan((20 * Math.PI) / 180)
    const dyA = Math.max(-lim, Math.min(lim, dy * AMPLIA))
    return { a: { x: mx * AMPLIA - dx, y: my - dyA }, b: { x: mx * AMPLIA + dx, y: my + dyA }, ideal: { a: { x: -Math.abs(dx), y: my }, b: { x: Math.abs(dx), y: my } }, meio: { x: mx * AMPLIA, y: my } }
  }
  const om = par('ombro_d', 'ombro_e'), qu = par('quadril_d', 'quadril_e'), jo = par('joelho_d', 'joelho_e'), to = par('tornozelo_d', 'tornozelo_e')
  const cab = p.cabeca && { x: p.cabeca.x * AMPLIA, y: p.cabeca.y }
  const L = (a, b, c, w = 2.4, extra = {}) => a && b && <line x1={tx(a.x)} y1={ty(a.y)} x2={tx(b.x)} y2={ty(b.y)} stroke={c} strokeWidth={w} strokeLinecap="round" {...extra} />
  const fantasma = [om, qu, jo, to].filter(Boolean)
  const esq = (q) => (q.a.x < q.b.x ? q.a : q.b), dir = (q) => (q.a.x < q.b.x ? q.b : q.a)
  return (
    <PainelEsquema titulo="Frente" sub={`${nomeVista(m) === 'Foto' ? 'Vista frontal' : nomeVista(m)} · ampliado ${AMPLIA}×`}>
      {/* ideal */}
      <g stroke="#fff" strokeWidth="1" strokeDasharray="2.5 2.5" opacity="0.45" fill="none">
        {fantasma.map((q, i) => <line key={i} x1={tx(q.ideal.a.x)} x2={tx(q.ideal.b.x)} y1={ty(q.ideal.a.y)} y2={ty(q.ideal.b.y)} />)}
        {cab && <circle cx={tx(0)} cy={ty(cab.y)} r="13" />}
      </g>
      {/* corpo ampliado */}
      <g filter="url(#esq-brilho)">
        {om && qu && L(esq(om), esq(qu), CIANO, 1.6, { opacity: 0.7 })}
        {om && qu && L(dir(om), dir(qu), CIANO, 1.6, { opacity: 0.7 })}
        {qu && jo && L(esq(qu), esq(jo), CIANO, 1.6, { opacity: 0.7 })}
        {qu && jo && L(dir(qu), dir(jo), CIANO, 1.6, { opacity: 0.7 })}
        {jo && to && L(esq(jo), esq(to), CIANO, 1.6, { opacity: 0.7 })}
        {jo && to && L(dir(jo), dir(to), CIANO, 1.6, { opacity: 0.7 })}
        {cab && om && L(cab, om.meio, CIANO, 1.6, { opacity: 0.7 })}
        {om && L(om.a, om.b, cor('ombro_d'), 3)}
        {qu && L(qu.a, qu.b, cor('quadril_d'), 3)}
        {jo && L(jo.a, jo.b, cor('joelho_d'), 3)}
        {to && L(to.a, to.b, CIANO, 2.2)}
        {cab && <circle cx={tx(cab.x)} cy={ty(cab.y)} r="13" fill="rgba(127,231,220,0.12)" stroke={cor('Cabeça')} strokeWidth="2.2" />}
      </g>
      {[om, qu, jo, to].filter(Boolean).flatMap((q, i) => [q.a, q.b].map((pt, k) => <circle key={`${i}-${k}`} cx={tx(pt.x)} cy={ty(pt.y)} r="3.2" fill={AMARELO} stroke="#04191b" strokeWidth="1.2" />))}
    </PainelEsquema>
  )
}

function EsquemaLateral({ m }) {
  const p = pontosNormalizados(m)
  if (!p) return null
  const meds = medidas(m)
  const frente = m.frente === 'esquerda' ? -1 : 1 // desenha sempre olhando para a direita
  const cadeia = ['orelha', 'ombro', 'quadril', 'joelho', 'tornozelo'].filter((id) => p[id]).map((id) => ({ id, x: p[id].x * frente * AMPLIA, y: p[id].y }))
  if (cadeia.length < 3) return null
  const cor = (id) => corMedida(meds.find((x) => x.chave === id))
  const orelha = cadeia.find((c) => c.id === 'orelha')
  return (
    <PainelEsquema titulo="Perfil" sub={`${nomeVista(m) === 'Foto' ? 'Vista lateral' : nomeVista(m)} · ampliado ${AMPLIA}×`}>
      <g fill="none" stroke="#fff" strokeDasharray="2.5 2.5" opacity="0.45">
        {orelha && <circle cx={tx(0)} cy={ty(orelha.y) - 8} r="11" />}
        {cadeia.map((c) => <circle key={c.id} cx={tx(0)} cy={ty(c.y)} r="4" />)}
      </g>
      <g filter="url(#esq-brilho)">
        <polyline points={cadeia.map((c) => `${tx(c.x)},${ty(c.y)}`).join(' ')} fill="none" stroke={CIANO} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {orelha && <circle cx={tx(orelha.x)} cy={ty(orelha.y) - 8} r="11" fill="rgba(127,231,220,0.12)" stroke={cor('orelha')} strokeWidth="2.2" />}
        {cadeia.filter((c) => c.id !== 'tornozelo').map((c) => {
          const dx = tx(c.x) - tx(0)
          if (Math.abs(dx) < 3) return null
          const s = Math.sign(dx)
          return (
            <g key={c.id} stroke={cor(c.id)} strokeWidth="1.8" fill="none" strokeLinecap="round">
              <line x1={tx(0)} y1={ty(c.y)} x2={tx(c.x) - s * 4} y2={ty(c.y)} />
              <path d={`M${tx(c.x) - s * 8},${ty(c.y) - 3.5} L${tx(c.x) - s * 4},${ty(c.y)} L${tx(c.x) - s * 8},${ty(c.y) + 3.5}`} />
            </g>
          )
        })}
      </g>
      {cadeia.map((c) => <circle key={c.id} cx={tx(c.x)} cy={ty(c.y)} r="3.4" fill={AMARELO} stroke="#04191b" strokeWidth="1.2" />)}
      <text x="192" y="296" textAnchor="end" fontSize="8" fontWeight="800" fill="rgba(255,255,255,0.45)">FRENTE →</text>
    </PainelEsquema>
  )
}

export function AlinhamentoAmpliado({ marcacoes = [], paciente = false }) {
  const fr = marcacoes.find((m) => m?.tipo === 'frontal' && pontosNormalizados(m))
  const la = marcacoes.find((m) => m?.tipo === 'lateral' && pontosNormalizados(m))
  if (!fr && !la) return null
  return (
    <div className="quebra-evitar rounded-3xl bg-[#04191b] p-3 text-white">
      <div className="flex items-baseline justify-between gap-2 px-1">
        <h3 className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#7FE7DC]">{paciente ? 'Seu alinhamento' : 'Alinhamento'}</h3>
        <span className="text-[10px] font-bold text-white/45">pontilhado = ideal</span>
      </div>
      <p className="mt-1 px-1 text-[11.5px] leading-snug text-white/60">
        As diferenças medidas nas fotos foram aumentadas {AMPLIA} vezes para ficarem fáceis de ver. As proporções reais estão nas medidas abaixo.
      </p>
      <div className={`mt-2 grid gap-2 ${fr && la ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {fr && <EsquemaFrontal m={fr} />}
        {la && <EsquemaLateral m={la} />}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- indicadores

const ESCALA = { grau: { max: 8, lim: [1, 2.5, 5] }, pct: { max: 6, lim: [1, 2.5, 4] }, angLat: { max: 28, lim: [4, 8, 14] } }
const escalaDe = (m) => (String(m.valor).endsWith('%') ? ESCALA.pct : String(m.chave).includes('-') ? ESCALA.angLat : ESCALA.grau)

function juntarMedidas(marcacoes) {
  const grupos = { frontal: new Map(), lateral: new Map() }
  for (const m of marcacoes) {
    if (!m || !grupos[m.tipo]) continue
    for (const x of medidas(m)) {
      const g = grupos[m.tipo]
      if (!g.has(x.chave)) g.set(x.chave, { ...x, valores: [] })
      g.get(x.chave).valores.push({ v: num(x.valor), detalhe: x.detalhe, unidade: String(x.valor).replace(/[\d.,\s]/g, '') })
    }
  }
  for (const g of Object.values(grupos)) for (const x of g.values()) {
    x.media = x.valores.reduce((s, v) => s + v.v, 0) / x.valores.length
    x.unidade = x.valores[0].unidade
  }
  return grupos
}

function Medidor({ item, anterior }) {
  const esc = escalaDe(item)
  const pos = (v) => `${Math.min(100, (v / esc.max) * 100)}%`
  const cor = corMedida({ ...item, valor: `${fmt(item.media)}${item.unidade}` })
  const zonas = [0, ...esc.lim, esc.max]
  const delta = anterior != null ? item.media - anterior : null
  return (
    <div className="py-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 text-[12.5px] font-bold leading-tight text-white">{item.rotulo}</span>
        <span className="shrink-0 text-[15px] font-extrabold tabular-nums" style={{ color: cor }}>{fmt(item.media)}{item.unidade}</span>
      </div>
      <div className="relative mt-1.5 h-2.5">
        <div className="absolute inset-0 flex overflow-hidden rounded-full">
          {zonas.slice(0, -1).map((z, i) => (
            <div key={i} style={{ width: `${((zonas[i + 1] - z) / esc.max) * 100}%`, background: CORES_DIFERENCA[i], opacity: 0.32 }} />
          ))}
        </div>
        {item.valores.length > 1 && item.valores.map((v, i) => <span key={i} className="absolute top-1/2 h-2 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded bg-white/60" style={{ left: pos(v.v) }} />)}
        {anterior != null && <span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-white/70" style={{ left: pos(anterior) }} title="Avaliação anterior" />}
        <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#04191b]" style={{ left: pos(item.media), background: cor, boxShadow: `0 0 12px ${cor}` }} />
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-2 text-[10.5px] leading-tight">
        <span className="text-white/55">{item.valores[0].detalhe}{item.valores.length > 1 ? ` · média de ${item.valores.length} fotos` : ''}</span>
        {delta != null && Math.abs(delta) >= 0.05 && (
          <span className={`shrink-0 font-extrabold ${delta < 0 ? 'text-[#3DDC97]' : 'text-[#FF9F43]'}`}>
            {delta < 0 ? '▼' : '▲'} {fmt(Math.abs(delta))}{item.unidade} {delta < 0 ? 'menor' : 'maior'}
          </span>
        )}
      </div>
    </div>
  )
}

export function Indicadores({ marcacoes = [], anterior = null }) {
  const atual = juntarMedidas(marcacoes)
  const antes = anterior ? juntarMedidas(anterior.marcacoes || []) : null
  const blocos = [['frontal', 'Vista de frente ou de costas'], ['lateral', 'Vista de perfil']].filter(([k]) => atual[k].size)
  if (!blocos.length) return null
  return (
    <div className="quebra-evitar rounded-3xl bg-[#04191b] p-4 text-white">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#7FE7DC]">Indicadores</h3>
        <span className="flex items-center gap-1 text-[10px] font-bold text-white/45">
          {CORES_DIFERENCA.map((c) => <span key={c} className="h-1.5 w-3 rounded-full" style={{ background: c }} />)} menor → maior
        </span>
      </div>
      {anterior && (
        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-white/60">
          <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-dashed border-white/70" /> avaliação anterior ({anterior.data})
        </p>
      )}
      {blocos.map(([k, titulo]) => (
        <div key={k} className="mt-3">
          <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/40">{titulo}</div>
          <div className="divide-y divide-white/[0.07]">
            {[...atual[k].values()].map((it) => <Medidor key={it.chave} item={it} anterior={antes?.[k].get(it.chave)?.media ?? null} />)}
          </div>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- achados detalhados

const MEDIDAS_DA_REGIAO = {
  'Cabeça e pescoço': ['Cabeça', 'orelha', 'orelha-ombro'],
  'Ombros e escápulas': ['ombro_d', 'ombro'],
  'Coluna torácica': ['ombro-quadril'],
  'Coluna lombar': ['quadril'],
  Pelve: ['quadril_d'],
  Quadril: ['quadril'],
  Joelhos: ['joelho_d', 'joelho'],
  'Pés e tornozelos': [],
  'Tronco (alinhamento geral)': ['Tronco', 'ombro-quadril']
}

// Capa pequena do exercício (foto/animação 3D ou quadro do vídeo do Dr. Pablo).
function capaExercicio(e) {
  if (e?.video_path && ehVideoGuiado(e.video_path)) return `/${e.video_path.replace(/\.mp4$/, '.webp')}`
  if (e?.fotos?.length) return urlFoto(e.fotos[0])
  return null
}

// Cartãozinho do exercício dentro do achado: toca e vai direto para ele na lista de exercícios.
function MiniExercicio({ nome, ex }) {
  const capa = capaExercicio(ex)
  const ir = () => {
    const el = document.getElementById(idExercicio(ex.nome))
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })
    el.classList.add('ex-destaque')
    setTimeout(() => el.classList.remove('ex-destaque'), 2200)
  }
  return (
    <button type="button" onClick={ir} className="flex w-full items-center gap-3 rounded-2xl border border-petroleo/15 bg-petroleo-claro/60 p-2 text-left transition active:scale-[0.99]">
      <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white">
        {capa ? <img src={capa} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="flex h-full w-full items-center justify-center text-petroleo"><Icone nome="haltere" tamanho={22} /></span>}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-bold leading-tight text-petroleo-escuro">{ex.nome || nome}</span>
        {(ex.series || ex.reps) && <span className="mt-0.5 block text-[12px] font-semibold text-cinza-600">{ex.series}× {ex.reps}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-petroleo px-2.5 py-1 text-[11px] font-bold text-white">
        Ver <Icone nome="seta" tamanho={12} espessura={2.6} />
      </span>
    </button>
  )
}

function acharExercicio(nome, exercicios) {
  const n = normalizarNome(nome)
  if (!n) return null
  return exercicios.find((e) => normalizarNome(e.nome) === n) || exercicios.find((e) => { const m = normalizarNome(e.nome); return m && (m.includes(n) || n.includes(m)) })
}

// Achado na versão do paciente: título curto em palavras simples, o que isso quer dizer,
// os exercícios que cuidam disso (com capa) e o texto técnico guardado em "Detalhes técnicos".
function AchadoPaciente({ a, cor, meds, exercicios }) {
  const titulo = a.titulo_paciente || tituloSimples(a.achado)
  const explicacao = cuidadoso(a.explicacao_paciente || explicacaoRegiao(a.regiao))
  const lado = (a.lado === 'Direito' || a.lado === 'Esquerdo') && !/direit|esquerd/i.test(titulo) ? `lado ${a.lado.toLowerCase()}` : null
  const exs = (a.exercicios || []).map((nome) => ({ nome, ex: acharExercicio(nome, exercicios) }))
  return (
    <div className="flex gap-3 p-3.5 pl-4">
      <div className="w-12 shrink-0 self-start rounded-2xl bg-[#04191b] p-1.5">
        <MiniCorpo regiao={a.regiao} lado={a.lado} cor={cor} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-petroleo/70">{a.regiao.replace(' (alinhamento geral)', '')}</span>
          <span className="rounded-full px-2 py-0.5 text-[10.5px] font-extrabold" style={{ background: `${cor}26`, color: a.intensidade === 'Leve' ? '#9A7608' : cor === COR_INT.Acentuada ? '#C8373C' : '#C2571A' }}>
            {a.intensidade}
          </span>
          {a.prioridade === 'Alta' && (
            <span className="rounded-full bg-petroleo px-2 py-0.5 text-[10.5px] font-extrabold text-white">Foco principal</span>
          )}
        </div>
        <p className="mt-1 text-[17px] font-extrabold leading-snug text-tinta">
          {titulo}{lado && <span className="font-semibold text-cinza-600"> · {lado}</span>}
        </p>
        {explicacao && <p className="mt-1 text-[14px] leading-snug text-cinza-600">{explicacao}</p>}
        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
          <span className="rounded-full bg-petroleo-claro px-2 py-0.5 text-petroleo">Visto na foto</span>
          <span className="rounded-full bg-cinza-100 px-2 py-0.5 text-cinza-600">Relação com a dor: a confirmar na consulta</span>
        </p>
        {exs.length > 0 && (
          <div className="mt-3">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-petroleo">Seu exercício para isso</div>
            <div className="mt-1.5 space-y-1.5">
              {exs.map(({ nome, ex }) =>
                ex ? (
                  <MiniExercicio key={nome} nome={nome} ex={ex} />
                ) : (
                  <span key={nome} className="flex items-center gap-1.5 rounded-xl bg-petroleo-claro px-2.5 py-2 text-[12.5px] font-bold text-petroleo">
                    <Icone nome="haltere" tamanho={13} /> {nome}
                  </span>
                )
              )}
            </div>
          </div>
        )}
        <details className="group mt-2.5">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-[11.5px] font-bold text-cinza-400">
            <Icone nome="seta" tamanho={12} className="transition group-open:rotate-90" /> Detalhes técnicos
          </summary>
          <div className="mt-1.5 space-y-1.5 rounded-xl bg-cinza-50 p-2.5 text-[12px] leading-relaxed text-cinza-600">
            <p>{simplificar(a.achado)}</p>
            {a.mecanismo && <p><strong className="text-tinta">Hipótese (a confirmar):</strong> {a.mecanismo}</p>}
            {meds.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {meds.map((m) => (
                  <span key={m.chave} className="flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-tinta">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: corMedida(m) }} />
                    {m.rotulo.replace(/ × .*/, '')} <strong>{m.valor}</strong>
                  </span>
                ))}
              </div>
            )}
            {a.vista && <p className="text-[11px] text-cinza-400">Visto em: {a.vista}</p>}
          </div>
        </details>
      </div>
    </div>
  )
}

export function AchadosDetalhados({ achados = [], marcacoes = [], aoRemover, paciente = false, exercicios = [] }) {
  if (!achados.length) return null
  const todas = marcacoes.filter(Boolean).flatMap((m) => medidas(m))
  const ordem = (r) => { const i = REGIOES_POSTURA.indexOf(r); return i < 0 ? 99 : i }
  const lista = achados.map((a, i) => ({ a, i })).sort((x, y) => ordem(x.a.regiao) - ordem(y.a.regiao) || NIVEL[y.a.intensidade] - NIVEL[x.a.intensidade])
  return (
    <ul className="space-y-2.5">
      {lista.map(({ a, i }) => {
        const cor = COR_INT[a.intensidade] || COR_INT.Leve
        const vistas = new Set()
        const meds = todas.filter((m) => (MEDIDAS_DA_REGIAO[a.regiao] || []).includes(m.chave) && !vistas.has(m.chave) && vistas.add(m.chave))
        return (
          <li key={i} className="quebra-evitar relative overflow-hidden rounded-3xl border border-cinza-100 bg-white">
            <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: cor }} />
            {paciente ? <AchadoPaciente a={a} cor={cor} meds={meds} exercicios={exercicios} /> : (
            <div className="flex gap-3 p-3 pl-4">
              <div className="w-14 shrink-0 self-start rounded-2xl bg-[#04191b] p-1.5">
                <MiniCorpo regiao={a.regiao} lado={a.lado} cor={cor} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-petroleo/70">
                      {a.regiao}{a.lado && <span className="font-semibold normal-case tracking-normal text-cinza-600"> · {a.lado}</span>}
                    </div>
                    <p className="mt-0.5 text-[15px] font-bold leading-snug text-tinta">{a.achado}</p>
                  </div>
                  {aoRemover && (
                    <button type="button" onClick={() => aoRemover(i)} aria-label="Remover achado" className="nao-imprimir -mr-1 -mt-1 shrink-0 rounded p-1 text-cinza-400 hover:bg-cinza-100">
                      <Icone nome="x" tamanho={14} />
                    </button>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <div className="flex gap-0.5" aria-label={`Intensidade ${a.intensidade}`}>
                    {[1, 2, 3].map((n) => <span key={n} className="h-1.5 w-5 rounded-full" style={{ background: n <= (NIVEL[a.intensidade] || 1) ? cor : '#ECEEEE' }} />)}
                  </div>
                  <span className="text-[11px] font-extrabold" style={{ color: a.intensidade === 'Leve' ? '#B98E0B' : cor }}>{a.intensidade}</span>
                  {a.prioridade && (
                    <span className="whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-extrabold" style={{ background: FUNDO_PRIORIDADE[a.prioridade], color: COR_PRIORIDADE[a.prioridade] }}>
                      Prioridade {a.prioridade.toLowerCase()}
                    </span>
                  )}
                  {a.vista && <span className="truncate text-[11px] text-cinza-400">· {a.vista}</span>}
                </div>
                {meds.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {meds.map((m) => (
                      <span key={m.chave} className="flex items-center gap-1 rounded-full bg-cinza-50 px-2 py-0.5 text-[11px] font-semibold text-tinta">
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: corMedida(m) }} />
                        {m.rotulo.replace(/ × .*/, '')} <strong>{m.valor}</strong>
                      </span>
                    ))}
                  </div>
                )}
                {(a.mecanismo || a.teste) && (
                  <div className="mt-2 space-y-1.5 rounded-2xl bg-cinza-50 p-2.5 text-xs leading-relaxed">
                    {a.mecanismo && (
                      <p><span className="font-extrabold text-petroleo-escuro">Provável mecanismo: </span><span className="text-tinta">{a.mecanismo}</span></p>
                    )}
                    {a.teste && (
                      <p><span className="font-extrabold text-petroleo-escuro">Para confirmar no consultório: </span><span className="text-tinta">{a.teste}</span></p>
                    )}
                  </div>
                )}
                {a.relevancia && (
                  <p className="mt-2 text-xs leading-relaxed text-cinza-600">
                    {a.mecanismo && <span className="font-bold text-cinza-600">Relação com a queixa: </span>}
                    {a.relevancia}
                  </p>
                )}
                {a.exercicios?.length > 0 && (
                  <div className="mt-2 border-t border-cinza-100 pt-2">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-cinza-400">Trabalhado com</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {a.exercicios.map((e) => (
                        <span key={e} className="flex items-center gap-1 rounded-full bg-petroleo-claro px-2 py-0.5 text-[11px] font-bold text-petroleo">
                          <Icone nome="haltere" tamanho={11} /> {e}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

// ---------------------------------------------------------------- raciocínio clínico (análise completa)

// O que está bem alinhado: o paciente se vê por inteiro, não só pelos desvios.
export function PontosFortes({ itens = [], paciente = false }) {
  if (!itens.length) return null
  return (
    <div className="quebra-evitar rounded-3xl border border-ok/20 bg-[#EAF5EF] p-4">
      <div className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-ok">
        <Icone nome="check" tamanho={14} espessura={2.6} /> {paciente ? 'O que está bem' : 'Pontos fortes'}
      </div>
      <ul className="mt-2 space-y-1.5">
        {itens.map((t, i) => (
          <li key={i} className="flex gap-2 text-[13.5px] leading-snug text-tinta">
            <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-ok" />
            <span>{paciente ? simplificar(t) : t}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Como os achados se ligam (cadeias): o porquê do padrão, para o Dr. Pablo e para o paciente.
export function CadeiasPosturais({ cadeias = [], achados = [], paciente = false }) {
  if (!cadeias.length) return null
  const porId = Object.fromEntries(achados.map((a) => [a.id, a]))
  return (
    <div className="quebra-evitar rounded-3xl bg-petroleo-escuro p-4 text-white">
      <div className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-destaque">{paciente ? 'Como as partes podem se conectar' : 'Raciocínio clínico'}</div>
      <p className="mt-0.5 text-[11.5px] text-white/60">{paciente ? 'Hipóteses a partir das fotos, não certezas. O Dr. Pablo confirma no exame.' : 'Cadeias e padrões que ligam os achados (tendência observada, não diagnóstico).'}</p>
      <ol className="mt-3 space-y-3">
        {cadeias.map((c, i) => {
          const ligados = c.achados.map((id) => porId[id]).filter(Boolean)
          return (
            <li key={i} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-destaque text-[12px] font-extrabold text-petroleo-escuro">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] font-extrabold leading-snug">{c.titulo}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-white/80">{paciente ? cuidadoso(c.para_paciente || simplificar(c.explicacao)) : c.explicacao}</p>
                {ligados.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {ligados.map((a) => (
                      <span key={a.id} className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white/90">
                        {paciente ? a.titulo_paciente || tituloSimples(a.achado) : a.regiao.replace(' (alinhamento geral)', '')}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

// Plano em etapas (soltar, ativar, fortalecer...), com os exercícios de cada etapa.
export function PlanoTratamento({ plano = [], exercicios = [], paciente = false }) {
  if (!plano.length) return null
  return (
    <div className="quebra-evitar rounded-3xl border border-petroleo/15 bg-white p-4">
      <div className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-petroleo">{paciente ? 'Como vamos trabalhar' : 'Plano de tratamento'}</div>
      <p className="mt-0.5 text-[12px] text-cinza-600">{paciente ? 'Os exercícios seguem esta ordem, cada etapa preparando a próxima.' : 'Etapas na ordem em que o paciente faz.'}</p>
      <ol className="mt-3 space-y-0">
        {plano.map((e, i) => (
          <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
            {i < plano.length - 1 && <span className="absolute bottom-0 left-[13px] top-7 w-0.5 bg-petroleo/15" />}
            <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-petroleo text-[13px] font-extrabold text-white">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-extrabold leading-tight text-petroleo-escuro">{e.etapa}</p>
              {e.objetivo && <p className="mt-0.5 text-[13px] leading-snug text-cinza-600">{e.objetivo}</p>}
              <div className={paciente ? 'mt-2 space-y-1.5' : 'mt-1.5 flex flex-wrap gap-1'}>
                {e.exercicios.map((nome) => {
                  const ex = paciente ? acharExercicio(nome, exercicios) : null
                  return ex ? (
                    <MiniExercicio key={nome} nome={nome} ex={ex} />
                  ) : (
                    <span key={nome} className="inline-flex items-center gap-1 rounded-full bg-petroleo-claro px-2 py-0.5 text-[11.5px] font-bold text-petroleo">
                      <Icone nome="haltere" tamanho={11} /> {nome}
                    </span>
                  )
                })}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
