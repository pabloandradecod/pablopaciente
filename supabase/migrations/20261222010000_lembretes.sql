-- =====================================================================
-- Lembrete do exercício: o paciente escolhe um horário e o celular avisa.
-- - lembretes: 1 linha por aparelho (endereço de notificação + horário + dias).
-- - paciente_lembrete: ver / salvar / desligar, sempre com token + chave do aparelho.
-- - pg_cron confere a cada 5 minutos; só chama a Edge Function "lembretes" se houver alguém para avisar.
-- - Não avisa quem já fez a rotina do dia, quem já cumpriu os dias da semana,
--   quem ainda não começou ou já terminou o plano, nem link revogado.
-- - O aviso não leva nome nem dado de saúde.
-- - Chaves de envio (VAPID) e o segredo do agendador ficam no cofre (Vault).
-- =====================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.lembretes (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id) on delete cascade,
  dispositivo_id uuid not null references public.dispositivos (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) between 30 and 1000),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  hora time not null check (hora between '05:00' and '22:30'),
  dias smallint[] not null default '{0,1,2,3,4,5,6}' check (cardinality(dias) between 1 and 7 and dias <@ '{0,1,2,3,4,5,6}'::smallint[]),
  ultimo_dia date,
  adiado_ate timestamptz,
  confirmado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists lembretes_paciente_idx on public.lembretes (paciente_id);
create index if not exists lembretes_dispositivo_idx on public.lembretes (dispositivo_id);
create index if not exists lembretes_hora_idx on public.lembretes (hora);
alter table public.lembretes enable row level security;
alter table public.lembretes force row level security;
revoke all on public.lembretes from anon, authenticated;
-- O painel só vê o horário; o endereço do aparelho e as chaves ficam fora.
grant select (id, paciente_id, hora, dias, criado_em) on public.lembretes to authenticated;
grant all on public.lembretes to service_role;
create policy lembretes_admin_ver on public.lembretes for select to authenticated using (public.is_admin());

-- Só serviços de notificação conhecidos (Google, Apple, Mozilla, Microsoft).
create or replace function public._endpoint_push_ok(p text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/[^[:space:]]+$', false);
$$;

create or replace function public.paciente_lembrete(p_token text, p_chave text, p_dados jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_disp uuid;
  v_agora timestamp := now() at time zone 'America/Sao_Paulo';
  v_acao text := p_dados ->> 'acao';
  v_end text := p_dados ->> 'endpoint';
  v_hora time;
  v_dias smallint[];
  v public.lembretes%rowtype;
begin
  v_id := public._paciente_por_acesso(p_token, p_chave);
  if v_id is null then return jsonb_build_object('ok', false, 'erro', 'acesso_invalido'); end if;

  if v_acao = 'desligar' then
    delete from public.lembretes where paciente_id = v_id and endpoint = v_end;
    return jsonb_build_object('ok', true, 'lembrete', null);
  end if;

  if v_acao = 'salvar' then
    if not public._endpoint_push_ok(v_end) or coalesce(p_dados ->> 'hora', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or jsonb_typeof(p_dados -> 'dias') is distinct from 'array' then
      return jsonb_build_object('ok', false, 'erro', 'dados_invalidos');
    end if;
    select d.id into v_disp from public.dispositivos d join public.paciente_tokens t on t.id = d.token_id
     where d.chave_hash = public.hash_token(p_chave) and t.token_hash = public.hash_token(p_token);
    begin
      v_hora := (p_dados ->> 'hora')::time;
      select array_agg(distinct x::smallint) into v_dias from jsonb_array_elements_text(p_dados -> 'dias') x;
      insert into public.lembretes as l (paciente_id, dispositivo_id, endpoint, p256dh, auth, hora, dias, ultimo_dia)
      values (v_id, v_disp, v_end, p_dados ->> 'p256dh', p_dados ->> 'auth', v_hora, v_dias,
        case when v_hora <= v_agora::time then v_agora::date end) -- horário de hoje já passou: começa amanhã
      on conflict (endpoint) do update set
        paciente_id = excluded.paciente_id, dispositivo_id = excluded.dispositivo_id, p256dh = excluded.p256dh, auth = excluded.auth,
        hora = excluded.hora, dias = excluded.dias, adiado_ate = null, atualizado_em = now(),
        ultimo_dia = case when l.hora = excluded.hora then l.ultimo_dia else excluded.ultimo_dia end
      returning * into v;
    exception when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then
      return jsonb_build_object('ok', false, 'erro', 'dados_invalidos');
    end;
    -- No máximo 5 aparelhos por paciente: sai o mais antigo.
    delete from public.lembretes where id in (
      select id from public.lembretes where paciente_id = v_id and id <> v.id order by atualizado_em desc offset 4);
  else
    select * into v from public.lembretes where paciente_id = v_id and endpoint = v_end;
  end if;

  return jsonb_build_object('ok', true,
    'chave_publica', (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_publica'),
    'lembrete', case when v.id is null then null else jsonb_build_object('hora', to_char(v.hora, 'HH24:MI'), 'dias', to_jsonb(v.dias)) end);
end $$;

-- Quem precisa ser avisado agora.
create or replace function public._lembretes_devidos()
returns setof uuid language sql stable security definer set search_path = '' as $$
  with h as (select now() at time zone 'America/Sao_Paulo' as agora)
  select l.id
    from public.lembretes l
    cross join h
    join public.dispositivos d on d.id = l.dispositivo_id
    join public.paciente_tokens t on t.id = d.token_id and t.revogado_em is null
    join public.pacientes p on p.id = l.paciente_id
   where (
       (l.ultimo_dia is distinct from h.agora::date
        and extract(dow from h.agora)::smallint = any (l.dias)
        and h.agora::time >= l.hora and h.agora::time < l.hora + interval '40 minutes')
       or (l.adiado_ate <= now() and l.adiado_ate > now() - interval '40 minutes'))
     and exists (select 1 from public.paciente_exercicios e where e.paciente_id = l.paciente_id)
     -- já fez hoje
     and not exists (select 1 from public.protocolo_dias x where x.paciente_id = l.paciente_id and x.dia = h.agora::date)
     and not exists (select 1 from public.diario x where x.paciente_id = l.paciente_id and x.dia = h.agora::date
                      and x.exercicios_total > 0 and x.exercicios_feitos >= x.exercicios_total)
     -- plano com prazo: só entre o começo e o fim, e só até cumprir os dias da semana
     and (p.protocolo_semanas is null or p.protocolo_inicio is null or (
       h.agora::date between p.protocolo_inicio and p.protocolo_inicio + p.protocolo_semanas * 7 - 1
       and (select count(*) from public.protocolo_dias x where x.paciente_id = l.paciente_id
             and x.dia >= p.protocolo_inicio + ((h.agora::date - p.protocolo_inicio) / 7) * 7) < coalesce(p.protocolo_dias_semana, 7)));
$$;

-- Pega e já marca como avisado (duas execuções ao mesmo tempo não avisam em dobro).
create or replace function public.lembretes_pegar(p_limite int default 200)
returns table (id uuid, endpoint text, p256dh text, auth text, adiado boolean) language plpgsql security definer set search_path = '' as $$
begin
  return query
  with alvo as (
    select l.id, l.adiado_ate is not null and l.adiado_ate <= now() as adiado from public.lembretes l
     where l.id in (select public._lembretes_devidos()) order by l.id limit p_limite for update skip locked)
  update public.lembretes l set ultimo_dia = (now() at time zone 'America/Sao_Paulo')::date, adiado_ate = null
    from alvo where l.id = alvo.id
  returning l.id, l.endpoint, l.p256dh, l.auth, alvo.adiado;
end $$;

-- Resultado do envio: aparelho que não existe mais sai da lista; falha passageira tenta de novo em 5 minutos.
create or replace function public.lembretes_resultado(p_mortos uuid[], p_repetir uuid[])
returns void language sql security definer set search_path = '' as $$
  delete from public.lembretes where id = any (p_mortos);
  update public.lembretes set adiado_ate = now() + interval '4 minutes' where id = any (p_repetir) and hora >= (now() at time zone 'America/Sao_Paulo')::time - interval '35 minutes';
$$;

-- "Daqui a 1 hora" e o aviso de confirmação: quem chama é o próprio aparelho, pelo endereço secreto dele.
create or replace function public.lembrete_aparelho(p_endpoint text, p_acao text)
returns table (endpoint text, p256dh text, auth text, hora text) language plpgsql security definer set search_path = '' as $$
begin
  if p_acao = 'adiar' then
    update public.lembretes l set adiado_ate = now() + interval '1 hour' where l.endpoint = p_endpoint and l.adiado_ate is null;
    return;
  end if;
  return query
  update public.lembretes l set confirmado_em = now()
   where l.endpoint = p_endpoint and (l.confirmado_em is null or l.confirmado_em < now() - interval '20 seconds')
  returning l.endpoint, l.p256dh, l.auth, to_char(l.hora, 'HH24:MI');
end $$;

-- Cofre: chaves de envio e segredo do agendador, só para a Edge Function.
create or replace function public.lembretes_cofre()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(name, decrypted_secret), '{}'::jsonb) from vault.decrypted_secrets
   where name in ('vapid_publica', 'vapid_privada', 'lembretes_segredo');
$$;
create or replace function public.lembretes_guardar_chaves(p_publica text, p_privada text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(20261222);
  if exists (select 1 from vault.secrets where name = 'vapid_privada') then return; end if;
  perform vault.create_secret(p_publica, 'vapid_publica', 'Notificações: chave pública');
  perform vault.create_secret(p_privada, 'vapid_privada', 'Notificações: chave privada');
end $$;
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'lembretes_segredo') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'lembretes_segredo', 'Agendador dos lembretes');
  end if;
end $$;

create or replace function public._lembretes_disparar()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public._lembretes_devidos()) then return; end if;
  perform net.http_post(
    url := 'https://bjvyjdeqxmxpwnmrcenf.supabase.co/functions/v1/lembretes',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-lembretes',
      (select decrypted_secret from vault.decrypted_secrets where name = 'lembretes_segredo')),
    body := '{"acao":"enviar"}'::jsonb, timeout_milliseconds := 25000);
end $$;

revoke all on function public.paciente_lembrete(text, text, jsonb), public._endpoint_push_ok(text), public._lembretes_devidos(), public.lembretes_pegar(int),
  public.lembretes_resultado(uuid[], uuid[]), public.lembrete_aparelho(text, text), public.lembretes_cofre(), public.lembretes_guardar_chaves(text, text),
  public._lembretes_disparar() from public, anon, authenticated;
grant execute on function public.paciente_lembrete(text, text, jsonb) to anon, authenticated;
grant execute on function public.lembretes_pegar(int), public.lembretes_resultado(uuid[], uuid[]), public.lembrete_aparelho(text, text),
  public.lembretes_cofre(), public.lembretes_guardar_chaves(text, text) to service_role;

select cron.schedule('lembretes-exercicio', '*/5 * * * *', 'select public._lembretes_disparar()');
select cron.schedule('lembretes-limpeza', '17 6 * * *', $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);
