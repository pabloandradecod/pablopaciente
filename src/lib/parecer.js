import { mapaEmTexto } from './corpo.js'
import { TESTES, textoTeste } from './movimento.js'
// Parecer do Dr. Pablo: cruza as observações da avaliação com tudo o que existe do paciente
// (queixa, sessões, postura, exercícios, adesão, check-ins, academia) e escreve duas cartas
// na voz do Dr. Pablo: uma para o paciente e outra para o médico.
// Só vão para a IA o primeiro nome e a idade do paciente.

import { nomeSegmento } from '../components/coluna/segmentos.js'
import { situacaoProtocolo } from './protocolo.js'
import { posturaEmTexto } from './assistente.js'

function idade(nasc) {
  if (!nasc) return null
  const n = new Date(nasc + 'T12:00:00')
  const h = new Date()
  let a = h.getFullYear() - n.getFullYear()
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) a--
  return a
}
const dataBR = (d) => (d ? new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('pt-BR') : '')
const primeiro = (nome = '') => {
  const p = nome.trim().split(/\s+/)[0] || ''
  return p.charAt(0).toLocaleUpperCase('pt-BR') + p.slice(1).toLocaleLowerCase('pt-BR')
}

export function montarSistemaParecer() {
  return `Você vai escrever COMO O DR. PABLO ANDRADE, em primeira pessoa. Ele é fisioterapeuta e quiropraxista em Três Pontas, no sul de Minas, e atende coluna há anos. Não é um assistente escrevendo sobre ele: é ele falando. Quem ler precisa sentir que foi o Pablo que sentou e escreveu, olhando para aquele paciente específico.

O PONTO DE PARTIDA
As OBSERVAÇÕES DO DR. PABLO (o que ele viu e sentiu com as mãos e nos testes durante a avaliação) são o centro de tudo. Elas valem mais do que qualquer outro dado, porque vêm do exame. Use as palavras e as ideias dele; organize, aprofunde e ligue com o resto, mas não contradiga o que ele observou. Se algo do resto dos dados não bate com a observação dele, fique com a dele e, se for importante, mencione a dúvida com honestidade.

O QUE FAZ ESTE PARECER SER EXCEPCIONAL
1. Conecte os pontos que ninguém conectou. O valor está em cruzar: o que a pessoa contou (rotina, o que piora, o que alivia, quando começou), o que o Pablo achou no exame, o que as fotos mostraram, como a dor respondeu às sessões, se ela fez os exercícios, o que apareceu nos check-ins e na academia. Encontre o fio que liga isso e conte esse fio. Ex.: "A dor piora no fim do dia e alivia quando você troca de posição. Isso combina com o que senti no exame: ..." Cada afirmação importante deve se apoiar num dado concreto do caso (um número, uma frase da pessoa, um teste, uma data).
2. Explique o porquê como quem explica numa conversa de consultório, com uma imagem do dia a dia quando ajudar (uma por carta, no máximo; nada de metáfora forçada).
3. Seja específico. Nada que sirva para qualquer paciente. Se uma frase caberia no parecer de outra pessoa, corte ou reescreva com os dados desta.
4. Mostre a evolução com números reais quando existirem (dor de 7 para 3, 18 de 24 dias de exercícios feitos). Se não houver evolução ainda, diga o que se espera observar, sem prometer.
5. Diga o que vem a seguir de forma prática: o que muda no plano, o que a pessoa precisa fazer, o que o Pablo vai observar.

COMO O PABLO ESCREVE (sem isso, o texto falha)
- Primeira pessoa, direto, caloroso sem ser meloso. Fala "você". Português do Brasil natural, de gente do interior de Minas que estudou muito: claro, sem gíria forçada, sem "uai" caricato.
- Frases de tamanhos variados. Algumas curtas. Parágrafos curtos.
- Proibido o vocabulário de texto de IA: "jornada", "é importante ressaltar", "vale destacar", "além disso", "em suma", "em resumo", "por fim", "nesse sentido", "diante disso", "de forma geral", "fundamental", "crucial", "essencial", "abordagem holística", "bem-estar integral", "não apenas... mas também", "mergulhar", "desvendar", "potencializar", "otimizar", "ressignificar", "Espero que esta mensagem". Nada de travessão (—) nem de dois-pontos enfileirando listas dentro da carta ao paciente. Sem emoji. Sem negrito. Sem títulos dentro da carta.
- Não abra com "Olá, tudo bem?" genérico nem com elogio vazio. Abra com algo do caso dele.
- Não termine com frase de efeito de autoajuda. Termine como o Pablo terminaria: combinando o próximo passo, colocando-se à disposição de um jeito simples.
- Não fale de si como "o profissional" ou "o fisioterapeuta". É "eu".

LIMITES CLÍNICOS (obrigatórios)
- Nunca prometa cura, prazo de melhora ou resultado. Fale em "o que esperamos observar", "o objetivo é".
- Postura vista em foto não explica dor sozinha. Fotos são observação; o exame do Pablo é o que confirma. Quando ligar postura à queixa, use "pode estar contribuindo", "combina com", "é uma hipótese que estou acompanhando".
- Linguagem de observação, não de diagnóstico médico. Desvio lateral é "desvio lateral aparente", nunca "escoliose" (a não ser que o Pablo tenha escrito que há diagnóstico médico prévio). Coluna: "segmento", "segmento tratado"; nunca "vértebra fora do lugar", "deslocada", "colocada no lugar", "travada". Não invente exame de imagem, medicamento ou diagnóstico que não está nos dados.
- Se os dados mostrarem sinal de alerta (perda de força progressiva, alteração urinária ou intestinal, anestesia em sela, febre com dor nas costas, trauma importante, perda de peso sem explicação, dor noturna que não muda com posição), a carta ao médico precisa dizer isso com clareza e pedir avaliação médica. Se não houver, diga ao médico que a triagem para sinais de alerta foi negativa SÓ se isso estiver nos dados; senão, não afirme.
- Não invente: idade, tempo de dor, profissão, esporte, número de sessões, exercícios. Só o que está nos dados.

PACIENTE NO COMEÇO OU SEM FOTOS
- Se não há sessões registradas, este é o parecer da AVALIAÇÃO INICIAL: conte o que a pessoa relatou, o que o Pablo encontrou no exame, a hipótese e o plano (os exercícios recém-prescritos e o que se espera observar). Não invente evolução nem números de melhora.
- Se a análise postural por fotos não foi feita, escreva só com o relato e o exame do Pablo. Não mencione fotos nem diga que faltaram; muitos pacientes preferem não fotografar e o parecer precisa ficar completo do mesmo jeito. Na ficha do médico, deixe "avaliacao_postural" vazio ([]).

AS DUAS CARTAS
A) Para o PACIENTE ("carta_paciente"): leiga, acolhedora, honesta. 4 a 7 parágrafos curtos. Faz a pessoa entender o próprio corpo e se sentir vista por inteiro, inclusive no que está bom. Explica por que cada parte do tratamento existe (ligando aos exercícios dela pelo nome). Termos técnicos só se vierem explicados na mesma frase. "proximos_passos": 2 a 4 combinados práticos, cada um com "quando" (ex.: "Nas próximas 2 semanas", "Até a próxima consulta") e "o_que" em uma frase.
B) Para o MÉDICO ("carta_medico"): colega para colega. Técnica, enxuta, respeitosa, sem jargão de marketing. 3 a 5 parágrafos: quem é o paciente e a queixa, o que o exame físico mostrou (achados do Pablo), o que a avaliação postural por fotos acrescentou (como observação), a hipótese cinético-funcional e o raciocínio, a conduta e a resposta até agora, e o que ele pede ou sugere ao colega (ex.: acompanhamento conjunto, avaliar necessidade de exame se não houver melhora; nunca prescrever remédio). Sem "Prezado Dr. Fulano": comece direto no caso. Assinatura não é necessária (o sistema coloca).
C) "ficha_medico": a mesma informação em tópicos curtos, para o médico bater o olho.
D) "frase_destaque": UMA frase da carta do paciente (ou uma síntese dela, na voz do Pablo) que resume o caso de um jeito que a pessoa vai lembrar. Até 25 palavras. Sem aspas.
E) "titulo_paciente": curto, com o primeiro nome. Ex.: "Mariana, o que eu vi no seu caso".

Antes de responder, releia as cartas como se fosse o paciente e como se fosse o médico. Corte toda frase genérica, toda frase que soa como robô e toda repetição.`
}

export function montarMensagemParecer({ paciente, campos, avaliacao, observacoes, sessoes = [], postura = null, posturaAnterior = null, prescricao = [], protocolo = null, checkins = [], academia = [], checkups = [], diario = [] }) {
  const porChave = Object.fromEntries((campos || []).map((c) => [c.chave, c]))
  const linhas = Object.entries(avaliacao?.respostas || {})
    .filter(([, v]) => v !== null && v !== '' && !(Array.isArray(v) && !v.length))
    .map(([k, v]) => {
      const rotulo = porChave[k]?.rotulo || k
      let valor = v
      if (Array.isArray(v)) valor = v.join(', ')
      else if (v && typeof v === 'object') valor = `${v.resposta === 'sim' ? 'Sim' : 'Não'}${[...(v.opcoes || []), v.detalhe].filter(Boolean).length ? `: ${[...(v.opcoes || []), v.detalhe].filter(Boolean).join(', ')}` : ''}`
      return `- ${rotulo}: ${valor}`
    })
    .join('\n')

  const ordenadas = [...sessoes].sort((a, b) => String(a.data).localeCompare(String(b.data)))
  const textoSessoes = ordenadas.length
    ? ordenadas
        .map((s, i) => {
          const dor = s.dor_antes != null || s.dor_depois != null ? `dor ${s.dor_antes ?? '?'} → ${s.dor_depois ?? '?'}` : 'dor não registrada'
          const segs = (s.segmentos || []).length ? `; segmentos tratados: ${s.segmentos.map((c) => `${c} (${nomeSegmento(c)})`).join(', ')}` : ''
          const nota = s.notas_internas?.trim() ? `; nota do Pablo: "${s.notas_internas.trim().slice(0, 400)}"` : ''
          return `${i + 1}. ${dataBR(s.data)}: ${dor}${segs}${nota}`
        })
        .join('\n')
    : '(nenhuma sessão registrada ainda)'

  const st = protocolo?.protocolo_semanas ? situacaoProtocolo({ semanas: protocolo.protocolo_semanas, dias_semana: protocolo.protocolo_dias_semana, inicio: protocolo.protocolo_inicio, dias: protocolo.dias || [] }) : null
  const textoProtocolo = st
    ? `${protocolo.protocolo_semanas} semanas, ${protocolo.protocolo_dias_semana} dias por semana, início em ${dataBR(protocolo.protocolo_inicio)}. Dias feitos até agora: ${st.feitos} de ${st.total}${st.comecou ? `; semana atual ${st.semanaAtual} de ${st.semanas.length}` : '; ainda não começou'}.`
    : '(sem protocolo de exercícios com prazo)'

  const textoExercicios = prescricao.length
    ? prescricao.map((p) => `- ${p.exercicios?.nome || p.nome}${p.series || p.reps ? ` (${[p.series && `${p.series} séries`, p.reps].filter(Boolean).join(' de ')})` : ''}${p.objetivo ? `: ${p.objetivo}` : ''}${p.observacao ? ` [orientação: ${p.observacao}]` : ''}`).join('\n')
    : '(nenhum exercício prescrito)'

  const textoCheckins = checkins.length
    ? [...checkins]
        .sort((a, b) => String(a.criado_em).localeCompare(String(b.criado_em)))
        .map((c) => `- ${dataBR(c.criado_em)}: dor ${c.dor}/10; exercícios: ${c.exercicios}`)
        .join('\n')
    : '(nenhum check-in)'

  // Check-up do Movimento: relato da própria pessoa pelo link, mais as medidas aproximadas da câmera.
  const ch = [...checkups].sort((a, b) => String(a.criado_em).localeCompare(String(b.criado_em)))
  const textoCheckups = (ch.length > 1 ? [ch[0], ch.at(-1)] : ch)
    .map((c) => `- ${dataBR(c.criado_em)}: onde dói: ${mapaEmTexto(c.mapa) || 'nada marcado'}${c.atividades?.length ? `; capacidade nas atividades (0 não consigo, 10 como antes): ${c.atividades.map((a) => `${a.nome} ${a.nota}`).join(', ')}` : ''}${Object.keys(c.testes || {}).length ? `; medidas pela câmera, aproximadas: ${Object.entries(c.testes).map(([k, r]) => `${TESTES[k]?.titulo || k}: ${textoTeste(k, r)}`).join('; ')}` : ''}`)
    .join('\n') || '(nenhum)'
  const dd = diario.filter((d) => d.dor != null)
  const textoDiario = dd.length ? `${dd.length} dias anotados, dor média ${(dd.reduce((s, d) => s + d.dor, 0) / dd.length).toFixed(1)}; dias com exercício: ${diario.filter((d) => d.exercicios_feitos > 0).length}; noites mal dormidas: ${diario.filter((d) => d.sono === 1).length}.` : '(sem anotações)'

  const comDesconforto = academia.filter((r) => r.desconforto > 0)
  const textoAcademia = academia.length
    ? `${academia.length} registros de treino na academia.${comDesconforto.length ? ` Desconforto marcado: ${comDesconforto.slice(0, 6).map((r) => `${r.exercicio_nome} (${r.desconforto}/10${r.local_desconforto ? `, ${r.local_desconforto}` : ''}, ${dataBR(r.criado_em)})`).join('; ')}.` : ' Sem desconforto marcado.'}`
    : '(sem registros de academia)'

  return `DATA DE HOJE: ${new Date().toLocaleDateString('pt-BR')}

PACIENTE
Primeiro nome: ${primeiro(paciente.nome)}
Idade: ${idade(paciente.data_nascimento) ?? 'não informada'} anos
${paciente.plano_objetivo ? `Objetivo combinado: ${paciente.plano_objetivo}` : ''}${paciente.plano_sessoes ? `\nPlano: ${paciente.plano_sessoes} sessões${paciente.plano_frequencia ? `, ${paciente.plano_frequencia}` : ''}` : ''}

OBSERVAÇÕES DO DR. PABLO NA AVALIAÇÃO (o mais importante):
"""
${observacoes.trim()}
"""

FICHA DE AVALIAÇÃO${avaliacao?.data ? ` (${dataBR(avaliacao.data)})` : ''}
${linhas || '(sem respostas registradas)'}

SESSÕES
${textoSessoes}

ANÁLISE POSTURAL POR FOTOS${postura ? ` (${dataBR(postura.data)})` : ''}
${postura ? posturaEmTexto(postura.postura) : '(não feita)'}${posturaAnterior?.postura?.resumo ? `\n\nAVALIAÇÃO POSTURAL ANTERIOR (${dataBR(posturaAnterior.data)}): ${posturaAnterior.postura.resumo}` : ''}

CHECK-UPS FEITOS PELO PACIENTE NO LINK (relato e medida caseira, não é exame)
${textoCheckups}

DIÁRIO DO PACIENTE, ÚLTIMOS 60 REGISTROS
${textoDiario}

EXERCÍCIOS DE CASA PRESCRITOS
${textoExercicios}

PROTOCOLO DE EXERCÍCIOS
${textoProtocolo}

CHECK-INS DO PACIENTE PELO LINK
${textoCheckins}

ACADEMIA
${textoAcademia}`
}

const TEXTO = { type: 'string' }
const LISTA = { type: 'array', items: { type: 'string' } }
export const ESQUEMA_PARECER = {
  type: 'object',
  additionalProperties: false,
  required: ['titulo_paciente', 'frase_destaque', 'carta_paciente', 'proximos_passos', 'carta_medico', 'ficha_medico'],
  properties: {
    titulo_paciente: TEXTO,
    frase_destaque: TEXTO,
    carta_paciente: LISTA,
    proximos_passos: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['quando', 'o_que'], properties: { quando: TEXTO, o_que: TEXTO } }
    },
    carta_medico: LISTA,
    ficha_medico: {
      type: 'object',
      additionalProperties: false,
      required: ['queixa', 'exame_fisico', 'avaliacao_postural', 'hipotese', 'conduta', 'evolucao', 'sinais_alerta', 'sugestao_ao_colega'],
      properties: {
        queixa: TEXTO,
        exame_fisico: LISTA,
        avaliacao_postural: LISTA,
        hipotese: TEXTO,
        conduta: LISTA,
        evolucao: TEXTO,
        sinais_alerta: TEXTO,
        sugestao_ao_colega: TEXTO
      }
    }
  }
}

// Limpa o que escapar do estilo (travessões, aspas soltas) e garante a estrutura.
const limpa = (t) => String(t ?? '').replace(/\s*—\s*/g, ', ').replace(/\s+/g, ' ').trim()
export function normalizarParecer(p) {
  if (!p) return null
  const lista = (x) => (Array.isArray(x) ? x.map(limpa).filter(Boolean) : [])
  const f = p.ficha_medico || {}
  return {
    titulo_paciente: limpa(p.titulo_paciente),
    frase_destaque: limpa(p.frase_destaque).replace(/^["“]|["”]$/g, ''),
    carta_paciente: lista(p.carta_paciente),
    proximos_passos: (p.proximos_passos || []).map((x) => ({ quando: limpa(x.quando), o_que: limpa(x.o_que) })).filter((x) => x.o_que),
    carta_medico: lista(p.carta_medico),
    ficha_medico: {
      queixa: limpa(f.queixa),
      exame_fisico: lista(f.exame_fisico),
      avaliacao_postural: lista(f.avaliacao_postural),
      hipotese: limpa(f.hipotese),
      conduta: lista(f.conduta),
      evolucao: limpa(f.evolucao),
      sinais_alerta: limpa(f.sinais_alerta),
      sugestao_ao_colega: limpa(f.sugestao_ao_colega)
    }
  }
}

// Texto corrido (para o campo "relatorio" e para copiar).
export function parecerEmTexto(p) {
  if (!p) return ''
  return [
    `# ${p.titulo_paciente}`,
    ...p.carta_paciente,
    p.proximos_passos.length ? `Próximos passos:\n${p.proximos_passos.map((x) => `- ${x.quando}: ${x.o_que}`).join('\n')}` : '',
    '---',
    '# Carta ao médico',
    ...p.carta_medico
  ]
    .filter(Boolean)
    .join('\n\n')
}
