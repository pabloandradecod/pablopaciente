-- =====================================================================
-- Antes e depois da postura no link do paciente.
-- - paciente_dados devolve também a análise postural liberada anterior ('postura_anterior').
-- - paciente_fotos devolve os caminhos das fotos da análise atual seguidos dos da anterior
--   (o link separa pela quantidade de vistas de cada uma; versões antigas do site usam só as primeiras).
-- =====================================================================
create or replace function public.paciente_fotos(p_token text, p_chave text)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_caminhos text[] := array[]::text[];
  r record;
begin
  v_id := public._paciente_por_acesso(p_token, p_chave);
  if v_id is null then
    return null;
  end if;
  for r in
    select x.fotos from public.relatorios_ia x
     where x.paciente_id = v_id and x.visivel_paciente and x.resposta ? 'postura'
     order by x.criado_em desc limit 2
  loop
    v_caminhos := v_caminhos || array(select f ->> 'caminho' from jsonb_array_elements(r.fotos) f);
  end loop;
  return v_caminhos;
end;
$$;
revoke all on function public.paciente_fotos(text, text) from public, anon, authenticated;
grant execute on function public.paciente_fotos(text, text) to service_role;

create or replace function public.paciente_dados(p_token text, p_chave text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_avaliacao public.avaliacoes%rowtype;
  v_res jsonb;
  v_ultima date;
begin
  v_id := public._paciente_por_acesso(p_token, p_chave);
  if v_id is null then
    return jsonb_build_object('ok', false, 'erro', 'acesso_invalido');
  end if;

  select max(data) into v_ultima from public.sessoes where paciente_id = v_id;

  select * into v_avaliacao from public.avaliacoes
   where paciente_id = v_id order by data desc, criado_em desc limit 1;

  select jsonb_build_object(
    'ok', true,
    'paciente', jsonb_build_object(
      'nome', p.nome,
      'primeiro_nome', split_part(trim(p.nome), ' ', 1)
    ),
    'avaliacao', case when v_avaliacao.id is null then null else jsonb_build_object(
      'data', v_avaliacao.data,
      'itens', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'chave', c.chave,
                 'rotulo', coalesce(c.rotulo_paciente, c.rotulo),
                 'tipo', c.tipo,
                 'detalhe_rotulo', c.detalhe_rotulo,
                 'valor', v_avaliacao.respostas -> c.chave
               ) order by c.ordem)
          from public.avaliacao_campos c
         where c.ativo and c.visivel_paciente
           and v_avaliacao.respostas ? c.chave
      ), '[]'::jsonb)
    ) end,
    'sessoes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'data', s.data,
               'dor_antes', s.dor_antes,
               'dor_depois', s.dor_depois,
               'segmentos', s.segmentos
             ) order by s.data, s.criado_em)
        from public.sessoes s where s.paciente_id = v_id
    ), '[]'::jsonb),
    'exercicios', coalesce((
      select jsonb_agg(jsonb_build_object(
               'nome', e.nome,
               'video_path', e.video_path,
               'fotos', e.fotos,
               'instrucoes', e.instrucoes,
               'series', pe.series,
               'reps', pe.reps,
               'observacao', pe.observacao
             ) order by pe.ordem, e.nome)
        from public.paciente_exercicios pe
        join public.exercicios e on e.id = pe.exercicio_id
       where pe.paciente_id = v_id
    ), '[]'::jsonb),
    'treino', (
      select jsonb_build_object('treinos', t.treinos, 'observacao', t.observacao)
        from public.paciente_treinos t
       where t.paciente_id = v_id and jsonb_array_length(t.treinos) > 0
    ),
    -- Análise postural mais recente liberada para o paciente (as fotos vêm pela função paciente-fotos).
    'postura', (
      select jsonb_build_object(
               'data', r.criado_em,
               'postura', r.resposta -> 'postura',
               'marcacoes', coalesce(r.resposta -> 'marcacoes', '[]'::jsonb),
               'vistas', coalesce((select jsonb_agg(f -> 'vista') from jsonb_array_elements(r.fotos) f), '[]'::jsonb)
             )
        from public.relatorios_ia r
       where r.paciente_id = v_id and r.visivel_paciente and r.resposta ? 'postura'
       order by r.criado_em desc limit 1
    ),
    -- Análise postural liberada anterior (para o antes e depois na reavaliação).
    'postura_anterior', (
      select jsonb_build_object(
               'data', r.criado_em,
               'postura', r.resposta -> 'postura',
               'marcacoes', coalesce(r.resposta -> 'marcacoes', '[]'::jsonb),
               'vistas', coalesce((select jsonb_agg(f -> 'vista') from jsonb_array_elements(r.fotos) f), '[]'::jsonb)
             )
        from public.relatorios_ia r
       where r.paciente_id = v_id and r.visivel_paciente and r.resposta ? 'postura'
       order by r.criado_em desc offset 1 limit 1
    ),
    -- Plano de tratamento combinado com o Dr. Pablo.
    'plano', case when p.plano_sessoes is null then null else jsonb_build_object(
      'sessoes', p.plano_sessoes, 'frequencia', p.plano_frequencia, 'objetivo', p.plano_objetivo
    ) end,
    -- Protocolo de exercícios: duração, dias feitos (a escadinha) e pedido de reavaliação.
    'protocolo', case when p.protocolo_semanas is null then null else jsonb_build_object(
      'semanas', p.protocolo_semanas,
      'dias_semana', p.protocolo_dias_semana,
      'inicio', p.protocolo_inicio,
      'ao_final', p.protocolo_ao_final,
      'minutos', p.protocolo_minutos,
      'reavaliacao_pedida_em', p.protocolo_reavaliacao_em,
      'hoje', (now() at time zone 'America/Sao_Paulo')::date,
      'dias', coalesce((
        select jsonb_agg(d.dia order by d.dia) from public.protocolo_dias d
         where d.paciente_id = v_id and d.dia >= p.protocolo_inicio
      ), '[]'::jsonb)
    ) end,
    -- Check-ins de dor feitos pelo link (os mais recentes).
    'checkins', coalesce((
      select jsonb_agg(jsonb_build_object('data', c.criado_em, 'dor', c.dor, 'exercicios', c.exercicios) order by c.criado_em)
        from (select * from public.checkins where paciente_id = v_id order by criado_em desc limit 8) c
    ), '[]'::jsonb),
    -- Pergunta "como está sua dor?" a partir de 5 dias depois da última sessão, no máximo 1 vez por semana.
    'checkin_pendente', (
      v_ultima is not null and current_date - v_ultima >= 5
      and not exists (select 1 from public.checkins c where c.paciente_id = v_id and c.criado_em > now() - interval '6 days')
    ),
    -- Rotina para dias de crise (aparece quando o paciente pede retorno e passa na triagem).
    'crise', coalesce((
      select jsonb_agg(jsonb_build_object('nome', e.nome, 'instrucoes', e.instrucoes, 'fotos', e.fotos, 'video_path', e.video_path,
                                          'series', e.series_padrao, 'reps', e.reps_padrao) order by e.crise_ordem, e.nome)
        from public.exercicios e where e.ativo and e.crise_ordem is not null
    ), '[]'::jsonb)
  ) into v_res
  from public.pacientes p where p.id = v_id;

  return v_res;
end;
$$;
