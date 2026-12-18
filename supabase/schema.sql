-- EverMetical: esquema do Supabase para o cofre online cifrado (opcional).
--
-- Como usar: no painel do Supabase abra "SQL Editor", cole este ficheiro e execute.
-- É seguro executar mais de uma vez.
--
-- O cofre guarda apenas uma cópia de segurança JÁ CIFRADA no dispositivo (AES-GCM).
-- O servidor nunca vê o orçamento em claro.

-- 1. Tabela: um cofre por utilizador.
create table if not exists public.user_vaults (
  user_id uuid primary key references auth.users (id) on delete cascade,
  revision bigint not null default 0 check (revision >= 0),
  ciphertext text not null check (char_length(ciphertext) between 1 and 10485760),
  updated_at timestamptz not null default now()
);

-- 2. Segurança ao nível da linha: cada utilizador só acede ao seu cofre.
alter table public.user_vaults enable row level security;

drop policy if exists vault_select_own on public.user_vaults;
create policy vault_select_own on public.user_vaults
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists vault_insert_own on public.user_vaults;
create policy vault_insert_own on public.user_vaults
  for insert to authenticated
  with check ((select auth.uid()) = user_id and revision = 0);

drop policy if exists vault_update_own on public.user_vaults;
create policy vault_update_own on public.user_vaults
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists vault_delete_own on public.user_vaults;
create policy vault_delete_own on public.user_vaults
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Permissões mínimas. A actualização só é possível através da função abaixo.
revoke all on public.user_vaults from anon, authenticated;
grant select, insert, delete on public.user_vaults to authenticated;

-- 4. Actualização com controlo de concorrência (compare-and-set).
--    Só actualiza se a revisão esperada for a actual; caso contrário devolve conflito (40001).
create or replace function public.cas_update_vault(expected_revision bigint, new_ciphertext text)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  next_revision bigint;
begin
  if auth.uid() is null then
    raise exception 'Sessão obrigatória';
  end if;
  if char_length(new_ciphertext) not between 1 and 10485760 then
    raise exception 'Tamanho inválido';
  end if;
  -- A função é privilegiada, mas filtra SEMPRE pelo auth.uid() autenticado.
  update public.user_vaults
  set ciphertext = new_ciphertext, revision = revision + 1, updated_at = now()
  where user_id = auth.uid() and revision = expected_revision
  returning revision into next_revision;
  if next_revision is null then
    raise exception 'Conflito de sincronização (ou cofre inexistente)' using errcode = '40001';
  end if;
  return next_revision;
end
$$;

revoke all on function public.cas_update_vault(bigint, text) from public, anon;
grant execute on function public.cas_update_vault(bigint, text) to authenticated;
