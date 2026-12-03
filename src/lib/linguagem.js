// Linguagem simples para o paciente: troca termos técnicos da avaliação postural por palavras do dia a dia.
// O texto técnico original continua guardado e aparece em "Detalhes técnicos".

const TROCAS = [
  [/\banterioriza[çc][ãa]o\b/gi, 'projeção para a frente'],
  [/\banteriorizad([ao]s?)\b/gi, 'projetad$1 para a frente'],
  [/\bposterioriza[çc][ãa]o\b/gi, 'projeção para trás'],
  [/\bposteriorizad([ao]s?)\b/gi, 'projetad$1 para trás'],
  [/\bprotra[çc][ãa]o escapular\b/gi, 'omoplatas puxadas para a frente'],
  [/\bretra[çc][ãa]o escapular\b/gi, 'omoplatas puxadas para trás'],
  [/\bprotra[íi]d([ao]s?)\b/gi, 'puxad$1 para a frente'],
  [/\bprotra[çc][ãa]o\b/gi, 'avanço para a frente'],
  [/\bescap(?:ular|ulares)\b/gi, 'das omoplatas'],
  [/\besc[áa]pulas?\b/gi, 'omoplatas'],
  [/\brota[çc][ãa]o interna\b/gi, 'giro para dentro'],
  [/\brota[çc][ãa]o externa\b/gi, 'giro para fora'],
  [/\bcurvatura tor[áa]cica(?: posterior)?\b/gi, 'curvatura das costas'],
  [/\bhipercifose\b/gi, 'costas mais curvadas'],
  [/\bcifose tor[áa]cica\b/gi, 'curvatura das costas'],
  [/\bcifose\b/gi, 'curvatura das costas'],
  [/\bhiperlordose\b/gi, 'curva da lombar mais acentuada'],
  [/\blordose lombar\b/gi, 'curva da lombar'],
  [/\blordose cervical\b/gi, 'curva do pescoço'],
  [/\blordose\b/gi, 'curva da lombar'],
  [/\bretifica[çc][ãa]o\b/gi, 'redução da curva natural'],
  [/\bescoliose\b/gi, 'desvio para o lado'],
  [/\b(?:antevers[ãa]o p[ée]lvica|inclina[çc][ãa]o p[ée]lvica anterior|pelve em inclina[çc][ãa]o anterior)\b/gi, 'quadril inclinado para a frente'],
  [/\b(?:retrovers[ãa]o p[ée]lvica|inclina[çc][ãa]o p[ée]lvica posterior|pelve em inclina[çc][ãa]o posterior)\b/gi, 'quadril inclinado para trás'],
  [/\bantevers[ãa]o\b/gi, 'inclinação para a frente'],
  [/\bretrovers[ãa]o\b/gi, 'inclinação para trás'],
  [/\bobliquidade p[ée]lvica\b/gi, 'um lado do quadril mais alto'],
  [/\bp[ée]lvic([ao])\b/gi, 'do quadril'],
  [/\bjoelhos? (?:em )?valgo\b/gi, 'joelhos virados para dentro'],
  [/\bjoelhos? (?:em )?varo\b/gi, 'joelhos abertos para fora'],
  [/\bvalgo\b/gi, 'virado para dentro'],
  [/\bvaro\b/gi, 'aberto para fora'],
  [/\b(?:recurvato|hiperextens[ãa]o d[eo]s? joelhos?)\b/gi, 'joelhos esticados demais para trás'],
  [/\b(?:leve )?extens[ãa]o cervical superior\b/gi, 'queixo levemente erguido'],
  [/\bflex[ãa]o cervical\b/gi, 'pescoço dobrado para a frente'],
  [/\bcervical\b/gi, 'do pescoço'],
  [/\btor[áa]cic([ao])\b/gi, 'das costas'],
  [/\blombar\b/gi, 'da lombar'],
  [/\bprona[çc][ãa]o\b/gi, 'pé caindo para dentro'],
  [/\bsupina[çc][ãa]o\b/gi, 'pé apoiando mais por fora'],
  [/\bbilateral\b/gi, 'dos dois lados'],
  [/\bunilateral\b/gi, 'de um lado só'],
  [/\bipsilateral\b/gi, 'do mesmo lado'],
  [/\bcontralateral\b/gi, 'do lado oposto'],
  [/\bassimetria\b/gi, 'diferença entre os lados'],
  [/\bdesnivelamento\b/gi, 'diferença de altura'],
  [/\bacr[ôo]mio\b/gi, 'ponta do ombro'],
  [/\btrag[o]\b/gi, 'orelha'],
  [/\bmal[ée]olo\b/gi, 'tornozelo']
]

const limpar = (t) =>
  t
    // parênteses que só repetem o que já foi dito
    .replace(/\s*\(([^)]+)\)/g, (m, dentro, pos, todo) => (todo.slice(0, pos).toLowerCase().includes(dentro.toLowerCase()) ? '' : m))
    .replace(/\b(das|do|da) (das|do|da) /gi, '$1 ').replace(/\s{2,}/g, ' ').trim()

export function simplificar(texto = '') {
  let t = String(texto)
  for (const [re, novo] of TROCAS) t = t.replace(re, novo)
  t = limpar(t)
  return t.charAt(0).toUpperCase() + t.slice(1)
}

// Título curto: a primeira parte do achado (antes de vírgula, ponto e vírgula ou parênteses), já simplificada.
export function tituloSimples(texto = '') {
  const primeira = String(texto).split(/[,;(]|\s—\s|\.\s/)[0].replace(/\.$/, '').trim()
  return simplificar(primeira || texto).replace(/\s+(aparentes?|discret[oa]s?|leves?)$/i, '')
}

// O que cada região quer dizer, em uma frase, sem prometer nada e sem diagnóstico.
const EXPLICA = {
  'Cabeça e pescoço': 'A posição da cabeça muda o peso que o pescoço sustenta o dia todo.',
  'Ombros e escápulas': 'Ombros e omoplatas fora da posição mudam o trabalho dos músculos do pescoço e das costas.',
  'Coluna torácica': 'É a parte do meio das costas. A curvatura dela influencia ombros e respiração.',
  'Coluna lombar': 'É a parte baixa das costas, que sustenta boa parte do peso do corpo.',
  Pelve: 'A posição do quadril é a base da coluna: o que muda aqui reflete para cima.',
  Quadril: 'O quadril liga o tronco às pernas e participa de quase todo movimento.',
  Joelhos: 'O alinhamento dos joelhos mostra como o peso desce até os pés.',
  'Pés e tornozelos': 'Os pés são o apoio do corpo inteiro no chão.',
  'Tronco (alinhamento geral)': 'Mostra como o corpo todo se equilibra em relação à linha do centro.'
}
export const explicacaoRegiao = (regiao) => EXPLICA[regiao] || ''

// Nome de exercício comparável (sem acento, sem parênteses, minúsculo).
export const normalizarNome = (s = '') =>
  String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export const idExercicio = (nome) => `ex-${normalizarNome(nome).replace(/ /g, '-')}`
