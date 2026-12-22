// "Quem chamar hoje": monta a lista de pacientes para contato a partir das sessões,
// dos check-ins feitos pelo link e dos contatos já registrados.
// Cada paciente aparece em uma categoria só (a mais importante).

import { situacaoProtocolo } from './protocolo.js'

const DIA = 86400000
const dias = (a, b) => Math.floor((b - a) / DIA)
const data = (s) => new Date(String(s).length <= 10 ? `${s}T12:00:00` : s)

export const CATEGORIAS = {
  piorou: { titulo: 'Dor subiu', descricao: 'Responderam no link com dor mais alta do que no fim da última sessão.', cor: 'alerta' },
  parou: { titulo: 'Pararam os exercícios', descricao: 'Disseram no check-in que não conseguiram fazer os exercícios.', cor: 'destaque' },
  sumiu: { titulo: 'Sem retorno há 3 semanas ou mais', descricao: 'Plano em andamento e sem sessão recente.', cor: 'petroleo' },
  manutencao: { titulo: 'Plano concluído: reavaliação ou manutenção', descricao: 'Terminaram o plano há algum tempo. Bom momento para uma reavaliação.', cor: 'petroleo' },
  reavaliacao: { titulo: 'Pediram reavaliação', descricao: 'Terminaram o protocolo de exercícios e pediram a reavaliação pelo link.', cor: 'alerta' },
  protocolo_fim: { titulo: 'Protocolo terminou', descricao: 'O prazo do protocolo de exercícios acabou. Hora de chamar para reavaliar.', cor: 'destaque' },
  protocolo_parado: { titulo: 'Protocolo parado', descricao: 'Estão no meio do protocolo e não marcam dia feito há 6 dias ou mais.', cor: 'destaque' },
  checkin: { titulo: 'Saber como está depois da sessão', descricao: 'A última sessão foi há 6 a 20 dias. Vale perguntar como a pessoa está.', cor: 'cinza' }
}
export const ORDEM = ['piorou', 'reavaliacao', 'protocolo_fim', 'parou', 'protocolo_parado', 'sumiu', 'manutencao', 'checkin']

export function montarRetornos({ pacientes, sessoes, checkins, contatos, protocoloDias = [], hoje = new Date() }) {
  const porPaciente = (lista) => {
    const m = {}
    for (const x of lista || []) (m[x.paciente_id] ||= []).push(x)
    return m
  }
  const S = porPaciente(sessoes)
  const C = porPaciente(checkins)
  const K = porPaciente(contatos)
  const D = porPaciente(protocoloDias)
  const itens = []

  for (const p of pacientes || []) {
    const ss = (S[p.id] || []).slice().sort((a, b) => data(a.data) - data(b.data))
    const ultimoContatoP = (K[p.id] || []).map((k) => data(k.criado_em)).sort((a, b) => b - a)[0]
    const proto = itemProtocolo(p, D[p.id] || [], ultimoContatoP, hoje, ss.length)
    if (!ss.length) {
      if (proto) itens.push(proto)
      continue
    }
    const ultima = ss.at(-1)
    const desde = dias(data(ultima.data), hoje)
    const cks = (C[p.id] || []).filter((c) => data(c.criado_em) >= data(ultima.data)).sort((a, b) => data(a.criado_em) - data(b.criado_em))
    const ck = cks.at(-1)
    const ultimoContato = (K[p.id] || []).map((k) => data(k.criado_em)).sort((a, b) => b - a)[0]
    // Contato registrado depois do motivo (ou nos últimos 7 dias) tira o paciente da lista.
    const jaChamado = (desdeQuando) => ultimoContato && (ultimoContato >= desdeQuando || dias(ultimoContato, hoje) < 7)
    const ref = ultima.dor_depois ?? ultima.dor_antes
    const base = { paciente: p, ultima, desde, checkin: ck, feitas: ss.length }

    let item = null
    if (ck && (ck.dor >= 6 || (ref != null && ck.dor >= ref + 2)) && !(ultimoContato && ultimoContato >= data(ck.criado_em))) {
      item = { ...base, categoria: 'piorou', detalhe: `Dor ${ck.dor} no check-in de ${fmt(ck.criado_em)}${ref != null ? `; saiu da última sessão com ${ref}` : ''}.` }
    } else if (ck && ck.exercicios === 'nenhum' && !jaChamado(data(ck.criado_em))) {
      item = { ...base, categoria: 'parou', detalhe: `Check-in de ${fmt(ck.criado_em)}: não conseguiu fazer os exercícios (dor ${ck.dor}).` }
    } else if (desde >= 21 && desde <= 150 && !jaChamado(new Date(hoje - 7 * DIA))) {
      const concluiu = p.plano_sessoes && ss.length >= p.plano_sessoes
      item = concluiu
        ? { ...base, categoria: 'manutencao', detalhe: `Concluiu o plano de ${p.plano_sessoes} sessões. Última sessão há ${desde} dias.` }
        : { ...base, categoria: 'sumiu', detalhe: `Última sessão há ${desde} dias${p.plano_sessoes ? ` (sessão ${ss.length} de ${p.plano_sessoes})` : ''}.` }
    } else if (desde >= 6 && desde <= 20 && !ck && !jaChamado(data(ultima.data))) {
      item = { ...base, categoria: 'checkin', detalhe: `Última sessão há ${desde} dias. Pergunte como está.` }
    }
    if (proto && (!item || ORDEM.indexOf(proto.categoria) < ORDEM.indexOf(item.categoria))) item = proto
    if (item) itens.push(item)
  }
  return ORDEM.map((cat) => ({ categoria: cat, ...CATEGORIAS[cat], itens: itens.filter((i) => i.categoria === cat).sort((a, b) => b.desde - a.desde) })).filter((g) => g.itens.length)
}

// Protocolo de exercícios: pediu reavaliação, terminou o prazo ou parou de marcar os dias.
function itemProtocolo(p, diasFeitos, ultimoContato, hoje, feitas) {
  if (!p.protocolo_semanas || !p.protocolo_inicio) return null
  const inicio = data(p.protocolo_inicio)
  const fim = new Date(inicio.getTime() + (p.protocolo_semanas * 7 - 1) * DIA)
  const meta = p.protocolo_semanas * (p.protocolo_dias_semana || 7)
  const marcados = diasFeitos.map((d) => data(d.dia)).filter((d) => d >= inicio).sort((a, b) => a - b)
  const st = situacaoProtocolo({ semanas: p.protocolo_semanas, dias_semana: p.protocolo_dias_semana, inicio: p.protocolo_inicio, dias: diasFeitos.map((d) => d.dia) }, hoje)
  const base = { paciente: p, desde: marcados.length ? dias(marcados.at(-1), hoje) : dias(inicio, hoje), feitas, protocolo: { feitos: st.feitos, meta, fim } }
  const resumo = `${st.feitos} de ${meta} dias feitos`
  const pedida = p.protocolo_reavaliacao_em && data(p.protocolo_reavaliacao_em)
  if (pedida && !(ultimoContato && ultimoContato >= pedida)) {
    return { ...base, categoria: 'reavaliacao', detalhe: `Pediu reavaliação em ${fmt(p.protocolo_reavaliacao_em)} (${resumo}).` }
  }
  const terminou = hoje > new Date(fim.getTime() + DIA) || st.feitos >= meta
  if (terminou && !pedida && dias(fim, hoje) <= 60 && !(ultimoContato && ultimoContato >= (st.feitos >= meta ? marcados.at(-1) : fim))) {
    return { ...base, categoria: 'protocolo_fim', detalhe: `Protocolo de ${p.protocolo_semanas} ${p.protocolo_semanas === 1 ? 'semana' : 'semanas'} terminou em ${fmt(fim.toISOString())} (${resumo}).` }
  }
  const ultimoDia = marcados.at(-1) || inicio
  if (!terminou && dias(inicio, hoje) >= 5 && dias(ultimoDia, hoje) >= 6 && !(ultimoContato && dias(ultimoContato, hoje) < 7)) {
    return { ...base, categoria: 'protocolo_parado', detalhe: marcados.length ? `Último dia marcado em ${fmt(ultimoDia.toISOString())} (${resumo}).` : `Começou em ${fmt(p.protocolo_inicio)} e ainda não marcou nenhum dia.` }
  }
  return null
}

function fmt(s) {
  const d = data(s)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
}

// Mensagem pronta de WhatsApp para cada motivo (sem promessa de resultado nem de horário).
export function mensagemRetorno(item) {
  const nome = item.paciente.nome.trim().split(/\s+/)[0]
  switch (item.categoria) {
    case 'piorou':
      return `Oi, ${nome}! Aqui é o Dr. Pablo. Vi no seu acompanhamento que a dor subiu para ${item.checkin.dor}. Quer marcar um retorno para eu te avaliar? Me diz os melhores dias e horários para você.`
    case 'parou':
      return `Oi, ${nome}! Aqui é o Dr. Pablo. Vi que nesta semana não deu para fazer os exercícios. Acontece! Se algum estiver difícil ou incomodando, me conta que eu ajusto. Quer marcar um retorno para revisarmos juntos?`
    case 'sumiu':
      return `Oi, ${nome}, tudo bem? Aqui é o Dr. Pablo. Faz ${item.desde} dias da nossa última sessão. Como está a coluna? Se quiser seguir com o plano, me diz os melhores dias e horários e eu encaixo um retorno.`
    case 'reavaliacao':
      return `Oi, ${nome}! Aqui é o Dr. Pablo. Vi que você concluiu o protocolo de exercícios e pediu a reavaliação. Parabéns pela dedicação! Me diz os melhores dias e horários que eu encaixo para você.`
    case 'protocolo_fim':
      return `Oi, ${nome}, tudo bem? Aqui é o Dr. Pablo. O período do seu protocolo de exercícios terminou. Vamos marcar a reavaliação para ver como você está e ajustar os próximos passos? Me diz os melhores dias e horários.`
    case 'protocolo_parado':
      return `Oi, ${nome}! Aqui é o Dr. Pablo. Vi que faz alguns dias que você não marca os exercícios no link. Está tudo bem? Se algum exercício estiver difícil ou incomodando, me conta que eu ajusto.`
    case 'manutencao':
      return `Oi, ${nome}, tudo bem? Aqui é o Dr. Pablo. Já faz um tempo que você concluiu o plano. Que tal uma reavaliação para vermos como está a coluna e ajustar os exercícios? Me diz os melhores dias e horários.`
    default:
      return `Oi, ${nome}! Aqui é o Dr. Pablo. Passando para saber como você está desde a nossa última sessão. Como está a dor? Está conseguindo fazer os exercícios? Me conta por aqui.`
  }
}
