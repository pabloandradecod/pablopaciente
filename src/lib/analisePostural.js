// Análise postural em três etapas, que convergem no fim:
// 1. leitura de cada foto (pontos, medidas e desvios, da cabeça aos pés);
// 2. raciocínio clínico (cadeias, mecanismo provável, teste para confirmar e prioridade);
// 3. exercícios ligados a cada achado (prescrição nova ou vínculo com a prescrição atual).
import { chamarAssistenteProfundo } from './api.js'
import { POR_LOTE, achadosEmTexto, montarEsquemaMarcacao, montarMensagemMarcacao, montarSistemaMarcacao, normalizarMarcacao } from './postura.js'
import { montarEsquemaPostura, montarMensagemPostura, montarSistemaPostura, normalizarPostura } from './assistente.js'

const SIMULTANEOS = 3

// Etapa 1: a IA marca os pontos e os desvios de cada foto.
// Até 20 fotos, em lotes de 4 (limite por pedido), com 3 lotes rodando ao mesmo tempo.
export async function marcarFotos(fotos, aoProgresso) {
  const lotes = []
  for (let i = 0; i < fotos.length; i += POR_LOTE) lotes.push({ inicio: i, fotos: fotos.slice(i, i + POR_LOTE) })
  const marcacoes = new Array(fotos.length)
  let custo = 0
  let prontas = 0
  aoProgresso?.(0, fotos.length)

  async function rodar(lote) {
    const r = await chamarAssistenteProfundo({
      sistema: montarSistemaMarcacao(),
      mensagem: montarMensagemMarcacao(lote.fotos.map((f) => f.vista), lote.inicio),
      esquema: montarEsquemaMarcacao(),
      imagens: lote.fotos.map((f) => ({ media_type: f.media_type, data: f.data, vista: f.vista }))
    })
    custo += r.custo_usd || 0
    const itens = Array.isArray(r.dados?.fotos) ? r.dados.fotos : []
    lote.fotos.forEach((f, k) => {
      const m = itens.find((x) => Number(x.foto) === k + 1) || itens[k]
      marcacoes[lote.inicio + k] = normalizarMarcacao(m, f.vista, f.proporcao)
    })
    prontas += lote.fotos.length
    aoProgresso?.(prontas, fotos.length)
  }

  const fila = [...lotes]
  const trabalhadores = Array.from({ length: Math.min(SIMULTANEOS, fila.length) }, async () => {
    while (fila.length) await rodar(fila.shift())
  })
  await Promise.all(trabalhadores)
  return { marcacoes, custo }
}

// Etapa 2: o raciocínio do especialista sobre a leitura das fotos.
export async function raciocinioPostural({ marcacoes, vistas, paciente, campos, respostas, relato }) {
  const r = await chamarAssistenteProfundo({
    sistema: montarSistemaPostura(),
    mensagem: montarMensagemPostura({
      paciente, campos, respostas, relato, analiseFotos: achadosEmTexto(marcacoes, vistas), totalFotos: vistas.length
    }),
    esquema: montarEsquemaPostura()
  })
  const postura = normalizarPostura({ ...(r.dados || {}), versao: 2 })
  if (!postura?.achados?.length && !postura?.resumo) throw new Error('A IA não devolveu a análise postural. Tente de novo.')
  return { postura, custo: r.custo_usd || 0 }
}

// Baixa as fotos de um relatório salvo (espaço privado) e prepara para a IA.
async function baixarFotos(salvas, aoProgresso) {
  const { urlsFotosPosturais } = await import('./api.js')
  const { reduzirFoto } = await import('./fotos.js')
  aoProgresso?.('Baixando as fotos...')
  const urls = await urlsFotosPosturais(salvas.map((f) => f.caminho))
  const fotos = []
  for (const f of salvas) {
    if (!urls[f.caminho]) throw new Error('Não consegui baixar uma das fotos.')
    const blob = await fetch(urls[f.caminho]).then((r) => {
      if (!r.ok) throw new Error('Não consegui baixar uma das fotos.')
      return r.blob()
    })
    const pronta = await reduzirFoto(new File([blob], 'foto.jpg', { type: blob.type || 'image/jpeg' }))
    URL.revokeObjectURL(pronta.previa)
    fotos.push({ ...pronta, vista: f.vista })
  }
  return fotos
}

// Refaz a análise postural de um relatório salvo com as três etapas, mantendo a prescrição atual:
// a IA só diz que achado cada exercício trabalha, para que serve e em que etapa entra.
// Salva o relatório e o "para que serve" de cada exercício prescrito.
export async function refazerAnalise({ relatorio, paciente, campos, respostas, aoProgresso }) {
  const api = await import('./api.js')
  const { montarEsquemaVinculo, montarMensagemVinculo, montarSistemaVinculo, normalizarNome, vincularExercicios } = await import('./assistente.js')
  const fotos = await baixarFotos(relatorio.fotos || [], aoProgresso)
  const vistas = fotos.map((f) => f.vista)
  const { marcacoes, custo: c1 } = await marcarFotos(fotos, (feitas, total) => aoProgresso?.(`Lendo cada foto, da cabeça aos pés (${feitas} de ${total})...`))
  aoProgresso?.('Raciocínio clínico: cadeias, mecanismo e prioridades...')
  const base = await raciocinioPostural({ marcacoes, vistas, paciente, campos, respostas })
  let custo = c1 + base.custo

  // Prescrição atual (ou, se não houver, os nomes guardados no relatório).
  const prescricao = await api.listarPrescricao(relatorio.paciente_id).catch(() => [])
  const nomes = [...new Set([
    ...prescricao.map((p) => p.exercicios?.nome),
    ...(prescricao.length ? [] : relatorio.resposta?.exercicios || [])
  ].map((n) => String(n || '').trim()).filter(Boolean))]

  let postura = base.postura
  if (nomes.length && postura.achados.length) {
    aoProgresso?.('Ligando cada exercício aos achados...')
    const r = await api.chamarAssistente({
      sistema: montarSistemaVinculo(),
      mensagem: montarMensagemVinculo({ paciente, campos, respostas, postura, exercicios: nomes }),
      esquema: montarEsquemaVinculo({ exercicios: nomes, postura })
    })
    custo += r.custo_usd || 0
    const vinculo = Array.isArray(r.dados?.exercicios) ? r.dados.exercicios : []
    postura = vincularExercicios(postura, vinculo, r.dados?.plano)
    // "Para que serve" em cada exercício prescrito.
    const objetivo = new Map(vinculo.map((v) => [normalizarNome(v.nome), String(v.objetivo || '').trim()]))
    for (const p of prescricao) {
      const o = objetivo.get(normalizarNome(p.exercicios?.nome))
      if (o && o !== p.objetivo) await api.atualizarPrescricao(p.id, { objetivo: o }).catch(() => {})
    }
  }

  const atualizado = await api.atualizarRelatorio(relatorio.id, {
    resposta: { ...(relatorio.resposta || {}), postura, marcacoes },
    relatorio: textoRelatorioPostural(postura)
  })
  return { relatorio: atualizado, postura, marcacoes, custo }
}

// Texto do relatório salvo a partir da análise.
export function textoRelatorioPostural(postura) {
  const partes = ['## Análise postural', postura.resumo].filter(Boolean)
  if (postura.pontos_fortes?.length) partes.push(`## O que está bem\n${postura.pontos_fortes.map((p) => `- ${p}`).join('\n')}`)
  if (postura.cadeias?.length) partes.push(`## Como os achados se ligam\n${postura.cadeias.map((c) => `- **${c.titulo}**: ${c.explicacao}`).join('\n')}`)
  const achados = postura.achados
    .map((a) => {
      const cab = `- ${a.regiao} (${a.lado}, ${a.intensidade.toLowerCase()}${a.prioridade ? `, prioridade ${a.prioridade.toLowerCase()}` : ''}): ${a.achado}`
      const extra = [
        a.mecanismo && `  Mecanismo provável: ${a.mecanismo}`,
        a.teste && `  Para confirmar: ${a.teste}`,
        a.exercicios?.length && `  Exercícios: ${a.exercicios.join(', ')}`
      ].filter(Boolean)
      return [cab, ...extra].join('\n')
    })
    .join('\n')
  if (achados) partes.push(`## Achados\n${achados}`)
  if (postura.plano?.length) partes.push(`## Plano de tratamento\n${postura.plano.map((e, i) => `${i + 1}. **${e.etapa}**: ${e.objetivo} (${e.exercicios.join(', ')})`).join('\n')}`)
  if (postura.limitacoes) partes.push(`## Limitações das fotos\n${postura.limitacoes}`)
  return partes.join('\n\n')
}

// Custo aproximado (US$) para refazer uma análise com n fotos.
export function custoRefazer(n) {
  return 0.06 * n + 0.12
}
