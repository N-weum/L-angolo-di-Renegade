// ============================================================
//  PAGINA PUBBLICA (index.html)
//  1. Avvio e schede
//  2. Il lettore e il suo nome
//  3. Zona INFO
//  4. Zona LETTURA (poesie, like, commenti)
//  5. Zona BACHECA (consigli)
// ============================================================

const db = creaClient('sb-lettori');

// Stessa regola del database: 2-20 caratteri, lettere/numeri . _ -
const REGOLA_NOME = /^[A-Za-zÀ-ÿ0-9_.-]{2,20}$/;

let profilo = null;          // { user_id, nome } del lettore (null finché non sceglie un nome)
let mieiLike = new Set();    // id delle poesie a cui questo lettore ha messo like
let contatoreLike = {};      // id poesia -> numero di like

const NOMI_SCHEDE = ['info', 'lettura', 'bacheca'];


/* ============================================================
   1. AVVIO E SCHEDE
   ============================================================ */
async function avvia() {
  preparaTestata();
  preparaSchede();

  if (configurazioneMancante()) {
    document.querySelector('main').prepend(
      el('div', { class: 'carta', testo: 'Il sito non è ancora collegato al database. Segui la GUIDA.md e compila js/config.js.' })
    );
    return;
  }

  await recuperaUtente();
  await Promise.all([caricaInfo(), caricaPoesie(), caricaConsigli()]);
  preparaModuloConsiglio();
}

function preparaTestata() {
  document.title = `${CONFIG.NOME_SITO} – ${CONFIG.SOTTOTITOLO}`;
  document.getElementById('nome-sito').textContent = CONFIG.NOME_SITO;
  document.getElementById('sottotitolo').textContent = CONFIG.SOTTOTITOLO;
  document.getElementById('bacheca-intro').textContent = CONFIG.BACHECA_INTRO;
  document.querySelector('#modulo-consiglio textarea').placeholder = CONFIG.BACHECA_PLACEHOLDER;
}

function preparaSchede() {
  for (const nome of NOMI_SCHEDE) {
    const bottone = document.querySelector(`[data-scheda="${nome}"]`);
    bottone.textContent = CONFIG.SCHEDE[nome];
    bottone.addEventListener('click', () => mostraScheda(nome));
  }
  const iniziale = location.hash.slice(1);
  mostraScheda(NOMI_SCHEDE.includes(iniziale) ? iniziale : 'info');
}

function mostraScheda(nome) {
  for (const n of NOMI_SCHEDE) {
    document.querySelector(`[data-zona="${n}"]`).hidden = (n !== nome);
    document.querySelector(`[data-scheda="${n}"]`).setAttribute('aria-selected', String(n === nome));
  }
  history.replaceState(null, '', '#' + nome);
}


/* ============================================================
   2. IL LETTORE E IL SUO NOME
   ============================================================ */

// All'apertura: se il lettore è già stato qui, recupera il suo nome
async function recuperaUtente() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return;
  const { data } = await db.from('profili').select('user_id,nome').eq('user_id', session.user.id).maybeSingle();
  if (data) profilo = data;
  mostraChiSei();
}

// Chiamata quando serve un nome (mettere un like, commentare, scrivere in bacheca).
// Se il lettore non ha ancora un nome, gli chiede di sceglierlo.
async function assicuraUtente() {
  if (profilo) return profilo;

  let { data: { session } } = await db.auth.getSession();
  if (!session) {
    const { data, error } = await db.auth.signInAnonymously();
    if (error) {
      avviso('Non riesco a collegarmi in questo momento. Riprova tra poco.', 'errore');
      return null;
    }
    session = data.session;
  }

  const { data: esistente } = await db.from('profili').select('user_id,nome').eq('user_id', session.user.id).maybeSingle();
  profilo = esistente || await chiediNome(session.user.id);
  mostraChiSei();
  return profilo;
}

// Apre la finestra "Come ti chiami?" e restituisce il profilo creato (o null se annulla)
function chiediNome(userId) {
  const dialogo = document.getElementById('dialogo-nome');
  const modulo = dialogo.querySelector('form');
  const campo = modulo.elements.nome;
  const errore = dialogo.querySelector('.errore');
  const pulsante = modulo.querySelector('button[type="submit"]');
  campo.value = '';
  errore.textContent = '';

  return new Promise(risolvi => {
    let risultato = null;

    const alInvio = async (evento) => {
      evento.preventDefault();
      const nome = campo.value.trim();
      if (!REGOLA_NOME.test(nome)) {
        errore.textContent = 'Il nome deve avere da 2 a 20 caratteri: lettere, numeri, punto, trattino o underscore.';
        return;
      }
      pulsante.disabled = true;
      const { error } = await db.from('profili').insert({ user_id: userId, nome });
      pulsante.disabled = false;
      if (error) {
        errore.textContent = (error.code === '23505')
          ? 'Questo nome è già preso, provane un altro.'
          : 'Questo nome non è disponibile, provane un altro.';
        return;
      }
      risultato = { user_id: userId, nome };
      dialogo.close();
    };
    const alAnnulla = () => dialogo.close();
    const allaChiusura = () => {
      modulo.removeEventListener('submit', alInvio);
      document.getElementById('annulla-nome').removeEventListener('click', alAnnulla);
      dialogo.removeEventListener('close', allaChiusura);
      risolvi(risultato);
    };

    modulo.addEventListener('submit', alInvio);
    document.getElementById('annulla-nome').addEventListener('click', alAnnulla);
    dialogo.addEventListener('close', allaChiusura);
    dialogo.showModal();
    campo.focus();
  });
}

function mostraChiSei() {
  const piede = document.getElementById('piede');
  piede.textContent = profilo ? `Stai partecipando come ${profilo.nome}` : '';
}


/* ============================================================
   3. ZONA INFO
   ============================================================ */
async function caricaInfo() {
  const box = document.getElementById('contenuto-info');
  const { data, error } = await db.from('sito_info').select('*').eq('id', 1).maybeSingle();
  svuota(box);

  if (error || !data) {
    box.append(el('p', { class: 'tenue', testo: 'Non riesco a caricare le informazioni.' }));
    return;
  }

  if (data.immagine_url) {
    box.append(el('img', { class: 'info-immagine', src: data.immagine_url, alt: data.titolo }));
  }
  box.append(
    el('h2', { testo: data.titolo }),
    el('div', { class: 'testo-libero', testo: data.testo })
  );

  // Link a Instagram (solo se è un vero indirizzo web)
  if (data.instagram_url && /^https?:\/\//i.test(data.instagram_url)) {
    const link = document.getElementById('link-instagram');
    link.href = data.instagram_url;
    link.hidden = false;
  }
}


/* ============================================================
   4. ZONA LETTURA
   ============================================================ */
async function caricaPoesie() {
  const contenitore = document.getElementById('elenco-poesie');

  const [risposta, rispostaLike] = await Promise.all([
    db.from('poesie')
      .select('id,titolo,tipo,testo,immagine_url,pubblicata_il')
      .eq('stato', 'pubblicata')
      .order('pubblicata_il', { ascending: false }),
    db.from('like_poesie').select('poesia_id,user_id')
  ]);

  svuota(contenitore);

  if (risposta.error) {
    contenitore.append(el('div', { class: 'carta tenue', testo: 'Non riesco a caricare le poesie.' }));
    return;
  }
  if (!risposta.data.length) {
    contenitore.append(el('div', { class: 'carta tenue', testo: 'Nessuna poesia per ora. Torna presto!' }));
    return;
  }

  // Conta i like e ricorda quelli messi da questo lettore
  contatoreLike = {};
  mieiLike = new Set();
  for (const riga of (rispostaLike.data || [])) {
    contatoreLike[riga.poesia_id] = (contatoreLike[riga.poesia_id] || 0) + 1;
    if (profilo && riga.user_id === profilo.user_id) mieiLike.add(riga.poesia_id);
  }

  for (const poesia of risposta.data) contenitore.append(creaVocePoesia(poesia));
}

// Una voce dell'elenco: il titolo; cliccando si apre il contenuto
function creaVocePoesia(poesia) {
  const corpo = el('div', { class: 'poesia-corpo', hidden: true });
  // Cuoricino accanto al titolo: visibile solo se questo lettore ha messo like
  const cuore = el('span', {
    class: 'poesia-cuore', 'data-poesia': poesia.id, 'aria-label': 'Ti è piaciuta',
    hidden: !mieiLike.has(poesia.id), testo: CONFIG.ICONA_LIKE_PIENA
  });
  const titolo = el('button', { class: 'poesia-titolo', type: 'button', 'aria-expanded': 'false' },
    el('span', { class: 'poesia-nome' }, poesia.titolo, cuore),
    el('span', { class: 'poesia-data', testo: formatoData(poesia.pubblicata_il) })
  );

  let costruito = false;
  titolo.addEventListener('click', () => {
    const siApre = corpo.hidden;
    corpo.hidden = !siApre;
    titolo.setAttribute('aria-expanded', String(siApre));
    if (siApre && !costruito) {          // il contenuto si prepara solo la prima volta
      costruito = true;
      riempiCorpoPoesia(poesia, corpo);
    }
  });

  return el('article', { class: 'carta poesia' }, titolo, corpo);
}

// Mostra o nasconde il cuoricino accanto al titolo, secondo i like di questo lettore
function aggiornaCuoreTitolo(poesiaId) {
  const cuore = document.querySelector(`.poesia-cuore[data-poesia="${poesiaId}"]`);
  if (cuore) cuore.hidden = !mieiLike.has(poesiaId);
}

// Contenuto della poesia + like + commenti
function riempiCorpoPoesia(poesia, corpo) {
  // --- il testo oppure l'immagine ---
  if (poesia.tipo === 'immagine' && poesia.immagine_url) {
    corpo.append(
      el('a', { href: poesia.immagine_url, target: '_blank', rel: 'noopener noreferrer' },
        el('img', { class: 'poesia-immagine', src: poesia.immagine_url, alt: poesia.titolo, loading: 'lazy' }))
    );
  } else {
    corpo.append(el('div', { class: 'poesia-testo', testo: poesia.testo || '' }));
  }

  // --- like ---
  const bottoneLike = el('button', { class: 'btn-like', type: 'button' });
  const aggiornaLike = () => {
    const messo = mieiLike.has(poesia.id);
    bottoneLike.classList.toggle('attivo', messo);
    bottoneLike.setAttribute('aria-pressed', String(messo));
    bottoneLike.textContent = `${messo ? CONFIG.ICONA_LIKE_PIENA : CONFIG.ICONA_LIKE_VUOTA} ${contatoreLike[poesia.id] || 0}`;
    aggiornaCuoreTitolo(poesia.id);
  };
  aggiornaLike();

  bottoneLike.addEventListener('click', async () => {
    const utente = await assicuraUtente();
    if (!utente) return;
    bottoneLike.disabled = true;

    if (mieiLike.has(poesia.id)) {
      const { error } = await db.from('like_poesie').delete()
        .eq('poesia_id', poesia.id).eq('user_id', utente.user_id);
      if (error) avviso('Non sono riuscito a togliere il like.', 'errore');
      else {
        mieiLike.delete(poesia.id);
        contatoreLike[poesia.id] = Math.max(0, (contatoreLike[poesia.id] || 1) - 1);
      }
    } else {
      const { error } = await db.from('like_poesie').insert({ poesia_id: poesia.id, user_id: utente.user_id });
      if (!error) {
        mieiLike.add(poesia.id);
        contatoreLike[poesia.id] = (contatoreLike[poesia.id] || 0) + 1;
      } else if (error.code === '23505') {
        mieiLike.add(poesia.id);          // il like c'era già
      } else {
        avviso('Non sono riuscito a mettere il like.', 'errore');
      }
    }
    bottoneLike.disabled = false;
    aggiornaLike();
  });

  corpo.append(el('div', { class: 'azioni-poesia' }, bottoneLike));

  // --- commenti ---
  const elenco = el('div', {}, el('p', { class: 'tenue', testo: 'Caricamento commenti…' }));
  const testo = el('textarea', { name: 'testo', maxlength: '500', required: true, rows: '2', placeholder: 'Scrivi un commento…' });
  const invia = el('button', { class: 'btn', type: 'submit', testo: 'Commenta' });
  const modulo = el('form', {}, el('label', {}, testo), el('div', { class: 'azioni' }, invia));

  modulo.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const contenuto = testo.value.trim();
    if (!contenuto) return;
    const utente = await assicuraUtente();
    if (!utente) return;

    invia.disabled = true;
    const { data, error } = await db.from('commenti')
      .insert({ poesia_id: poesia.id, user_id: utente.user_id, testo: contenuto })
      .select('id,testo,creato_il,profili(nome)').single();
    invia.disabled = false;

    if (error) { avviso('Non sono riuscito a pubblicare il commento.', 'errore'); return; }
    testo.value = '';
    const vuoto = elenco.querySelector('.tenue');
    if (vuoto) vuoto.remove();
    elenco.append(creaCommento(data));
  });

  corpo.append(el('div', { class: 'commenti' }, el('h3', { testo: 'Commenti' }), elenco, modulo));
  caricaCommenti(poesia.id, elenco);
}

async function caricaCommenti(poesiaId, elenco) {
  const { data, error } = await db.from('commenti')
    .select('id,testo,creato_il,profili(nome)')
    .eq('poesia_id', poesiaId)
    .order('creato_il', { ascending: true });

  svuota(elenco);
  if (error) { elenco.append(el('p', { class: 'tenue', testo: 'Non riesco a caricare i commenti.' })); return; }
  if (!data.length) { elenco.append(el('p', { class: 'tenue', testo: 'Ancora nessun commento.' })); return; }
  for (const commento of data) elenco.append(creaCommento(commento));
}

function creaCommento(commento) {
  return el('div', { class: 'commento' },
    el('div', { class: 'commento-chi' },
      el('strong', { testo: commento.profili?.nome || 'anonimo' }),
      ` · ${formatoData(commento.creato_il)}`),
    el('p', { class: 'commento-testo', testo: commento.testo })
  );
}


/* ============================================================
   5. ZONA BACHECA
   ============================================================ */
async function caricaConsigli() {
  const box = document.getElementById('elenco-consigli');
  const { data, error } = await db.from('consigli')
    .select('id,testo,creato_il,profili(nome)')
    .order('creato_il', { ascending: false })
    .limit(200);

  svuota(box);
  box.append(el('h3', { testo: 'I vostri consigli' }));
  if (error) { box.append(el('p', { class: 'tenue', testo: 'Non riesco a caricare la bacheca.' })); return; }
  if (!data.length) { box.append(el('p', { class: 'tenue', id: 'consigli-vuoto', testo: 'Nessun consiglio per ora: scrivi tu il primo!' })); return; }
  for (const consiglio of data) box.append(creaConsiglio(consiglio));
}

function creaConsiglio(consiglio) {
  return el('div', { class: 'consiglio' },
    el('div', { class: 'commento-chi' },
      el('strong', { testo: consiglio.profili?.nome || 'anonimo' }),
      ` · ${formatoData(consiglio.creato_il)}`),
    el('p', { class: 'commento-testo', testo: consiglio.testo })
  );
}

function preparaModuloConsiglio() {
  const modulo = document.getElementById('modulo-consiglio');
  const campo = modulo.elements.testo;
  const pulsante = modulo.querySelector('button[type="submit"]');

  modulo.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const contenuto = campo.value.trim();
    if (!contenuto) return;
    const utente = await assicuraUtente();
    if (!utente) return;

    pulsante.disabled = true;
    const { data, error } = await db.from('consigli')
      .insert({ user_id: utente.user_id, testo: contenuto })
      .select('id,testo,creato_il,profili(nome)').single();
    pulsante.disabled = false;

    if (error) { avviso('Non sono riuscito a lasciare il consiglio.', 'errore'); return; }
    campo.value = '';
    avviso('Grazie! Il tuo consiglio è in bacheca.');

    const box = document.getElementById('elenco-consigli');
    const vuoto = document.getElementById('consigli-vuoto');
    if (vuoto) vuoto.remove();
    box.querySelector('h3').after(creaConsiglio(data));   // in cima all'elenco
  });
}


avvia();
