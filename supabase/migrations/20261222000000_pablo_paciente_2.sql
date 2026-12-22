-- =====================================================================
-- Pablo Paciente 2.0. Só acrescenta: o site anterior continua funcionando igual.
-- - diario: como o paciente está no dia (dor, sono, ânimo) e quantos exercícios fez. 1 linha por dia.
-- - checkups: Check-up do Movimento feito em casa (mapa da dor, o que mais importa, testes).
-- - mensagens_pablo: mensagem de voz ou texto do Dr. Pablo para um paciente.
-- - pacientes.testes_camera: libera os testes de movimento com a câmera (só o resultado é salvo, nunca o vídeo).
-- =====================================================================
alter table public.pacientes add column if not exists testes_camera boolean not null default false;

create table if not exists public.diario (
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  dia date not null,
  dor smallint check (dor between 0 and 10),
  sono smallint check (sono between 1 and 5),
  animo smallint check (animo between 1 and 5),
  exercicios_feitos smallint not null default 0 check (exercicios_feitos between 0 and 60),
  exercicios_total smallint not null default 0 check (exercicios_total between 0 and 60),
  sensacao text check (sensacao in ('leve', 'certo', 'pesado')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (paciente_id, dia)
);
create index if not exists diario_dia_idx on public.diario (dia desc);

create table if not exists public.checkups (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  mapa jsonb not null default '{}'::jsonb,
  atividades jsonb not null default '[]'::jsonb,
  testes jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);
create index if not exists checkups_paciente_idx on public.checkups (paciente_id, criado_em desc);

create table if not exists public.mensagens_pablo (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  texto text check (char_length(texto) <= 1000),
  audio_path text,
  duracao smallint check (duracao between 0 and 600),
  criado_em timestamptz not null default now(),
  vista_em timestamptz,
  coracao_em timestamptz,
  check (audio_path is not null or char_length(coalesce(texto, '')) > 0)
);
create index if not exists mensagens_pablo_paciente_idx on public.mensagens_pablo (paciente_id, criado_em desc);

do $$
declare t text;
begin
  foreach t in array array['diario', 'checkups', 'mensagens_pablo'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t || '_admin', t);
  end loop;
end $$;

-- Áudios do Dr. Pablo: bucket privado; o paciente só recebe link temporário (função paciente-audio).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('audios-pablo', 'audios-pablo', false, 10485760, array['audio/mp4', 'audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/aac', 'audio/x-m4a'])
on conflict (id) do nothing;
drop policy if exists audios_pablo_admin_le on storage.objects;
drop policy if exists audios_pablo_admin_insere on storage.objects;
drop policy if exists audios_pablo_admin_apaga on storage.objects;
create policy audios_pablo_admin_le on storage.objects for select to authenticated using (bucket_id = 'audios-pablo' and public.is_admin());
create policy audios_pablo_admin_insere on storage.objects for insert to authenticated with check (bucket_id = 'audios-pablo' and public.is_admin());
create policy audios_pablo_admin_apaga on storage.objects for delete to authenticated using (bucket_id = 'audios-pablo' and public.is_admin());

-- Testes com a câmera: liberados um a um ou, pela configuração, para todos até 59 anos.
create or replace function public._testes_liberados(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select p.testes_camera or (
      exists (select 1 from public.configuracoes c where c.chave = 'testes_camera' and c.valor = 'ate59')
      and p.data_nascimento > (now() at time zone 'America/Sao_Paulo')::date - interval '60 years')
    from public.pacientes p where p.id = p_id), false);
$$;
revoke all on function public._testes_liberados(uuid) from public, anon, authenticated;

create or replace function public.paciente_extras(p_token text, p_chave text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  v_id := public._paciente_por_acesso(p_token, p_chave);
  if v_id is null then return jsonb_build_object('ok', false, 'erro', 'acesso_invalido'); end if;
  return (select jsonb_build_object(
    'ok', true,
    'hoje', v_hoje,
    'desde', p.primeira_consulta,
    'aniversario', to_char(p.data_nascimento, 'MM-DD') = to_char(v_hoje, 'MM-DD'),
    'testes_liberados', public._testes_liberados(v_id),
    'diario', coalesce((select jsonb_agg(jsonb_build_object('dia', d.dia, 'dor', d.dor, 'sono', d.sono, 'animo', d.animo,
        'feitos', d.exercicios_feitos, 'total', d.exercicios_total, 'sensacao', d.sensacao) order by d.dia)
      from public.diario d where d.paciente_id = v_id and d.dia > v_hoje - 400), '[]'::jsonb),
    'checkups', coalesce((select jsonb_agg(x.j order by x.quando) from (
      select c.criado_em quando, jsonb_build_object('id', c.id, 'data', c.criado_em, 'mapa', c.mapa, 'atividades', c.atividades, 'testes', c.testes) j
        from public.checkups c where c.paciente_id = v_id order by c.criado_em desc limit 24) x), '[]'::jsonb),
    'mensagens', coalesce((select jsonb_agg(x.j order by x.quando desc) from (
      select m.criado_em quando, jsonb_build_object('id', m.id, 'data', m.criado_em, 'texto', m.texto, 'tem_audio', m.audio_path is not null,
        'duracao', m.duracao, 'vista', m.vista_em is not null, 'coracao', m.coracao_em is not null) j
        from public.mensagens_pablo m where m.paciente_id = v_id order by m.criado_em desc limit 20) x), '[]'::jsonb)
  ) from public.pacientes p where p.id = v_id);
end $$;

-- Só muda os campos enviados; os outros ficam como estavam.
create or replace function public.paciente_diario(p_token text, p_chave text, p_dados jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v public.diario%rowtype;
begin
  v_id := public._paciente_por_acesso(p_token, p_chave);
  if v_id is null then return jsonb_build_object('ok', false, 'erro', 'acesso_invalido'); end if;
  if p_dados is null or jsonb_typeof(p_dados) <> 'object' or length(p_dados::text) > 500 then
    return jsonb_build_object('ok', false, 'erro', 'dados_invalidos');
  end if;
  begin
    insert into public.diario as d (paciente_id, dia, dor, sono, animo, exercicios_feitos, exercicios_total, sensacao)
    values (v_id, v_hoje, (p_dados ->> 'dor')::smallint, (p_dados ->> 'sono')::smallint, (p_dados ->> 'animo')::smallint,
      coalesce((p_dados ->> 'feitos')::smallint, 0), coalesce((p_dados ->> 'total')::smallint, 0), p_dados ->> 'sensacao')
    on conflict (paciente_id, dia) do update set
      dor = coalesce(excluded.dor, d.dor),
      sono = coalesce(excluded.sono, d.sono),
      animo = coalesce(excluded.animo, d.animo),
      exercicios_feitos = greatest(excluded.exercicios_feitos, d.exercicios_feitos),
      exercicios_total = greatest(excluded.exercicios_total, d.exercicios_total),
      sensacao = coalesce(excluded.sensacao, d.sensacao),
      atualizado_em = now()
    returning * into v;
  exception when check_violation or invalid_text_representation or numeric_value_out_of_range then
    return jsonb_build_object('ok', false, 'erro', 'dados_invalidos');
  end;
  return jsonb_build_object('ok', true, 'dia', jsonb_build_object('dia', v.dia, 'dor', v.dor, 'sono', v.sono, 'animo', v.animo,
    'feitos', v.exercicios_feitos, 'total', v.exercicios_total, 'sensacao', v.sensacao));
end $$;

create or replace function public.paciente_checkup(p_token text, p_chave text, p_dados jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v public.checkups%rowtype;
begin
  v_id := public._paciente_por_acesso(p_token, p_chave);
  if v_id is null then return jsonb_build_object('ok', false, 'erro', 'acesso_invalido'); end if;
  if p_dados is null or jsonb_typeof(p_dados) <> 'object' or length(p_dados::text) > 6000
     or jsonb_typeof(coalesce(p_dados -> 'mapa', '{}'::jsonb)) <> 'object'
     or jsonb_typeof(coalesce(p_dados -> 'atividades', '[]'::jsonb)) <> 'array'
     or jsonb_typeof(coalesce(p_dados -> 'testes', '{}'::jsonb)) <> 'object' then
    return jsonb_build_object('ok', false, 'erro', 'dados_invalidos');
  end if;
  if (select count(*) from public.checkups where paciente_id = v_id and criado_em > now() - interval '1 day') >= 5 then
    return jsonb_build_object('ok', false, 'erro', 'limite');
  end if;
  insert into public.checkups (paciente_id, mapa, atividades, testes)
  values (v_id, coalesce(p_dados -> 'mapa', '{}'::jsonb), coalesce(p_dados -> 'atividades', '[]'::jsonb),
    case when public._testes_liberados(v_id) then coalesce(p_dados -> 'testes', '{}'::jsonb) else '{}'::jsonb end)
  returning * into v;
  return jsonb_build_object('ok', true, 'checkup', jsonb_build_object('id', v.id, 'data', v.criado_em, 'mapa', v.mapa, 'atividades', v.atividades, 'testes', v.testes));
end $$;

create or replace function public.paciente_mensagem_vista(p_token text, p_chave text, p_id uuid, p_coracao boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  v_id := public._paciente_por_acesso(p_token, p_chave);
  if v_id is null then return jsonb_build_object('ok', false, 'erro', 'acesso_invalido'); end if;
  update public.mensagens_pablo set
    vista_em = coalesce(vista_em, now()),
    coracao_em = case when p_coracao is true then coalesce(coracao_em, now()) when p_coracao is false then null else coracao_em end
  where id = p_id and paciente_id = v_id;
  return jsonb_build_object('ok', true);
end $$;

-- Só a função de borda (service_role) lê o caminho do áudio.
create or replace function public.paciente_audio(p_token text, p_chave text, p_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  v_id := public._paciente_por_acesso(p_token, p_chave);
  if v_id is null then return null; end if;
  return (select audio_path from public.mensagens_pablo where id = p_id and paciente_id = v_id);
end $$;

revoke all on function public.paciente_extras(text, text) from public;
revoke all on function public.paciente_diario(text, text, jsonb) from public;
revoke all on function public.paciente_checkup(text, text, jsonb) from public;
revoke all on function public.paciente_mensagem_vista(text, text, uuid, boolean) from public;
revoke all on function public.paciente_audio(text, text, uuid) from public, anon, authenticated;
grant execute on function public.paciente_extras(text, text) to anon, authenticated;
grant execute on function public.paciente_diario(text, text, jsonb) to anon, authenticated;
grant execute on function public.paciente_checkup(text, text, jsonb) to anon, authenticated;
grant execute on function public.paciente_mensagem_vista(text, text, uuid, boolean) to anon, authenticated;
grant execute on function public.paciente_audio(text, text, uuid) to service_role;
