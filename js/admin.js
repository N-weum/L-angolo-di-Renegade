// ============================================================
//  PAGINA ADMIN (admin.html) — solo per Anna
//  1. Accesso
//  2. Immagini (caricamento e ridimensionamento)
//  3. Zona INFO
//  4. Zona POESIE (bozza / pubblica)
//  5. Commenti e bacheca (moderazione)
//
//  La vera protezione sta nel database: anche chi aprisse questa
//  pagina non potrebbe cambiare nulla senza essere Anna.
// ============================================================

const db = creaClient('sb-admin');
const CARTELLA_IMMAGINI = 'immagini';   // nome dell'archivio creato da 1-setup.sql
const LATO_MASSIMO = 1600;              // le immagini vengono rimpicciolite a questa misura
const NOMI_SCHEDE = ['info', 'poesie', 'moderazione'];

let poesiaInModifica = null;            // null = stai scrivendo una poesia nuova
let infoCorrente = null;                // riga attuale della zona INFO


/* ============================================================
   1. ACCESSO
   ============================================================ */
async function avvia() {
  if (configurazioneMancante()) {
    mostraLogin('Il sito non è ancora collegato al database: compila js/config.js (vedi GUIDA.md).');
    return;
  }
  preparaSchede();
  preparaModuli();

  const { data: { session } } = await db.auth.getSession();
  if (session) await verificaAdmin(); else mostraLogin();
}

function mostraLogin(messaggio = '') {
  document.getElementById('vista-admin').hidden = true;
  document.getElementById('vista-login').hidden = false;
  document.getElementById('errore-login').textContent = messaggio;
}

// Entra nel pannello solo se l'account è davvero quello di Anna
async function verificaAdmin() {
  const { data, error } = await db.rpc('is_admin');
  if (error || data !== true) {
    await db.auth.signOut();
    mostraLogin('Questo account non ha il permesso di gestire il sito.');
    return;
  }
  document.getElementById('vista-login').hidden = true;
  document.getElementById('vista-admin').hidden = false;
  await Promise.all([caricaInfo(), caricaElencoPoesie(), caricaModerazione()]);
}

function preparaSchede() {
  for (const nome of NOMI_SCHEDE) {
    document.querySelector(`[data-scheda="${nome}"]`).addEventListener('click', () => mostraScheda(nome));
  }
  mostraScheda('info');
}

function mostraScheda(nome) {
  for (const n of NOMI_SCHEDE) {
    document.querySelector(`[data-zona="${n}"]`).hidden = (n !== nome);
    document.querySelector(`[data-scheda="${n}"]`).setAttribute('aria-selected', String(n === nome));
  }
}

function preparaModuli() {
  // login
  document.getElementById('modulo-login').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const modulo = evento.target;
    const errore = document.getElementById('errore-login');
    errore.textContent = '';
    const { error } = await db.auth.signInWithPassword({
      email: modulo.elements.email.value.trim(),
      password: modulo.elements.password.value
    });
    if (error) { errore.textContent = 'Email o password non corrette.'; return; }
    modulo.reset();
    await verificaAdmin();
  });

  // esci
  document.getElementById('btn-esci').addEventListener('click', async () => {
    await db.auth.signOut();
    mostraLogin();
  });

  // zona info
  document.getElementById('modulo-info').addEventListener('submit', salvaInfo);
  document.getElementById('file-info').addEventListener('change', (e) => {
    mostraAnteprima(e.target.files[0], 'anteprima-info', infoCorrente?.immagine_url);
    if (e.target.files[0]) document.getElementById('rimuovi-info').checked = false;
  });

  // zona poesie
  const moduloPoesia = document.getElementById('modulo-poesia');
  moduloPoesia.addEventListener('submit', (e) => e.preventDefault());
  moduloPoesia.addEventListener('change', (evento) => {
    if (evento.target.name === 'tipo') aggiornaCampiPoesia();
    if (evento.target.name === 'immagine') {
      mostraAnteprima(evento.target.files[0], 'anteprima-poesia', poesiaInModifica?.immagine_url);
    }
  });
  document.getElementById('btn-bozza').addEventListener('click', () => salvaPoesia('bozza'));
  document.getElementById('btn-pubblica').addEventListener('click', () => salvaPoesia('pubblicata'));
  document.getElementById('btn-annulla').addEventListener('click', () => iniziaPoesia(null));
  iniziaPoesia(null);
}


/* ============================================================
   2. IMMAGINI
   ============================================================ */

// Rimpicciolisce l'immagine e la carica nell'archivio. Restituisce l'indirizzo pubblico.
async function caricaImmagine(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch (e) {
    throw new Error('Formato immagine non supportato: usa JPG, PNG o WebP.');
  }
  const scala = Math.min(1, LATO_MASSIMO / Math.max(bitmap.width, bitmap.height));
  const tela = document.createElement('canvas');
  tela.width = Math.round(bitmap.width * scala);
  tela.height = Math.round(bitmap.height * scala);
  const ctx = tela.getContext('2d');
  ctx.fillStyle = '#ffffff';                       // le parti trasparenti diventano bianche
  ctx.fillRect(0, 0, tela.width, tela.height);
  ctx.drawImage(bitmap, 0, 0, tela.width, tela.height);

  const blob = await new Promise((ok, ko) =>
    tela.toBlob(b => b ? ok(b) : ko(new Error('Conversione dell\'immagine non riuscita.')), 'image/jpeg', 0.85));

  const percorso = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await db.storage.from(CARTELLA_IMMAGINI)
    .upload(percorso, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) throw new Error('Caricamento non riuscito: ' + error.message);

  return db.storage.from(CARTELLA_IMMAGINI).getPublicUrl(percorso).data.publicUrl;
}

// Cancella dall'archivio un'immagine che non serve più (se fallisce, non è grave)
async function eliminaImmagine(url) {
  if (!url) return;
  const parti = url.split(`/${CARTELLA_IMMAGINI}/`);
  if (parti.length < 2) return;
  await db.storage.from(CARTELLA_IMMAGINI).remove([decodeURIComponent(parti[1].split('?')[0])]);
}

// Mostra l'anteprima del file scelto (oppure l'immagine già salvata)
function mostraAnteprima(file, idImmagine, urlSalvato) {
  const img = document.getElementById(idImmagine);
  if (file) { img.src = URL.createObjectURL(file); img.hidden = false; }
  else if (urlSalvato) { img.src = urlSalvato; img.hidden = false; }
  else { img.removeAttribute('src'); img.hidden = true; }
}


/* ============================================================
   3. ZONA INFO
   ============================================================ */
async function caricaInfo() {
  const { data, error } = await db.from('sito_info').select('*').eq('id', 1).maybeSingle();
  if (error || !data) { avviso('Non riesco a caricare la zona Info.', 'errore'); return; }
  infoCorrente = data;

  const modulo = document.getElementById('modulo-info');
  modulo.elements.titolo.value = data.titolo || '';
  modulo.elements.testo.value = data.testo || '';
  modulo.elements.instagram_url.value = data.instagram_url || '';
  document.getElementById('file-info').value = '';
  document.getElementById('rimuovi-info').checked = false;
  mostraAnteprima(null, 'anteprima-info', data.immagine_url);
}

async function salvaInfo(evento) {
  evento.preventDefault();
  const modulo = evento.target;
  const pulsante = modulo.querySelector('button[type="submit"]');
  pulsante.disabled = true;

  try {
    let immagine_url = infoCorrente?.immagine_url || null;
    const vecchia = immagine_url;
    const file = document.getElementById('file-info').files[0];

    if (file) immagine_url = await caricaImmagine(file);
    else if (document.getElementById('rimuovi-info').checked) immagine_url = null;

    const { error } = await db.from('sito_info').update({
      titolo: modulo.elements.titolo.value.trim(),
      testo: modulo.elements.testo.value,
      instagram_url: modulo.elements.instagram_url.value.trim() || null,
      immagine_url,
      aggiornato_il: new Date().toISOString()
    }).eq('id', 1);
    if (error) throw error;

    if (vecchia && vecchia !== immagine_url) await eliminaImmagine(vecchia);
    avviso('Info salvata.');
    await caricaInfo();
  } catch (e) {
    avviso(e.message || 'Non sono riuscito a salvare.', 'errore');
  } finally {
    pulsante.disabled = false;
  }
}


/* ============================================================
   4. ZONA POESIE
   ============================================================ */

// Prepara il modulo per una poesia nuova (null) oppure per modificarne una esistente
function iniziaPoesia(poesia) {
  poesiaInModifica = poesia;
  const modulo = document.getElementById('modulo-poesia');
  modulo.reset();

  document.getElementById('titolo-modulo-poesia').textContent = poesia ? 'Modifica poesia' : 'Nuova poesia';
  document.getElementById('btn-annulla').hidden = !poesia;

  if (poesia) {
    modulo.elements.titolo.value = poesia.titolo;
    modulo.elements.tipo.value = poesia.tipo;
    modulo.elements.testo.value = poesia.testo || '';
  }
  aggiornaCampiPoesia();
  mostraAnteprima(null, 'anteprima-poesia', poesia?.immagine_url);

  // etichette dei pulsanti: cambiano se la poesia è già pubblicata
  const pubblicata = poesia?.stato === 'pubblicata';
  document.getElementById('btn-bozza').textContent = pubblicata ? 'Rimetti in bozza' : 'Salva come bozza';
  document.getElementById('btn-pubblica').textContent = pubblicata ? 'Salva modifiche' : 'Pubblica';
  document.getElementById('nota-bozza').textContent = pubblicata
    ? 'Questa poesia è visibile a tutti. «Rimetti in bozza» la nasconde al pubblico.'
    : 'Una bozza resta nascosta al pubblico: la vedi solo tu, qui nel pannello.';
}

// Mostra il campo testo oppure il campo immagine, secondo il tipo scelto
function aggiornaCampiPoesia() {
  const tipo = document.getElementById('modulo-poesia').elements.tipo.value;
  document.getElementById('campo-testo').hidden = (tipo !== 'testo');
  document.getElementById('campo-immagine').hidden = (tipo !== 'immagine');
}

// Salva la poesia: stato = 'bozza' oppure 'pubblicata'
async function salvaPoesia(stato) {
  const modulo = document.getElementById('modulo-poesia');
  if (!modulo.reportValidity()) return;

  const titolo = modulo.elements.titolo.value.trim();
  const tipo = modulo.elements.tipo.value;
  const bottoni = [document.getElementById('btn-bozza'), document.getElementById('btn-pubblica')];
  bottoni.forEach(b => b.disabled = true);

  try {
    let testo = null;
    let immagine_url = null;
    const immagineVecchia = poesiaInModifica?.immagine_url || null;

    if (tipo === 'testo') {
      testo = modulo.elements.testo.value;
      if (!testo.trim()) throw new Error('Scrivi il testo della poesia.');
    } else {
      immagine_url = immagineVecchia;
      const file = modulo.elements.immagine.files[0];
      if (file) immagine_url = await caricaImmagine(file);
      if (!immagine_url) throw new Error('Scegli un\'immagine.');
    }

    const dati = { titolo, tipo, testo, immagine_url, stato };
    if (stato === 'pubblicata' && !poesiaInModifica?.pubblicata_il) {
      dati.pubblicata_il = new Date().toISOString();   // data della prima pubblicazione
    }

    const risposta = poesiaInModifica
      ? await db.from('poesie').update(dati).eq('id', poesiaInModifica.id)
      : await db.from('poesie').insert(dati);
    if (risposta.error) throw risposta.error;

    if (immagineVecchia && immagineVecchia !== immagine_url) await eliminaImmagine(immagineVecchia);

    avviso(stato === 'pubblicata' ? 'Poesia pubblicata.' : 'Salvata come bozza.');
    iniziaPoesia(null);
    await caricaElencoPoesie();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (e) {
    avviso(e.message || 'Non sono riuscito a salvare.', 'errore');
  } finally {
    bottoni.forEach(b => b.disabled = false);
  }
}

async function caricaElencoPoesie() {
  const box = document.getElementById('elenco-poesie-admin');
  const { data, error } = await db.from('poesie')
    .select('*')
    .order('creata_il', { ascending: false });

  svuota(box);
  if (error) { box.append(el('p', { class: 'tenue', testo: 'Non riesco a caricare le poesie.' })); return; }
  if (!data.length) { box.append(el('p', { class: 'tenue', testo: 'Non hai ancora scritto nessuna poesia.' })); return; }

  for (const poesia of data) {
    const pubblicata = poesia.stato === 'pubblicata';
    const riga = el('div', { class: 'riga-admin' },
      el('div', { class: 'riga-admin-testo' },
        el('div', { class: 'riga-admin-titolo' },
          poesia.titolo,
          el('span', { class: 'badge ' + (pubblicata ? 'badge-pubblicata' : 'badge-bozza'), testo: pubblicata ? 'Pubblicata' : 'Bozza' })),
        el('div', { class: 'riga-admin-sotto' },
          (poesia.tipo === 'immagine' ? 'Immagine' : 'Testo') + ' · creata il ' + formatoData(poesia.creata_il))),
      el('div', { class: 'azioni' },
        el('button', { class: 'btn btn-secondario btn-piccolo', type: 'button', testo: 'Modifica',
          onclick: () => { iniziaPoesia(poesia); window.scrollTo({ top: 0, behavior: 'smooth' }); } }),
        el('button', { class: 'btn btn-secondario btn-piccolo', type: 'button',
          testo: pubblicata ? 'Metti in bozza' : 'Pubblica',
          onclick: () => cambiaStato(poesia, pubblicata ? 'bozza' : 'pubblicata') }),
        el('button', { class: 'btn btn-pericolo btn-piccolo', type: 'button', testo: 'Elimina',
          onclick: () => eliminaPoesia(poesia) }))
    );
    box.append(riga);
  }
}

// Pubblica / rimette in bozza con un clic, senza aprire il modulo
async function cambiaStato(poesia, nuovoStato) {
  const dati = { stato: nuovoStato };
  if (nuovoStato === 'pubblicata' && !poesia.pubblicata_il) dati.pubblicata_il = new Date().toISOString();
  const { error } = await db.from('poesie').update(dati).eq('id', poesia.id);
  if (error) { avviso('Non sono riuscito a cambiare lo stato.', 'errore'); return; }
  avviso(nuovoStato === 'pubblicata' ? 'Poesia pubblicata.' : 'Poesia rimessa in bozza.');
  if (poesiaInModifica?.id === poesia.id) iniziaPoesia(null);
  await caricaElencoPoesie();
}

async function eliminaPoesia(poesia) {
  if (!confirm(`Vuoi davvero eliminare «${poesia.titolo}»? Spariranno anche i suoi like e commenti.`)) return;
  const { error } = await db.from('poesie').delete().eq('id', poesia.id);
  if (error) { avviso('Non sono riuscito a eliminarla.', 'errore'); return; }
  await eliminaImmagine(poesia.immagine_url);
  avviso('Poesia eliminata.');
  if (poesiaInModifica?.id === poesia.id) iniziaPoesia(null);
  await Promise.all([caricaElencoPoesie(), caricaModerazione()]);
}


/* ============================================================
   5. COMMENTI E BACHECA (moderazione)
   ============================================================ */
async function caricaModerazione() {
  await Promise.all([caricaCommentiAdmin(), caricaConsigliAdmin()]);
}

async function caricaCommentiAdmin() {
  const box = document.getElementById('elenco-commenti-admin');
  const { data, error } = await db.from('commenti')
    .select('id,testo,creato_il,profili(nome),poesie(titolo)')
    .order('creato_il', { ascending: false })
    .limit(100);

  svuota(box);
  if (error) { box.append(el('p', { class: 'tenue', testo: 'Non riesco a caricare i commenti.' })); return; }
  if (!data.length) { box.append(el('p', { class: 'tenue', testo: 'Nessun commento.' })); return; }

  for (const commento of data) {
    box.append(rigaModerazione(
      `${commento.profili?.nome || 'anonimo'} su «${commento.poesie?.titolo || '?'}» · ${formatoData(commento.creato_il)}`,
      commento.testo,
      async () => eliminaRiga('commenti', commento.id, 'Commento eliminato.', caricaCommentiAdmin)
    ));
  }
}

async function caricaConsigliAdmin() {
  const box = document.getElementById('elenco-consigli-admin');
  const { data, error } = await db.from('consigli')
    .select('id,testo,creato_il,profili(nome)')
    .order('creato_il', { ascending: false })
    .limit(100);

  svuota(box);
  if (error) { box.append(el('p', { class: 'tenue', testo: 'Non riesco a caricare la bacheca.' })); return; }
  if (!data.length) { box.append(el('p', { class: 'tenue', testo: 'Nessun consiglio.' })); return; }

  for (const consiglio of data) {
    box.append(rigaModerazione(
      `${consiglio.profili?.nome || 'anonimo'} · ${formatoData(consiglio.creato_il)}`,
      consiglio.testo,
      async () => eliminaRiga('consigli', consiglio.id, 'Consiglio eliminato.', caricaConsigliAdmin)
    ));
  }
}

function rigaModerazione(intestazione, testo, alElimina) {
  return el('div', { class: 'riga-admin' },
    el('div', { class: 'riga-admin-testo' },
      el('div', { class: 'riga-admin-sotto', testo: intestazione }),
      el('div', { class: 'testo-libero', testo })),
    el('button', { class: 'btn btn-pericolo btn-piccolo', type: 'button', testo: 'Elimina', onclick: alElimina })
  );
}

async function eliminaRiga(tabella, id, messaggio, ricarica) {
  if (!confirm('Vuoi eliminarlo?')) return;
  const { error } = await db.from(tabella).delete().eq('id', id);
  if (error) { avviso('Non sono riuscito a eliminarlo.', 'errore'); return; }
  avviso(messaggio);
  await ricarica();
}


avvia();
