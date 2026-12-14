/**
 * REISE (v-reise): en valgfri, samlet reisevisning som følger reisesituasjonen (Finn → Valgt → På vei → Om bord → Bytte → Nærmer seg → Ferdig).
 * Oppstart og livssyklus. Ingen egen GPS-watcher og ingen egen timer: visningen tegnes av appens vanlige 1 Hz-tikk (scheduler → window._renderReise) mens den er åpen.
 * RO: hver tikk beregnes situasjon og modell, men DOM bygges bare på nytt når modellens `nøkkel` endrer seg (synlig tekst), og kartet bare på nytt tema/geometri; en posisjonsfiks flytter bare prikken.
 */
import { el } from '../pakkerDom.js';
import { avgjør, ny } from './situasjon.js';
import { bygg } from './visningsmodell.js';
import { visValgtStedSpm } from '../../ui/valgtStedSpm.js';
import { visHjemForslag } from '../hjemForslagArk.js';
import { settStedsinfoVarsel, oppdaterBytter, oppdaterSøkReiser, _søkTilstand, _byttetilstand, autoValgtTur, valgtFraTur, lesFakta, kartFakta, oppdaterDiscover, byggValgt, velgAnkomst, startValgt, avsluttReise, filtrerSøk, reiseErÅpen, tegnStrip, lesRetning, lagreRetning, lesSortering, lagreSortering, harHjemStopp, lagreForetrukket, følgTur, velgAvstigning, avvisHypotese, _discoverTilstand } from './inngang.js';
import { fyllHode, fyllNeste, fyllInnganger, fyllSammenlign, fyllHypotese } from './topp.js';
import { åpneKort, reisekortBunn } from '../../ui/reisekort.js';
import { fyllForløp, fyllForan } from './reiseforlop.js';
import { fyllAlternativer } from './alternativer.js';
import { kombiKall } from '../../reiseTil.js';


export function monterReise(opt = {}) {
  const doc = opt.doc || document, rot = opt.rot || doc.getElementById('v-reise');
  if (!rot) return null;
  const lagKart = opt.lagKart || (async (el, o) => (await import('./kart.js')).lagReiseKart(el, o));
  const nå = () => (opt.nå ? opt.nå() : Date.now());
  const navTil = id => (opt.navTo ? opt.navTo(id) : import('../../ui/nav.js').then(m => m.navTo(id)));
  const L = { forrige: ny(), valgt: null, rekkevidde: null, søk: '', visHjem: false, trinn: 'peek', foranValg: new Map(), hypoteseMål: {}, nøkkel: null, første: true, kart: null, kartLaster: false, modell: null, melding: null };
    const root = rot; root.classList.add('rs');   // barna ligger direkte i #v-reise: kartet, overleggene og to grupper som Reisekort-komponenten (ui/reisekort.js, visning 'reise') legger i bunnkortet
  const sek = {
    hode: el(doc, 'section', { class: 'rs-hode', id: 'rs-hode', 'aria-live': 'polite' }),
    neste: el(doc, 'section', { class: 'rs-neste', id: 'rs-neste', 'aria-live': 'polite', 'aria-label': 'Neste handling' }),
    hypotese: el(doc, 'section', { class: 'rs-hypotese-rot', id: 'rs-hypotese', 'aria-live': 'polite', 'aria-label': 'Ser ut til å være om bord' }),
    innganger: el(doc, 'div', { class: 'rs-innganger', id: 'rs-innganger' }),
    sammenlign: el(doc, 'section', { class: 'rs-sammenlign', id: 'rs-sammenlign', 'aria-label': 'Sammenlign transportmiddel' }),
    foran: el(doc, 'section', { class: 'rs-foran', id: 'rs-foran', 'aria-label': 'Stopp foran' }),
    kart: el(doc, 'section', { class: 'rs-kart', id: 'rs-kart', 'aria-label': 'Kart' },
      el(doc, 'div', { class: 'rs-kart-innhold', id: 'rs-kart-innhold' }, el(doc, 'div', { class: 'rs-kart-el', id: 'rs-kart-el' }), el(doc, 'button', { type: 'button', class: 'rs-sentrer', id: 'rs-sentrer', 'aria-label': 'Sentrer kartet', text: 'Sentrer' }))),
    forløp: el(doc, 'section', { class: 'rs-forløp', id: 'rs-forløp', 'aria-label': 'Reiseforløp' }),
    alternativer: el(doc, 'section', { class: 'rs-alt', id: 'rs-alt', 'aria-label': 'Alternativer' }),
  };
  // KARTET ER BAKGRUNNEN; informasjonen ligger i en ekspanderbar bunnflate over det (peek/halv/full). Hodet er en liten overleggs-brikke over kartet, ikke en overskrift.
  // BUNNKORTET ER REISEKORT-KOMPONENTEN (bestilt: samme tilnærming som Auto-kort/Reisekort). `#rs-topp` står fast under håndtaket og er med i dra-feltet; resten ruller i kortet.
  // Kortet slås på/av av nav.show() (aktiverReisekort(…,'reise')); her bygges bare innholdet. Ett oppsett uansett høyde — ingen høydeavhengig layout (det var rotårsaken til flimmeret).
  const topp = el(doc, 'div', { class: 'rs-topp', id: 'rs-topp' }, sek.hypotese, sek.innganger, sek.neste), innholdGrp = el(doc, 'div', { class: 'rs-innhold-grp', id: 'rs-innhold-grp' }, sek.sammenlign, sek.foran, sek.forløp, sek.alternativer);
  sek.valgtSted = el(doc, 'div', { class: 'rs-valgtsted', id: 'rs-valgtsted', hidden: '', role: 'status' });   // «Gå tilbake til posisjonen din?» — delt komponent (ui/valgtStedSpm.js), tom og skjult når det ikke er noe å spørre om
  root.textContent = ''; root.append(sek.kart, sek.hode, sek.valgtSted, topp, innholdGrp);

  const h = {
    onHandling: async (id) => {
      const t = nå();
      if (id === 'avvelg') L.valgt = null;
      else if (id === 'start') { if (!startValgt(L.valgt)) L.melding = 'Kunne ikke starte reisen.'; else L.valgt = null; }
      else if (id === 'avslutt' || id === 'ny') { avsluttReise(); L.valgt = null; }
      else if (id === 'utforsk-pakker' || id === 'utforsk-rute') { avsluttReise(); L.valgt = null; navTil(id === 'utforsk-pakker' ? 'v-pakker' : 'v-board'); }
      else if (id === 'oppdater') await oppdaterDiscover(t, { tving: true });
      tegn(true);
    },
    /** Reise med bytte: hele reisen åpnes i avgangsdetaljene (som Auto: `kombiKall` → `window.tap`). */
    onBytte: (id) => {
      const r = [...(_byttetilstand().rader || []), ...(_søkTilstand().rader || [])].find(x => x.id === id) || null;   // akkurat de radene som vises
      const k = r && kombiKall({ tp: r.tp }); if (k && typeof window !== 'undefined' && window.tap) window.tap(k);
    },
    onVelg: (radId) => {
      if (/^(bytte|søk):/.test(radId)) return h.onBytte(radId);   // anbefalt reise med bytte: «Velg denne» åpner hele reisen
      const t = nå(), d = _discoverTilstand();
      for (const s of d.stopp) { const rad = s.rader.find(r => r.id === radId); if (rad) { const v = byggValgt(rad, { ...s, rader: s.rader }, t); if (v) { L.valgt = v; tegn(true); } else { L.melding = 'Vi kan ikke vise hele ruten for denne avgangen.'; } return; } }
    },
    /** Retningsknapp: lagres i Auto-tavlas nøkkel (delt valg) bare ved trykk. «Hjemover» uten hjemover-stopp lagres ikke (som i Tavla): visningen forklarer i stedet. */
    onRekkevidde: (id) => { L.rekkevidde = id || null; tegn(true); },
    onRetning: (id) => { if (id === 'hjem' && !harHjemStopp()) { L.visHjem = true; visHjemForslag({ doc, ja: () => { L.visHjem = false; lagreRetning('hjem'); tegn(true); } }); } else { L.visHjem = false; lagreRetning(id); } if (id === 'mot' || id === 'hjem') åpneKort(); tegn(true); },
    onFølg: (nøkkel, tilNavn) => { if (!følgTur(nøkkel, undefined, tilNavn || null)) L.melding = 'Kunne ikke starte reisen.'; else L.første = true;   /* reisen ble startet av GPS-hypotesen, ikke via Finn → Valgt: godta det som faktisk er (som ved innstegning) */ tegn(true); },
    onAvvis: (nøkler) => { avvisHypotese(nøkler); L.hypoteseMål = {}; tegn(true); },
    onHypoteseMål: (nøkkel, navn) => { L.hypoteseMål = { ...L.hypoteseMål, [nøkkel]: L.hypoteseMål[nøkkel] === navn ? null : navn }; tegn(true); },
    onForetrekk: (modus) => { lagreForetrukket(modus); tegn(true); },
    onSorter: () => { lagreSortering(!lesSortering()); tegn(true); },
    onSøk: (q) => { clearTimeout(L._søkT); L._søkT = setTimeout(() => { L.søk = q; tegn(true); oppdaterSøkReiser(q, nå()).then(() => { if (L.søk === q) tegn(true); }, () => {}); }, 250); },
  };

  /** Siste modell for «Velg denne»-knappen i neste handling: den velger den beste raden i DISCOVER. */
  const handl = (id, k) => { if (id === 'velg' && k && k.rad) h.onVelg(k.rad); else h.onHandling(id, k); };
  const hh = { onBytte: h.onBytte, onHandling: handl, onVelg: h.onVelg, onSøk: h.onSøk, onRetning: h.onRetning, onSorter: h.onSorter, onForetrekk: h.onForetrekk, onFølg: h.onFølg, onAvvis: h.onAvvis, onHypoteseMål: h.onHypoteseMål, onAnkomst: (navn) => { if (L.valgt) { L.valgt = velgAnkomst(L.valgt, navn); tegn(true); } } };

  function tegn(tving = false) {
    const t = nå(), { inn, situasjon } = lesFakta(t, L), s = filtrerSøk(inn.discover, L.søk);
    inn.discover = s.discover;
    L.forrige = avgjør(L.forrige, situasjon, t, { gjenopprett: L.første }); L.første = false;
    const m = bygg(inn, L.forrige); L.modell = m;
    if (!opt.tving) visValgtStedSpm(sek.valgtSted, () => tegn(true));
    const valgFor = m.situasjon;
    sek.hode.dataset.situasjon = valgFor; root.dataset.situasjon = valgFor;
    if (tving || m.nøkkel !== L.nøkkel) {
      L.nøkkel = m.nøkkel;
      fyllHode(doc, sek.hode, m.hode); fyllNeste(doc, sek.neste, m.neste, hh); fyllHypotese(doc, sek.hypotese, m.hypotese, hh);
      fyllInnganger(doc, sek.innganger, m.alternativer.valg || null, L.visHjem, hh);
      fyllSammenlign(doc, sek.sammenlign, valgFor === 'DISCOVER' ? m.sammenlign : null, hh);
      fyllForan(doc, sek.foran, m.foran, { åpen: (id, i) => (L.foranValg.has(id) ? L.foranValg.get(id) : i === 0), onToggle: (id, åpen) => { L.foranValg.set(id, åpen); }, onAvstigning: (navn) => { if (!velgAvstigning(navn)) L.melding = 'Kunne ikke bytte avstigningsstopp.'; tegn(true); } });
      fyllForløp(doc, sek.forløp, m.forløp, m.vekt.forløp, hh);
      fyllAlternativer(doc, sek.alternativer, m.alternativer, m.vekt.alternativer, hh, { søkbar: valgFor === 'DISCOVER', søk: L.søk, søkTreff: s.treff });
      sek.foran.style.order = '2'; sek.sammenlign.style.order = '8';   // sammenligningen helt nederst, ikke over avgangene
      m.rekkefølge.forEach((k, i) => { sek[k === 'hode' ? 'hode' : k].style.order = String(i); });
      sek.kart.dataset.vekt = m.vekt.kart;
      if (L.melding) { sek.neste.append(el(doc, 'p', { class: 'rs-melding', role: 'status', text: L.melding })); L.melding = null; }
    }
    // Fremdriftsstripa (journeyStrip) er tidsdrevet og tegner seg selv; den fyller sitt eget element, ikke resten av visningen.
    tegnStrip(doc.getElementById('rs-strip'), t);
    // Kartet er alltid synlig (bakgrunnen); posisjon og geometri følger kartreglene i kart.js.
    kartOppdater(t, m);
    // Avganger hentes bare når de trengs (høyst hvert minutt / ved 150 m flytting), aldri per posisjonsfiks.
    // Ikke hent nærmeste stopp på nytt mens GPS-sporet sier at du sitter på en tur (hypotese): du er ikke på jakt etter avganger der, og hver ~150 m ga to Entur-kall.
    if ((valgFor === 'DISCOVER' || valgFor === 'SELECTED' || valgFor === 'COMPLETED') && !m.hypotese) oppdaterDiscover(t).then(() => oppdaterBytter(t)).then(() => {}, () => {});
  }

  function kartOppdater(t, m) {
    const synlig = !!opt.tving || sek.kart.getClientRects().length > 0;   // fast posisjonert kart har ingen offsetParent: mål synlighet på rektangler   // kartet lages først når Reise er åpen (Leaflet trenger synlig størrelse)
    if (!L.kart && !L.kartLaster && synlig) {
      L.kartLaster = true; Promise.resolve(lagKart(doc.getElementById('rs-kart-el'), { onVelg: radId => h.onVelg(radId), onForan: id => { L.foranValg.set(id, true); åpneKort(); tegn(true); }, bunn: () => reisekortBunn() })).then(k => { L.kart = k; if (k && k.invalider) k.invalider(); L.kartLaster = false; }).catch(() => { L.kartLaster = false; });
    }
    if (L.kart) L.kart.oppdater(kartFakta(t, m, L.valgt), m.kart);
  }

  doc.getElementById('rs-sentrer').addEventListener('click', () => { if (L.kart && L.modell) L.kart.sentrer(kartFakta(nå(), L.modell, L.valgt), L.modell.kart); });

  const api = {
    /** Innstegning (nav._enter): godta det som faktisk er (f.eks. en reise startet i Underveis), og hent avganger. */
    start() { L.første = true; L.nøkkel = null; const adopter = () => { const sj = autoValgtTur(); if (!L.valgt && sj && L.adoptert !== sj) { L.adoptert = sj; const v = valgtFraTur(sj, _discoverTilstand().stopp, nå()); if (v) L.valgt = v; } tegn(true); };  /* valg i Auto/Rute følger med inn (trinn 2); ett forsøk per tur, så et «avvelg» står */
      oppdaterDiscover(nå(), { tving: true }).then(adopter, adopter); tegn(true); if (L.kart && L.kart.invalider) L.kart.invalider(); },
    tikk() { if (reiseErÅpen() || opt.tving) tegn(false); },
    tegn, tilstand: () => ({ situasjon: L.forrige.situasjon, modell: L.modell, valgt: L.valgt, søk: L.søk }),
    _h: hh,
  };
  if (!opt.tving) settStedsinfoVarsel(() => { if (reiseErÅpen()) tegn(true); });
  if (!opt.tving) window._invalidateReiseMap = () => { if (L.kart && L.kart.invalider) L.kart.invalider(); };   // kortet endret flaten: kartet måles på nytt (reisekort.js)
  if (!opt.tving) { window._startReise = api.start; window._renderReise = api.tikk; window._reise = api; }
  return api;
}
