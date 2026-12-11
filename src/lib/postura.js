// Avaliação postural por foto: pontos anatômicos, medidas e o pedido de marcação para a IA.
// Coordenadas dos pontos: inteiros de 0 a 1000, relativos à largura (x) e à altura (y) da foto.
import { INTENSIDADES, REGIOES_POSTURA } from './assistente.js'

export const PONTOS_FRONTAL = [
  { id: 'topo_cabeca', nome: 'Topo da cabeça' },
  { id: 'cabeca', nome: 'Centro da cabeça' },
  { id: 'ombro_d', nome: 'Ombro direito (acrômio)' },
  { id: 'ombro_e', nome: 'Ombro esquerdo (acrômio)' },
  { id: 'quadril_d', nome: 'Quadril direito (crista ilíaca)' },
  { id: 'quadril_e', nome: 'Quadril esquerdo (crista ilíaca)' },
  { id: 'joelho_d', nome: 'Joelho direito' },
  { id: 'joelho_e', nome: 'Joelho esquerdo' },
  { id: 'tornozelo_d', nome: 'Tornozelo direito (maléolo)' },
  { id: 'tornozelo_e', nome: 'Tornozelo esquerdo (maléolo)' }
]
export const PONTOS_LATERAL = [
  { id: 'topo_cabeca', nome: 'Topo da cabeça' },
  { id: 'nariz', nome: 'Ponta do nariz' },
  { id: 'orelha', nome: 'Orelha (trago)' },
  { id: 'ombro', nome: 'Ombro (acrômio)' },
  { id: 'quadril', nome: 'Quadril (trocânter maior)' },
  { id: 'joelho', nome: 'Joelho (côndilo lateral)' },
  { id: 'tornozelo', nome: 'Tornozelo (maléolo lateral)' }
]
// Fotos extras do guia (testes funcionais)
// Agachamento de frente: alinhamento de joelhos, pelve e ombros durante o movimento.
export const PONTOS_AGACHAMENTO = PONTOS_FRONTAL.filter((p) => !['topo_cabeca', 'cabeca'].includes(p.id))
// Braços para cima, de perfil: quanto o braço sobe e se a coluna compensa arqueando.
export const PONTOS_ELEVACAO = [
  ...PONTOS_LATERAL.filter((p) => p.id !== 'topo_cabeca'),
  { id: 'cotovelo', nome: 'Cotovelo' },
  { id: 'punho', nome: 'Punho' }
]
const PONTOS_POR_TIPO = { frontal: PONTOS_FRONTAL, lateral: PONTOS_LATERAL, agachamento: PONTOS_AGACHAMENTO, elevacao: PONTOS_ELEVACAO }
export const TIPOS_FOTO = ['frontal', 'lateral', 'agachamento', 'elevacao', 'adams', 'inadequada']
export const TIPOS_MEDIVEIS = ['frontal', 'lateral', 'agachamento', 'elevacao']
const TODOS = [...PONTOS_FRONTAL, ...PONTOS_LATERAL, ...PONTOS_ELEVACAO]
const TODOS_IDS = [...new Set(TODOS.map((p) => p.id))]
export const NOME_PONTO = Object.fromEntries(TODOS.map((p) => [p.id, p.nome]))

// Vista identificada pela IA (prevalece sobre a escolhida na hora de anexar).
export const VISTAS_IA = {
  anterior: 'Anterior',
  posterior: 'Posterior',
  lateral_direita: 'Lateral direita',
  lateral_esquerda: 'Lateral esquerda',
  adams: 'Teste de Adams',
  agachamento: 'Agachamento',
  bracos_elevados: 'Braços para cima',
  outra: 'Outra'
}

// Nome da vista para mostrar: a identificada pela IA ou, sem ela, a escolhida.
export function nomeVista(m, escolhida) {
  const v = VISTAS_IA[m?.vista_ia] || escolhida || m?.vista
  return v && v !== 'Automática' ? v : 'Foto'
}

// ---------------------------------------------------------------- pedido à IA (marcação)

export const POR_LOTE = 4 // fotos por pedido (vários pedidos rodam em paralelo)

export function montarSistemaMarcacao() {
  return `Você é um fisioterapeuta com doutorado em biomecânica e avaliação postural. Para cada foto, identifique a vista, marque os pontos anatômicos e descreva os desvios observáveis, como numa avaliação postural com simetrógrafo e fio de prumo.

IDENTIFICAÇÃO DA FOTO
1. "vista_ia": a vista que a foto realmente mostra, mesmo que a vista informada esteja errada ou seja "Automática": anterior (de frente), posterior (de costas), lateral_direita (lado direito do paciente voltado para a câmera), lateral_esquerda, adams (flexão anterior do tronco, teste de Adams), agachamento (agachamento de frente, braços estendidos à frente), bracos_elevados (de perfil com os dois braços elevados acima da cabeça) ou outra.
2. "tipo": "frontal" para anterior ou posterior em pé e parado; "lateral" para perfil em pé com os braços ao lado do corpo; "agachamento" para o agachamento; "elevacao" para o perfil com os braços para cima; "adams" para o teste de Adams; "inadequada" só se não dá para avaliar (muito cortada, borrada, escura). Agachamento e braços para cima são testes funcionais pedidos no guia de fotos: NUNCA classifique como "inadequada" por não serem postura parada.

COMO MARCAR (frontal, lateral, agachamento e elevacao; Adams e inadequada ficam sem pontos)
3. Coordenadas: "x" e "y" inteiros de 0 a 1000, relativos à foto como você a recebe (x=0 borda esquerda, x=1000 borda direita, y=0 topo, y=1000 base). O ponto deve ficar EXATAMENTE sobre a referência anatômica, não na roupa, no cabelo ou no fundo. Confira cada ponto antes de responder.
4. FRONTAL: ${PONTOS_FRONTAL.map((p) => `${p.id} (${p.nome})`).join(', ')}.
   "_d" e "_e" são o lado DO PACIENTE: na vista anterior o lado direito do paciente aparece à esquerda da foto; na posterior, à direita da foto. Acrômio: a ponta óssea no alto do ombro, não a borda do deltoide. Crista ilíaca: o ponto mais alto do osso do quadril, na linha da cintura.
5. LATERAL: ${PONTOS_LATERAL.map((p) => `${p.id} (${p.nome})`).join(', ')}.
   Orelha: o trago, a pequena cartilagem logo à frente do canal do ouvido, no meio da orelha visível (nunca no cabelo atrás da orelha). Marque também a ponta do nariz: ela mostra para que lado o paciente está virado. "frente": lado da foto para onde o rosto aponta ("esquerda" ou "direita").
   AGACHAMENTO: ${PONTOS_AGACHAMENTO.map((p) => p.id).join(', ')}. "_d"/"_e" = lado do paciente (de frente, o direito aparece à esquerda da foto). Quadril aqui é a crista ilíaca; joelho é o centro da patela; tornozelo é o centro da articulação entre os maléolos.
   ELEVACAO: ${PONTOS_ELEVACAO.map((p) => p.id).join(', ')}, do lado voltado para a câmera. Cotovelo e punho do braço desse lado. Marque também o nariz e informe "frente".
6. Marque tudo o que estiver visível, mesmo se a foto cortar as pernas. Não marque o que não aparece. Não invente.

ACHADOS (olhar de especialista: varra a foto da cabeça aos pés, como no simetrógrafo, e use o roteiro da vista abaixo)
7. "achados": TODOS os desvios observáveis nesta foto, um por item (não junte dois desvios no mesmo item), com região, lado do paciente, intensidade e confiança. "achado" é uma frase técnica e específica: o quê, de que lado e quanto, com a referência visual usada (ex.: "acrômio direito mais baixo que o esquerdo, cerca de um dedo", "trago bem à frente da linha do acrômio", "borda medial da escápula esquerda descolada das costelas").
   "confianca": "Alta" quando o desvio é nítido e a foto é boa; "Media" quando depende do ângulo, da roupa ou do cabelo; "Baixa" quando é só sugestivo.
   Use linguagem de observação ("aparente", "sugere"), nunca diagnóstico. Desvio lateral é "desvio lateral aparente", não "escoliose".
8. "alinhados": o que está BEM nesta foto, em itens curtos (ex.: "Pelve nivelada", "Joelhos alinhados na linha quadril-tornozelo"). Lista vazia se nada estiver bem.

ROTEIRO POR VISTA (olhe cada item; registre só o que realmente aparece)
- Anterior: inclinação e rotação da cabeça; altura dos olhos e das orelhas; altura dos ombros e das clavículas; ombros rodados para dentro (dorso da mão virado para a frente); espaço entre braço e tronco de cada lado (triângulo de Tales); desvio do esterno e da linha média do tronco; altura das cristas ilíacas e das espinhas ilíacas anteriores; rotação da pelve; patelas (convergentes, divergentes, alturas); joelhos para dentro ou para fora; rotação das pernas; pés virados para fora, arco plantar aparentemente baixo, apoio mais de um lado.
- Posterior: inclinação da cabeça; altura dos ombros; escápulas (altura, distância da coluna, abdução, borda medial descolada, rotação); alinhamento da coluna (desvio lateral aparente e para que lado fica a convexidade); volume da musculatura ao lado da coluna; triângulo de Tales; altura das cristas ilíacas; pregas dos glúteos e atrás dos joelhos; tendão de Aquiles e calcanhar (para dentro ou para fora); apoio dos pés.
- Lateral: cabeça à frente (trago à frente da linha do acrômio) e queixo projetado; curva do pescoço; ombro à frente da linha de prumo; curvatura torácica (aumentada ou retificada); curva lombar (aumentada ou retificada); inclinação da pelve (anteversão ou retroversão, pela linha do cinto e das espinhas ilíacas); tronco para trás com a pelve à frente (sway back); joelhos em hiperextensão ou dobrados; peso mais na frente do pé ou no calcanhar; abdome projetado.
- Agachamento: joelhos para dentro ou para fora em relação à linha quadril-tornozelo; pelve ou tronco desviando para um lado (peso mais de um lado); calcanhares saindo do chão (pouca dobra do tornozelo); pés girando para fora; tronco inclinando muito à frente; profundidade alcançada; ombros e braços caindo.
- Braços para cima: se os braços alcançam a linha do corpo (elevação completa); diferença entre os lados; lombar arqueando ou costelas abrindo para compensar; cabeça indo à frente; ombros subindo em direção às orelhas; cotovelos dobrando.
- Teste de Adams: simetria das costas na flexão (gibosidade costal ou lombar de um lado, assimetria da musculatura ao lado da coluna). Diga se há ou não assimetria aparente e de que lado; se houver, sugira confirmar com exame específico.
9. "observacao": uma frase curta sobre a qualidade da foto (enquadramento, altura da câmera, roupa) que afete a leitura.`
}

export function montarMensagemMarcacao(vistas, inicio) {
  return `Fotos deste pedido: ${vistas.map((v, i) => `foto ${i + 1} = vista informada "${v}" (foto ${inicio + i + 1} da avaliação)`).join('; ')}.
Devolva um item em "fotos" para cada foto, na mesma ordem, com "foto" = número da foto neste pedido (1 a ${vistas.length}).`
}

export function montarEsquemaMarcacao() {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['fotos'],
    properties: {
      fotos: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['foto', 'vista_ia', 'tipo', 'frente', 'observacao', 'pontos', 'achados', 'alinhados'],
          properties: {
            foto: { type: 'integer' },
            vista_ia: { type: 'string', enum: Object.keys(VISTAS_IA) },
            tipo: { type: 'string', enum: TIPOS_FOTO },
            frente: { type: 'string', enum: ['esquerda', 'direita', 'nao_se_aplica'] },
            observacao: { type: 'string' },
            pontos: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['id', 'x', 'y'],
                properties: { id: { type: 'string', enum: TODOS_IDS }, x: { type: 'integer' }, y: { type: 'integer' } }
              }
            },
            achados: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['regiao', 'achado', 'lado', 'intensidade', 'confianca'],
                properties: {
                  regiao: { type: 'string', enum: REGIOES_POSTURA },
                  achado: { type: 'string' },
                  lado: { type: 'string', enum: ['Direito', 'Esquerdo', 'Bilateral', 'Central'] },
                  intensidade: { type: 'string', enum: INTENSIDADES },
                  confianca: { type: 'string', enum: ['Alta', 'Media', 'Baixa'] }
                }
              }
            },
            alinhados: { type: 'array', items: { type: 'string' } }
          }
        }
      }
    }
  }
}

const limitar = (n) => Math.max(0, Math.min(1000, Math.round(Number(n) || 0)))

// Limpa a marcação de uma foto: só pontos do tipo certo, dentro da foto.
export function normalizarMarcacao(m, vista, proporcao) {
  const tipo = TIPOS_FOTO.includes(m?.tipo) ? m.tipo : 'inadequada'
  const validos = new Set((PONTOS_POR_TIPO[tipo] || []).map((p) => p.id))
  const pontos = {}
  for (const p of Array.isArray(m?.pontos) ? m.pontos : []) {
    if (validos.has(p?.id)) pontos[p.id] = { x: limitar(p.x), y: limitar(p.y) }
  }
  let vistaIa = VISTAS_IA[m?.vista_ia] ? m.vista_ia : null
  if (tipo === 'adams') vistaIa = 'adams'
  if (tipo === 'agachamento') vistaIa = 'agachamento'
  if (tipo === 'elevacao') vistaIa = 'bracos_elevados'
  // Para onde o paciente olha: o nariz decide; sem nariz, vale o que a IA disse.
  let frente = m?.frente === 'esquerda' || m?.frente === 'direita' ? m.frente : null
  if (pontos.nariz && pontos.orelha && pontos.nariz.x !== pontos.orelha.x) frente = pontos.nariz.x > pontos.orelha.x ? 'direita' : 'esquerda'
  return {
    vista: String(vista || ''),
    vista_ia: vistaIa,
    proporcao: Number(proporcao) > 0 ? Number(proporcao) : 0.75, // largura / altura da foto
    tipo,
    frente,
    observacao: String(m?.observacao || ''),
    pontos,
    achados: (Array.isArray(m?.achados) ? m.achados : []).filter((a) => a?.achado),
    alinhados: (Array.isArray(m?.alinhados) ? m.alinhados : []).map(String).filter(Boolean)
  }
}

// Texto com os achados de todas as fotos, para o pedido da prescrição (sem reenviar as imagens).
export function achadosEmTexto(marcacoes, vistas) {
  return marcacoes
    .map((m, i) => {
      const nome = nomeVista(m, vistas[i])
      const estado = { inadequada: 'foto inadequada para avaliação', adams: 'teste de Adams', agachamento: 'teste funcional: agachamento', elevacao: 'teste funcional: braços para cima' }[m.tipo] || ''
      const cab = `Foto ${i + 1} (${nome}): ${[estado, m.observacao].filter(Boolean).join('. ') || 'sem observação'}`
      const meds = medidas(m)
        .map((x) => `  medida: ${x.rotulo} = ${x.valor}${x.detalhe ? ` (${x.detalhe})` : ''}`)
        .join('\n')
      const ach = m.achados
        .map((a) => `  - ${a.regiao} (${a.lado}, ${String(a.intensidade || '').toLowerCase()}${a.confianca ? `, confiança ${a.confianca.toLowerCase()}` : ''}): ${a.achado}`)
        .join('\n')
      const bem = m.alinhados?.length ? `  bem alinhado: ${m.alinhados.join('; ')}` : ''
      return [cab, meds, ach, bem].filter(Boolean).join('\n')
    })
    .join('\n')
}

// ---------------------------------------------------------------- linha de referência

// Linha vertical de referência. Com os tornozelos na foto, é a linha de prumo;
// com a foto cortada nas pernas, usa a pelve (frontal) ou o trocânter (lateral).
export function linhaReferencia(m, { largura = 1, altura = 1 } = {}) {
  const P = m?.pontos || {}
  const x = (id) => (P[id].x / 1000) * largura
  const y = (id) => (P[id].y / 1000) * altura
  if (m?.tipo === 'frontal') {
    if (P.tornozelo_d && P.tornozelo_e) return { x: (x('tornozelo_d') + x('tornozelo_e')) / 2, nome: 'linha de prumo', base: (y('tornozelo_d') + y('tornozelo_e')) / 2, prumo: true }
    if (P.quadril_d && P.quadril_e) return { x: (x('quadril_d') + x('quadril_e')) / 2, nome: 'linha média da pelve', base: null, prumo: false }
  }
  if (m?.tipo === 'lateral') {
    if (P.tornozelo) return { x: x('tornozelo'), nome: 'linha de prumo', base: y('tornozelo'), prumo: true }
    if (P.quadril) return { x: x('quadril'), nome: 'referência no trocânter', base: null, prumo: false }
  }
  return null
}

// ---------------------------------------------------------------- medidas

const grau = (rad) => (rad * 180) / Math.PI
const fmt = (n, casas = 1) => n.toFixed(casas).replace('.', ',')

// Medidas biomecânicas a partir dos pontos. `tamanho` = dimensões da foto
// (só a proporção importa; sem ele, usa a proporção guardada na marcação).
export function medidas(m, tamanho) {
  const largura = tamanho?.largura ?? (m?.proporcao || 0.75)
  const altura = tamanho?.altura ?? 1
  const P = m?.pontos || {}
  const px = (id) => P[id] && { x: (P[id].x / 1000) * largura, y: (P[id].y / 1000) * altura }
  const ref = linhaReferencia(m, { largura, altura })
  const topo = px('topo_cabeca')
  // Altura do corpo para as distâncias em %: do topo da cabeça ao tornozelo; sem os pés, estimada pelo quadril
  // (trocânter e crista ilíaca ficam perto da metade da altura).
  const alturaCorpo = () => {
    if (ref?.base && topo) return ref.base - topo.y
    const q = px('quadril') || (px('quadril_d') && px('quadril_e') && { y: (px('quadril_d').y + px('quadril_e').y) / 2 })
    if (q && topo) return (q.y - topo.y) / 0.5
    return altura * 0.8
  }
  const out = []
  if (m?.tipo === 'frontal') {
    const posterior = /posterior/i.test(nomeVista(m))
    // lado direito do paciente aparece à esquerda da foto (anterior) ou à direita (posterior)
    const ladoDoPaciente = (dx) => (dx === 0 ? null : (dx > 0) === posterior ? 'direita' : 'esquerda')
    const par = (rotulo, a, b) => {
      const d = px(a), e = px(b)
      if (!d || !e) return
      const ang = grau(Math.atan2(Math.abs(d.y - e.y), Math.abs(d.x - e.x) || 1e-6))
      const maisAlto = Math.abs(d.y - e.y) < 1e-6 ? null : d.y < e.y ? 'direito' : 'esquerdo'
      out.push({ chave: a, rotulo, valor: `${fmt(ang)}°`, detalhe: ang < 1 || !maisAlto ? 'alinhado' : `${maisAlto} mais alto` })
    }
    par('Ombros', 'ombro_d', 'ombro_e')
    par('Pelve', 'quadril_d', 'quadril_e')
    par('Joelhos', 'joelho_d', 'joelho_e')
    if (ref) {
      const h = alturaCorpo()
      const sufixo = ref.prumo ? '× prumo' : '× linha média'
      const desvio = (rotulo, x) => {
        const pct = ((x - ref.x) / h) * 100
        const lado = Math.abs(pct) < 0.5 ? null : ladoDoPaciente(x - ref.x)
        out.push({ chave: rotulo, rotulo: `${rotulo} ${sufixo}`, valor: `${fmt(Math.abs(pct))}%`, detalhe: lado ? `para a ${lado} do paciente` : 'centralizado' })
      }
      const cab = px('cabeca')
      if (cab) desvio('Cabeça', cab.x)
      const od = px('ombro_d'), oe = px('ombro_e')
      if (od && oe && ref.prumo) desvio('Tronco', (od.x + oe.x) / 2)
    }
  }
  if (m?.tipo === 'lateral') {
    const frente = m.frente === 'esquerda' ? -1 : 1 // positivo = à frente do corpo
    if (ref) {
      const h = alturaCorpo()
      const sufixo = ref.prumo ? '× prumo' : '× trocânter'
      for (const [id, rotulo] of [['orelha', 'Orelha'], ['ombro', 'Ombro'], ['quadril', 'Quadril'], ['joelho', 'Joelho']]) {
        const p = px(id)
        if (!p || (!ref.prumo && id === 'quadril')) continue
        const pct = (((p.x - ref.x) * frente) / h) * 100
        out.push({ chave: id, rotulo: `${rotulo} ${sufixo}`, valor: `${fmt(Math.abs(pct))}%`, detalhe: Math.abs(pct) < 0.5 ? 'na linha' : pct > 0 ? 'à frente' : 'atrás' })
      }
    }
    const angVertical = (a, b, rotulo, frenteTxt, trasTxt) => {
      const pa = px(a), pb = px(b)
      if (!pa || !pb) return
      const ang = grau(Math.atan2((pa.x - pb.x) * frente, pb.y - pa.y))
      out.push({ chave: `${a}-${b}`, rotulo, valor: `${fmt(Math.abs(ang))}°`, detalhe: Math.abs(ang) < 1 ? 'vertical' : ang > 0 ? frenteTxt : trasTxt })
    }
    angVertical('orelha', 'ombro', 'Cabeça (orelha-ombro)', 'à frente', 'atrás')
    angVertical('ombro', 'quadril', 'Tronco (ombro-quadril)', 'inclinado à frente', 'inclinado para trás')
  }
  if (m?.tipo === 'agachamento') {
    // Joelho em relação à linha quadril-tornozelo (vista de frente): ângulo no joelho e para que lado ele vai.
    const meioX = px('quadril_d') && px('quadril_e') ? (px('quadril_d').x + px('quadril_e').x) / 2 : null
    for (const [lado, nome] of [['d', 'direito'], ['e', 'esquerdo']]) {
      const q = px(`quadril_${lado}`), j = px(`joelho_${lado}`), t = px(`tornozelo_${lado}`)
      if (!q || !j || !t) continue
      const a1 = Math.atan2(q.y - j.y, q.x - j.x), a2 = Math.atan2(t.y - j.y, t.x - j.x)
      let ang = Math.abs(grau(a1 - a2))
      if (ang > 180) ang = 360 - ang
      const desvio = 180 - ang
      const linhaX = q.x + ((t.x - q.x) * (j.y - q.y)) / ((t.y - q.y) || 1e-6)
      const dentro = meioX == null ? null : Math.abs(j.x - meioX) < Math.abs(linhaX - meioX)
      out.push({ chave: `joelho-${lado}`, rotulo: `Joelho ${nome}`, valor: `${fmt(desvio)}°`, detalhe: desvio < 3 || dentro == null ? 'alinhado' : dentro ? 'vai para dentro' : 'vai para fora' })
    }
    const par = (rotulo, a, b, chave) => {
      const d = px(a), e = px(b)
      if (!d || !e) return
      const ang = grau(Math.atan2(Math.abs(d.y - e.y), Math.abs(d.x - e.x) || 1e-6))
      const maisAlto = Math.abs(d.y - e.y) < 1e-6 ? null : d.y < e.y ? 'direito' : 'esquerdo'
      out.push({ chave, rotulo, valor: `${fmt(ang)}°`, detalhe: ang < 1 || !maisAlto ? 'alinhado' : `${maisAlto} mais alto` })
    }
    par('Pelve no agachamento', 'quadril_d', 'quadril_e', 'quadril_d')
    par('Ombros no agachamento', 'ombro_d', 'ombro_e', 'ombro_d')
    // Tronco desviado para um lado: meio dos ombros × meio dos tornozelos, em % da largura entre os tornozelos.
    const od = px('ombro_d'), oe = px('ombro_e'), td = px('tornozelo_d'), te = px('tornozelo_e')
    if (od && oe && td && te) {
      const base = Math.abs(td.x - te.x) || 1e-6
      const dx = (od.x + oe.x) / 2 - (td.x + te.x) / 2
      const pct = (Math.abs(dx) / base) * 100
      // de frente, o lado direito do paciente fica à esquerda da foto
      out.push({ chave: 'tronco-ag', rotulo: 'Tronco no agachamento', valor: `${fmt(pct, 0)}%`, detalhe: pct < 4.5 ? 'centralizado' : `desvia para a ${dx < 0 ? 'direita' : 'esquerda'} do paciente`, falta: pct / 2 })
    }
  }
  if (m?.tipo === 'elevacao') {
    const o = px('ombro'), q = px('quadril'), mao = px('punho') || px('cotovelo')
    if (o && q && mao) {
      // Elevação do braço: ângulo entre o tronco (ombro→quadril) e o braço (ombro→punho). 180° = braço alinhado ao corpo.
      const a1 = Math.atan2(q.y - o.y, q.x - o.x), a2 = Math.atan2(mao.y - o.y, mao.x - o.x)
      let ang = Math.abs(grau(a1 - a2))
      if (ang > 180) ang = 360 - ang
      const falta = Math.max(0, 180 - ang)
      out.push({ chave: 'braco', rotulo: 'Elevação dos braços', valor: `${fmt(ang, 0)}°`, detalhe: falta < 10 ? 'elevação completa' : `cerca de ${fmt(falta, 0)}° abaixo da linha do corpo`, falta })
    }
    const frente = m.frente === 'esquerda' ? -1 : 1
    const qq = px('quadril')
    if (o && qq) {
      const ang = grau(Math.atan2((o.x - qq.x) * frente, qq.y - o.y))
      out.push({ chave: 'ombro-quadril', rotulo: 'Tronco com os braços para cima', valor: `${fmt(Math.abs(ang))}°`, detalhe: Math.abs(ang) < 3 ? 'vertical' : ang < 0 ? 'inclina para trás (lombar arqueia)' : 'inclina à frente' })
    }
  }
  return out
}
