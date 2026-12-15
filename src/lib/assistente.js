// Assistente clínico: monta o pedido para o Claude (API direta ou ponte manual)
// e lê a resposta (relatório + dados estruturados).

function idade(nasc) {
  if (!nasc) return null
  const n = new Date(nasc + 'T12:00:00')
  const h = new Date()
  let a = h.getFullYear() - n.getFullYear()
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) a--
  return a
}

const TIPOS = {
  texto: 'texto curto',
  texto_longo: 'texto',
  escala: 'número de 0 a 10',
  sim_nao: '"sim" ou "nao"',
  sim_nao_texto: '{"resposta":"sim"|"nao","opcoes":[...],"detalhe":""}',
  lista: 'UM valor das opções',
  multipla: 'LISTA de valores das opções'
}

// Catálogo: só exercícios com animação (galeria + vídeos próprios da biblioteca).
// Cada exercício ganha um código curto (g12, p3) para gastar menos tokens;
// `mapa` converte o código de volta para o id completo (gal:... / lib:...).
// Grupos que não entram na prescrição terapêutica da coluna (só no treino A/B/C).
const FORA_DA_TERAPIA = ['biceps-antebraco', 'triceps', 'peitoral']

export function montarCatalogo(biblioteca, galeria, { terapia = false } = {}) {
  const videosGaleria = new Set((galeria?.itens || []).map((i) => i.video))
  const proprios = (biblioteca || []).filter((e) => e.ativo && e.video_path && !videosGaleria.has(e.video_path))
  const nomesCat = Object.fromEntries((galeria?.categorias || []).map((c) => [c.id, c.nome]))
  const mapa = {}
  const linhasProprios = proprios.map((e, i) => {
    mapa[`p${i + 1}`] = `lib:${e.id}`
    return `p${i + 1} ${e.nome}`
  })
  const porCategoria = {}
  const ids = Object.keys(mapa)
  ;(galeria?.itens || []).forEach((item, i) => {
    mapa[`g${i + 1}`] = `gal:${item.id}` // o mapa tem todos; a lista abaixo pode ser filtrada
    if (terapia && FORA_DA_TERAPIA.includes(item.categoria)) return
    ids.push(`g${i + 1}`)
    ;(porCategoria[item.categoria] ||= []).push(`g${i + 1} ${item.nome}`)
  })
  const linhasGaleria = Object.entries(porCategoria).map(([cat, l]) => `${nomesCat[cat] || cat}:\n${l.join('\n')}`).join('\n\n')
  return {
    texto: `${linhasProprios.length ? `Vídeos próprios do Dr. Pablo:\n${linhasProprios.join('\n')}\n\n` : ''}${linhasGaleria}`,
    ids,
    mapa
  }
}

// Converte os códigos curtos devolvidos pela IA nos ids completos.
export function expandirIds(exercicios, { biblioteca, galeria }) {
  const { mapa } = montarCatalogo(biblioteca, galeria)
  return (exercicios || []).map((e) => ({ ...e, id: mapa[String(e.id).trim()] || String(e.id).trim() }))
}

function montarCampos(campos) {
  return campos
    .filter((c) => c.ativo)
    .map((c) => {
      const op = (c.opcoes || []).length ? ` | opções: ${c.opcoes.join('; ')}` : ''
      return `- ${c.chave} | ${TIPOS[c.tipo] || c.tipo} | ${c.rotulo}${op}`
    })
    .join('\n')
}

const REGRAS = `Você é um fisioterapeuta com doutorado, referência em coluna vertebral, dor lombar aguda e crônica e quiropraxia baseada em evidências. Você apoia o Dr. Pablo Andrade (fisioterapeuta, quiropraxia, Três Pontas/MG) a transformar o relato de uma avaliação em um relatório clínico enxuto e, principalmente, em uma prescrição de exercícios.

REGRAS
1. Apoio à decisão clínica: use hipóteses funcionais ("compatível com", "sugere"), nunca diagnóstico fechado. A decisão final é do Dr. Pablo.
2. Nunca prometa cura, prazo ou resultado garantido.
3. Linguagem sobre a coluna: use "segmento tratado" ou "segmento com restrição de mobilidade". Nunca use "vértebra fora do lugar", "deslocada" ou "colocada no lugar".
4. Sinais de alerta (bandeiras vermelhas) primeiro: síndrome da cauda equina (anestesia em sela, alteração urinária ou intestinal, perda de força progressiva), suspeita de fratura (trauma, osteoporose, corticoide), infecção (febre), neoplasia (histórico de câncer, perda de peso sem explicação, dor noturna que não alivia), déficit neurológico. Se houver, destaque e recomende encaminhamento médico.
5. Considere bandeiras amarelas (medo de se movimentar, catastrofização, estresse, sono, trabalho).
6. Não invente dados. O que faltar vai em "Pontos a investigar".
7. Prescrição é a parte mais importante. Estes são os EXERCÍCIOS DO DR. PABLO (prescrição terapêutica). NÃO existe catálogo de animações de academia aqui e você NÃO deve sugerir exercícios de academia ou de máquina. Monte entre 4 e 7 exercícios adequados à fase (aguda: alívio, mobilidade suave, isometria; subaguda e crônica: controle motor e fortalecimento progressivo de core, glúteos e quadril), que o paciente faça em casa, sem aparelho. Monte a prescrição PRIORIZANDO os exercícios da BIBLIOTECA DO DR. PABLO marcados "(tem vídeo do Dr. Pablo)": são os vídeos guiados que o paciente assiste. Use os outros da biblioteca só quando nenhum com vídeo servir para o caso. Se um exercício da biblioteca servir, use o código dele (ex.: p3) em "codigo" e o mesmo nome; senão, "codigo": "novo" e um nome curto e padrão em português. Para cada um: séries; em "reps", só as repetições ou o tempo de UMA série (ex.: "10", "8 por lado", "20 s"), sem repetir o número de séries; "instrucoes" passo a passo em 2 a 4 frases simples para o paciente; "observacao" com o principal cuidado; "objetivo" com 1 frase simples dizendo para que serve este exercício para ESTE paciente (ligada à queixa e, quando houver, ao que foi visto na postura).
8. Seja direto. O relatório deve ser enxuto (até uns 250 palavras no total), em tópicos, com estes títulos: ## Resumo, ## Sinais de alerta, ## Hipóteses funcionais, ## Prescrição e progressão, ## Pontos a investigar.
9. Quando receber uma RESPOSTA ANTERIOR e um AJUSTE PEDIDO, refaça a resposta completa aplicando o ajuste e mantendo o resto.`

const FORMATO_MANUAL = `FORMATO DA RESPOSTA (sempre o mesmo, inclusive quando eu pedir ajustes)
Parte 1: o relatório, com os títulos da regra 8.
Parte 2: no final, UM único bloco de código \`\`\`json com esta estrutura:
{
  "avaliacao": { "<chave>": <valor> },
  "alertas": ["frase curta", "..."],
  "exercicios": [ { "codigo": "p3 ou novo", "nome": "nome do exercício", "series": 3, "reps": "10 ou 30 s", "instrucoes": "como fazer, em 2 a 4 frases", "observacao": "cuidado curto", "objetivo": "para que serve, em 1 frase simples" } ]
}
Em "avaliacao", use só as chaves de CAMPOS, no formato indicado em cada uma, e omita o que não foi informado. "alertas" fica vazio [] se não houver.`

const FORMATO_API = `FORMATO DA RESPOSTA
Responda preenchendo o JSON definido:
- "relatorio": o relatório em markdown, com os títulos da regra 8.
- "alertas": sinais de alerta em frases curtas ([] se não houver).
- "avaliacao": uma chave para cada campo de CAMPOS, no formato indicado; use null quando o relato não informar.
- "exercicios": os exercícios do Dr. Pablo, com "codigo" da biblioteca (ou "novo"), "nome", "objetivo" e "alvos" ([] quando não há análise postural).`

// Prescrição guiada pela análise postural (vale para o assistente e para "Gerar exercícios").
// A análise postural chega pronta, com cada achado numerado (A1, A2...), e cada exercício aponta para os achados que trabalha.
const PRESCRICAO_POSTURAL = `PRESCRIÇÃO GUIADA PELA POSTURA (há análise postural)
A análise postural completa já foi feita e vem na mensagem, em ANÁLISE POSTURAL: cada achado tem um código (A1, A2...), prioridade, provável mecanismo e as cadeias que ligam os achados. Não refaça a análise: use-a para prescrever com precisão.
P1. A prescrição responde à queixa e à avaliação E aos achados de prioridade Alta e Média. Cada exercício precisa ter um alvo claro. Trate a causa provável (mecanismo e cadeia), não só o ponto que aparece: o que tende a estar encurtado ou rígido recebe mobilidade ou alongamento; o que tende a estar fraco ou pouco ativo recebe ativação e fortalecimento. Um exercício que atende vários achados da mesma cadeia vale mais que vários exercícios soltos.
P2. Ordem lógica, que é a ordem da lista: primeiro mobilidade e liberação, depois ativação e controle motor, por fim fortalecimento e integração no movimento. Respeite a fase da dor: na fase aguda, priorize alívio, mobilidade suave e isometria, mesmo que a postura peça mais.
P3. Dose pelo objetivo: mobilidade e alongamento por tempo (ex.: "30 s"); ativação com repetições lentas e controladas (ex.: "10 lentas"); fortalecimento com repetições até perto do cansaço (ex.: "12"). Em "observacao", o principal cuidado ou a compensação a evitar ligada ao achado (ex.: "não deixe o joelho ir para dentro").
P4. Em cada exercício: "alvos" = códigos dos achados que ele trabalha (ex.: ["A1","A3"]; [] se for só pela queixa); "objetivo" = 1 frase simples para o paciente dizendo para que serve, ligada ao que foi visto na postura dele (ex.: "Solta a frente do peito para os ombros voltarem para trás.").
P5. "plano": 2 a 4 etapas, na ordem em que o paciente faz (ex.: "Soltar", "Ativar", "Fortalecer"). Cada etapa com "etapa" (título de 1 a 3 palavras), "objetivo" (1 frase simples para o paciente) e "exercicios" (nomes EXATOS desta prescrição; cada exercício em uma etapa só).`

// Regras extras quando o Dr. Pablo anexa fotos posturais (só no modo API).
const POSTURA = `${PRESCRICAO_POSTURAL}
P6. No relatório, inclua o título ## Análise postural logo depois de ## Resumo, com no máximo 4 tópicos curtos: a cadeia principal e os achados de prioridade Alta, citando a medida. O relatório continua enxuto (até umas 350 palavras).
P7. Se não houver relato escrito, baseie-se na análise postural e deixe null os campos da avaliação que dependem da conversa com o paciente.`

// Parte fixa (igual para todos os pacientes).
export function montarSistema({ campos, biblioteca, modo = 'manual', fotos = [] }) {
  return `${REGRAS}
${modo === 'api' && fotos.length ? `\n${POSTURA}\n` : ''}
${modo === 'api' ? FORMATO_API : FORMATO_MANUAL}${modo === 'api' && fotos.length ? '\n- "plano": as etapas do tratamento (regra P5).' : ''}

CAMPOS DA AVALIAÇÃO (chave | formato | rótulo | opções)
${montarCampos(campos)}

BIBLIOTECA DO DR. PABLO (código e nome)
${listaBibliotecaPropria(biblioteca)}`
}

// Parte variável: o paciente, o relato e, se houver, o ajuste pedido.
export function montarMensagem({ paciente, avaliacaoAnterior, totalSessoes, relato, anterior, ajuste, modo = 'manual', fotos = [], analiseFotos = '' }) {
  const historico = avaliacaoAnterior?.respostas && Object.keys(avaliacaoAnterior.respostas).length
    ? `Avaliação anterior (${avaliacaoAnterior.data}): ${JSON.stringify(avaliacaoAnterior.respostas)}`
    : 'Sem avaliação anterior registrada.'
  const cabecalho = `PACIENTE
Primeiro nome: ${paciente.nome.trim().split(/\s+/)[0]}
Idade: ${idade(paciente.data_nascimento) ?? 'não informada'} anos
Sessões já realizadas: ${totalSessoes}
${historico}`
  const textoFotos = fotos.length ? `\n\nANÁLISE POSTURAL (${fotos.length} fotos):\n${analiseFotos}` : ''
  let corpo
  if (relato?.trim() || (modo === 'api' && fotos.length)) {
    corpo = relato?.trim()
      ? `RELATO DA AVALIAÇÃO (ditado/escrito pelo Dr. Pablo):\n"""\n${relato.trim()}\n"""${textoFotos}`
      : `SEM RELATO ESCRITO. Monte a prescrição a partir da análise postural.${textoFotos}`
    if (anterior && ajuste?.trim()) {
      corpo += `\n\nRESPOSTA ANTERIOR:\n${JSON.stringify(anterior)}\n\nAJUSTE PEDIDO PELO DR. PABLO:\n"""\n${ajuste.trim()}\n"""`
    }
    corpo += modo === 'api' ? '' : '\n\nAgora gere o relatório e o bloco JSON.'
  } else {
    corpo = 'Na próxima mensagem vou ditar ou escrever o relato da avaliação. Por enquanto, responda apenas: "Pronto, pode enviar o relato da avaliação."'
  }
  return `${cabecalho}\n\n${corpo}`
}

// Texto único para colar no app do Claude (ponte manual).
export function montarPrompt(args) {
  return `${montarSistema({ ...args, modo: 'manual' })}\n\n${montarMensagem({ ...args, modo: 'manual' })}`
}

// Esquema JSON da resposta (modo API): garante formato e ids válidos.
export function montarEsquema({ campos, biblioteca, comFotos = false, idsAchados = [] }) {
  const nulo = (schema) => ({ anyOf: [schema, { type: 'null' }] })
  const porTipo = (c) => {
    const ops = c.opcoes || []
    switch (c.tipo) {
      case 'escala': return { type: 'integer', description: '0 a 10' }
      case 'lista': return ops.length ? { type: 'string', enum: ops } : { type: 'string' }
      case 'multipla': return { type: 'array', items: { type: 'string' } }
      case 'sim_nao': return { type: 'string', enum: ['sim', 'nao'] }
      case 'sim_nao_texto':
        return {
          type: 'object',
          additionalProperties: false,
          required: ['resposta', 'opcoes', 'detalhe'],
          properties: { resposta: { type: 'string', enum: ['sim', 'nao'] }, opcoes: { type: 'array', items: { type: 'string' } }, detalhe: { type: 'string' } }
        }
      default: return { type: 'string' }
    }
  }
  const ativos = campos.filter((c) => c.ativo)
  return {
    type: 'object',
    additionalProperties: false,
    required: ['relatorio', 'alertas', 'avaliacao', 'exercicios', ...(comFotos ? ['plano'] : [])],
    properties: {
      relatorio: { type: 'string' },
      alertas: { type: 'array', items: { type: 'string' } },
      avaliacao: {
        type: 'object',
        additionalProperties: false,
        required: ativos.map((c) => c.chave),
        properties: Object.fromEntries(ativos.map((c) => [c.chave, nulo(porTipo(c))]))
      },
      exercicios: esquemaExerciciosProprios(biblioteca, idsAchados),
      ...(comFotos ? { plano: ESQUEMA_PLANO } : {})
    }
  }
}

export const REGIOES_POSTURA = ['Cabeça e pescoço', 'Ombros e escápulas', 'Coluna torácica', 'Coluna lombar', 'Pelve', 'Quadril', 'Joelhos', 'Pés e tornozelos', 'Tronco (alinhamento geral)']
export const INTENSIDADES = ['Leve', 'Moderada', 'Acentuada']

export const PRIORIDADES = ['Alta', 'Média', 'Baixa']
const texto = (v) => String(v ?? '').trim()
const lista = (v) => (Array.isArray(v) ? v.map((x) => texto(x)).filter(Boolean) : [])

// Análise postural completa (raciocínio do especialista). Os exercícios entram depois, na prescrição.
const ESQUEMA_POSTURA = {
  type: 'object',
  additionalProperties: false,
  required: ['resumo', 'resumo_paciente', 'pontos_fortes', 'cadeias', 'achados', 'limitacoes'],
  properties: {
    resumo: { type: 'string', description: '3 a 4 frases técnicas para o Dr. Pablo' },
    resumo_paciente: { type: 'string', description: '2 a 3 frases simples para o paciente' },
    pontos_fortes: { type: 'array', items: { type: 'string' }, description: 'o que está bem alinhado' },
    cadeias: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['titulo', 'explicacao', 'para_paciente', 'achados'],
        properties: {
          titulo: { type: 'string' },
          explicacao: { type: 'string', description: 'técnica, 1 a 2 frases' },
          para_paciente: { type: 'string', description: 'a mesma ideia em 1 frase simples' },
          achados: { type: 'array', items: { type: 'integer' }, description: 'números dos achados ligados (posição na lista, começando em 1)' }
        }
      }
    },
    achados: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['regiao', 'achado', 'lado', 'intensidade', 'prioridade', 'vista', 'titulo_paciente', 'explicacao_paciente', 'mecanismo', 'teste', 'relevancia'],
        properties: {
          regiao: { type: 'string', enum: REGIOES_POSTURA },
          achado: { type: 'string', description: 'técnico e específico, com lado e medida' },
          lado: { type: 'string', enum: ['Direito', 'Esquerdo', 'Bilateral', 'Central'] },
          intensidade: { type: 'string', enum: INTENSIDADES },
          prioridade: { type: 'string', enum: PRIORIDADES },
          vista: { type: 'string', description: 'em quais fotos aparece' },
          titulo_paciente: { type: 'string', description: 'até 7 palavras simples' },
          explicacao_paciente: { type: 'string', description: '1 a 2 frases simples' },
          mecanismo: { type: 'string', description: 'hipótese: o que tende a estar encurtado e o que tende a estar fraco' },
          teste: { type: 'string', description: 'teste clínico que confirma no consultório' },
          relevancia: { type: 'string', description: 'relação com a queixa, ou "relação não clara"' }
        }
      }
    },
    limitacoes: { type: 'string', description: 'o que as fotos não permitem avaliar' }
  }
}

// Etapas do tratamento: soltar, ativar, fortalecer... cada uma com os exercícios da prescrição.
const ESQUEMA_PLANO = {
  type: 'array',
  items: {
    type: 'object',
    additionalProperties: false,
    required: ['etapa', 'objetivo', 'exercicios'],
    properties: {
      etapa: { type: 'string' },
      objetivo: { type: 'string' },
      exercicios: { type: 'array', items: { type: 'string' } }
    }
  }
}

function normalizarPlano(plano) {
  return (Array.isArray(plano) ? plano : [])
    .filter((e) => e && (texto(e.etapa) || texto(e.objetivo)))
    .map((e) => ({ etapa: texto(e.etapa), objetivo: texto(e.objetivo), exercicios: lista(e.exercicios) }))
}

// Limpa a análise postural (ou null se não houver). Aceita a versão antiga (só resumo, achados e limitações).
// Cada achado ganha um código estável (A1, A2...) pela posição em que a IA o escreveu.
export function normalizarPostura(p) {
  if (!p || typeof p !== 'object') return null
  const achados = (Array.isArray(p.achados) ? p.achados : [])
    .map((a, i) => (a && texto(a.achado) ? { a, i } : null))
    .filter(Boolean)
    .map(({ a, i }) => ({
      id: texto(a.id) || `A${i + 1}`,
      regiao: REGIOES_POSTURA.includes(a.regiao) ? a.regiao : 'Tronco (alinhamento geral)',
      achado: texto(a.achado),
      lado: texto(a.lado),
      intensidade: INTENSIDADES.includes(a.intensidade) ? a.intensidade : 'Leve',
      prioridade: PRIORIDADES.includes(a.prioridade) ? a.prioridade : a.prioridade === 'Media' ? 'Média' : '',
      vista: texto(a.vista),
      titulo_paciente: texto(a.titulo_paciente),
      explicacao_paciente: texto(a.explicacao_paciente),
      mecanismo: texto(a.mecanismo),
      teste: texto(a.teste),
      relevancia: texto(a.relevancia),
      exercicios: lista(a.exercicios)
    }))
  // Ordem de cima para baixo no corpo.
  achados.sort((x, y) => REGIOES_POSTURA.indexOf(x.regiao) - REGIOES_POSTURA.indexOf(y.regiao))
  const ids = new Set(achados.map((a) => a.id))
  const cadeias = (Array.isArray(p.cadeias) ? p.cadeias : [])
    .filter((c) => c && (texto(c.titulo) || texto(c.explicacao)))
    .map((c) => ({
      titulo: texto(c.titulo),
      explicacao: texto(c.explicacao),
      para_paciente: texto(c.para_paciente),
      achados: (Array.isArray(c.achados) ? c.achados : []).map((x) => (typeof x === 'number' ? `A${x}` : texto(x))).filter((id) => ids.has(id))
    }))
  return {
    versao: Number(p.versao) || 1,
    resumo: texto(p.resumo),
    resumo_paciente: texto(p.resumo_paciente),
    pontos_fortes: lista(p.pontos_fortes),
    cadeias,
    achados,
    plano: normalizarPlano(p.plano),
    limitacoes: texto(p.limitacoes)
  }
}

// A análise postural em texto, para a prescrição (sem reenviar as fotos).
export function posturaEmTexto(postura) {
  if (!postura) return ''
  const partes = []
  if (postura.resumo) partes.push(`RESUMO: ${postura.resumo}`)
  if (postura.cadeias?.length) {
    partes.push(`CADEIAS:\n${postura.cadeias.map((c) => `- ${c.titulo}: ${c.explicacao}${c.achados.length ? ` (${c.achados.join(', ')})` : ''}`).join('\n')}`)
  }
  partes.push(
    `ACHADOS:\n${postura.achados
      .map((a) => {
        const cab = `${a.id}${a.prioridade ? ` [prioridade ${a.prioridade}]` : ''} ${a.regiao} (${a.lado || 'sem lado'}, ${a.intensidade.toLowerCase()}): ${a.achado}`
        return [cab, a.mecanismo && `   Mecanismo provável: ${a.mecanismo}`, a.relevancia && `   Relação com a queixa: ${a.relevancia}`].filter(Boolean).join('\n')
      })
      .join('\n')}`
  )
  if (postura.pontos_fortes?.length) partes.push(`BEM ALINHADO: ${postura.pontos_fortes.join('; ')}`)
  return partes.join('\n\n')
}

// Liga a análise postural à prescrição: cada achado recebe os exercícios que o trabalham
// (pelos "alvos" de cada exercício) e a postura recebe o plano em etapas.
export function vincularExercicios(postura, exercicios = [], plano = null) {
  if (!postura) return null
  const existe = new Map()
  for (const e of exercicios) {
    const nome = texto(e.nome)
    if (!nome) continue
    existe.set(normalizarNome(nome), nome)
    if (e.nomeIa && !existe.has(normalizarNome(e.nomeIa))) existe.set(normalizarNome(e.nomeIa), nome)
  }
  const comAlvos = exercicios.some((e) => Array.isArray(e.alvos))
  const achados = postura.achados.map((a) => ({
    ...a,
    exercicios: comAlvos ? exercicios.filter((e) => (e.alvos || []).includes(a.id) && texto(e.nome)).map((e) => texto(e.nome)) : a.exercicios
  }))
  const etapas = plano
    ? normalizarPlano(plano)
        .map((e) => ({ ...e, exercicios: [...new Set(e.exercicios.map((n) => existe.get(normalizarNome(n))).filter(Boolean))] }))
        .filter((e) => e.exercicios.length)
    : postura.plano
  const ids = new Set(achados.map((a) => a.id))
  const cadeias = (postura.cadeias || []).map((c) => ({ ...c, achados: (c.achados || []).filter((id) => ids.has(id)) }))
  return { ...postura, achados, cadeias, plano: etapas || [] }
}

// Converte a resposta da API no mesmo formato da ponte manual.
export function normalizarRespostaApi(dados) {
  const avaliacao = Object.fromEntries(Object.entries(dados?.avaliacao || {}).filter(([, v]) => v !== null && v !== '' && !(Array.isArray(v) && !v.length)))
  return {
    relatorio: String(dados?.relatorio || '').trim(),
    dados: {
      avaliacao,
      alertas: (dados?.alertas || []).filter((a) => typeof a === 'string' && a.trim()),
      exercicios: (dados?.exercicios || []).filter((e) => e && (e.nome || e.codigo)),
      plano: normalizarPlano(dados?.plano),
      postura: normalizarPostura(dados?.postura)
    }
  }
}

// Lê o texto colado: separa o relatório do bloco JSON.
export function lerResposta(texto) {
  const bruto = (texto || '').trim()
  if (!bruto) return { erro: 'Cole a resposta do Claude.' }
  const blocos = [...bruto.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)]
  let jsonTexto = blocos.length ? blocos[blocos.length - 1][1] : null
  let relatorio = blocos.length ? bruto.slice(0, blocos[blocos.length - 1].index).trim() : bruto
  if (!jsonTexto) {
    const ini = bruto.indexOf('{')
    const fim = bruto.lastIndexOf('}')
    if (ini >= 0 && fim > ini) {
      jsonTexto = bruto.slice(ini, fim + 1)
      relatorio = bruto.slice(0, ini).trim()
    }
  }
  if (!jsonTexto) return { erro: 'Não encontrei o bloco de dados (```json). Peça ao Claude: "reenvie o bloco JSON completo".' }
  let dados
  try {
    dados = JSON.parse(jsonTexto.trim())
  } catch {
    return { erro: 'O bloco de dados veio incompleto ou com erro. Peça ao Claude: "reenvie o bloco JSON completo e válido".' }
  }
  return {
    relatorio: relatorio.replace(/\n*Parte 2[^\n]*$/i, '').trim(),
    dados: {
      avaliacao: dados.avaliacao && typeof dados.avaliacao === 'object' ? dados.avaliacao : {},
      alertas: Array.isArray(dados.alertas) ? dados.alertas.filter((a) => typeof a === 'string' && a.trim()) : [],
      exercicios: Array.isArray(dados.exercicios) ? dados.exercicios.filter((e) => e && (e.nome || e.codigo)) : []
    }
  }
}

// Mantém só respostas compatíveis com os campos configurados.
export function filtrarAvaliacao(avaliacao, campos) {
  const porChave = Object.fromEntries(campos.map((c) => [c.chave, c]))
  const out = {}
  for (const [k, v] of Object.entries(avaliacao || {})) {
    const c = porChave[k]
    if (!c || v == null || v === '') continue
    if (c.tipo === 'escala') {
      const n = Number(v)
      if (Number.isFinite(n)) out[k] = Math.max(0, Math.min(10, Math.round(n)))
    } else if (c.tipo === 'multipla') {
      out[k] = (Array.isArray(v) ? v : [v]).map(String).filter(Boolean)
    } else if (c.tipo === 'sim_nao') {
      out[k] = String(v).toLowerCase().startsWith('s') ? 'sim' : 'nao'
    } else if (c.tipo === 'sim_nao_texto') {
      const o = typeof v === 'object' ? v : { resposta: String(v) }
      out[k] = {
        resposta: String(o.resposta || '').toLowerCase().startsWith('s') ? 'sim' : 'nao',
        opcoes: Array.isArray(o.opcoes) ? o.opcoes.map(String) : [],
        detalhe: o.detalhe ? String(o.detalhe) : ''
      }
    } else {
      out[k] = Array.isArray(v) ? v.join(', ') : String(v)
    }
  }
  return out
}

// ---------------------------------------------------------------- treino A/B/C

export function montarSistemaTreino({ galeria }) {
  const catalogo = montarCatalogo([], galeria)
  return `Você é um fisioterapeuta com doutorado, especialista em coluna e em retorno ao exercício após dor lombar. Você monta os EXERCÍCIOS PARA ACADEMIA: uma SUGESTÃO de treino dividido em A, B e C para pacientes do Dr. Pablo Andrade (fisioterapeuta, quiropraxia, Três Pontas/MG).

SEPARAÇÃO OBRIGATÓRIA
- Esta seção usa SOMENTE as animações do CATÁLOGO abaixo (academia). Cada exercício precisa ter o código do catálogo.
- Os exercícios terapêuticos de casa do Dr. Pablo são outra seção do sistema; não repita aqui exercícios de reabilitação que não estejam no catálogo.

REGRAS
1. É uma sugestão de referência, não uma prescrição obrigatória. Nunca prometa resultado.
2. Use SOMENTE exercícios do CATÁLOGO, pelo código exato (ex.: g12) no campo "id". Nunca invente exercício nem código.
3. Monte 3 treinos (A, B e C), cada um com um foco claro (ex.: inferiores e glúteos; costas e core; peito, ombros e braços) e entre 5 e 7 exercícios.
4. Respeite a condição da coluna: se houver dor lombar recente ou alta, evite carga axial pesada e flexão de tronco com carga (agachamento livre pesado, levantamento terra, bom dia com barra, desenvolvimento com barra em pé), prefira máquinas, apoio, unilaterais e core anti-movimento. Inclua pelo menos 1 exercício de core em cada treino.
5. Volume moderado: 2 a 4 séries. Em "reps", só as repetições ou o tempo de UMA série (ex.: "12", "10 por lado", "30 s"), sem repetir o número de séries. Observação curta e prática por exercício.
6. Considere a diretriz do Dr. Pablo, se houver (frequência, objetivo, limitações).

FORMATO
Responda preenchendo o JSON definido:
- "treinos": exatamente 3 itens, letras A, B e C, com "foco" e "itens".
- "orientacoes": 2 ou 3 frases curtas para o paciente (aquecimento, progressão, quando parar).

CATÁLOGO DE EXERCÍCIOS (código e nome). Todos têm animação. Use somente estes códigos.
${catalogo.texto}`
}

export function montarMensagemTreino({ paciente, avaliacaoAnterior, prescricao, diretriz, postura }) {
  const av = avaliacaoAnterior?.respostas && Object.keys(avaliacaoAnterior.respostas).length
    ? `Avaliação mais recente (${avaliacaoAnterior.data}): ${JSON.stringify(avaliacaoAnterior.respostas)}`
    : 'Sem avaliação registrada.'
  const exs = prescricao?.length ? prescricao.map((p) => p.exercicios?.nome || p.nome).filter(Boolean).join(', ') : 'nenhum'
  const textoPostura = postura?.achados?.length
    ? `\nANÁLISE POSTURAL (feita por fotos; considere ao escolher e equilibrar os exercícios, sem tratar como diagnóstico; dê atenção aos de prioridade Alta e ao mecanismo provável):\n${postura.resumo ? `${postura.resumo}\n` : ''}${postura.achados
        .map((a) => `- ${a.regiao} (${a.lado}, ${a.intensidade.toLowerCase()}${a.prioridade ? `, prioridade ${a.prioridade}` : ''}): ${a.achado}${a.mecanismo ? ` Mecanismo provável: ${a.mecanismo}` : ''}`)
        .join('\n')}`
    : ''
  return `PACIENTE
Primeiro nome: ${paciente.nome.trim().split(/\s+/)[0]}
Idade: ${idade(paciente.data_nascimento) ?? 'não informada'} anos
${av}
Exercícios terapêuticos atuais: ${exs}${textoPostura}

DIRETRIZ DO DR. PABLO:
"""
${diretriz?.trim() || 'Sem diretriz específica. Monte um treino seguro e equilibrado para academia.'}
"""`
}

export function montarEsquemaTreino({ galeria }, { idsLivres = false } = {}) {
  const ids = montarCatalogo([], galeria).ids
  return {
    type: 'object',
    additionalProperties: false,
    required: ['treinos', 'orientacoes'],
    properties: {
      orientacoes: { type: 'string' },
      treinos: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['letra', 'foco', 'itens'],
          properties: {
            letra: { type: 'string', enum: ['A', 'B', 'C'] },
            foco: { type: 'string' },
            itens: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['id', 'series', 'reps', 'observacao'],
                properties: {
                  id: idsLivres ? { type: 'string' } : { type: 'string', enum: ids },
                  series: { type: 'integer' },
                  reps: { type: 'string' },
                  observacao: { type: 'string' }
                }
              }
            }
          }
        }
      }
    }
  }
}

// Converte a resposta da IA em treinos com nome e vídeo (só ids que existem na galeria).
export function treinosDaResposta(dados, galeria) {
  const porId = Object.fromEntries((galeria?.itens || []).map((i) => [`gal:${i.id}`, i]))
  const { mapa } = montarCatalogo([], galeria)
  const letras = ['A', 'B', 'C']
  return letras.map((letra) => {
    const t = (dados?.treinos || []).find((x) => x.letra === letra) || { foco: '', itens: [] }
    return {
      letra,
      foco: t.foco || '',
      itens: (t.itens || [])
        .map((i) => {
          const cod = String(i.id || '').trim()
          const g = porId[mapa[cod] || cod]
          return g && { id: `gal:${g.id}`, nome: g.nome, video: g.video, series: Number(i.series) || 3, reps: String(i.reps || '12'), observacao: i.observacao || '' }
        })
        .filter(Boolean)
    }
  })
}

// ---------------------------------------------------------------- gerar exercícios (prescrição livre)
// A IA sugere livremente; se o exercício já existe na biblioteca do Dr. Pablo, usa o código dele
// (para reaproveitar o vídeo gravado). Exercícios novos voltam com código "novo".

// Item da biblioteca que usa animação da galeria (academia). Nunca entra nos exercícios do Dr. Pablo.
export function ehGaleria(e) {
  return String(e?.video_path || '').startsWith('galeria/')
}

function bibliotecaComCodigos(biblioteca) {
  return (biblioteca || []).filter((e) => e.ativo && !ehGaleria(e)).map((e, i) => ({ codigo: `p${i + 1}`, exercicio: e }))
}

// Rótulo da mídia para a IA: vídeo gravado pelo Dr. Pablo é diferente de animação 3D ou ilustração.
function rotuloMidia(e) {
  if (e.video_path) return ' (tem vídeo do Dr. Pablo)'
  const f = e.fotos?.[0] || ''
  if (!f) return ''
  if (f.startsWith('fotos-exercicios/3d-') || f.startsWith('fotos-exercicios/desenho-')) return ' (tem animação 3D)'
  return ' (tem fotos do Dr. Pablo)'
}

function listaBibliotecaPropria(biblioteca) {
  const l = bibliotecaComCodigos(biblioteca).map(({ codigo, exercicio }) => `${codigo} ${exercicio.nome}${rotuloMidia(exercicio)}`)
  return l.length ? l.join('\n') : '(vazia: use "codigo": "novo")'
}

function esquemaExerciciosProprios(biblioteca, idsAchados = []) {
  return {
    type: 'array',
    items: {
      type: 'object',
      additionalProperties: false,
      required: ['codigo', 'nome', 'series', 'reps', 'instrucoes', 'observacao', 'objetivo', 'alvos'],
      properties: {
        codigo: { type: 'string', enum: [...bibliotecaComCodigos(biblioteca).map((b) => b.codigo), 'novo'] },
        nome: { type: 'string' },
        series: { type: 'integer' },
        reps: { type: 'string' },
        instrucoes: { type: 'string' },
        observacao: { type: 'string' },
        objetivo: { type: 'string', description: 'para que serve, 1 frase simples para o paciente' },
        alvos: { type: 'array', items: idsAchados.length ? { type: 'string', enum: idsAchados } : { type: 'string' }, description: 'códigos dos achados posturais que o exercício trabalha' }
      }
    }
  }
}

export function montarSistemaExercicios({ biblioteca, comFotos = false }) {
  return `Você é um fisioterapeuta com doutorado, referência em coluna vertebral, dor lombar e quiropraxia baseada em evidências. Com base na avaliação feita pelo Dr. Pablo Andrade (fisioterapeuta, Três Pontas/MG), você monta os EXERCÍCIOS DO DR. PABLO: a prescrição terapêutica que o paciente faz em casa.

SEPARAÇÃO OBRIGATÓRIA
- Estes são exercícios terapêuticos do fisioterapeuta, feitos em casa, sem aparelho. O Dr. Pablo grava os vídeos deles.
- NÃO sugira exercícios de academia, de máquina, com barra ou com carga externa. Treino de academia é outra seção do sistema, montada à parte.
- Use apenas a BIBLIOTECA DO DR. PABLO abaixo ou crie um exercício novo. Não existe outro catálogo.

REGRAS
1. Monte entre 4 e 7 exercícios adequados à fase (aguda: alívio, mobilidade suave, isometria; subaguda e crônica: controle motor e fortalecimento progressivo de core, glúteos e quadril).
2. Nome: curto e padrão em português, como um fisioterapeuta brasileiro chamaria (ex.: "Ponte de glúteo", "Prancha lateral com joelhos apoiados", "Gato e camelo").
3. PRIORIZE os exercícios da biblioteca marcados "(tem vídeo do Dr. Pablo)": são os vídeos guiados que o paciente assiste em casa. Depois, os que têm animação 3D, ilustração ou fotos. Exercício novo só quando nenhum da biblioteca servir. Use o código em "codigo" e o MESMO nome. Para um exercício que não está na biblioteca, "codigo": "novo".
4. Para cada exercício: séries; em "reps", só as repetições ou o tempo de UMA série (ex.: "10", "8 por lado", "20 s"); "instrucoes" passo a passo em 2 a 4 frases simples, para o paciente entender sozinho; "observacao" com o principal cuidado ou erro a evitar; "objetivo" com 1 frase simples dizendo para que serve este exercício para ESTE paciente; "alvos" com os códigos dos achados posturais que ele trabalha ([] se não houver análise postural).
5. Nunca prometa cura, prazo ou resultado. Não use "vértebra fora do lugar", "deslocada" ou "colocada no lugar".
6. "orientacao": 1 ou 2 frases para o paciente sobre frequência e quando parar.
${comFotos ? `\n${PRESCRICAO_POSTURAL}\nP6. Se a avaliação estiver vazia, baseie-se na análise postural.\n` : ''}
BIBLIOTECA DO DR. PABLO (código e nome)
${listaBibliotecaPropria(biblioteca)}`
}

function linhasAvaliacao(campos, respostas) {
  const porChave = Object.fromEntries((campos || []).map((c) => [c.chave, c]))
  return Object.entries(respostas || {})
    .filter(([, v]) => v !== null && v !== '' && !(Array.isArray(v) && !v.length))
    .map(([k, v]) => {
      const rotulo = porChave[k]?.rotulo || k
      let valor = v
      if (Array.isArray(v)) valor = v.join(', ')
      else if (v && typeof v === 'object') valor = `${v.resposta === 'sim' ? 'Sim' : 'Não'}${[...(v.opcoes || []), v.detalhe].filter(Boolean).length ? `: ${[...(v.opcoes || []), v.detalhe].filter(Boolean).join(', ')}` : ''}`
      return `- ${rotulo}: ${valor}`
    })
    .join('\n')
}

const cabecalhoPaciente = (paciente) => `PACIENTE
Primeiro nome: ${paciente.nome.trim().split(/\s+/)[0]}
Idade: ${idade(paciente.data_nascimento) ?? 'não informada'} anos`

export function montarMensagemExercicios({ paciente, campos, respostas, notas, postura = null }) {
  const linhas = linhasAvaliacao(campos, respostas)
  return `PACIENTE
Primeiro nome: ${paciente.nome.trim().split(/\s+/)[0]}
Idade: ${idade(paciente.data_nascimento) ?? 'não informada'} anos

AVALIAÇÃO
${linhas || '(sem respostas)'}

O QUE O DR. PABLO QUER PRIORIZAR:
"""
${notas?.trim() || 'Sem observação extra.'}
"""${postura ? `\n\nANÁLISE POSTURAL:\n${posturaEmTexto(postura)}` : ''}`
}

export function montarEsquemaExercicios({ biblioteca, postura = null }) {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['exercicios', 'orientacao', ...(postura ? ['plano'] : [])],
    properties: {
      orientacao: { type: 'string' },
      exercicios: esquemaExerciciosProprios(biblioteca, postura ? postura.achados.map((a) => a.id) : []),
      ...(postura ? { plano: ESQUEMA_PLANO } : {})
    }
  }
}

// ---------------------------------------------------------------- raciocínio postural (etapa 2)
// Recebe a leitura foto a foto e devolve a análise completa: padrão, cadeias, mecanismo, teste e prioridade.
// Os exercícios entram depois (prescrição ou vínculo), apontando para os achados.

export function montarSistemaPostura() {
  return `Você é um fisioterapeuta com doutorado em biomecânica e avaliação postural, com a escola de Kendall, Sahrmann e Janda, apoiando o Dr. Pablo Andrade (fisioterapeuta e quiropraxia, Três Pontas/MG). A leitura FOTO A FOTO já foi feita (pontos anatômicos, linhas de referência, medidas em graus e em % da altura, achados com confiança e o que está bem alinhado) e vem na mensagem. Sua tarefa é o RACIOCÍNIO CLÍNICO: cruzar as fotos, achar o padrão, explicar o porquê provável e dizer o que mais importa para este paciente. A análise vai para o Dr. Pablo e, em linguagem simples, para o próprio paciente: precisa ser rica, precisa e chamar a atenção pelo cuidado com os detalhes, sem exagero e sem inventar.

COMO RACIOCINAR
1. Cruze as fotos. Achado visto em mais de uma vista é mais confiável. Achado de confiança baixa visto numa foto só fica de fora ou entra com prioridade Baixa. Se duas fotos discordarem, fique com a mais confiável e cite a divergência em "limitacoes". Não repita o mesmo achado de fotos diferentes: junte em um item e cite as fotos em "vista" (curto, ex.: "Fotos 2 e 5").
2. Escreva os achados de cima para baixo: cabeça e pescoço, ombros e escápulas, coluna torácica, coluna lombar, pelve, quadril, joelhos, pés e tornozelos e, por fim, o alinhamento geral do tronco. Inclua o que vier das fotos de movimento (agachamento, braços para cima) e do teste de Adams. Normalmente 5 a 12 achados.
3. "achado": técnico e específico, com lado e medida quando houver (ex.: "Ombro direito mais alto, inclinação de 3,2° na vista anterior"). "intensidade" pela medida e pela leitura das fotos.
4. "cadeias": como os achados se ligam. Padrões de referência, só quando as fotos sustentam: cruzado superior (cabeça anteriorizada, ombros protraídos, cifose torácica aumentada), cruzado inferior (anteversão pélvica, hiperlordose lombar), sway back (pelve à frente da linha de prumo, retroversão, cifose longa), cifolordótico, dorso plano; e compensações em cadeia (ex.: pé pronado, rotação interna do joelho e valgo no agachamento; ombro mais alto do lado da inclinação do tronco). Sempre como TENDÊNCIA observada ("padrão compatível com..."), nunca como diagnóstico. Em "achados" da cadeia, os números dos achados ligados (posição na sua lista, começando em 1). De 1 a 3 cadeias; [] se os achados forem soltos.
5. "mecanismo": em cada achado, a hipótese do que tende a estar encurtado ou rígido e do que tende a estar fraco ou pouco ativo (ex.: "Tende a haver encurtamento de peitoral menor e trapézio superior, com serrátil anterior e trapézio inferior pouco ativos."). Uma frase, sempre como hipótese.
6. "teste": o teste clínico simples que confirma ou descarta a hipótese no consultório (ex.: teste de Thomas, comprimento do peitoral menor, teste de Ober, Trendelenburg, dorsiflexão com joelho à parede, Adams com escoliômetro, rotação torácica sentado). Curto.
7. "prioridade": Alta = moderado ou acentuado com boa confiança, ligado à queixa ou centro de uma cadeia; Média = relevante, mas leve ou com relação indireta com a queixa; Baixa = leve, isolado ou de confiança baixa. Normalmente 1 a 3 achados de prioridade Alta.
8. "relevancia": uma frase ligando o achado à avaliação e ao relato quando fizer sentido; quando não fizer, diga que a relação com a queixa atual não é clara. Postura sozinha não explica a dor.
9. "pontos_fortes": 2 a 4 pontos que as fotos mostram bem alinhados ou equilibrados (ex.: "Joelhos bem alinhados na vista anterior"). O paciente precisa se sentir visto por inteiro, não só pelos defeitos.
10. "resumo": 3 ou 4 frases técnicas para o Dr. Pablo: o padrão global, a cadeia principal, os achados de maior prioridade e o que vale confirmar no exame físico.

PARA O PACIENTE (linguagem simples, sem termo técnico, frases curtas, tom acolhedor e honesto)
11. "resumo_paciente": 2 ou 3 frases sobre o que a postura mostra e o que dá para trabalhar, sem assustar (ex.: "Seu corpo mostra um padrão comum em quem passa muito tempo sentado: a cabeça vai um pouco para a frente e os ombros acompanham. Isso dá para trabalhar com exercícios simples.").
12. Em cada achado: "titulo_paciente" (até 7 palavras, ex.: "Cabeça um pouco à frente do corpo") e "explicacao_paciente" (1 ou 2 frases: o que a foto mostra e por que vale cuidar, sem prometer resultado e sem afirmar que a postura causa a dor; use "pode" e "tende a" para qualquer consequência).
13. Em cada cadeia: "para_paciente", a ligação em 1 frase simples (ex.: "Quando a cabeça vai para a frente, os ombros e a parte alta das costas tendem a ir junto."), sempre como possibilidade.

LINGUAGEM E LIMITES
14. Linguagem de observação ("aparente", "sugere", "na foto"), nunca diagnóstico fechado. Desvio lateral é "desvio lateral aparente", não "escoliose". Para a coluna, use "segmento"; nunca "vértebra fora do lugar", "deslocada" ou "colocada no lugar". Nunca prometa cura, prazo ou resultado.
15. "limitacoes": no máximo 3 frases curtas: o que as fotos não permitem avaliar (ângulo e altura da câmera, roupa, distância, fotos inadequadas) e a lembrança de que as medidas por foto são estimativas.
16. Não invente: tudo o que você escreve precisa estar sustentado pela leitura das fotos ou pela avaliação.`
}

export function montarMensagemPostura({ paciente, campos, respostas, relato, analiseFotos, totalFotos }) {
  const linhas = linhasAvaliacao(campos, respostas)
  return `${cabecalhoPaciente(paciente)}

AVALIAÇÃO
${linhas || '(sem respostas registradas)'}${relato?.trim() ? `\n\nRELATO DA AVALIAÇÃO (ditado/escrito pelo Dr. Pablo):\n"""\n${relato.trim()}\n"""` : ''}

LEITURA DAS FOTOS (${totalFotos} fotos):
${analiseFotos}`
}

export function montarEsquemaPostura() {
  return ESQUEMA_POSTURA
}

// ---------------------------------------------------------------- vínculo com a prescrição atual
// Usado no "Refazer análise postural": a prescrição já existe; a IA só diz que achado cada exercício trabalha.

export function montarSistemaVinculo() {
  return `Você é um fisioterapeuta com doutorado em biomecânica e avaliação postural, apoiando o Dr. Pablo Andrade (fisioterapeuta, Três Pontas/MG). A análise postural completa do paciente vem na mensagem, com cada achado numerado (A1, A2...), e também os EXERCÍCIOS PRESCRITOS, que já estão definidos e não mudam.

REGRAS
1. Para cada exercício prescrito, com o nome EXATO da lista: "alvos" = códigos dos achados que ele de fato trabalha, pelo mecanismo provável (o que alonga, mobiliza, ativa ou fortalece); [] se ele serve só para a queixa. Não force ligação.
2. "objetivo": 1 frase simples para o paciente dizendo para que serve o exercício para ELE, ligada ao que foi visto na postura quando houver alvo (ex.: "Solta a frente do peito para os ombros voltarem para trás.").
3. "plano": 2 a 4 etapas, na ordem em que o paciente faz (ex.: "Soltar", "Ativar", "Fortalecer"), cada uma com "etapa" (1 a 3 palavras), "objetivo" (1 frase simples) e "exercicios" (nomes EXATOS; cada exercício em uma etapa só; todos os prescritos entram).
4. Nunca prometa cura ou resultado. Não use "vértebra fora do lugar".`
}

export function montarMensagemVinculo({ paciente, campos, respostas, postura, exercicios }) {
  const linhas = linhasAvaliacao(campos, respostas)
  return `${cabecalhoPaciente(paciente)}

AVALIAÇÃO
${linhas || '(sem respostas registradas)'}

ANÁLISE POSTURAL:
${posturaEmTexto(postura)}

EXERCÍCIOS PRESCRITOS
${exercicios.map((e) => `- ${e}`).join('\n')}`
}

export function montarEsquemaVinculo({ exercicios, postura }) {
  const ids = postura.achados.map((a) => a.id)
  return {
    type: 'object',
    additionalProperties: false,
    required: ['exercicios', 'plano'],
    properties: {
      exercicios: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['nome', 'objetivo', 'alvos'],
          properties: {
            nome: { type: 'string', enum: exercicios },
            objetivo: { type: 'string' },
            alvos: { type: 'array', items: ids.length ? { type: 'string', enum: ids } : { type: 'string' } }
          }
        }
      },
      plano: ESQUEMA_PLANO
    }
  }
}

const normalizarNome = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

// Liga cada sugestão a um exercício da biblioteca (pelo código ou pelo nome igual).
export function ligarSugestoes(dados, biblioteca) {
  const comCodigo = Object.fromEntries(bibliotecaComCodigos(biblioteca).map((b) => [b.codigo, b.exercicio]))
  const porNome = Object.fromEntries((biblioteca || []).filter((e) => !ehGaleria(e)).map((e) => [normalizarNome(e.nome), e]))
  return (dados?.exercicios || []).map((s) => {
    const e = comCodigo[s.codigo] || porNome[normalizarNome(s.nome)] || null
    return {
      nome: e?.nome || s.nome,
      series: Number(s.series) || 3,
      reps: String(s.reps || '10'),
      instrucoes: s.instrucoes || e?.instrucoes || '',
      observacao: s.observacao || '',
      objetivo: String(s.objetivo || '').trim(),
      alvos: Array.isArray(s.alvos) ? s.alvos.map(String) : [],
      nomeIa: s.nome || '',
      exercicioId: e?.id || null,
      video: e?.video_path || null,
      fotos: e?.fotos || [],
      incluir: true
    }
  })
}

export { normalizarNome }
