-- =====================================================================
-- Protocolo de exercícios (a "escadinha" do paciente).
-- - pacientes.protocolo_*: por quantas semanas, quantos dias por semana, desde quando,
--   o que acontece no fim (reavaliação ou contato do Dr. Pablo) e o tempo por dia (vazio = estimado).
-- - protocolo_dias: dias que o paciente marcou como feitos no link (1 por dia).
-- - paciente_marcar_dia: marca ou desmarca o dia de hoje (horário de Brasília).
-- - paciente_pedir_reavaliacao: o paciente avisa que terminou e quer reavaliar.
-- - paciente_dados devolve o protocolo.
-- =====================================================================
alter table public.pacientes
  add column if not exists protocolo_semanas smallint check (protocolo_semanas between 1 and 52),
  add column if not exists protocolo_dias_semana smallint check (protocolo_dias_semana between 1 and 7),
  add column if not exists protocolo_inicio date,
  add column if not exists protocolo_ao_final text check (protocolo_ao_final in ('reavaliacao', 'contato')),
  add column if not exists protocolo_minutos smallint check (protocolo_minutos between 1 and 180),
  add column if not exists protocolo_reavaliacao_em timestamptz;

create table if not exists public.protocolo_dias (
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  dia date not null,
  criado_em timestamptz not null default now(),
  primary key (paciente_id, dia)
);
alter table public.protocolo_dias enable row level security;
alter table public.protocolo_dias force row level security;
revoke all on public.protocolo_dias from anon;
create policy protocolo_dias_admin on public.protocolo_dias
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.paciente_marcar_dia(p_token text, p_chave text, p_feito boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  v_id := public._paciente_por_acesso(p_token, p_chave);
  if v_id is null then
    return jsonb_build_object('ok', false, 'erro', 'acesso_invalido');
  end if;
  if not exists (select 1 from public.pacientes where id = v_id and protocolo_semanas is not null) then
    return jsonb_build_object('ok', false, 'erro', 'sem_protocolo');
  end if;
  if coalesce(p_feito, true) then
    insert into public.protocolo_dias (paciente_id, dia) values (v_id, v_hoje) on conflict do nothing;
  else
    delete from public.protocolo_dias where paciente_id = v_id and dia = v_hoje;
  end if;
  return jsonb_build_object('ok', true, 'dia', v_hoje);
end;
$$;
grant execute on function public.paciente_marcar_dia(text, text, boolean) to anon, authenticated;

create or replace function public.paciente_pedir_reavaliacao(p_token text, p_chave text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  v_id := public._paciente_por_acesso(p_token, p_chave);
  if v_id is null then
    return jsonb_build_object('ok', false, 'erro', 'acesso_invalido');
  end if;
  update public.pacientes set protocolo_reavaliacao_em = now()
   where id = v_id and protocolo_semanas is not null
     and (protocolo_reavaliacao_em is null or protocolo_reavaliacao_em < now() - interval '12 hours');
  return jsonb_build_object('ok', true);
end;
$$;
grant execute on function public.paciente_pedir_reavaliacao(text, text) to anon, authenticated;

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
