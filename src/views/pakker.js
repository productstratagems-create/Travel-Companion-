/**
 * «Utflukt» (U1): Oppdag → Turdetaljer → Gjennomførbarhet. Kjører søkPakker (B4) mot appens egne kilder og viser hver hendelse som turer (turmodell.js over visSøk/visPakke).
 * Søket starter ALDRI av seg selv; brukeren trykker «Finn dagsturer» og kan avbryte. Ingen pakkelogikk her: status, tidslinje og sjekkliste kommer fra motoren via turmodellen.
 * «Søket stoppet av deg» er et inndatafelt til visningslaget (avbruttAvBruker), ikke en søkemodell-tilstand.
 */
import { søkPakker } from '../pakker/pakke.js';
import { lagScenario } from '../pakker/scenario.js';
import { oppdaterSøkemodell } from '../pakker/resultatmodell.js';
import { nesteLørdag, osloDato } from '../pakker/tid.js';
import { visSøk } from '../pakker/visningsmodell.js';
import { turFra, sorter, tilFilter, STATUS } from '../pakker/turmodell.js';
import { lagPakkeKilder } from '../pakkeKilder.js';
import { state } from '../state.js';
import { storage } from '../storage.js';
import { goBack, show } from '../ui/nav.js';
import { byggOppdag, oppdaterOppdag, UF } from './utflukt/oppdag.js';
import { byggDetaljer } from './utflukt/detaljer.js';
import { byggOpplevelseArk } from './utflukt/opplevelseark.js';
import { byggGjennom, oppdaterVær } from './utflukt/gjennomforbarhet.js';
import { oppdaterSøkRammer } from './utflukt/ramme.js';

const LAGRET = 'utflukt_lagret';
/** Variasjon for Utflukt (topp-N og variasjon i type, docs/opplevelsestrakt-variasjon.md): blant de 3 beste ved hvert stopp velges en ubrukt attraksjon og en annen typegruppe. Motorens standard er 1 (uendret). */
const VARIASJONSVINDU = 3;
const TIDER = [8, 9, 10, 11, 12, 13, 14].map(t => ({ v: t, l: `fra kl. ${String(t).padStart(2, '0')}` }));

/** Meldingen til skjermleser: bare noen få milepæler, med samme oversikt som overskriften. */
export function melding(forrige, v) {
  const o = v.oversikt, tid = v.tidSek != null ? ` etter ${String(v.tidSek).replace('.', ',')} sekunder` : '';
  const oversikt = `${o.totalt} ${o.totalt === 1 ? 'pakke' : 'pakker'} vurdert: ${o.bekreftet} bekreftet gjennomførbare, ${o.usikre} mulige, men usikre, ${o.ikkeVurdertFerdig} kunne ikke vurderes ferdig, ${o.avviste} går ikke.`;
  if (!v.pågår && (!forrige || forrige.pågår)) return `${v.tilstand.status}${tid}. ${oversikt}${v.omfang.stoppårsak || v.tilstand.status === 'Søket stoppet av deg' ? ' Ikke alt er undersøkt.' : ''}`;
  if (v.pågår && o.totalt >= 1 && (!forrige || forrige.oversikt.totalt === 0)) return o.bekreftet ? `Første pakke funnet${tid}, og den er bekreftet gjennomførbar.` : `Første pakke funnet${tid}. Den er ikke bekreftet gjennomførbar.`;
  if (v.pågår && o.bekreftet >= 1 && (!forrige || forrige.oversikt.bekreftet === 0)) return `Første bekreftet gjennomførbare pakke funnet${tid}.`;
  return null;
}

/**
 * @param opt.hentStart  () => { navn, lat, lon } | null (appen: nærmeste stasjon)   @param opt.lagKilder (signal) => kilder   @param opt.nå () => ms   @param opt.tilbake () => void
 * @param opt.lagKart    (el, tur, pakke) => void  — monterer kartet (appen: Leaflet via ui/map.js)   @param opt.hentVær (lat, lon, iso) => Promise<{ikon,temp,precip,råd}|null>
 * @param opt.start      (tur, pakke) => void — «Start utflukten» (appen: åpner utreisen i tavla)   @param opt.lagring { les(), skriv(liste) }   @param opt.etterSteg (test) etter hver tegnede hendelse
 * @param opt.scenarioVerdier ekstra scenario-verdier (tester); standard = B4-standard (ingen endring av grenser)
 */
export function lagPakkeSkjerm(doc, rot, opt = {}) {
  const hentStart = opt.hentStart || (() => null), lagKilder = opt.lagKilder || (signal => lagPakkeKilder({ signal })), nå = opt.nå || (() => Date.now());
  const lagring = opt.lagring || { les: () => { try { return JSON.parse(storage.get(LAGRET) || '[]'); } catch { return []; } }, skriv: l => storage.set(LAGRET, JSON.stringify(l)) };
  const S = { skjerm: 'oppdag', valgt: null, fane: 'tidslinje', filter: null, sortering: 'anbefalt', dato: nesteLørdag(nå()).dato, tid: 10, start: null, stedÅpen: false, søkt: null };
  const finnStederStandard = async q => { const [{ geocodeDest }, { loadFreq }] = await Promise.all([import('../api/entur.js'), import('../api/usage.js')]); return geocodeDest(q, { role: 'dep', here: state.homeLL, freq: loadFreq('dep') }); };
  const effektivStart = () => S.start || hentStart(), idag = () => osloDato(nå());
  const nøkkel = () => { const s = effektivStart(); return JSON.stringify([s ? +s.lat.toFixed(4) : null, s ? +s.lon.toFixed(4) : null, S.dato, S.tid]); };
  let kjører = false, harStartet = false, modell = null, visning = null, forrigeVisning = null, ac = null, kjøring = 0, feil = false, melding_ = null;
  const turer = new Map(), pakker = new Map();   // id → tur / motorens pakke (for «Start utflukten»)
  const oppsett = () => { const s = effektivStart(); return { start: s ? (s.navn || 'nærmeste stasjon') : null, min: idag(), dato: S.dato, tider: TIDER, tid: S.tid, stedÅpen: S.stedÅpen, utdatert: harStartet && S.søkt !== null && S.søkt !== nøkkel() }; };
  const lagrede = () => lagring.les();
  const handlinger = {
    onTilbake: () => { avbryt(); if (opt.tilbake) opt.tilbake(); },
    onStartKnapp: () => { if (kjører) avbryt(); else start(); },
    // Hvilken som helst dato fra i dag (ingen øvre grense): ugyldig/tom verdi ignoreres, en dato før i dag settes til i dag. Datoer langt fram kan mangle rutedata; det sies av søkets egne tilstander.
    onDato: v => { if (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + 'T12:00:00Z'))) S.dato = v < idag() ? idag() : v; tegn(); },
    onTid: v => { S.tid = v; tegn(); },
    onStedKnapp: () => { S.stedÅpen = !S.stedÅpen; tegn(); if (S.stedÅpen) { const i = doc.getElementById('uf-sted-input'); if (i) i.focus(); } },
    onVelgSted: r => { if (r && Number.isFinite(r.lat) && Number.isFinite(r.lon)) S.start = { navn: r.label || null, lat: r.lat, lon: r.lon }; S.stedÅpen = false; const i = doc.getElementById('uf-sted-input'); if (i) i.value = ''; tegn(); },
    onNærmeste: () => { S.start = null; S.stedÅpen = false; tegn(); },
    onStedLukk: () => { S.stedÅpen = false; tegn(); const f = doc.getElementById('uf-fra'); if (f) f.focus(); },
    finnSteder: q => Promise.resolve().then(() => (opt.finnSteder || finnStederStandard)(q)).then(r => r || []).catch(() => []),
    onFilter: id => { S.filter = id; tegn(); }, onSort: id => { S.sortering = id; tegn(); },
    onÅpne: id => åpne(id), onÅpneLagret: id => åpne(id, true),
  };
  function synlige() { const alle = [...turer.values()], valg = tilFilter(alle); if (S.filter && !valg.some(f => f.id === S.filter)) S.filter = null; return { alle, valg, vis: sorter(S.filter ? alle.filter(t => t.filter.includes(S.filter)) : alle, S.sortering).filter(t => t.status !== STATUS.AVVIST) }; }
  function tegn(mel = null) {
    if (mel) melding_ = mel; if (S.skjerm !== 'oppdag') return; const { valg, vis } = synlige();
    oppdaterOppdag(doc, { turer: vis, filterValg: valg, filter: S.filter, sortering: S.sortering, v: visning, kjorer: kjører, harStartet, oppsett: oppsett(), melding: mel, lagrede: lagrede(), h: handlinger });
    if (feil) { const s = doc.getElementById('uf-status'); if (s) s.textContent = UF.kunneIkkeStarte; const f = doc.getElementById('uf-fra-tekst'); if (f) f.textContent = UF.kunneIkkeStarte; }
  }
  const visOppdag = () => { S.skjerm = 'oppdag'; byggOppdag(doc, rot, handlinger); tegn(); window_rull(0); };
  function åpne(id, fraLagret = false) {
    const tur = fraLagret ? lagrede().find(t => t.id === id) : turer.get(id); if (!tur) return; S.valgt = { id, fraLagret }; S.skjerm = 'detaljer'; S.fane = 'tidslinje'; detaljer(tur); window_rull(0);
  }
  const erLagret = id => lagrede().some(t => t.id === id);
  function detaljer(tur) {
    const fraLagret = S.valgt && S.valgt.fraLagret; byggDetaljer(doc, rot, tur, { lagret: erLagret(tur.id), fane: S.fane }, {
      onTilbake: () => visOppdag(),
      onLagre: () => { const l = lagrede(); lagring.skriv(erLagret(tur.id) ? l.filter(t => t.id !== tur.id) : [...l, { ...tur, kanStartes: false, lagretDato: S.dato }]); detaljer(tur); },
      onSjekk: () => gjennom(tur),
      onOpplevelse: o => { S.ark = o.navn; byggOpplevelseArk(doc, rot, o, { onLukk: () => { S.ark = null; }, berik: opt.berik || (x => import('../api/opplevelserKilder.js').then(m => m.hentBerikelse(x))) }); },
      onFane: (f, o = {}) => { S.fane = f; detaljer(tur); if (o.rull) window_rull(0); },
    }); if (S.fane === 'kart') kart(tur); void fraLagret;
  }
  const kart = (tur, id = 'uf-kart') => { const el = doc.getElementById(id); if (el && opt.lagKart) opt.lagKart(el, tur, pakker.get(tur.id) || null); };
  function gjennom(tur) {
    S.skjerm = 'gjennom'; const vp = (visning && visning.pakker.find(p => p.id === tur.id)) || null, eff = S.valgt && S.valgt.fraLagret ? { ...tur, kanStartes: false } : tur;
    byggGjennom(doc, rot, eff, vp, { onTilbake: () => { S.skjerm = 'detaljer'; detaljer(tur); }, onStart: () => { if (opt.start) opt.start(tur, pakker.get(tur.id) || null); } });
    kart(tur, 'uf-kart-gf');
    const p = pakker.get(tur.id), kord = p && p.opplevelser[0] && p.opplevelser[0].koordinat, tid = p && p.etapper[0] && p.etapper[0].start;
    if (!opt.hentVær || !kord || !tid) { oppdaterVær(doc, null); return; }
    opt.hentVær(kord.lat, kord.lon, tid).then(v => { if (S.skjerm === 'gjennom') oppdaterVær(doc, v || null); }).catch(() => { if (S.skjerm === 'gjennom') oppdaterVær(doc, null); });
  }
  const window_rull = y => { try { doc.defaultView && doc.defaultView.scrollTo && doc.defaultView.scrollTo(0, y); } catch { /* jsdom */ } };

  async function start() {
    if (kjører) return; const s = effektivStart(); if (!s) { tegn(); return; }
    S.søkt = nøkkel(); S.stedÅpen = false;
    const mitt = ++kjøring; ac = new AbortController(); kjører = true; harStartet = true; feil = false; modell = null; visning = null; forrigeVisning = null; turer.clear(); pakker.clear(); S.filter = null;
    let iter = null;
    try {
      const ekstra = opt.scenarioVerdier || {}, sc = lagScenario({ start: { navn: s.navn || null, lat: s.lat, lon: s.lon }, ...oppdaterSøkRammer(S.dato, S.tid, nå()), ...ekstra, utvalg: { variasjonVindu: VARIASJONSVINDU, ...(ekstra.utvalg || {}) } }), kjørt = new Date(nå()).toISOString();
      const kilder = lagKilder(ac.signal); iter = søkPakker(sc, kilder)[Symbol.asyncIterator](); tegn();
      for (;;) {
        const { value: h, done } = await iter.next(); if (done || mitt !== kjøring) break;
        modell = oppdaterSøkemodell(modell, h, { scenario: sc, kjørt }); const v = visSøk(modell); visning = { ...v, ...(modell.tidMs != null ? { tidSek: Math.round(modell.tidMs / 100) / 10 } : {}) };
        modell.pakker.forEach((p, i) => { if (!turer.has(p.id)) { turer.set(p.id, turFra(p, v.pakker[i])); pakker.set(p.id, p); } });
        const mel = melding(forrigeVisning, visning); forrigeVisning = visning; tegn(mel); if (opt.etterSteg) opt.etterSteg({ visning, modell, turer: [...turer.values()] }); if (ac.signal.aborted) break;
      }
    } catch (e) { if (mitt === kjøring) { feil = true; visning = null; } }
    finally {
      if (iter && ac.signal.aborted) { try { await iter.return(); } catch { /* generatoren er allerede ferdig */ } }
      if (mitt === kjøring) {
        kjører = false;
        if (ac.signal.aborted && modell && modell.pågår) { const v = visSøk({ ...modell, pågår: false, avbruttAvBruker: true }); visning = { ...v, ...(modell.tidMs != null ? { tidSek: Math.round(modell.tidMs / 100) / 10 } : {}) }; const mel = melding(forrigeVisning, visning); forrigeVisning = visning; tegn(mel); }
        else tegn();
      }
    }
  }
  function avbryt() { if (kjører && ac) ac.abort(); }

  visOppdag();
  return { start, avbryt, finnSteder: handlinger.finnSteder, oppdaterOppsett: () => { if (S.skjerm === 'oppdag') tegn(); }, tilstand: () => ({ kjører, harStartet, visning, modell, feil, skjerm: S.skjerm, valgt: S.valgt, filter: S.filter, sortering: S.sortering, turer: [...turer.values()] }), åpne, gjennom: id => { const t = turer.get(id); if (t) { S.valgt = { id, fraLagret: false }; gjennom(t); } } };
}

/** Monterer skjermen i #v-pakker (én gang ved oppstart). Startpunktet er nærmeste stasjon (samme som Utforsk) — aldri en gjetning. */
export function monterPakker() {
  if (typeof document === 'undefined') return null;
  const rot = document.getElementById('v-pakker'); if (!rot || rot._pakker) return null;
  const hentStart = () => { const s = state.nearestStation; return s && Number.isFinite(s.lat) && Number.isFinite(s.lon) ? { navn: s.name || null, lat: s.lat, lon: s.lon } : null; };
  const skjerm = lagPakkeSkjerm(document, rot, { hentStart, tilbake: () => goBack('v-prefs'), lagKart: lagKartDefault, hentVær: hentVærDefault, start: startDefault });
  rot._pakker = skjerm; window._startPakker = () => skjerm.oppdaterOppsett(); window._pakkerSkjerm = skjerm; void show;
  return skjerm;
}

/* Appens egne komponenter lastes først når de trengs (kart og vær), så modulen kan testes uten Leaflet. */
async function lagKartDefault(el, tur, p) { const { tegnTurKart } = await import('./utflukt/kart.js'); tegnTurKart(el, tur, p); }
async function hentVærDefault(lat, lon, iso) {
  try { const w = await import('../api/weather.js'), d = await w.fetchWeather(lat, lon), e = w.forecastAt(d && d.forecast, iso); return e ? { ikon: e.icon || '', temp: e.temp, precip: e.precip, råd: w.weatherAdvice(e.temp, e.precip, e.wind, { feels: e.feels, precipProb: e.precipProb }) } : null; } catch { return null; }
}
async function startDefault(tur, p) {
  if (!p || !p.etapper[0]) return; const [{ searchDir }, { setActiveRoute }] = await Promise.all([import('./explore.js'), import('./settings.js')]), e = p.etapper[0];
  const sted = x => ({ label: x.navn, id: x.stoppId || null, lat: x.lat, lon: x.lon }), dir = searchDir(sted(e.fra), sted(e.til), Date.parse(e.start));
  if (!dir) return; setActiveRoute(dir, { chosen: true }); state.deps = []; show('v-board'); window._startBoard && window._startBoard();
}
