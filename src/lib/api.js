import { comAnimacao } from './animacoes.js'
import { supabase } from './supabase.js'

// Lança o erro do Supabase com mensagem em português quando possível.
function checar({ data, error }) {
  if (error) {
    const msg = error.message || ''
    if (msg.includes('acesso_negado') || error.code === '42501') throw new Error('Acesso negado.')
    if (msg.includes('violates foreign key') && msg.includes('exercicio')) {
      throw new Error('Este exercício está prescrito para algum paciente. Desative em vez de excluir.')
    }
    throw new Error(msg || 'Erro inesperado.')
  }
  return data
}

// ---------------- Configurações ----------------
export async function lerConfiguracoes() {
  const rows = checar(await supabase.from('configuracoes').select('chave, valor'))
  return Object.fromEntries(rows.map((r) => [r.chave, r.valor]))
}
export async function salvarConfiguracao(chave, valor) {
  return checar(await supabase.from('configuracoes').upsert({ chave, valor }))
}

// ---------------- Pacientes ----------------
export async function listarPacientes() {
  return checar(
    await supabase
      .from('pacientes')
      .select('id, nome, whatsapp, data_nascimento, primeira_consulta, sessoes(data), paciente_tokens(criado_em, revogado_em)')
      .order('nome')
  )
}
export async function lerPaciente(id) {
  return checar(await supabase.from('pacientes').select('*').eq('id', id).single())
}
export async function salvarPaciente(dados) {
  const q = dados.id
    ? supabase.from('pacientes').update(dados).eq('id', dados.id)
    : supabase.from('pacientes').insert(dados)
  return checar(await q.select().single())
}
export async function excluirPaciente(id) {
  // Os áudios ficam fora do banco: apaga junto (LGPD).
  try {
    const { data } = await supabase.storage.from('audios-pablo').list(id)
    if (data?.length) await supabase.storage.from('audios-pablo').remove(data.map((f) => `${id}/${f.name}`))
  } catch { /* sem áudios */ }
  return checar(await supabase.from('pacientes').delete().eq('id', id))
}

// ---------------- Avaliação ----------------
export async function listarCampos({ incluirInativos = false } = {}) {
  let q = supabase.from('avaliacao_campos').select('*').order('ordem')
  if (!incluirInativos) q = q.eq('ativo', true)
  return checar(await q)
}
export async function salvarCampo(campo) {
  const q = campo.id
    ? supabase.from('avaliacao_campos').update(campo).eq('id', campo.id)
    : supabase.from('avaliacao_campos').insert(campo)
  return checar(await q.select().single())
}
export async function ultimaAvaliacao(pacienteId) {
  const rows = checar(
    await supabase
      .from('avaliacoes')
      .select('*')
      .eq('paciente_id', pacienteId)
      .order('data', { ascending: false })
      .order('criado_em', { ascending: false })
      .limit(1)
  )
  return rows[0] || null
}
export async function salvarAvaliacao(av) {
  const q = av.id
    ? supabase.from('avaliacoes').update(av).eq('id', av.id)
    : supabase.from('avaliacoes').insert(av)
  return checar(await q.select().single())
}

// ---------------- Sessões ----------------
export async function listarSessoes(pacienteId) {
  return checar(
    await supabase
      .from('sessoes')
      .select('*')
      .eq('paciente_id', pacienteId)
      .order('data', { ascending: false })
      .order('criado_em', { ascending: false })
  )
}
export async function salvarSessao(s) {
  const q = s.id ? supabase.from('sessoes').update(s).eq('id', s.id) : supabase.from('sessoes').insert(s)
  return checar(await q.select().single())
}
export async function excluirSessao(id) {
  return checar(await supabase.from('sessoes').delete().eq('id', id))
}

// ---------------- Exercícios ----------------
// "originais": cadastro como está no banco, para editar e salvar. Sem ele, as fotos já vêm com a animação 3D (lib/animacoes.js).
export async function listarExercicios({ incluirInativos = false, originais = false } = {}) {
  let q = supabase.from('exercicios').select('*').order('nome')
  if (!incluirInativos) q = q.eq('ativo', true)
  const lista = checar(await q)
  return originais ? lista : lista.map(comAnimacao)
}
export async function criarExercicios(lista) {
  return checar(await supabase.from('exercicios').insert(lista).select())
}
export async function salvarExercicio(e) {
  const q = e.id ? supabase.from('exercicios').update(e).eq('id', e.id) : supabase.from('exercicios').insert(e)
  return checar(await q.select().single())
}
export async function excluirExercicio(id) {
  return checar(await supabase.from('exercicios').delete().eq('id', id))
}
export async function enviarVideo(arquivo) {
  const ext = (arquivo.name.split('.').pop() || 'mp4').toLowerCase()
  const caminho = `${crypto.randomUUID()}.${ext}`
  checar(await supabase.storage.from('exercicios').upload(caminho, arquivo, { contentType: arquivo.type || 'video/mp4', upsert: false }))
  return caminho
}
export async function removerVideo(caminho) {
  if (!caminho || caminho.startsWith('galeria/') || caminho.startsWith('videos-exercicios/')) return
  await supabase.storage.from('exercicios').remove([caminho])
}
export function urlVideo(caminho) {
  if (!caminho) return null
  // Animações da galeria ficam no próprio site.
  if (caminho.startsWith('galeria/') || caminho.startsWith('videos-exercicios/')) return `/${caminho}`
  if (!supabase) return null
  return supabase.storage.from('exercicios').getPublicUrl(caminho).data.publicUrl
}

// Fotos dos exercícios: "fotos-exercicios/..." ficam no site; as enviadas pelo painel, no bucket "exercicios".
export function urlFoto(caminho) {
  if (!caminho) return null
  if (caminho.startsWith('fotos-exercicios/') || caminho.startsWith('blob:')) return caminho.startsWith('blob:') ? caminho : `/${caminho}`
  if (!supabase) return null
  return supabase.storage.from('exercicios').getPublicUrl(caminho).data.publicUrl
}
export async function enviarFotoExercicio(blob) {
  const caminho = `fotos/${crypto.randomUUID()}.jpg`
  checar(await supabase.storage.from('exercicios').upload(caminho, blob, { contentType: 'image/jpeg', upsert: false }))
  return caminho
}
export async function removerFotoExercicio(caminho) {
  if (!caminho || caminho.startsWith('fotos-exercicios/')) return
  await supabase.storage.from('exercicios').remove([caminho])
}

export async function listarPrescricao(pacienteId) {
  const lista = checar(
    await supabase
      .from('paciente_exercicios')
      .select('*, exercicios(id, nome, video_path, fotos, instrucoes)')
      .eq('paciente_id', pacienteId)
      .order('ordem')
  )
  return lista.map((i) => ({ ...i, exercicios: comAnimacao(i.exercicios) }))
}
export async function adicionarPrescricao(item) {
  return checar(await supabase.from('paciente_exercicios').insert(item).select().single())
}
export async function atualizarPrescricao(id, dados) {
  return checar(await supabase.from('paciente_exercicios').update(dados).eq('id', id))
}
export async function removerPrescricao(id) {
  return checar(await supabase.from('paciente_exercicios').delete().eq('id', id))
}

// ---------------- Link do paciente ----------------
export async function statusLink(pacienteId) {
  const rows = checar(
    await supabase
      .from('paciente_tokens')
      .select('id, criado_em, dispositivos(ultimo_acesso)')
      .eq('paciente_id', pacienteId)
      .is('revogado_em', null)
  )
  return rows[0] || null
}
export async function gerarToken(pacienteId) {
  return checar(await supabase.rpc('admin_gerar_token', { p_paciente_id: pacienteId }))
}
export async function revogarToken(pacienteId) {
  return checar(await supabase.rpc('admin_revogar_token', { p_paciente_id: pacienteId }))
}

// ---------------- Fila SOS ----------------
export async function listarSOS() {
  return checar(
    await supabase
      .from('sos_pedidos')
      .select('*, pacientes(id, nome, whatsapp)')
      .order('criado_em', { ascending: false })
      .limit(200)
  )
}
export async function contarSOSNovos() {
  const { count, error } = await supabase
    .from('sos_pedidos')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'novo')
  if (error) return 0
  return count || 0
}
export async function mudarStatusSOS(id, status) {
  return checar(await supabase.from('sos_pedidos').update({ status }).eq('id', id))
}

// ---------------- Acesso do paciente (anon) ----------------
export async function pacienteConfirmar(token, nascimento) {
  return checar(await supabase.rpc('paciente_confirmar', { p_token: token, p_nascimento: nascimento }))
}
export async function pacienteDados(token, chave) {
  const d = checar(await supabase.rpc('paciente_dados', { p_token: token, p_chave: chave }))
  if (!d) return d
  return { ...d, exercicios: d.exercicios?.map(comAnimacao), crise: d.crise?.map(comAnimacao) }
}
export async function pacienteCheckin(token, chave, dor, exercicios) {
  return checar(await supabase.rpc('paciente_checkin', { p_token: token, p_chave: chave, p_dor: dor, p_exercicios: exercicios }))
}
export async function pacientePedirSOS(token, chave, triagem) {
  return checar(await supabase.rpc('paciente_pedir_sos', { p_token: token, p_chave: chave, p_triagem: triagem }))
}
export async function pacienteMarcarDia(token, chave, feito) {
  return checar(await supabase.rpc('paciente_marcar_dia', { p_token: token, p_chave: chave, p_feito: feito }))
}
export async function pacientePedirReavaliacao(token, chave) {
  return checar(await supabase.rpc('paciente_pedir_reavaliacao', { p_token: token, p_chave: chave }))
}

// ---------------- Pablo Paciente 2.0 (link do paciente) ----------------
// Se o banco ainda não tiver as funções novas, o link continua abrindo sem elas.
export async function pacienteExtras(token, chave) {
  try {
    const r = checar(await supabase.rpc('paciente_extras', { p_token: token, p_chave: chave }))
    return r?.ok ? r : null
  } catch {
    return null
  }
}
export async function pacienteDiario(token, chave, dados) {
  return checar(await supabase.rpc('paciente_diario', { p_token: token, p_chave: chave, p_dados: dados }))
}
export async function pacienteCheckup(token, chave, dados) {
  return checar(await supabase.rpc('paciente_checkup', { p_token: token, p_chave: chave, p_dados: dados }))
}
export async function pacienteMensagemVista(token, chave, id, coracao = null) {
  return checar(await supabase.rpc('paciente_mensagem_vista', { p_token: token, p_chave: chave, p_id: id, p_coracao: coracao }))
}
export async function pacienteAudio(token, chave, id) {
  const { data, error } = await supabase.functions.invoke('paciente-audio', { body: { token, chave, id } })
  if (error || !data?.url) throw new Error('Não foi possível abrir o áudio.')
  return data.url
}

// ---------------- Cuidado (painel) ----------------
export async function lerCuidado(pacienteId) {
  const [diario, checkups, mensagens, lembretes] = await Promise.all([
    supabase.from('diario').select('*').eq('paciente_id', pacienteId).order('dia', { ascending: false }).limit(60).then(checar),
    supabase.from('checkups').select('*').eq('paciente_id', pacienteId).order('criado_em', { ascending: false }).limit(24).then(checar),
    supabase.from('mensagens_pablo').select('*').eq('paciente_id', pacienteId).order('criado_em', { ascending: false }).limit(30).then(checar),
    supabase.from('lembretes').select('id, hora, dias').eq('paciente_id', pacienteId).order('criado_em', { ascending: false }).limit(1).then((r) => r.data || [])
  ])
  return { diario: diario.reverse(), checkups, mensagens, lembrete: lembretes[0] || null }
}
export async function enviarMensagem(pacienteId, { texto, blob, duracao }) {
  let audio = null
  if (blob) {
    const tipo = (blob.type || 'audio/mp4').split(';')[0]
    const ext = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3' }[tipo] || 'm4a'
    audio = `${pacienteId}/${crypto.randomUUID()}.${ext}`
    checar(await supabase.storage.from('audios-pablo').upload(audio, blob, { contentType: tipo, upsert: false }))
  }
  return checar(
    await supabase.from('mensagens_pablo')
      .insert({ paciente_id: pacienteId, texto: texto?.trim() || null, audio_path: audio, duracao: audio ? Math.min(600, Math.round(duracao || 0)) : null })
      .select().single()
  )
}
export async function excluirMensagem(m) {
  checar(await supabase.from('mensagens_pablo').delete().eq('id', m.id))
  if (m.audio_path) await supabase.storage.from('audios-pablo').remove([m.audio_path])
}
export async function urlAudioPainel(caminho) {
  return checar(await supabase.storage.from('audios-pablo').createSignedUrl(caminho, 3600)).signedUrl
}
export async function liberarTestes(pacienteId, liberado) {
  checar(await supabase.from('pacientes').update({ testes_camera: liberado }).eq('id', pacienteId).select('id'))
}
// Novidades dos pacientes na visão geral: últimos 14 dias.
export async function novidadesCuidado() {
  const desde = new Date(Date.now() - 14 * 86400000).toISOString()
  const [pacientes, diario, checkups, mensagens] = await Promise.all([
    supabase.from('pacientes').select('id, nome, whatsapp, data_nascimento').then(checar),
    supabase.from('diario').select('*').gte('dia', desde.slice(0, 10)).then(checar),
    supabase.from('checkups').select('id, paciente_id, mapa, atividades, testes, criado_em').gte('criado_em', desde).then(checar),
    supabase.from('mensagens_pablo').select('id, paciente_id, vista_em, coracao_em').gte('coracao_em', desde).then(checar)
  ])
  return { pacientes, diario, checkups, mensagens }
}

// ---------------- Protocolo de exercícios (painel) ----------------
const CAMPOS_PROTOCOLO = 'id, protocolo_semanas, protocolo_dias_semana, protocolo_inicio, protocolo_ao_final, protocolo_minutos, protocolo_reavaliacao_em'
export async function lerProtocolo(pacienteId) {
  const [p, dias] = await Promise.all([
    supabase.from('pacientes').select(CAMPOS_PROTOCOLO).eq('id', pacienteId).single().then(checar),
    supabase.from('protocolo_dias').select('dia').eq('paciente_id', pacienteId).order('dia').then(checar)
  ])
  return { ...p, dias: dias.map((d) => d.dia) }
}
export async function salvarProtocolo(pacienteId, campos) {
  return checar(await supabase.from('pacientes').update(campos).eq('id', pacienteId).select(CAMPOS_PROTOCOLO).single())
}

// ---------------- Retornos e plano ----------------
export async function dadosRetornos() {
  const desde = new Date(Date.now() - 200 * 86400000).toISOString()
  const [pacientes, sessoes, checkins, contatos, protocoloDias, diario] = await Promise.all([
    supabase.from('pacientes').select('id, nome, whatsapp, plano_sessoes, protocolo_semanas, protocolo_dias_semana, protocolo_inicio, protocolo_ao_final, protocolo_reavaliacao_em').then(checar),
    supabase.from('sessoes').select('paciente_id, data, dor_antes, dor_depois').gte('data', desde.slice(0, 10)).then(checar),
    supabase.from('checkins').select('paciente_id, dor, exercicios, criado_em').gte('criado_em', desde).then(checar),
    supabase.from('contatos').select('paciente_id, motivo, criado_em').gte('criado_em', desde).then(checar),
    supabase.from('protocolo_dias').select('paciente_id, dia').gte('dia', desde.slice(0, 10)).then(checar).catch(() => []),
    supabase.from('diario').select('paciente_id, dia, dor, exercicios_feitos, criado_em').gte('dia', desde.slice(0, 10)).then(checar).catch(() => [])
  ])
  // O diário do link vale como check-in: a dor de hoje também pode pedir uma ligação.
  const doDiario = diario.filter((d) => d.dor != null).map((d) => ({ paciente_id: d.paciente_id, dor: d.dor, exercicios: null, criado_em: d.criado_em, diario: true }))
  return { pacientes, sessoes, checkins: [...checkins, ...doDiario], contatos, protocoloDias }
}
export async function registrarContato(pacienteId, motivo) {
  return checar(await supabase.from('contatos').insert({ paciente_id: pacienteId, motivo }).select().single())
}
export async function listarCheckins(pacienteId) {
  return checar(await supabase.from('checkins').select('*').eq('paciente_id', pacienteId).order('criado_em', { ascending: false }).limit(20))
}
export async function salvarPlano(pacienteId, plano) {
  return checar(await supabase.from('pacientes').update(plano).eq('id', pacienteId).select('id, plano_sessoes, plano_frequencia, plano_objetivo').single())
}

// ---------------- Assistente (relatórios internos) ----------------
// ---------------- Fotos posturais (bucket privado) ----------------
export async function enviarFotoPostural(pacienteId, blob) {
  const caminho = `${pacienteId}/${crypto.randomUUID()}.jpg`
  checar(await supabase.storage.from('fotos-posturais').upload(caminho, blob, { contentType: 'image/jpeg', upsert: false }))
  return caminho
}
// Link temporário (1 hora) para ver as fotos no painel.
export async function urlsFotosPosturais(caminhos) {
  if (!caminhos?.length) return {}
  const { data, error } = await supabase.storage.from('fotos-posturais').createSignedUrls(caminhos, 3600)
  if (error) return {}
  return Object.fromEntries((data || []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]))
}

export async function atualizarRelatorio(id, campos) {
  return checar(await supabase.from('relatorios_ia').update(campos).eq('id', id).select().single())
}
// Mostrar ou esconder a análise postural no link do paciente.
export async function definirRelatorioVisivel(id, visivel) {
  checar(await supabase.from('relatorios_ia').update({ visivel_paciente: visivel }).eq('id', id).select('id'))
}
// Link do paciente: links temporários das fotos da análise postural liberada.
export async function pacienteFotos(token, chave) {
  const { data, error } = await supabase.functions.invoke('paciente-fotos', { body: { token, chave } })
  if (error || data?.erro) return []
  return data?.urls || []
}

export async function listarRelatorios(pacienteId) {
  return checar(
    await supabase.from('relatorios_ia').select('*').eq('paciente_id', pacienteId).order('criado_em', { ascending: false })
  )
}
// Todas as análises posturais salvas (com fotos), de todos os pacientes: usado para refazer em lote.
export async function listarAnalisesPosturais() {
  const rows = checar(
    await supabase
      .from('relatorios_ia')
      .select('id, paciente_id, fotos, resposta, criado_em, pacientes(id, nome, data_nascimento)')
      .order('criado_em', { ascending: false })
  )
  return rows.filter((r) => r.resposta?.postura && (r.fotos || []).length > 0)
}
export async function salvarRelatorio(r) {
  return checar(await supabase.from('relatorios_ia').insert(r).select().single())
}
export async function prescrever(item) {
  return checar(
    await supabase.from('paciente_exercicios').upsert(item, { onConflict: 'paciente_id,exercicio_id' }).select().single()
  )
}
export async function contarSessoes(pacienteId) {
  const { count } = await supabase.from('sessoes').select('id', { count: 'exact', head: true }).eq('paciente_id', pacienteId)
  return count || 0
}

// ---------------- Assistente via API (Edge Function) ----------------
export async function assistenteDisponivel() {
  try {
    const { data, error } = await supabase.functions.invoke('assistente', { body: { verificar: true } })
    return !error && data?.configurada === true
  } catch {
    return false
  }
}
export async function chamarAssistente(corpo) {
  const { data, error } = await supabase.functions.invoke('assistente', { body: corpo })
  if (error) {
    // Tenta ler a mensagem amigável devolvida pela função.
    let corpoErro = null
    try {
      corpoErro = await error.context?.json?.()
    } catch {
      /* sem corpo */
    }
    const e = new Error(corpoErro?.erro || 'Não foi possível falar com a IA agora.')
    e.status = error.context?.status || 0
    // Demorou demais (aviso da função) ou a plataforma cortou a função sem resposta.
    e.tempo = Boolean(corpoErro?.tempo) || (!corpoErro?.erro && (e.status === 0 || e.status >= 500))
    throw e
  }
  if (data?.erro) throw new Error(data.erro)
  return data
}

// Pedido com raciocínio mais profundo (esforço alto). Se não couber no tempo da função,
// repete com o esforço médio, para a análise nunca ficar sem resposta.
export async function chamarAssistenteProfundo(corpo) {
  try {
    return await chamarAssistente({ ...corpo, esforco: 'high' })
  } catch (e) {
    if (!e.tempo) throw e
    return await chamarAssistente({ ...corpo, esforco: 'medium' })
  }
}

// ---------------- Sugestão de treino A/B/C ----------------
export async function lerTreino(pacienteId) {
  const rows = checar(await supabase.from('paciente_treinos').select('*').eq('paciente_id', pacienteId))
  return rows[0] || null
}
export async function salvarTreino(pacienteId, treinos, observacao) {
  return checar(
    await supabase
      .from('paciente_treinos')
      .upsert({ paciente_id: pacienteId, treinos, observacao: observacao || null }, { onConflict: 'paciente_id' })
      .select()
      .single()
  )
}

// ---------------- Senha de acesso do paciente ----------------
export async function pacienteMetodo(token) {
  return checar(await supabase.rpc('paciente_metodo', { p_token: token }))
}
export async function pacienteEntrar(token, segredo) {
  return checar(await supabase.rpc('paciente_entrar', { p_token: token, p_segredo: segredo }))
}
export async function definirSenha(pacienteId, senha) {
  const { error } = await supabase.rpc('admin_definir_senha', { p_paciente_id: pacienteId, p_senha: senha })
  if (error) throw new Error(error.message.includes('senha_curta') ? 'A senha precisa ter pelo menos 4 caracteres.' : error.message)
}

// ---------------- Recado da semana (o mesmo para todos) ----------------
export async function lerRecadoSemana() {
  const rows = checar(await supabase.from('recado_semana').select('texto, atualizado_em').eq('id', 1))
  return rows[0] || null
}
export async function salvarRecadoSemana(texto) {
  return checar(await supabase.from('recado_semana').upsert({ id: 1, texto: texto?.trim() || null, atualizado_em: new Date().toISOString() }, { onConflict: 'id' }))
}

// ---------------- Registro do treino na academia ----------------
export async function pacienteRegistrarAcademia(token, chave, r) {
  return checar(
    await supabase.rpc('paciente_registrar_academia', {
      p_token: token,
      p_chave: chave,
      p_treino: r.treino ?? null,
      p_exercicio_id: r.exercicio_id,
      p_exercicio_nome: r.exercicio_nome ?? null,
      p_carga: r.carga_kg ?? null,
      p_series: r.series_feitas ?? null,
      p_desconforto: r.desconforto ?? null,
      p_local: r.local_desconforto ?? null
    })
  )
}
export async function pacienteHistoricoAcademia(token, chave) {
  return checar(await supabase.rpc('paciente_historico_academia', { p_token: token, p_chave: chave }))
}
export async function listarRegistrosAcademia(pacienteId) {
  return checar(
    await supabase.from('registros_academia').select('*').eq('paciente_id', pacienteId).order('criado_em', { ascending: false }).limit(300)
  )
}

// ---------------- Agenda (só no painel) ----------------
// Hora no banco vem como "HH:MM:SS"; aqui sempre "HH:MM".
const comHora = (r) => ({ ...r, hora: String(r.hora).slice(0, 5) })
export async function listarAgenda(inicio, fim) {
  // Busca em páginas de 1000 (limite do Supabase por consulta): um ano cheio passa disso.
  const todas = []
  for (let de = 0; ; de += 1000) {
    const rows = checar(
      await supabase
        .from('agenda')
        .select('*, pacientes(nome, whatsapp)')
        .gte('data', inicio)
        .lte('data', fim)
        .order('data')
        .order('hora')
        .order('criado_em')
        .range(de, de + 999)
    )
    todas.push(...rows)
    if (rows.length < 1000) break
  }
  return todas.map(comHora)
}
export async function salvarAgendamento(a) {
  const { id, pacientes: _p, criado_em: _c, ...campos } = a
  const valor = { ...campos, atualizado_em: new Date().toISOString() }
  if (id) return comHora(checar(await supabase.from('agenda').update(valor).eq('id', id).select().single()))
  return comHora(checar(await supabase.from('agenda').insert(valor).select().single()))
}
export async function criarAgendamentos(lista) {
  return checar(await supabase.from('agenda').insert(lista).select()).map(comHora)
}
export async function excluirAgendamento(id) {
  checar(await supabase.from('agenda').delete().eq('id', id))
}
