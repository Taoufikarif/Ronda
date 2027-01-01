-- Ronda en ligne.
-- ronda_tables contient toutes les cartes : aucun téléphone ne peut la lire.
-- ronda_views contient, pour chaque joueur, seulement ce qu'il a le droit de voir.

create table public.ronda_tables (
  id uuid primary key,
  code text not null,
  status text not null check (status in ('lobby', 'playing', 'finished')),
  version integer not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
-- Un code ne sert qu'à une table ouverte à la fois.
create unique index ronda_tables_open_code on public.ronda_tables (code) where status <> 'finished';
create index ronda_tables_updated on public.ronda_tables (updated_at);

create table public.ronda_views (
  table_id uuid not null references public.ronda_tables (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  version integer not null,
  view jsonb not null,
  primary key (table_id, user_id)
);
create index ronda_views_user on public.ronda_views (user_id);

alter table public.ronda_tables enable row level security;
alter table public.ronda_views enable row level security;
revoke all on public.ronda_tables, public.ronda_views from anon, authenticated;
grant select on public.ronda_views to authenticated;
grant all on public.ronda_tables, public.ronda_views to service_role;

create policy "Un joueur lit seulement sa vue" on public.ronda_views
  for select to authenticated using (user_id = (select auth.uid()));

-- Enregistre la table et toutes les vues d'un seul coup, si la version n'a pas changé.
-- p_expected = 0 : nouvelle table.
create function public.ronda_save(p_table jsonb, p_expected integer, p_views jsonb) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := (p_table ->> 'id')::uuid;
begin
  if p_expected = 0 then
    insert into public.ronda_tables (id, code, status, version, data)
    values (v_id, p_table ->> 'code', p_table ->> 'status', (p_table ->> 'version')::integer, p_table)
    on conflict do nothing;
  else
    update public.ronda_tables
    set status = p_table ->> 'status', version = (p_table ->> 'version')::integer, data = p_table, updated_at = now()
    where id = v_id and version = p_expected;
  end if;
  if not found then return false; end if;

  delete from public.ronda_views v where v.table_id = v_id and not (p_views ? v.user_id::text);
  insert into public.ronda_views (table_id, user_id, version, view)
  select v_id, e.key::uuid, (p_table ->> 'version')::integer, e.value from jsonb_each(p_views) e
  on conflict (table_id, user_id) do update set version = excluded.version, view = excluded.view;

  -- Ménage : tables inactives depuis plus d'un jour.
  if p_expected = 0 then
    delete from public.ronda_tables where updated_at < now() - interval '1 day';
  end if;
  return true;
end $$;
revoke all on function public.ronda_save(jsonb, integer, jsonb) from public, anon, authenticated;
grant execute on function public.ronda_save(jsonb, integer, jsonb) to service_role;

-- Les téléphones sont prévenus dès que leur vue change.
alter publication supabase_realtime add table public.ronda_views;
