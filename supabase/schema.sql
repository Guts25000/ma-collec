-- Ma Collec' : la base de la synchro.
-- À coller dans Supabase (menu « SQL Editor »), puis « Run ». Sans danger si on le relance.

-- Une ligne par titre. Tout le contenu est dans « donnees » : quand l'appli
-- gagnera de nouveaux champs, il n'y aura rien à changer ici.
create table if not exists public.titres (
  proprietaire uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id           text        not null,
  donnees      jsonb       not null,
  modifie_le   timestamptz not null,
  recu_le      timestamptz not null default clock_timestamp(),
  primary key (proprietaire, id)
);

create index if not exists titres_recu_le on public.titres (proprietaire, recu_le);

-- Sécurité : la clé « publishable » est publique, donc c'est la base elle-même qui
-- vérifie que chacun ne voit et ne modifie que ses propres lignes (Row Level Security).
alter table public.titres enable row level security;

drop policy if exists "chacun sa collec" on public.titres;
create policy "chacun sa collec" on public.titres
  for all to authenticated
  using ((select auth.uid()) = proprietaire)
  with check ((select auth.uid()) = proprietaire);

revoke all on public.titres from anon;
grant select, insert, update, delete on public.titres to authenticated;

-- Si une version plus ancienne arrive en retard, on l'ignore.
-- Sinon on note l'heure d'arrivée, qui dit aux autres appareils ce qui est nouveau.
create or replace function public.garder_la_plus_recente()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.modifie_le <= old.modifie_le then
    return null;
  end if;
  new.recu_le := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists garder_la_plus_recente on public.titres;
create trigger garder_la_plus_recente
  before insert or update on public.titres
  for each row execute function public.garder_la_plus_recente();

-- Prévient l'API que la table existe (Supabase le fait déjà tout seul, c'est une sécurité)
notify pgrst, 'reload schema';
