-- À exécuter dans Supabase : Project > SQL Editor > New query

create table if not exists vinyls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titre text not null,
  artiste text not null,
  label text,
  annee text,
  genre text,
  format text,
  code_barre text,
  etat text,
  emplacement text,
  notes text,
  pochette_photo text,
  etat_photo text,
  created_at timestamptz not null default now()
);

alter table vinyls enable row level security;

create policy "Chacun gère sa propre collection"
  on vinyls
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
