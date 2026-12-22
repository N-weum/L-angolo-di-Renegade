// ============================================================
//  FUNZIONI COMUNI alla pagina pubblica e alla pagina admin.
//  Di solito non serve modificare questo file.
// ============================================================

// Applica il tema scelto in config.js
document.documentElement.dataset.tema = CONFIG.TEMA;

// Il database non è ancora stato collegato?
function configurazioneMancante() {
  return !CONFIG.SUPABASE_URL.startsWith('https://') || CONFIG.SUPABASE_ANON_KEY.startsWith('INCOLLA');
}

// Crea il collegamento al database.
// "chiaveSessione" tiene separati gli accessi: quello dei lettori
// e quello di Anna non si mescolano mai.
function creaClient(chiaveSessione) {
  return window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
    auth: { storageKey: chiaveSessione, persistSession: true, autoRefreshToken: true }
  });
}

// Crea un elemento HTML in modo sicuro (il testo non viene mai interpretato come codice).
//   el('p', { class: 'tenue', testo: 'Ciao' })
//   el('div', {}, el('span', { testo: 'a' }), 'testo semplice')
function el(tag, attributi = {}, ...figli) {
  const nodo = document.createElement(tag);
  for (const [chiave, valore] of Object.entries(attributi)) {
    if (valore === null || valore === undefined || valore === false) continue;
    if (chiave === 'class') nodo.className = valore;
    else if (chiave === 'testo') nodo.textContent = valore;
    else if (chiave.startsWith('on') && typeof valore === 'function') nodo.addEventListener(chiave.slice(2), valore);
    else nodo.setAttribute(chiave, valore === true ? '' : valore);
  }
  for (const figlio of figli.flat()) {
    if (figlio === null || figlio === undefined || figlio === false) continue;
    nodo.append(figlio.nodeType ? figlio : document.createTextNode(String(figlio)));
  }
  return nodo;
}

// Svuota un elemento
function svuota(nodo) {
  while (nodo.firstChild) nodo.removeChild(nodo.firstChild);
}

// "12 dicembre 2026"
function formatoData(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
}

// Piccolo messaggio in basso. tipo: 'ok' oppure 'errore'
let timerAvviso = null;
function avviso(messaggio, tipo = 'ok') {
  const box = document.getElementById('avviso');
  if (!box) return;
  box.textContent = messaggio;
  box.className = 'avviso visibile ' + tipo;
  clearTimeout(timerAvviso);
  timerAvviso = setTimeout(() => { box.className = 'avviso'; }, 4500);
}
