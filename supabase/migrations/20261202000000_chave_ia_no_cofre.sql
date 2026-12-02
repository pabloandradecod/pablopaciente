-- =====================================================================
-- Chave da API da Anthropic no cofre do banco (Supabase Vault).
-- - A chave fica criptografada em vault.secrets com o nome 'anthropic_api_key'
--   (gravada com vault.create_secret; trocar com vault.update_secret).
-- - public.chave_ia() devolve a chave; só o service_role (Edge Functions) pode chamar.
--   O site (anon/authenticated) não tem acesso.
-- - A Edge Function "assistente" usa esta chave; se não houver, usa o secret ANTHROPIC_API_KEY.
-- =====================================================================
create or replace function public.chave_ia()
returns text
language sql
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'anthropic_api_key' order by updated_at desc limit 1;
$$;
revoke all on function public.chave_ia() from public, anon, authenticated;
grant execute on function public.chave_ia() to service_role;
