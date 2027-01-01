/**
 * FOKUSVISNING (v1.218.639) — Saab Night Panel-prinsippet, se docs/fokusvisning.md. Oppmerksomhet, ikke lysstyrke: bare det brukeren trenger for neste handling står igjen;
 * resten er FOLDET (display:none, ikke slettet) og kommer tilbake med ett trykk («vis alt»). Av som standard, huskes lokalt (`t.fokus`, følger profilen).
 *
 * ÉN DEFINISJON: `FOKUS_FOLD` (hva som foldes, per visning) og `FOKUS_ALDRI` (det som sier hva appen ikke vet, og handlingen selv). CSS-en BYGGES fra `FOKUS_FOLD`
 * (`fokusCss`) og settes inn som <style> — ingen andre steder skriver ned det samme. En test slår opp begge listene mot index.html og krever at ingen fold-regel treffer,
 * ligger i eller omslutter noe i `FOKUS_ALDRI`. Foldet via CSS på rotattributtet, så det tåler at lista tegnes på nytt hvert sekund.
 *
 * `&` først i en selektor betyr visningsroten selv (`&:has(…) #x` → `#v-auto:has(…) #x`). `:has(.fokus-handling)` gjør at lista bare foldes når handlingsboksen faktisk står der:
 * uten anbefaling er lista alt brukeren har, og skjermen blir aldri tom.
 */
import { storage } from './storage.js';

export const FOKUS_KEY = 't.fokus';
/** Visningene der brukeren sist valgte «vis alt» (JSON-liste). Huskes mellom visningsskifte og omstart (v1.218.662). */
export const FOKUS_ALT_KEY = 't.fokusAlt';

export const FOKUS_FOLD = Object.freeze({
  'v-auto': Object.freeze([
    '#auto-where-head',                       // «andre reisealternativer» + sortering
    '#auto-profil',                           // spørsmål om deg
    '#auto-fav-routes',
    '#auto-neste',                            // «neste reise»: stemmer/nei
    '#auto-fast',                             // filterlinje og «N avganger du ikke rekker»
    '.set-section:has(> #auto-manual)',       // «skriv hvor du skal»
    '#auto-map-flere', '#auto-map-skjul',     // kartets ekstra brytere
    '.kart-verktøy .kv-knapp:not(#auto-map-side)',   // kartlag og verktøysøyle; bare avgang ⇄ ankomst-knappen står igjen (v1.218.757)
    '#auto-body:has(.fokus-handling) .at-liste',
    '#auto-body:has(.fokus-handling) .anb-andre',
    '#auto-body:has(.fokus-handling) .anb-kort',      // erstattet av handlingsboksen (samme tall)
    '#auto-body:has(.fokus-handling) .at-avstigning', // «Gå av ved …»: kortet eier avstigningen (linja «Av» i fasen der den trengs)
    '&:has(.fokus-handling) #auto-dest-body',         // «dit du skal»-kortene: andre muligheter når handlingen er klar
    '&:has(.fokus-handling) #auto-ikoner',            // REISEN-raden (retning, transport, steder, «Vis alle», v1.218.754): handlingsboksen bærer beslutningen; valgt retning står igjen som `.fokus-retning`
    '&:has(.fokus-handling) .auto-stop-under .auto-chips',   // «7 ▾» og ✦ ved stoppnavnet
  ]),
  // UNDERVEIS (v1.218.640): nedtelling, klokkeslett, avstigning, byttevarsel og meldinger står; vær, planknapper og senere etapper foldes.
  'v-track': Object.freeze([
    '#t-weather',
    '#t-spec-btn', '#t-plan-btn',             // «finn reise» og reiseplan
    '#t-cards .tog-card + .tog-card .tc-stops',   // stopplistene til LATER etapper; den første etappen beholder listen med neste stopp
  ]),
  // AVGANGSDETALJER (v1.218.640): tog/retning, hvor fra, avgang og ankomst, nedtelling og REIS-knappene står; vær og reiseplan-folden foldes.
  'v-selected': Object.freeze([
    '.sel-weather',
    '.itin-fold',
  ]),
  // RUTE (v1.218.641): selve ruta og avgangslista ER det brukeren ser på (den er ikke «alternativer» her), så bare filtrene foldes. «Vanlig avgang går ikke»-meldingen, feil og merknader står.
  'v-board': Object.freeze([
    '#mode-filter', '#line-filter', '#line-strip',
  ]),
  // REISE (v1.218.641): neste handling, posisjon, stopp foran, kartet og forløpet står; sammenligning av transportmiddel og «utforsk videre» foldes, og alternativlista bare når en klar handling står i «neste»-kortet.
  'v-reise': Object.freeze([
    '#rs-sammenlign',
    '.rs-utforsk',
    '&:has(#rs-neste .rs-knapp--hoved) #rs-alt',
  ]),
  // UTFLUKT (v-pakker, v-leisure) har med vilje INGEN fold-sett: skjermene er planlegging og gjennomførbarhet (oppdag → detaljer → gjennomførbarhet), ikke gjennomføring. «Start utflukten» fører til Rute/Underveis, som har Fokusvisning.
});

/** Symbolene på Fokus-knappen i arkets topplinje (v1.218.673): ◐ er også menyens symbol for fokusvisning; ☰ = hele lista. Hele ordlyden ligger i aria-label/title. */
export const FOKUS_SYMBOL = Object.freeze({ fokus: '◐', alt: '☰' });
export const FOKUS_ALDRI = Object.freeze([
  '.at-aktivt-valg',    // «Viser bare: …»: et valg som begrenser lista skal aldri være usynlig (v1.218.701)
  '.fokus-filter',      // «Filter på»: skjult filter som virker skal aldri være usynlig (v1.218.699)
  '#auto-where',        // stoppet du er ved og gangtiden dit
  '#auto-her',          // posisjonsmeldinger: gammel, leter, avslått
  '#auto-alerts',       // meldinger om turen
  '#auto-ombord',       // «sitter du på noe?»
  '#rk-chip', '#rk-tur',
  '#auto-map',          // kartet: hvor er jeg, hvor er stoppet
  '.auto-knapper',      // ↻ og ⋮ (menyen med Fokusvisning-bryteren)
  '.fokus-retning',     // valgt retning i ord: sier hva anbefalingen gjelder (v1.218.669; flyttet fra #auto-ikoner v1.218.754)
  '.fokus-handling', '.fokus-ombord', '.fokus-stripe', '.fokus-vekk',
  // Underveis
  '#t-num', '#t-lbl', '#t-clock', '#t-label', '#t-cancel', '#t-conn-alert', '#t-alerts', '#t-live', '#j-strip', '#t-map', '#t-train-bar', '.alight-card', '.tc-head',
  // Avgangsdetaljer
  '.train-chip', '#s-live-status', '#s-alerts', '#s-ctas', '.leaveby-hero', '.departed-banner', '.sv-hvor', '#sel-map',
  // Rute
  '#dep-list', '#board-usual', '#board-error', '#board-notice', '#board-map', '#walk-summary', '#valgt-sted-spm', '#board-updated',
  // Reise
  '#rs-hode', '#rs-neste', '#rs-hypotese', '#rs-innganger', '#rs-foran', '#rs-kart', '#rs-valgtsted', '#rs-forløp',
]);

const PREFIKS = 'html[data-fokus="på"]';
/** Hele selektorene (med rot og «ikke åpnet»-vakt) for en visning. */
export function fokusSelektorer(visning, fold = FOKUS_FOLD) {
  return (fold[visning] || []).map(s => PREFIKS + ':not([data-fokus-alt="' + visning + '"]) ' + (s.startsWith('&') ? '#' + visning + s.slice(1) : '#' + visning + ' ' + s));
}
/** CSS-teksten, bygget fra FOKUS_FOLD. Ren. */
export function fokusCss(fold = FOKUS_FOLD) {
  return Object.keys(fold).flatMap(v => fokusSelektorer(v, fold)).map(s => s + '{display:none!important}').join('\n');
}

export function altValgt() { try { const v = JSON.parse(storage.get(FOKUS_ALT_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
function _skrivAlt(id, på) {
  try { const l = altValgt().filter(x => x !== id); if (på) l.push(id); if (l.length) storage.set(FOKUS_ALT_KEY, JSON.stringify(l)); else storage.remove(FOKUS_ALT_KEY); } catch { /* */ }
}
/** Filtrerer Fokus nå? På OG «vis alt» ikke trykket for visningen (v1.218.700). Kartet og «Filter på»-linja leser denne, ikke `fokusPå()`: i «vis alt» (☰) skal alt vises. */
export function fokusFolder(visning) { return fokusPå() && !altValgt().includes(visning); }
export function fokusPå() { try { return storage.get(FOKUS_KEY) === 'på'; } catch { return false; } }

let _vis = null;   // visningen som vises nå
function _rot(doc) { return (doc || document).documentElement; }
function _oppdaterUi(doc = document) {
  const på = fokusPå(), alt = _rot(doc).getAttribute('data-fokus-alt') === _vis && !!_vis;
  const knapp = doc.getElementById && doc.getElementById('fokus-btn');
  if (knapp) { knapp.innerHTML = '<span class="bmi-ic">◐</span>fokusvisning · ' + (på ? 'på' : 'av'); knapp.setAttribute('aria-pressed', String(på)); }
  const kortKnapp = doc.getElementById && doc.getElementById('auto-fokus');   // Fokus-knappen i kortet (v1.218.737): samme tilstand som «fokusvisning» i Mer
  if (kortKnapp) { kortKnapp.setAttribute('aria-pressed', String(på)); kortKnapp.classList.toggle('på', på); kortKnapp.title = 'Fokusvisning · ' + (på ? 'på' : 'av'); }
  doc.querySelectorAll && doc.querySelectorAll('#pref-fokus .pref-btn').forEach(b => b.classList.toggle('active', b.dataset.val === (på ? 'på' : 'av')));
  const s = doc.getElementById && doc.getElementById('fokus-stripe');
  if (s) {   // lang form (flytende) sier hele setningen; kortformen i arkets topplinje er «Fokus»/«Alt», hele ordlyden ligger i aria-label/title (v1.218.672)
    const tekst = alt ? 'skjul igjen' : 'vis alt', full = 'Fokusvisning · ' + tekst;
    s.innerHTML = '<span class="fs-lang">' + full + '</span><span class="fs-kort" aria-hidden="true">' + (alt ? FOKUS_SYMBOL.alt : FOKUS_SYMBOL.fokus) + '</span>';
    s.setAttribute('aria-pressed', String(alt)); s.setAttribute('aria-label', full); s.title = full;
  }
}
export function settFokus(på, doc = typeof document !== 'undefined' ? document : null) {
  try { storage.set(FOKUS_KEY, på ? 'på' : 'av'); } catch { /* */ }
  if (!doc) return;
  const r = _rot(doc);
  r.setAttribute('data-fokus', på ? 'på' : 'av');
  r.removeAttribute('data-fokus-alt');   // på/av nullstiller «vis alt»
  try { storage.remove(FOKUS_ALT_KEY); } catch { /* */ }
  if (!på) settVekk(null, doc);          // vekkelinja hører til Fokus
  _oppdaterUi(doc);
  try { doc.defaultView && doc.defaultView.dispatchEvent(new doc.defaultView.CustomEvent('fokus-endret', { detail: { på } })); } catch { /* */ }
}
/** Kalles når en skjerm vises: «vis alt» gjelder bare skjermen den ble trykket på. */
export function fokusVisning(id, doc = typeof document !== 'undefined' ? document : null) {
  _vis = id;
  if (!doc) return;
  const r = _rot(doc);
  if (FOKUS_FOLD[id]) r.setAttribute('data-fokus-har', '1'); else r.removeAttribute('data-fokus-har');
  if (FOKUS_FOLD[id] && altValgt().includes(id)) r.setAttribute('data-fokus-alt', id);   // «vis alt» huskes per visning (v1.218.662)
  else r.removeAttribute('data-fokus-alt');
  _oppdaterUi(doc);
  plasserFokus(doc);
}
export function veksleAlt(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc || !_vis || !FOKUS_FOLD[_vis]) return;
  const r = _rot(doc);
  if (r.getAttribute('data-fokus-alt') === _vis) { r.removeAttribute('data-fokus-alt'); _skrivAlt(_vis, false); } else { r.setAttribute('data-fokus-alt', _vis); _skrivAlt(_vis, true); }
  _oppdaterUi(doc);
}

/** Vekkelinja (v1.218.642): én rolig linje med hva som skjedde og hva som gjelder nå. `null` skjuler den. Innstilt er assertive, resten polite. */
export function settVekk(m, doc = typeof document !== 'undefined' ? document : null) {
  const v = doc && doc.getElementById('fokus-vekk');
  if (!v) return;
  // Skriver bare ved ENDRING (v1.218.647): samme tekst hvert tikk ga en ny DOM-node hvert sekund (arbeid, og en levende region som kan leses opp igjen).
  const nøkkel = m ? [m.grunn || '', m.tone || 'varsel', m.tekst].join('|') : '';
  if (v.dataset.vekkNøkkel === nøkkel && (!m) === v.hidden) return;
  v.dataset.vekkNøkkel = nøkkel;
  if (!m) { v.hidden = true; v.textContent = ''; v.className = 'fokus-vekk'; return; }
  v.textContent = m.tekst; v.className = 'fokus-vekk fokus-vekk-' + (m.tone || 'varsel');
  v.setAttribute('aria-live', m.grunn === 'innstilt' ? 'assertive' : 'polite');
  v.hidden = false;
}

/**
 * «Vis alt»-knappen og vekkelinja flyter ikke lenger oppå innholdet (v1.218.647): på Reisekort står knappen i kortets topplinje (en del av kortet) og vekkelinja i flyten rett over tavla.
 * Andre visninger beholder den flytende knappen. Trygt å kalle gjentatt.
 */
export function plasserFokus(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc) return;
  const s = doc.getElementById('fokus-stripe');
  if (s) {
    const topp = _vis === 'v-auto' ? doc.querySelector('#v-auto.reisekort #rk-topp') : null;
    // AVGANGSDETALJER (v1.218.817): knappen står i toppraden, foran ⋮ (som på Reisekort), ikke flytende oppå REIS-raden. Kortformen; ordlyden ligger i aria-label/title.
    const sel = _vis === 'v-selected' ? doc.querySelector('#v-selected .screen-header') : null;
    if (sel) {
      const mer = sel.querySelector('.hdr-more-btn');
      if (s.parentNode !== sel || (mer && s.nextElementSibling !== mer)) { if (mer) sel.insertBefore(s, mer); else sel.appendChild(s); }
      s.classList.add('fokus-stripe-ark');
      return void _vekkPlass(doc);
    }
    // På Reisekort står knappen i overskriftsraden, ved siden av stoppnavnet (v1.218.659): #auto-topp tegnes ikke på nytt, så knappen blir stående.
    const hode = topp && topp.querySelector('#auto-topp'), mål = hode || topp || doc.body;
    if (s.parentNode !== mål) { const kn = hode && hode.querySelector('.auto-knapper'); if (kn && kn.nextSibling) mål.insertBefore(s, kn.nextSibling); else if (hode && hode.firstChild) mål.insertBefore(s, hode.firstChild); else mål.appendChild(s); }
    s.classList.toggle('fokus-stripe-ark', !!topp);
  }
  _vekkPlass(doc);
}
function _vekkPlass(doc) {
  const v = doc.getElementById('fokus-vekk'), body = doc.getElementById('auto-body');
  if (v && body && body.parentNode && v.nextSibling !== body) body.parentNode.insertBefore(v, body);
}

/** Setter inn stilen, gjenoppretter valget og kobler menypunkt, innstilling og «vis alt»-linja. Trygt å kalle gjentatt. */
export function initFokus(doc = typeof document !== 'undefined' ? document : null, { lukkMeny = () => {} } = {}) {
  if (!doc) return;
  if (!doc.getElementById('fokus-css')) { const st = doc.createElement('style'); st.id = 'fokus-css'; st.textContent = fokusCss(); doc.head.appendChild(st); }
  _rot(doc).setAttribute('data-fokus', fokusPå() ? 'på' : 'av');
  if (!doc.getElementById('fokus-stripe')) {
    const s = doc.createElement('button'); s.type = 'button'; s.id = 'fokus-stripe'; s.className = 'fokus-stripe';
    s.addEventListener('click', () => veksleAlt(doc));
    doc.body.appendChild(s);
  }
  if (!doc.getElementById('fokus-vekk')) {
    const v = doc.createElement('div'); v.id = 'fokus-vekk'; v.className = 'fokus-vekk'; v.hidden = true; v.setAttribute('role', 'status'); v.setAttribute('aria-live', 'polite');
    doc.body.appendChild(v);
  }
  const knapp = doc.getElementById('fokus-btn');
  if (knapp && !knapp._bundet) { knapp._bundet = true; knapp.addEventListener('click', () => { settFokus(!fokusPå(), doc); lukkMeny(); }); }
  const kortKnapp = doc.getElementById('auto-fokus');   // v1.218.737: den samme bryteren, som egen knapp med ord i kortet
  if (kortKnapp && !kortKnapp._bundet) { kortKnapp._bundet = true; kortKnapp.addEventListener('click', () => settFokus(!fokusPå(), doc)); }
  doc.querySelectorAll('#pref-fokus .pref-btn').forEach(b => { if (!b._bundet) { b._bundet = true; b.addEventListener('click', () => settFokus(b.dataset.val === 'på', doc)); } });
  const w = doc.defaultView;
  if (w && !w._fokusRkBundet) { w._fokusRkBundet = true; w.addEventListener('rk-endret', () => plasserFokus(doc)); }   // kortet slås på/av: knappen flyttes dit den hører hjemme
  _oppdaterUi(doc);
  plasserFokus(doc);
}
