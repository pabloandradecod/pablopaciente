// Contas do Check-up do Movimento, a partir dos pontos do corpo que a câmera encontra (MediaPipe Pose).
// Tudo roda no aparelho do paciente. São medidas aproximadas, para comparar a pessoa com ela mesma:
// não substituem goniômetro nem exame, e por isso não há faixa "normal" aqui.

// Índices do MediaPipe. "e" e "d" são os lados da própria pessoa.
const P = { ombroE: 11, ombroD: 12, cotoveloE: 13, cotoveloD: 14, quadrilE: 23, quadrilD: 24, joelhoE: 25, joelhoD: 26, tornozeloE: 27, tornozeloD: 28 }
const VISIVEL = 0.5

export const TESTES = {
  bracos: {
    id: 'bracos', titulo: 'Abrir os braços', segundos: 10, video: 'videos-exercicios/3d-abducao-em-pe.mp4', unidade: '°',
    como: 'De frente para a câmera, suba os dois braços pelos lados, até onde for confortável. Repita devagar.',
    fala: 'Suba os dois braços pelos lados, devagar, até onde for confortável.',
    precisa: ['ombroE', 'ombroD', 'cotoveloE', 'cotoveloD', 'quadrilE', 'quadrilD']
  },
  lado: {
    id: 'lado', titulo: 'Inclinar para o lado', segundos: 14, unidade: '°',
    como: 'De frente para a câmera, com os pés parados, incline o tronco para um lado, volte e incline para o outro.',
    fala: 'Incline o tronco para um lado, volte ao meio, e incline para o outro. Devagar.',
    precisa: ['ombroE', 'ombroD', 'quadrilE', 'quadrilD']
  },
  sentar: {
    id: 'sentar', titulo: 'Sentar e levantar', segundos: 30, video: 'videos-exercicios/3d-sentar-levantar.mp4', unidade: 'x',
    como: 'Cadeira firme encostada na parede. De lado para a câmera, sente e levante sem pressa durante 30 segundos. Pode parar quando quiser.',
    fala: 'Sente e levante no seu ritmo, até eu avisar.',
    precisa: ['ombroE', 'quadrilE', 'joelhoE'], umLado: true
  }
}

const mediana = (l) => {
  const o = [...l].sort((a, b) => a - b)
  return o[Math.floor(o.length / 2)]
}
const angulo = (a, b, c) => {
  const u = [a.x - b.x, a.y - b.y]
  const v = [c.x - b.x, c.y - b.y]
  const cos = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1)
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI
}
const meio = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

// Pontos em pixels (a imagem não é quadrada: sem isso o ângulo sai torto).
export function pontos(marcos, largura, altura) {
  return Object.fromEntries(Object.entries(P).map(([k, i]) => {
    const m = marcos[i]
    return [k, { x: m.x * largura, y: m.y * altura, v: m.visibility ?? 1, dentro: m.x > 0.01 && m.x < 0.99 && m.y > 0.01 && m.y < 0.995 }]
  }))
}
const ok = (p) => p.v >= VISIVEL && p.dentro
const outroLado = (k) => k.replace(/E$/, 'D')

// O corpo aparece inteiro o bastante para este teste?
export function enquadrado(p, teste) {
  const t = TESTES[teste]
  if (t.umLado) return t.precisa.every((k) => ok(p[k])) || t.precisa.every((k) => ok(p[outroLado(k)]))
  return t.precisa.every((k) => ok(p[k]))
}

export function medir(p, teste) {
  if (teste === 'bracos') return { e: angulo(p.cotoveloE, p.ombroE, p.quadrilE), d: angulo(p.cotoveloD, p.ombroD, p.quadrilD) }
  if (teste === 'lado') {
    const o = meio(p.ombroE, p.ombroD)
    const q = meio(p.quadrilE, p.quadrilD)
    // Na imagem da câmera, a esquerda da pessoa fica à direita.
    return { tronco: (Math.atan2(o.x - q.x, q.y - o.y) * 180) / Math.PI }
  }
  // Quanto a coxa está em pé, em relação ao tamanho do tronco: perto de 0 sentado, perto de 0,8 em pé. Usa o lado mais visível.
  const L = p.quadrilE.v + p.joelhoE.v >= p.quadrilD.v + p.joelhoD.v ? 'E' : 'D'
  const o = p[`ombro${L}`], q = p[`quadril${L}`], j = p[`joelho${L}`]
  return { altura: (j.y - q.y) / (Math.hypot(o.x - q.x, o.y - q.y) || 1) }
}

const JANELA = 5 // mediana de 5 quadros: um quadro ruim não vira recorde
const EM_PE = 0.58
const SENTADO = 0.32

export function criarMedidor(teste) {
  const hist = {}
  const suave = (k, v) => {
    const h = (hist[k] ||= [])
    h.push(v)
    if (h.length > JANELA) h.shift()
    return h.length === JANELA ? mediana(h) : null
  }
  const r = teste === 'sentar' ? { vezes: 0 } : { e: 0, d: 0 }
  let fase = null
  let quadros = 0
  return {
    ler(p) {
      if (!enquadrado(p, teste)) return r
      quadros++
      const m = medir(p, teste)
      if (teste === 'bracos') {
        for (const k of ['e', 'd']) { const v = suave(k, m[k]); if (v != null) r[k] = Math.max(r[k], v) }
      } else if (teste === 'lado') {
        const v = suave('t', m.tronco)
        if (v != null) { r.e = Math.max(r.e, v); r.d = Math.max(r.d, -v) }
      } else {
        const v = suave('a', m.altura)
        if (v == null) return r
        if (v < SENTADO) fase = 'sentado'
        else if (v > EM_PE) { if (fase === 'sentado') r.vezes++; fase = 'em_pe' }
      }
      return r
    },
    resultado() {
      const x = teste === 'sentar' ? { vezes: r.vezes } : { e: Math.round(r.e), d: Math.round(r.d) }
      // Poucos quadros bons, ou nenhum movimento: melhor repetir do que guardar número ruim.
      const valido = quadros >= 15 && (teste === 'sentar' ? x.vezes > 0 : teste === 'bracos' ? Math.min(x.e, x.d) >= 25 : Math.max(x.e, x.d) >= 5)
      return { ...x, valido, quadros }
    }
  }
}

export const LIGACOES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]]

// Resultado em frase curta, para a tela, o painel e o PDF.
export function textoTeste(id, r) {
  if (!r) return ''
  if (id === 'sentar') return `${r.vezes} ${r.vezes === 1 ? 'vez' : 'vezes'} em 30 segundos`
  return `esquerdo ${r.e}°, direito ${r.d}°`
}
