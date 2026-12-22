# Il sito di Anna — guida per metterlo online (gratis)

Tempo necessario: circa 30–40 minuti, una volta sola. Non serve saper programmare:
si copia e incolla.

Cosa usi, tutto gratuito:
- **Supabase**: il database (poesie, like, commenti, nomi) e l'archivio delle immagini.
- **Netlify** (oppure GitHub Pages): ospita le pagine del sito e ti dà il link.

---

## Cosa c'è nella cartella

```
sito-poesie/
├── index.html          la pagina pubblica (Info, Lettura, Bacheca)
├── admin.html          il pannello di Anna (si apre scrivendo /admin.html dopo il link)
├── css/stile.css       colori, font, sfondo  ← qui si personalizza l'aspetto
├── js/config.js        nome del sito, testi, tema, collegamento al database
├── js/comune.js        funzioni comuni (non serve toccarlo)
├── js/pubblico.js      il funzionamento della pagina pubblica
├── js/admin.js         il funzionamento del pannello
├── immagini/           ← metti qui il tuo sfondo e le tue grafiche
└── database/
    ├── 1-setup.sql          crea tabelle e regole di sicurezza
    └── 2-abilita-anna.sql   dice al database che Anna è l'amministratrice
```

---

## Passo 1 — Crea il progetto su Supabase

1. Vai su <https://supabase.com> e crea un account gratuito.
2. **New project**: scegli un nome (es. `poesie-anna`), una password per il database
   (salvala da qualche parte) e una regione europea (es. Frankfurt o Paris).
3. Aspetta un paio di minuti che il progetto sia pronto.

## Passo 2 — Crea le tabelle

1. Nel menu a sinistra apri **SQL Editor** → **New query**.
2. Apri il file `database/1-setup.sql`, copia **tutto** il contenuto e incollalo.
3. Premi **Run**. Deve comparire "Success". (Si può rieseguire senza problemi.)

## Passo 3 — Crea l'accesso di Anna

1. Menu **Authentication → Users → Add user → Create new user**.
2. Inserisci l'email di Anna e una password (scelta da lei, o da te e poi cambiata).
   Spunta **Auto Confirm User**.
3. Torna in **SQL Editor**, apri `database/2-abilita-anna.sql`, sostituisci
   `METTI-QUI-L-EMAIL-DI-ANNA@esempio.it` con la stessa email e premi **Run**.
   In basso deve comparire `amministratori_abilitati = 1`.

## Passo 4 — Attiva gli accessi anonimi dei lettori

I lettori non hanno password: il sito dà a ogni browser un'identità anonima e
associa il nome scelto.

1. **Authentication → Sign In / Providers** (il nome del menu può cambiare un po':
   cerca la voce *Anonymous*).
2. Attiva **Allow anonymous sign-ins** e salva.

## Passo 5 — Copia le due chiavi nel sito

1. **Project Settings → API** (o **API Keys**).
2. Copia **Project URL** e la chiave pubblica (`anon` oppure `publishable`).
3. Apri `js/config.js` e incollale al posto di:
   - `INCOLLA_QUI_L_URL_DEL_PROGETTO`
   - `INCOLLA_QUI_LA_CHIAVE_PUBBLICA`

Queste chiavi sono fatte per stare dentro il sito: la sicurezza la fanno le regole
del database (passo 2). **Non copiare mai** la chiave `service_role` / `secret`.

## Passo 6 — Pubblica il sito

**Opzione facile: Netlify**
1. Crea un account gratuito su <https://app.netlify.com>.
2. Vai su **Add new site → Deploy manually** e trascina dentro l'intera cartella `sito-poesie`.
3. Ti dà un link tipo `https://nome-casuale.netlify.app`. In **Site configuration →
   Change site name** puoi cambiare la parte iniziale.

**Alternativa: GitHub Pages**
1. Crea un repository su GitHub e carica i file.
2. **Settings → Pages**, scegli il ramo `main` e la cartella `/ (root)`.

Il link che ottieni è quello da dare ai lettori. Il pannello di Anna è lo stesso link con
`/admin.html` in fondo. Non c'è nessun collegamento dal sito pubblico al pannello:
si raggiunge solo conoscendo l'indirizzo.

## Passo 7 — Primo utilizzo

1. Apri `…/admin.html` e accedi con l'email e la password di Anna.
2. Scheda **Info**: scrivi la presentazione, metti l'immagine e il link a Instagram → **Salva**.
3. Scheda **Poesie**: scrivi o carica una poesia → **Salva come bozza** oppure **Pubblica**.
4. Apri il link pubblico (anche dal telefono) e prova a scegliere un nome, mettere un like,
   commentare e scrivere in bacheca.

---

## Come funziona, in breve

- **Info**: la presentazione di Anna, con immagine. La modifica solo lei dal pannello.
- **Lettura**: elenco dei titoli; cliccando si apre la poesia (testo o immagine), con like e commenti.
  Le **bozze** le vede solo Anna nel pannello. Una poesia già pubblicata si può rimettere in bozza
  quando vuole, e sparisce subito dal sito.
- **Bacheca**: i lettori lasciano consigli per le prossime poesie.
- **Nomi dei lettori**: al primo like/commento il lettore sceglie un nome. Il nome è unico
  (Mario e mario contano come lo stesso) e non si può cambiare. Il nome "anna" e
  qualche altro sono riservati, così nessuno può spacciarsi per l'autrice.
- **Moderazione**: nella scheda *Commenti e bacheca* del pannello Anna può cancellare
  qualsiasi commento o consiglio.
- Per vedere i contenuti nuovi basta ricaricare la pagina.

---

## Personalizzare il sito

| Cosa vuoi cambiare | Dove |
|---|---|
| Nome grande in alto, sottotitolo, nomi delle tre schede, testo della bacheca, icona del like | `js/config.js` |
| Tema chiaro o scuro | `js/config.js` → `TEMA` |
| Colori, font, larghezza | `css/stile.css`, blocco in cima (`:root`) |
| **Immagine di sfondo** | copia l'immagine in `immagini/` (es. `sfondo.jpg`), poi in `css/stile.css` cambia la riga `--sfondo-immagine: none;` in `--sfondo-immagine: url("../immagini/sfondo.jpg");` |
| Font diversi | cambia il link Google Fonts in `index.html` e `admin.html`, poi i nomi in `css/stile.css` |
| Logo o altre grafiche | metti il file in `immagini/` e aggiungi un `<img src="immagini/nome.png">` in `index.html` (nella testata) |
| Nomi riservati ai lettori | `database/1-setup.sql`, riga `profili_nome_non_riservato` (poi riesegui il file) |

Dopo ogni modifica ai file, ricarica la cartella su Netlify (o carica i file su GitHub).
Il database e i contenuti non si toccano: le poesie, i commenti e i like restano dove sono.

Se per lo sfondo usi una foto, scegli una immagine abbastanza chiara o abbastanza scura
(secondo il tema) perché i testi restino leggibili; i "fogli" semi-trasparenti aiutano già.

---

## Cose da sapere

- **Il nome del lettore è legato al suo browser.** Se cambia telefono, usa un altro
  browser o cancella i dati del sito, non può riavere il suo nome e ne sceglie uno nuovo.
  Non esiste recupero (è il prezzo di non avere password).
- **Link riservato, non segreto.** Il sito ha "noindex" (i motori di ricerca non dovrebbero
  mostrarlo) ma chiunque abbia il link lo può aprire e inoltrare. Va bene per poesie che
  Anna già pubblica su Instagram.
- **Spam.** Chiunque abbia il link può scegliere un nome e scrivere. Anna può cancellare
  commenti e consigli dal pannello.
- **Limiti del piano gratuito di Supabase** (verificati a dicembre 2026): 500 MB di database,
  1 GB di archivio immagini, 50.000 utenti attivi al mese. Per un sito così bastano
  per anni; le immagini vengono rimpicciolite al caricamento proprio per risparmiare spazio.
- **Pausa per inattività.** Un progetto gratuito viene messo in pausa se per circa una settimana
  nessuno lo usa. Supabase manda prima un'email di avviso. Per riattivarlo: dashboard Supabase →
  il progetto → **Resume project** (i dati restano intatti; si può fare entro 1 anno).
  Basta che qualcuno apra il sito ogni tanto per evitarlo.
- **Password di Anna.** Si cambia da Supabase (Authentication → Users). Chi ha la password
  gestisce il sito: tienila per voi.
