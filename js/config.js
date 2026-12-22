// ============================================================
//  IMPOSTAZIONI DEL SITO
//  Qui si cambiano le cose più comuni, senza toccare il resto.
// ============================================================

const CONFIG = {

  // ---------- Aspetto e testi ----------
  NOME_SITO: 'Anna',               // il nome grande in alto
  SOTTOTITOLO: 'poesie',           // la scritta piccola sotto il nome
  TEMA: 'chiaro',                  // 'chiaro' oppure 'scuro'  (i colori sono in css/stile.css)

  // Nomi delle tre zone (le "schede" sotto il titolo)
  SCHEDE: {
    info:    'Info',
    lettura: 'Lettura',
    bacheca: 'Bacheca'
  },

  // Testi della zona BACHECA
  BACHECA_INTRO: 'Hai un\'idea, una parola o un\'emozione per una prossima poesia? Lasciala qui.',
  BACHECA_PLACEHOLDER: 'Scrivi il tuo consiglio…',

  // Icona del like (puoi mettere qualsiasi simbolo o emoji)
  ICONA_LIKE_VUOTA: '♡',
  ICONA_LIKE_PIENA: '♥',


  // ---------- Collegamento al database (Supabase) ----------
  // Si trovano in Supabase > Project Settings > API  (vedi GUIDA.md, passo 6)
  // Sono chiavi pensate per stare nel sito: la sicurezza la fanno le regole del database.
  SUPABASE_URL: 'https://ckuaawfbwtfyqmbabeqs.supabase.co/rest/v1/',
  SUPABASE_ANON_KEY: 'sb_publishable_-ZRM3mFw39RskVcaaTjARw_zQjZMZYs'
};
