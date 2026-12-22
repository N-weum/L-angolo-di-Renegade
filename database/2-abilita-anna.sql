-- ============================================================
--  RENDE "ANNA" L'AMMINISTRATRICE DEL SITO
--
--  Da fare DOPO aver eseguito 1-setup.sql e DOPO aver creato
--  l'utente di Anna in Supabase (Authentication > Users > Add user).
--
--  1) Sostituisci l'email qui sotto con quella usata per l'utente
--  2) Incolla nel "SQL Editor" e premi RUN
-- ============================================================

insert into public.amministratori (user_id)
select id from auth.users
where email = 'METTI-QUI-L-EMAIL-DI-ANNA@esempio.it'
on conflict do nothing;

-- Controllo: deve comparire 1 riga
select count(*) as amministratori_abilitati from public.amministratori;
