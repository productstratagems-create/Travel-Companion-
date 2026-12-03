/**
 * REISE (v-reise): en valgfri, samlet reisevisning som følger reisesituasjonen (Finn → Valgt → På vei → Om bord → Bytte → Nærmer seg → Ferdig).
 * Oppstart og livssyklus. Ingen egen GPS-watcher og ingen egen timer: visningen tegnes av appens vanlige 1 Hz-tikk (scheduler → window._renderReise) mens den er åpen.
 * RO: hver tikk beregnes situasjon og modell, men DOM bygges bare på nytt når modellens `nøkkel` endrer seg (synlig tekst), og kartet bare på nytt tema/geometri; en posisjonsfiks flytter bare prikken.
 */
import { el } from '../pakkerDom.js';
import { avgjør, ny } from './situasjon.js';
import { bygg } from './visningsmodell.js';
import { lesFakta, kartFakta, oppdaterDiscover, byggValgt, startValgt, avsluttReise, filtrerSøk, reiseErÅpen, tegnStrip, lesRetning, lagreRetning, lesSortering, lagreSortering, harHjemStopp, _discoverTilstand } from './inngang.js';
import { fyllHode, fyllNeste } from './topp.js';
import { fyllForløp } from './reiseforlop.js';
import { fyllAlternativer } from './alternativer.js';

const SEKSJONER = ['hode', 'neste', 'kart', 'forløp', 'alternativer'];

export function monterReise(opt = {}) {
  const doc = opt.doc || document, rot = opt.rot || doc.getElementById('v-reise');
  if (!rot) return null;
  const lagKart = opt.lagKart || (async el => (await import('./kart.js')).lagReiseKart(el));
  const nå = () => (opt.nå ? opt.nå() : Date.now());
  const navTil = id => (opt.navTo ? opt.navTo(id) : import('../../ui/nav.js').then(m => m.navTo(id)));
  const L = { forrige: ny(), valgt: null, søk: '', visHjem: false, visKart: true, kartSit: null, karusellId: null, nøkkel: null, første: true, kart: null, kartLaster: false, modell: null, melding: null };
  rot.textContent = '';
  const root = el(doc, 'div', { class: 'rs', id: 'rs-rot' });
  const sek = {
    hode: el(doc, 'section', { class: 'rs-hode', id: 'rs-hode', 'aria-live': 'polite' }),
    neste: el(doc, 'section', { class: 'rs-neste', id: 'rs-neste', 'aria-live': 'polite', 'aria-label': 'Neste handling' }),
    kart: el(doc, 'section', { class: 'rs-kart', id: 'rs-kart', 'aria-label': 'Kart' }, el(doc, 'button', { type: 'button', class: 'rs-kartknapp', id: 'rs-kartknapp', 'aria-expanded': 'false', 'aria-controls': 'rs-kart-innhold', text: 'Vis kart' }),
      el(doc, 'div', { class: 'rs-kart-innhold', id: 'rs-kart-innhold' }, el(doc, 'div', { class: 'rs-kart-el', id: 'rs-kart-el' }), el(doc, 'button', { type: 'button', class: 'rs-sentrer', id: 'rs-sentrer', 'aria-label': 'Sentrer kartet', text: 'Sentrer' }))),
    forløp: el(doc, 'section', { class: 'rs-forløp', id: 'rs-forløp', 'aria-label': 'Reiseforløp' }),
    alternativer: el(doc, 'section', { class: 'rs-alt', id: 'rs-alt', 'aria-label': 'Alternativer' }),
  };
  root.append(...SEKSJONER.map(k => sek[k])); rot.append(root);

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
    onVelg: (radId) => {
      const t = nå(), d = _discoverTilstand();
      for (const s of d.stopp) { const rad = s.rader.find(r => r.id === radId); if (rad) { const v = byggValgt(rad, { ...s, rader: s.rader }, t); if (v) { L.valgt = v; tegn(true); } else { L.melding = 'Vi kan ikke vise hele ruten for denne avgangen.'; } return; } }
    },
    /** Retningsknapp: lagres i Auto-tavlas nøkkel (delt valg) bare ved trykk. «Hjemover» uten hjemover-stopp lagres ikke (som i Tavla): visningen forklarer i stedet. */
    onRetning: (id) => { if (id === 'hjem' && !harHjemStopp()) { L.visHjem = true; } else { L.visHjem = false; lagreRetning(id); } tegn(true); },
    onSorter: () => { lagreSortering(!lesSortering()); tegn(true); },
    onSøk: (q) => { clearTimeout(L._søkT); L._søkT = setTimeout(() => { L.søk = q; tegn(true); }, 250); },
  };

  /** Siste modell for «Velg denne»-knappen i neste handling: den velger den beste raden i DISCOVER. */
  const handl = (id, k) => { if (id === 'velg' && k && k.rad) h.onVelg(k.rad); else h.onHandling(id, k); };
  const hh = { onHandling: handl, onVelg: h.onVelg, onSøk: h.onSøk, onRetning: h.onRetning, onSorter: h.onSorter };

  function tegn(tving = false) {
    const t = nå(), { inn, situasjon } = lesFakta(t, L), s = filtrerSøk(inn.discover, L.søk);
    inn.discover = s.discover;
    L.forrige = avgjør(L.forrige, situasjon, t, { gjenopprett: L.første }); L.første = false;
    const m = bygg(inn, L.forrige); L.modell = m;
    const valgFor = m.situasjon;
    sek.hode.dataset.situasjon = valgFor; root.dataset.situasjon = valgFor;
    if (!m.neste.kandidater) L.karusellId = null;   // karusellen er borte: neste gang starter den på kort 1
    if (tving || m.nøkkel !== L.nøkkel) {
      L.nøkkel = m.nøkkel;
      fyllHode(doc, sek.hode, m.hode); fyllNeste(doc, sek.neste, m.neste, hh, { valgtId: L.karusellId, onValgt: id => { L.karusellId = id; }, reduser: !!(doc.defaultView && doc.defaultView.matchMedia && doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches) });
      fyllForløp(doc, sek.forløp, m.forløp, m.vekt.forløp, hh);
      fyllAlternativer(doc, sek.alternativer, m.alternativer, m.vekt.alternativer, hh, { søkbar: valgFor === 'DISCOVER', søk: L.søk, søkTreff: s.treff });
      m.rekkefølge.forEach((k, i) => { sek[k === 'hode' ? 'hode' : k].style.order = String(i); });
      sek.kart.dataset.vekt = m.vekt.kart;
      if (L.melding) { sek.neste.append(el(doc, 'p', { class: 'rs-melding', role: 'status', text: L.melding })); L.melding = null; }
    }
    // Fremdriftsstripa (journeyStrip) er tidsdrevet og tegner seg selv; den fyller sitt eget element, ikke resten av visningen.
    tegnStrip(doc.getElementById('rs-strip'), t);
    // Kartet er skjult bak «Vis kart» der du velger avgang (valget nullstilles når situasjonen skifter); ellers synlig.
    if (L.kartSit !== m.situasjon) { L.kartSit = m.situasjon; L.visKart = !m.kart.skjultStandard; }
    const kartSynlig = !m.kart.kanSkjules || L.visKart, ble = sek.kart.classList.contains('rs-kart--skjult') && kartSynlig;
    root.classList.toggle('rs--kart', kartSynlig);
    sek.kart.classList.toggle('rs-kart--skjult', !kartSynlig); sek.kart.classList.toggle('rs-kart--valgfritt', !!m.kart.kanSkjules);
    const kk = doc.getElementById('rs-kartknapp'); kk.hidden = !m.kart.kanSkjules; kk.textContent = L.visKart ? 'Skjul kart' : 'Vis kart'; kk.setAttribute('aria-expanded', String(!!L.visKart));
    if (ble && L.kart && L.kart.invalider) L.kart.invalider();
    if (kartSynlig) kartOppdater(t, m);
    // Avganger hentes bare når de trengs (høyst hvert minutt / ved 150 m flytting), aldri per posisjonsfiks.
    if (valgFor === 'DISCOVER' || valgFor === 'SELECTED' || valgFor === 'COMPLETED') oppdaterDiscover(t).then(() => {}, () => {});
  }

  function kartOppdater(t, m) {
    const synlig = !sek.kart.classList.contains('rs-kart--skjult') && (!!opt.tving || sek.kart.offsetParent !== null);   // kartet lages først når Reise er åpen (Leaflet trenger synlig størrelse)
    if (!L.kart && !L.kartLaster && synlig) {
      L.kartLaster = true; Promise.resolve(lagKart(doc.getElementById('rs-kart-el'))).then(k => { L.kart = k; if (k && k.invalider) k.invalider(); L.kartLaster = false; }).catch(() => { L.kartLaster = false; });
    }
    if (L.kart) L.kart.oppdater(kartFakta(t, m, L.valgt), m.kart);
  }

  doc.getElementById('rs-kartknapp').addEventListener('click', () => { L.visKart = !L.visKart; tegn(true); });
  doc.getElementById('rs-sentrer').addEventListener('click', () => { if (L.kart && L.modell) L.kart.sentrer(kartFakta(nå(), L.modell, L.valgt), L.modell.kart); });

  const api = {
    /** Innstegning (nav._enter): godta det som faktisk er (f.eks. en reise startet i Underveis), og hent avganger. */
    start() { L.første = true; L.nøkkel = null; oppdaterDiscover(nå(), { tving: true }).then(() => tegn(true), () => tegn(true)); tegn(true); if (L.kart && L.kart.invalider) L.kart.invalider(); },
    tikk() { if (reiseErÅpen() || opt.tving) tegn(false); },
    tegn, tilstand: () => ({ situasjon: L.forrige.situasjon, modell: L.modell, valgt: L.valgt, søk: L.søk }),
    _h: hh,
  };
  if (!opt.tving) { window._startReise = api.start; window._renderReise = api.tikk; window._reise = api; }
  return api;
}
