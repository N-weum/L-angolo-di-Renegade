-- ============================================================
--  DATABASE DEL SITO DI ANNA
--  Da incollare nel "SQL Editor" di Supabase e premere RUN.
--  Si può eseguire anche più volte senza fare danni.
-- ============================================================


-- ------------------------------------------------------------
-- 1. TABELLE
-- ------------------------------------------------------------

-- Chi può amministrare il sito (solo Anna). Nessuno la può leggere dal sito.
create table if not exists public.amministratori (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- La zona INFO: una sola riga (id = 1)
create table if not exists public.sito_info (
  id            int primary key default 1 check (id = 1),
  titolo        text not null default 'Chi sono',
  testo         text not null default '',
  immagine_url  text,
  instagram_url text,
  aggiornato_il timestamptz not null default now()
);

insert into public.sito_info (id, titolo, testo)
values (1, 'Chi sono', 'Ciao, sono Anna. Qui raccolgo le mie poesie.')
on conflict (id) do nothing;

-- Le poesie (testo oppure immagine), con stato bozza / pubblicata
create table if not exists public.poesie (
  id            uuid primary key default gen_random_uuid(),
  titolo        text not null check (char_length(titolo) between 1 and 120),
  tipo          text not null default 'testo' check (tipo in ('testo', 'immagine')),
  testo         text,
  immagine_url  text,
  stato         text not null default 'bozza' check (stato in ('bozza', 'pubblicata')),
  creata_il     timestamptz not null default now(),
  pubblicata_il timestamptz
);

-- I nomi scelti dai lettori (un nome = un browser, non modificabile)
create table if not exists public.profili (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  nome     text not null,
  creato_il timestamptz not null default now(),
  -- 2-20 caratteri: lettere, numeri, punto, trattino, underscore
  constraint profili_nome_valido check (nome ~ '^[A-Za-zÀ-ÿ0-9_.-]{2,20}$'),
  -- nomi riservati: nessun lettore può farsi passare per Anna
  -- (aggiungi qui altri nomi se vuoi)
  constraint profili_nome_non_riservato check (
    lower(nome) not in ('anna', 'admin', 'amministratore', 'autrice')
  )
);

-- Il nome è unico senza distinguere maiuscole e minuscole (Mario = mario)
create unique index if not exists profili_nome_unico on public.profili (lower(nome));

-- I like alle poesie (un lettore, un like per poesia)
create table if not exists public.like_poesie (
  poesia_id uuid not null references public.poesie(id)   on delete cascade,
  user_id   uuid not null references public.profili(user_id) on delete cascade,
  creato_il timestamptz not null default now(),
  primary key (poesia_id, user_id)
);

-- I commenti sotto le poesie
create table if not exists public.commenti (
  id        uuid primary key default gen_random_uuid(),
  poesia_id uuid not null references public.poesie(id)   on delete cascade,
  user_id   uuid not null references public.profili(user_id) on delete cascade,
  testo     text not null check (char_length(testo) between 1 and 500),
  creato_il timestamptz not null default now()
);

-- La BACHECA: consigli dei lettori per le prossime poesie
create table if not exists public.consigli (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references public.profili(user_id) on delete cascade,
  testo     text not null check (char_length(testo) between 1 and 500),
  creato_il timestamptz not null default now()
);


-- ------------------------------------------------------------
-- 2. FUNZIONE "SONO ANNA?"
-- ------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.amministratori where user_id = auth.uid());
$$;


-- ------------------------------------------------------------
-- 3. REGOLE DI SICUREZZA (RLS)
--    Decidono chi può leggere / scrivere cosa. Senza queste
--    regole chiunque potrebbe modificare il database.
-- ------------------------------------------------------------
alter table public.amministratori enable row level security;  -- nessuna regola = nessuno la vede
alter table public.sito_info      enable row level security;
alter table public.poesie         enable row level security;
alter table public.profili        enable row level security;
alter table public.like_poesie    enable row level security;
alter table public.commenti       enable row level security;
alter table public.consigli       enable row level security;

-- INFO: tutti leggono, solo Anna modifica
drop policy if exists "info: tutti leggono" on public.sito_info;
create policy "info: tutti leggono" on public.sito_info
  for select using (true);

drop policy if exists "info: solo Anna modifica" on public.sito_info;
create policy "info: solo Anna modifica" on public.sito_info
  for update using (public.is_admin()) with check (public.is_admin());

-- POESIE: i lettori vedono solo le pubblicate, Anna vede (e gestisce) tutto
drop policy if exists "poesie: lettura" on public.poesie;
create policy "poesie: lettura" on public.poesie
  for select using (stato = 'pubblicata' or public.is_admin());

drop policy if exists "poesie: solo Anna inserisce" on public.poesie;
create policy "poesie: solo Anna inserisce" on public.poesie
  for insert with check (public.is_admin());

drop policy if exists "poesie: solo Anna modifica" on public.poesie;
create policy "poesie: solo Anna modifica" on public.poesie
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "poesie: solo Anna elimina" on public.poesie;
create policy "poesie: solo Anna elimina" on public.poesie
  for delete using (public.is_admin());

-- PROFILI (nomi dei lettori): tutti li vedono, ognuno crea solo il proprio
-- e NON esiste nessuna regola di modifica => il nome non si può cambiare.
drop policy if exists "profili: tutti leggono" on public.profili;
create policy "profili: tutti leggono" on public.profili
  for select using (true);

drop policy if exists "profili: ognuno crea il proprio" on public.profili;
create policy "profili: ognuno crea il proprio" on public.profili
  for insert with check (user_id = auth.uid());

drop policy if exists "profili: Anna può eliminare" on public.profili;
create policy "profili: Anna può eliminare" on public.profili
  for delete using (public.is_admin());

-- LIKE: solo sulle poesie pubblicate, solo a nome proprio
drop policy if exists "like: lettura" on public.like_poesie;
create policy "like: lettura" on public.like_poesie
  for select using (
    exists (select 1 from public.poesie p where p.id = like_poesie.poesia_id)
  );

drop policy if exists "like: aggiunta" on public.like_poesie;
create policy "like: aggiunta" on public.like_poesie
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.poesie p
                where p.id = like_poesie.poesia_id and p.stato = 'pubblicata')
  );

drop policy if exists "like: rimozione del proprio" on public.like_poesie;
create policy "like: rimozione del proprio" on public.like_poesie
  for delete using (user_id = auth.uid());

-- COMMENTI: si leggono come le poesie, si scrivono a nome proprio,
-- li può cancellare l'autore del commento oppure Anna
drop policy if exists "commenti: lettura" on public.commenti;
create policy "commenti: lettura" on public.commenti
  for select using (
    exists (select 1 from public.poesie p where p.id = commenti.poesia_id)
  );

drop policy if exists "commenti: aggiunta" on public.commenti;
create policy "commenti: aggiunta" on public.commenti
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.poesie p
                where p.id = commenti.poesia_id and p.stato = 'pubblicata')
  );

drop policy if exists "commenti: eliminazione" on public.commenti;
create policy "commenti: eliminazione" on public.commenti
  for delete using (user_id = auth.uid() or public.is_admin());

-- BACHECA (consigli): tutti leggono, si scrive a nome proprio,
-- li può cancellare l'autore oppure Anna
drop policy if exists "consigli: lettura" on public.consigli;
create policy "consigli: lettura" on public.consigli
  for select using (true);

drop policy if exists "consigli: aggiunta" on public.consigli;
create policy "consigli: aggiunta" on public.consigli
  for insert with check (user_id = auth.uid());

drop policy if exists "consigli: eliminazione" on public.consigli;
create policy "consigli: eliminazione" on public.consigli
  for delete using (user_id = auth.uid() or public.is_admin());


-- ------------------------------------------------------------
-- 4. PERMESSI DI BASE
--    (per sicurezza li indichiamo in modo esplicito; le regole
--     RLS qui sopra restano comunque quelle che decidono tutto)
--    I lettori usano un accesso "anonimo", che per Supabase ha
--    il ruolo "authenticated".
-- ------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select on public.sito_info, public.poesie, public.profili,
                public.like_poesie, public.commenti, public.consigli
  to anon, authenticated;

grant insert on public.profili, public.like_poesie, public.commenti, public.consigli
  to authenticated;

grant delete on public.profili, public.like_poesie, public.commenti, public.consigli
  to authenticated;

grant insert, update, delete on public.poesie to authenticated;
grant update on public.sito_info to authenticated;

grant execute on function public.is_admin() to anon, authenticated;


-- ------------------------------------------------------------
-- 5. ARCHIVIO PER LE IMMAGINI (poesie-immagine e foto della INFO)
--    Tutti possono vedere le immagini, solo Anna può caricarle.
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('immagini', 'immagini', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "immagini: Anna carica" on storage.objects;
create policy "immagini: Anna carica" on storage.objects
  for insert with check (bucket_id = 'immagini' and public.is_admin());

drop policy if exists "immagini: Anna modifica" on storage.objects;
create policy "immagini: Anna modifica" on storage.objects
  for update using (bucket_id = 'immagini' and public.is_admin());

drop policy if exists "immagini: Anna elimina" on storage.objects;
create policy "immagini: Anna elimina" on storage.objects
  for delete using (bucket_id = 'immagini' and public.is_admin());
