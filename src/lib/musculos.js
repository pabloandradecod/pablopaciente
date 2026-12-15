// Músculos trabalhados em cada exercício da galeria de academia.
// Regras por palavra-chave do nome (a primeira que casar vale), com reserva pela categoria.
// Fonte: anatomia funcional de referência (conhecimento público); revisável pelo Dr. Pablo.

const sem = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// [padrões, principais, auxiliares, categorias onde a regra vale (opcional)]
const REGRAS = [
  // costas / trapézio
  [['crucifixo invertido', 'face pull'], ['Deltoide posterior', 'Romboides'], ['Trapézio médio']],
  [['encolhimento'], ['Trapézio superior'], ['Levantador da escápula']],
  [['remada alta'], ['Deltoide lateral', 'Trapézio superior'], ['Bíceps']],
  [['jefferson'], ['Eretores da coluna', 'Isquiotibiais'], []],
  [['extensao lombar', 'hiperextensao'], ['Eretores da coluna'], ['Glúteos', 'Isquiotibiais']],
  [['barra fixa', 'barra no graviton', 'barra pegada', 'pulldown', 'puxada'], ['Grande dorsal'], ['Bíceps', 'Romboides', 'Redondo maior']],
  [['remada'], ['Grande dorsal', 'Romboides', 'Trapézio médio'], ['Bíceps', 'Deltoide posterior']],
  // peitoral
  [['pullover'], ['Grande dorsal', 'Peitoral maior'], ['Tríceps (cabeça longa)']],
  [['supino pegada fechada', 'supino fechado', 'flexao diamante', 'tricep'], ['Tríceps'], ['Peitoral maior', 'Deltoide anterior']],
  [['inclinad', 'press alto'], ['Peitoral maior (parte superior)'], ['Deltoide anterior', 'Tríceps'], ['peitoral', 'triceps']],
  [['declinad'], ['Peitoral maior (parte inferior)'], ['Tríceps'], ['peitoral', 'triceps']],
  [['crucifixo', 'crossover', 'peck deck', 'voador'], ['Peitoral maior'], ['Deltoide anterior'], ['peitoral', 'triceps']],
  [['paralelas', 'mergulho'], ['Tríceps', 'Peitoral maior (parte inferior)'], ['Deltoide anterior']],
  [['flexao pike'], ['Deltoide anterior'], ['Tríceps', 'Trapézio superior'], ['peitoral', 'triceps']],
  [['supino', 'press peitoral', 'flexao', 'apoio batendo', 'smith'], ['Peitoral maior'], ['Tríceps', 'Deltoide anterior'], ['peitoral', 'triceps']],
  // ombros
  [['rotacao externa'], ['Infraespinal', 'Redondo menor'], ['Deltoide posterior']],
  [['rotacao interna'], ['Subescapular'], ['Peitoral maior']],
  [['elevacao frontal'], ['Deltoide anterior'], ['Peitoral maior (parte superior)']],
  [['elevacao lateral', 'abducao maquina'], ['Deltoide lateral'], ['Trapézio superior'], ['deltoides', 'costas-trapezio']],
  [['desenvolvimento', 'arnold', 'push jerk', 'push press'], ['Deltoide anterior', 'Deltoide lateral'], ['Tríceps', 'Trapézio superior']],
  // braços
  [['rosca punho invertida', 'rosca inversa', 'zottman'], ['Braquiorradial', 'Extensores do punho'], ['Bíceps']],
  [['rosca punho', 'hand grip', 'enrolar corda'], ['Flexores do punho e dedos'], ['Antebraço']],
  [['martelo'], ['Braquial', 'Braquiorradial'], ['Bíceps']],
  [['rosca'], ['Bíceps'], ['Braquial', 'Antebraço']],
  [['extensao no elastico', 'extensao unilateral'], ['Tríceps'], []],
  // abdômen e core
  [['obliquo', 'lateral', 'rotacao', 'russa', 'bicicleta', 'cruzado'], ['Oblíquos'], ['Reto do abdômen']],
  [['prancha', 'dead bug', 'rolinho', 'isometrico'], ['Transverso do abdômen', 'Reto do abdômen'], ['Oblíquos', 'Glúteos']],
  [['infra', 'reverso', 'elevacao de pernas', 'elevacao de joelhos', 'flexao de quadril', 'tesoura', 'dragon'], ['Reto do abdômen (parte inferior)', 'Flexores do quadril'], ['Oblíquos']],
  [['escalador'], ['Reto do abdômen', 'Flexores do quadril'], ['Deltoides']],
  [['abdominal'], ['Reto do abdômen'], ['Oblíquos']],
  // pernas e glúteos
  [['panturrilha', 'gemeos', 'soleo', 'calcanhar'], ['Gastrocnêmio', 'Sóleo'], []],
  [['sentado na maquina', 'sentado com halter'], ['Sóleo'], ['Gastrocnêmio']],
  [['abdu', 'abdutora'], ['Glúteo médio', 'Glúteo mínimo'], ['Tensor da fáscia lata']],
  [['adu', 'adutora'], ['Adutores'], []],
  [['extensora'], ['Quadríceps'], []],
  [['flexora', 'nordica'], ['Isquiotibiais'], ['Gastrocnêmio']],
  [['stiff', 'romeno', 'bom dia', 'aviao'], ['Isquiotibiais', 'Glúteo máximo'], ['Eretores da coluna']],
  [['elevacao pelvica', 'ponte', 'hip thrust', 'frog pump', 'gluteo', 'coice', 'extensao de quadril', 'extensao 6', 'hiperextensao reversa'], ['Glúteo máximo'], ['Isquiotibiais']],
  [['terra', 'clean', 'arremesso'], ['Glúteo máximo', 'Isquiotibiais', 'Eretores da coluna'], ['Quadríceps', 'Trapézio']],
  [['sumo'], ['Quadríceps', 'Adutores', 'Glúteo máximo'], []],
  [['fazendeiro'], ['Antebraço', 'Trapézio superior'], ['Core', 'Glúteo médio']],
  [['afundo', 'avanco', 'passada', 'bulgaro', 'recuo', 'step up', 'subida no banco', 'pistol'], ['Quadríceps', 'Glúteo máximo'], ['Glúteo médio', 'Isquiotibiais']],
  [['agachamento', 'leg press', 'hack'], ['Quadríceps', 'Glúteo máximo'], ['Adutores', 'Isquiotibiais']]
]

const POR_CATEGORIA = {
  'abdomen-core': [['Reto do abdômen'], ['Oblíquos']],
  'membros-inferiores': [['Quadríceps', 'Glúteo máximo'], ['Isquiotibiais']],
  'costas-trapezio': [['Grande dorsal'], ['Romboides', 'Bíceps']],
  panturrilha: [['Gastrocnêmio', 'Sóleo'], []],
  peitoral: [['Peitoral maior'], ['Tríceps', 'Deltoide anterior']],
  deltoides: [['Deltoides'], ['Trapézio superior']],
  'biceps-antebraco': [['Bíceps'], ['Antebraço']],
  triceps: [['Tríceps'], []]
}

// Categorias limitam as regras para não confundir (ex.: "lateral" no abdômen x "elevação lateral" no ombro).
const ESCOPO = {
  'abdomen-core': ['obliquo', 'lateral', 'rotacao', 'russa', 'bicicleta', 'cruzado', 'prancha', 'dead bug', 'rolinho', 'isometrico', 'infra', 'reverso', 'elevacao de pernas', 'elevacao de joelhos', 'flexao de quadril', 'tesoura', 'dragon', 'escalador', 'abdominal'],
  panturrilha: ['panturrilha', 'gemeos', 'soleo', 'calcanhar', 'sentado na maquina', 'sentado com halter']
}

export function musculosDoExercicio(item) {
  if (!item) return null
  const nome = sem(item.nome || '')
  const cat = item.categoria || String(item.video || item.id || '').replace(/^(gal:)?\/?(galeria\/)?/, '').split('/')[0]
  const escopo = ESCOPO[cat]
  for (const [padroes, principais, auxiliares, cats] of REGRAS) {
    if (cats && !cats.includes(cat)) continue
    const casou = padroes.find((p) => nome.includes(p))
    if (!casou) continue
    if (escopo && !escopo.includes(casou)) continue
    // padrões exclusivos de uma categoria não valem fora dela
    if (Object.entries(ESCOPO).some(([c, lista]) => c !== cat && lista.includes(casou) && !(c === 'panturrilha' && casou === 'panturrilha'))) continue
    return { principais, auxiliares }
  }
  const r = POR_CATEGORIA[cat]
  return r ? { principais: r[0], auxiliares: r[1] } : null
}
