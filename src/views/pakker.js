/**
 * «Utflukt» (U1): Oppdag → Turdetaljer → Gjennomførbarhet. Kjører søkPakker (B4) mot appens egne kilder og viser hver hendelse som turer (turmodell.js over visSøk/visPakke).
 * Søket starter ALDRI av seg selv; brukeren trykker «Finn dagsturer» og kan avbryte. Ingen pakkelogikk her: status, tidslinje og sjekkliste kommer fra motoren via turmodellen.
 * «Søket stoppet av deg» er et inndatafelt til visningslaget (avbruttAvBruker), ikke en søkemodell-tilstand.
 */
import { søkPakker } from '../pakker/pakke.js';
import { lagScenario } from '../pakker/scenario.js';
import { oppdaterSøkemodell } from '../pakker/resultatmodell.js';
import { nesteLørdag, osloDato } from '../pakker/tid.js';
import { visSøk, visPakke } from '../pakker/visningsmodell.js';
import { turFra, sorter, tilFilter, STATUS } from '../pakker/turmodell.js';
import { lagPakkeKilder } from '../pakkeKilder.js';
import { state } from '../state.js';
import { besteStoppNå } from '../besteStopp.js';
import { storage } from '../storage.js';
import { goBack, show, pushTrinn } from '../ui/nav.js';
import { tilRute } from '../pakker/tilRute.js';
import { lagreFortsett } from '../api/utfluktFortsett.js';
import { byggOppdag, oppdaterOppdag, UF } from './utflukt/oppdag.js';
import { byggDetaljer, oppdaterDetaljVær } from './utflukt/detaljer.js';
import { lesKartstil, settKartstil, kartstilFor } from './utflukt/kartstil.js';
import { lagreScore, turScore } from '../pakker/stedScore.js';
import { STED_SCORE } from '../pakker/stedScoreFrø.js';
import { byggOpplevelseArk } from './utflukt/opplevelseark.js';
import { byggMatArk } from './utflukt/matark.js';
import { byggGjennom, oppdaterVær } from './utflukt/gjennomforbarhet.js';
import { oppdaterSøkRammer } from './utflukt/ramme.js';
import { hvorErDu } from '../geo.js';  // ett navn for «hvor du er» (v1.218.428)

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
  const S = { skjerm: 'oppdag', valgt: null, fane: 'tidslinje', filter: null, sortering: 'anbefalt', dato: nesteLørdag(nå()).dato, tid: 10, start: null, stedÅpen: false, antall: 1, lunsj: true, søkt: null, søktStart: null, stack: 0 };
  const finnStederStandard = async q => { const [{ geocodeDest }, { loadFreq }] = await Promise.all([import('../api/entur.js'), import('../api/usage.js')]); return geocodeDest(q, { role: 'dep', here: hvorErDu().gps, freq: loadFreq('dep') }); };
  const effektivStart = () => S.start || hentStart(), idag = () => osloDato(nå());
  const nøkkel = () => { const s = effektivStart(); return JSON.stringify([s ? +s.lat.toFixed(4) : null, s ? +s.lon.toFixed(4) : null, S.dato, S.tid, S.antall, S.lunsj]); };
  let kjører = false, harStartet = false, modell = null, visning = null, forrigeVisning = null, ac = null, kjøring = 0, feil = false, melding_ = null;
  const turer = new Map(), pakker = new Map();   // id → tur / motorens pakke (for «Start utflukten»)
  const oppsett = () => { const s = effektivStart(); return { start: s ? (s.navn || 'nærmeste stasjon') : null, min: idag(), dato: S.dato, tider: TIDER, tid: S.tid, antall: S.antall, lunsj: S.lunsj, stedÅpen: S.stedÅpen, utdatert: harStartet && S.søkt !== null && S.søkt !== nøkkel() }; };
  const lagrede = () => lagring.les();
  // Score: +1 pr. sted hver gang en tur lagres (lokalt, `t.utfluktScore`); summeres med scoren fra koden og brukes av «Anbefalt».
  const scoreLager = opt.score || { les: () => { try { return JSON.parse(storage.get('t.utfluktScore') || '{}'); } catch { return {}; } }, skriv: o => storage.set('t.utfluktScore', JSON.stringify(o)) };
  const medScore = l => { const lokal = scoreLager.les(); return l.map(t => ({ ...t, score: turScore(t.stedNøkler, lokal, STED_SCORE) })); };
  const handlinger = {
    onTilbake: () => { avbryt(); if (opt.tilbake) opt.tilbake(); },
    onStartKnapp: () => { if (kjører) avbryt(); else start(); },
    // Hvilken som helst dato fra i dag (ingen øvre grense): ugyldig/tom verdi ignoreres, en dato før i dag settes til i dag. Datoer langt fram kan mangle rutedata; det sies av søkets egne tilstander.
    onDato: v => { if (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + 'T12:00:00Z'))) S.dato = v < idag() ? idag() : v; tegn(); },
    onTid: v => { S.tid = v; tegn(); },
    // Antall opplevelser (1–3) og lunsj av/på: oppsett som endrer søket. Ugyldig antall ignoreres; standard er 2 + lunsj (som før).
    onAntall: n => { if ([1, 2, 3].includes(n)) S.antall = n; tegn(); },
    onLunsj: () => { S.lunsj = !S.lunsj; tegn(); },
    onStedKnapp: () => { S.stedÅpen = !S.stedÅpen; tegn(); if (S.stedÅpen) { const i = doc.getElementById('uf-sted-input'); if (i) i.focus(); } },
    onVelgSted: r => { if (r && Number.isFinite(r.lat) && Number.isFinite(r.lon)) S.start = { navn: r.label || null, lat: r.lat, lon: r.lon }; S.stedÅpen = false; const i = doc.getElementById('uf-sted-input'); if (i) i.value = ''; tegn(); },
    onNærmeste: () => { S.start = null; S.stedÅpen = false; tegn(); },
    onStedLukk: () => { S.stedÅpen = false; tegn(); const f = doc.getElementById('uf-fra'); if (f) f.focus(); },
    finnSteder: q => Promise.resolve().then(() => (opt.finnSteder || finnStederStandard)(q)).then(r => r || []).catch(() => []),
    onFilter: id => { S.filter = id; tegn(); }, onSort: id => { S.sortering = id; tegn(); },
    onÅpne: id => åpne(id), onÅpneLagret: id => åpne(id, true),
  };
  function synlige() { const alle = [...turer.values()], valg = tilFilter(alle); if (S.filter && !valg.some(f => f.id === S.filter)) S.filter = null; return { alle, valg, vis: sorter(medScore(S.filter ? alle.filter(t => t.filter.includes(S.filter)) : alle), S.sortering).filter(t => t.status !== STATUS.AVVIST) }; }
  function tegn(mel = null) {
    if (mel) melding_ = mel; if (S.skjerm !== 'oppdag') return; const { valg, vis } = synlige();
    oppdaterOppdag(doc, { turer: vis, filterValg: valg, filter: S.filter, sortering: S.sortering, v: visning, kjorer: kjører, harStartet, oppsett: oppsett(), melding: mel, lagrede: lagrede(), h: handlinger });
    if (feil) { const s = doc.getElementById('uf-status'); if (s) s.textContent = UF.kunneIkkeStarte; const f = doc.getElementById('uf-fra-tekst'); if (f) f.textContent = UF.kunneIkkeStarte; }
  }
  const visOppdag = () => { S.skjerm = 'oppdag'; byggOppdag(doc, rot, handlinger); tegn(); window_rull(0); };
  // Trinnhistorikk (leveranse 2): hvert dypere trinn får en historikkoppføring, så tilbake-knappen i nettleseren/telefonen går ett trinn. Uten nav (tester) er alt direkte.
  // Arkene (spisested og opplevelse): én definisjon, brukt av tidslinjen og av gjenoppretting. `S.ark` = { type, navn } slik at arket kan åpnes igjen.
  const åpneMatArk = s => { S.ark = { type: 'mat', navn: s.navn }; byggMatArk(doc, rot, s, { onLukk: () => { S.ark = null; }, onKart: () => onStedKart('lunsj', s.navn) }); };
  const åpneOpplevelseArk = o => { S.ark = { type: 'opplevelse', navn: o.navn }; byggOpplevelseArk(doc, rot, o, { onLukk: () => { S.ark = null; }, onKart: () => onStedKart('opplevelse', o.navn), berik: opt.berik || (x => import('../api/opplevelserKilder.js').then(m => m.hentBerikelse(x))) }); };
  // «Fortsett utflukten»: det som trengs for å komme tilbake til åpen tur etter en omlasting (se api/utfluktFortsett.js). null uten åpen tur med pakke (lagrede turer har ingen pakke).
  function fortsettSnap() {
    if (!S.valgt || S.valgt.fraLagret || (S.skjerm !== 'detaljer' && S.skjerm !== 'gjennom')) return null;
    const p = pakker.get(S.valgt.id); if (!p) return null;
    return { oppsett: { dato: S.dato, tid: S.tid, antall: S.antall, lunsj: S.lunsj, start: effektivStart() }, valgt: { id: S.valgt.id, fraLagret: false }, pakke: p, fane: S.fane, trinn: S.skjerm, ark: S.ark };
  }
  const lagreFortsettNå = () => { const s = fortsettSnap(); if (s && opt.fortsett) opt.fortsett.lagre(s); };
  // Ekte lenke ut av appen (nettside, kart, ring): lagre FØR navigasjonen (capture, synkront).
  rot.addEventListener('click', e => { const a = e.target && e.target.closest && e.target.closest('a[target="_blank"], a[href^="tel:"]'); if (a) lagreFortsettNå(); }, true);
  /** Kan snapshotet gjenopprettes (rene funksjoner, ingen DOM)? Brukes av landingsvalget slik at det bare velger Utflukt når det vil virke. */
  function kanGjenopprette(snap) { try { const p = snap && snap.pakke; return !!(p && p.id && Array.isArray(p.etapper) && turFra(p, visPakke(p)).id === p.id); } catch { return false; } }
  /** Gjenoppretter oppsett, åpen tur, fane, trinn og ark. Er rutetidene passert (kontroll.gyldigTil) står turen som «må sjekkes på nytt» (motorens eget ord), ikke som bekreftet. */
  function gjenopprett(snap) {
    if (!kanGjenopprette(snap)) return false;
    const o = snap.oppsett || {}; if (typeof o.dato === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.dato)) S.dato = o.dato; if (Number.isFinite(o.tid)) S.tid = o.tid; if ([1, 2, 3].includes(o.antall)) S.antall = o.antall; if (typeof o.lunsj === 'boolean') S.lunsj = o.lunsj;
    if (o.start && Number.isFinite(o.start.lat) && Number.isFinite(o.start.lon)) S.start = { navn: o.start.navn ?? null, lat: o.start.lat, lon: o.start.lon, ...(o.start.id ? { id: o.start.id } : {}) };
    let p = snap.pakke; const gyldigTil = p.kontroll && Date.parse(p.kontroll.gyldigTil);
    if (Number.isFinite(gyldigTil) && nå() >= gyldigTil && p.status) p = { ...p, status: { ...p.status, kode: 'KREVER NY KONTROLL', intern: 'not_checked' } };
    const tur = turFra(p, visPakke(p)); turer.set(tur.id, tur); pakker.set(tur.id, p);
    S.valgt = { id: tur.id, fraLagret: false }; S.fane = snap.fane === 'kart' ? 'kart' : 'tidslinje';
    gåTilTrinn(snap.trinn === 'gjennom' ? 'gjennom' : 'detaljer');
    if (snap.trinn !== 'gjennom' && snap.ark) { const e = tur.tidslinje.find(x => snap.ark.type === 'mat' ? (x.sted && x.sted.navn === snap.ark.navn) : (x.opplevelse && x.opplevelse.navn === snap.ark.navn)); if (e) { if (snap.ark.type === 'mat') åpneMatArk(e.sted); else åpneOpplevelseArk(e.opplevelse); } }
    return true;
  }
  const trinnInn = t => { if (opt.pushTrinn && opt.pushTrinn(t)) S.stack++; };
  const tilbakeEtt = direkte => { if (S.stack > 0 && opt.backTrinn && opt.backTrinn() !== false) S.stack--; else direkte(); };
  // Brikken «Tilbake til utflukten» legger en ny oppføring for Utflukt; bygg trinnene opp igjen så tilbake går ett trinn også da.
  function gjenopprettHistorikk() { S.stack = 0; if (S.skjerm === 'detaljer' || S.skjerm === 'gjennom') trinnInn('detaljer'); if (S.skjerm === 'gjennom') trinnInn('gjennom'); }
  function gåTilTrinn(t) {
    const tur = S.valgt ? (S.valgt.fraLagret ? lagrede().find(x => x.id === S.valgt.id) : turer.get(S.valgt.id)) : null;
    if (t === 'detaljer' && tur) { S.stack = 1; S.skjerm = 'detaljer'; detaljer(tur); } else if (t === 'gjennom' && tur) { S.stack = 2; gjennom(tur, true); } else { S.stack = 0; visOppdag(); }
  }
  function åpne(id, fraLagret = false) {
    const tur = fraLagret ? lagrede().find(t => t.id === id) : turer.get(id); if (!tur) return; S.valgt = { id, fraLagret }; S.skjerm = 'detaljer'; S.fane = 'tidslinje'; detaljer(tur); trinnInn('detaljer'); window_rull(0);
  }
  const erLagret = id => lagrede().some(t => t.id === id);
  // «Vis på kartet» på en opplevelse eller lunsj (raden eller arket): Kart-fanen med akkurat det stedet i fokus. Turen er den som er åpen.
  const onStedKart = (nøkkel, navn) => { const v = S.valgt, tur = v && (v.fraLagret ? lagrede().find(t => t.id === v.id) : turer.get(v.id)); if (!tur) return; S.fane = 'kart'; S.kartFokus = null; S.kartSted = { nøkkel, navn }; detaljer(tur); window_rull(0); };
  function detaljer(tur) {
    const fraLagret = S.valgt && S.valgt.fraLagret; byggDetaljer(doc, rot, tur, { lagret: erLagret(tur.id), fane: S.fane, kartstil: kartstilFor(tur, lesKartstil()) }, {
      onKartstil: stil => { settKartstil(stil); detaljer(tur); },
      onTilbake: () => tilbakeEtt(() => visOppdag()),
      onLagre: () => { const l = lagrede(), var_ = erLagret(tur.id); lagring.skriv(var_ ? l.filter(t => t.id !== tur.id) : [...l, { ...tur, kanStartes: false, lagretDato: S.dato }]); if (!var_) lagreScore(scoreLager, tur.stedNøkler); detaljer(tur); },
      onSjekk: () => gjennom(tur),
      onMat: s => åpneMatArk(s),
      onRute: id => { if (opt.start) opt.start(tur, pakker.get(tur.id) || null, id, S.søktStart, S.dato); },
      onOpplevelse: o => åpneOpplevelseArk(o),
      onFane: (f, o = {}) => { S.fane = f; S.kartFokus = null; S.kartSted = null; detaljer(tur); if (o.rull) window_rull(0); },
      // «Vis på kartet» på et gange-ledd: bytt til Kart-fanen og fokuser akkurat den målte ruta.
      onGangKart: i => { S.fane = 'kart'; S.kartFokus = i; detaljer(tur); window_rull(0); },
      onStedKart: (nøkkel, navn) => onStedKart(nøkkel, navn),
    });
    // Elementet finnes bare på turdetaljene: et sent svar andre steder er et no-op.
    vær(tur).then(v => { oppdaterDetaljVær(doc, v); }); if (S.fane === 'kart') kart(tur); void fraLagret;
  }
  const kart = (tur, id = 'uf-kart') => { const el = doc.getElementById(id); if (el && opt.lagKart) opt.lagKart(el, tur, pakker.get(tur.id) || null, { fokus: S.kartFokus ?? null, sted: S.kartSted ?? null, stil: kartstilFor(tur, lesKartstil()) }); };
  function gjennom(tur, fraHistorikk = false) {
    if (!fraHistorikk) trinnInn('gjennom'); S.skjerm = 'gjennom'; const vp = (visning && visning.pakker.find(p => p.id === tur.id)) || (pakker.get(tur.id) ? visPakke(pakker.get(tur.id)) : null), eff = S.valgt && S.valgt.fraLagret ? { ...tur, kanStartes: false } : tur;
    byggGjennom(doc, rot, eff, vp, { onTilbake: () => tilbakeEtt(() => { S.skjerm = 'detaljer'; detaljer(tur); }), onStart: () => { if (opt.start) opt.start(tur, pakker.get(tur.id) || null, 'E1', S.søktStart, S.dato); } });
    kart(tur, 'uf-kart-gf');
    vær(tur).then(v => { if (S.skjerm === 'gjennom') oppdaterVær(doc, v); });
  }
  // Været for turen: første opplevelses sted og turens starttid (samme kall for værkortet over tidslinja og for Gjennomførbarhet). Ett kall pr. tur; null = ikke tilgjengelig.
  const værCache = new Map();
  function vær(tur) {
    if (!værCache.has(tur.id)) { const p = pakker.get(tur.id), kord = p && p.opplevelser[0] && p.opplevelser[0].koordinat, tid = p && p.etapper[0] && p.etapper[0].start;
      værCache.set(tur.id, !opt.hentVær || !kord || !tid ? Promise.resolve(null) : Promise.resolve().then(() => opt.hentVær(kord.lat, kord.lon, tid)).then(v => v || null).catch(() => null)); }
    return værCache.get(tur.id);
  }
  const window_rull = y => { try { doc.defaultView && doc.defaultView.scrollTo && doc.defaultView.scrollTo(0, y); } catch { /* jsdom */ } };

  async function start() {
    if (kjører) return; const s = effektivStart(); if (!s) { tegn(); return; }
    S.søkt = nøkkel(); S.søktStart = effektivStart(); S.stedÅpen = false;
    const mitt = ++kjøring; ac = new AbortController(); kjører = true; harStartet = true; feil = false; modell = null; visning = null; forrigeVisning = null; turer.clear(); pakker.clear(); S.filter = null;
    let iter = null;
    try {
      const ekstra = opt.scenarioVerdier || {}, sc = lagScenario({ start: { navn: s.navn || null, lat: s.lat, lon: s.lon }, ...oppdaterSøkRammer(S.dato, S.tid, nå()), antallOpplevelser: S.antall, måltid: S.lunsj ? 'lunsj' : 'ingen', ...ekstra, utvalg: { variasjonVindu: VARIASJONSVINDU, ...(ekstra.utvalg || {}) } }), kjørt = new Date(nå()).toISOString();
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
  return { trinn: gåTilTrinn, gjenopprettHistorikk, gjenopprett, kanGjenopprette, lagreFortsett: lagreFortsettNå, start, avbryt, finnSteder: handlinger.finnSteder, oppdaterOppsett: () => { if (S.skjerm === 'oppdag') tegn(); }, tilstand: () => ({ kjører, harStartet, visning, modell, feil, skjerm: S.skjerm, valgt: S.valgt, filter: S.filter, sortering: S.sortering, turer: [...turer.values()] }), åpne, gjennom: id => { const t = turer.get(id); if (t) { S.valgt = { id, fraLagret: false }; gjennom(t); } } };
}

/** Monterer skjermen i #v-pakker (én gang ved oppstart). Startpunktet er nærmeste stasjon (samme som Utforsk) — aldri en gjetning. */
export function monterPakker(over = {}) {
  if (typeof document === 'undefined') return null;
  const rot = document.getElementById('v-pakker'); if (!rot || (rot._pakker && !over.tving)) return null;
  const hentStart = () => { const s = besteStoppNå(); return s && Number.isFinite(s.lat) && Number.isFinite(s.lon) ? { navn: s.name || null, lat: s.lat, lon: s.lon, ...(s.id ? { id: s.id } : {}) } : null; };
  const skjerm = lagPakkeSkjerm(document, rot, { hentStart, tilbake: () => goBack('v-prefs'), lagKart: lagKartDefault, hentVær: hentVærDefault, start: startDefault, fortsett: { lagre: s => lagreFortsett(s) }, pushTrinn: t => pushTrinn('v-pakker', t), backTrinn: () => { const st = history.state; if (!(st && st.v === 'v-pakker' && st.t)) return false; goBack('v-pakker'); return true; }, ...over });
  // «Tilbake til utflukten»: etter «Vis i reiser» står en liten brikke på de andre skjermene. Utflukt-tilstanden (oppsett, resultater, filter, åpent trinn) ligger i skjermen og er urørt.
  const chip = document.getElementById('uf-tilbake-brikke') || document.createElement('button'); chip.type = 'button'; chip.id = 'uf-tilbake-brikke'; chip.className = 'uf-tilbake-brikke'; chip.hidden = true; document.body.append(chip);
  chip.onclick = () => { chip.hidden = true; show('v-pakker'); const t = skjerm.tilstand(); if (t.skjerm === 'oppdag') skjerm.oppdaterOppsett(); else skjerm.gjenopprettHistorikk(); };
  window._oppdaterUtfluktChip = () => { const k = window._utfluktKontekst; chip.hidden = !k || state.view === 'pakker'; if (k) chip.textContent = '← Tilbake til utflukten' + (k.navn ? ': ' + k.navn : ''); if (state.view === 'pakker') window._utfluktKontekst = null; };
  rot._pakker = skjerm; window._startPakker = () => skjerm.oppdaterOppsett(); window._pakkerSkjerm = skjerm; window._pakkerTrinn = t => skjerm.trinn(t); window._pakkerGjenopprett = snap => skjerm.gjenopprett(snap); window._pakkerKanGjenopprette = snap => skjerm.kanGjenopprette(snap); void show;
  // Siden skjules (appen i bakgrunnen, Safari-visning) mens en tur er åpen i Utflukt: lagre hvor brukeren var, for en eventuell omlasting.
  const skjult = () => { if (state.view === 'pakker') skjerm.lagreFortsett(); };
  try { document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') skjult(); }); window.addEventListener('pagehide', skjult); } catch { /* */ }
  return skjerm;
}

/* Appens egne komponenter lastes først når de trengs (kart og vær), så modulen kan testes uten Leaflet. */
async function lagKartDefault(el, tur, p, valg) { const { tegnTurKart } = await import('./utflukt/kart.js'); tegnTurKart(el, tur, p, valg); }
async function hentVærDefault(lat, lon, iso) {
  try { const w = await import('../api/weather.js'), d = await w.fetchWeather(lat, lon), e = w.forecastAt(d && d.forecast, iso); return e ? { ikon: e.icon || '', temp: e.temp, precip: e.precip, råd: w.weatherAdvice(e.temp, e.precip, e.wind, { feels: e.feels, precipProb: e.precipProb }) } : null; } catch { return null; }
}
/** «Vis i reiser»: åpner AVGANGEN pakken er bygget på (ikke bare tavla). Samme dør som lagrede avganger og planlagte ledd: tavla henter ruten fra to minutter før du går (riktig dato; ikke fra avgangen, ellers er toget uoppnåelig etter gangen)
 *  og åpner raden med samme linje innenfor 3 min av tidspunktet (`_åpneBestiltFav` i board.js). Uten treff står tavla med en tekst som sier det, inkl. dato. */
export async function startDefault(tur, p, etappeId = 'E1', start = null, dato = null) {
  const r = tilRute(p, etappeId, start); if (!r) return;
  const { searchDir } = await import('./explore.js'), dir = searchDir(r.fra, r.til); if (!dir) return;
  window._utfluktKontekst = { id: tur.id, navn: tur.navn, etappeId };
  window._åpneFavAvgang = { fav: { line: r.linje, departureHHMM: r.hhmm, ...(dato ? { dato } : {}), from: r.fra.label, to: r.til.label }, målMs: r.ms, utløper: Date.now() + 60_000 };
  if (window._useRouteDir) window._useRouteDir({ ...dir, atMs: r.startMs - 2 * 60_000 }, null, { chosen: true });   // søk fra når du GÅR (ikke fra avgangen): gangen til holdeplassen skal rekkes
}
