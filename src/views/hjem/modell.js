/**
 * HJEM (v1.218.474): oversiktsflate med fire rader. REN modell: fra data (favoritter, vaner, reiseplan, valgt modus) til fire rader — ingen DOM, ingen state, ingen lagring.
 *   linje 1  chips: Alle · T-bane · Buss · Trikk · Tog · Båt
 *   linje 2  «Mest brukt»: de strekningene du bruker mest (samme definisjon som Rute/Auto: `routeShortcuts`)
 *   linje 3  «Dine reiser»: lagrede reiser med flere etapper (eksisterende reiseplan, `api/plan.js` `reiser`)
 *   linje 4  «Nylige»: sist brukte strekninger
 * MODUS-FILTER ER ÆRLIG: strekninger i vanehistorikken har ikke alltid kjent transportmiddel (eldre turer mangler det). Med en modus-chip på vises bare det som HAR kjent modus og som passer; resten vises
 * under «Alle» og telles i `skjultUkjent`, så skjermen kan si det (ukjent ≠ feil, «si hva du ikke vet»).
 */
import { routeShortcuts, histToDir } from '../../ui/favs.js';
import { reiser, etappeKjede, planBytter, reiseGjentak, reiseType } from '../../api/plan.js';
import { strekningsnøkkel } from '../../strekningsnøkkel.js';
import { mestScore } from '../../mestBrukt.js';

export const MODUS_CHIPS = Object.freeze([['alle', 'Alle'], ['metro', 'T-bane'], ['bus', 'Buss'], ['tram', 'Trikk'], ['rail', 'Tog'], ['water', 'Båt']]);
const MODI = new Set(MODUS_CHIPS.map(c => c[0]).filter(m => m !== 'alle'));
const norm = s => String(s || '').trim().toLowerCase();
const par = strekningsnøkkel;
export const MAKS_MEST = 6, MAKS_NYLIGE = 8;

/** Modi for en reises etapper, i rekkefølge, uten duplikater og uten ukjente. Ren. */
export function reiseModus(legs) { return [...new Set((legs || []).map(l => l && l.mode).filter(m => MODI.has(m)))]; }

/** Kjente transportmidler for en oppføring: `modi` (liste, lært fra startede reiser) eller det eldre enkeltfeltet `modus`. Ren. */
const modiAv = e => (e && Array.isArray(e.modi) ? e.modi : e && e.modus ? [e.modus] : []).filter(m => MODI.has(m));
/** Kjente transportmidler for en strekning fra favoritter/vaner (første oppføring som har noen), ellers []. */
function modiFor(fra, til, favs, hist) {
  const k = par(fra, til);
  const f = (favs || []).find(x => x && x.from && x.to && par(x.from, x.to) === k && modiAv(x).length);
  if (f) return modiAv(f);
  const h = (hist || []).find(e => e && e.fromName && e.toName && par(e.fromName, e.toName) === k && modiAv(e).length);
  return h ? modiAv(h) : [];
}

/**
 * @param {object} o { favs, hist, tripCount, plan, modus='alle', nå }
 * @returns {{ chips, mestBrukt, reiser, nylige, skjultUkjent }}
 */
export function hjemModell({ favs = [], hist = [], tripCount = () => 0, plan = [], modus = 'alle', nå = Date.now(), skjult = new Set(), nær = null, valg = [] } = {}) {
  const skjultSett = skjult instanceof Set ? skjult : new Set(skjult || []);   // strekninger brukeren har valgt bort (api/hjemSkjult.js); gjelder «Mest brukt» og «Nylige»
  // Lagrede lister kan inneholde skadde oppføringer (null, mangler dato): de hoppes over, de får aldri velte hele skjermen.
  favs = (Array.isArray(favs) ? favs : []).filter(f => f && typeof f === 'object'); hist = (Array.isArray(hist) ? hist : []).filter(e => e && typeof e === 'object');
  plan = (Array.isArray(plan) ? plan : []).filter(l => l && typeof l === 'object' && Number.isFinite(Date.parse(l.depIso)));
  const aktiv = MODI.has(modus) ? modus : 'alle';
  const chips = MODUS_CHIPS.map(([id, tekst]) => ({ id, tekst, aktiv: id === aktiv }));
  const ukjent = new Set();   // strekninger uten kjent modus som en modus-chip skjuler (telt én gang, selv om de står i flere rader)
  const passer = (modi, fra, til) => { if (aktiv === 'alle') return true; if (!modi || !modi.length) { ukjent.add(par(fra, til)); return false; } return modi.includes(aktiv); };

  // Linje 2: spør bredt (modus-filteret kan fjerne mange), ta de første etter filter.
  const mest = routeShortcuts(favs, hist, tripCount, 50).map(t => ({ nøkkel: t.key, fra: t.from, til: t.to, lagret: !!t.saved, favId: t.favId || null, dir: t.dir, modi: modiFor(t.from, t.to, favs, hist) }));
  // NYLIG VEKTET + SITUASJON (v1.218.511): samme kandidatsett som før, men rangert på `mestScore` (nedtoning, passer nå, starter nær deg). Stabil sortering: likt poeng beholder routeShortcuts-rekkefølgen.
  // ÅPNEDE RUTER TELLER OGSÅ (v1.218.535, bestilt): strekninger som bare er åpnet (ikke reist, ikke lagret) blir kandidater; alle får en lav vekt (`VALG_VEKT`) fra loggen.
  const valgListe = (Array.isArray(valg) ? valg : []).filter(e => e && e.fromName && e.toName);
  const kjent = new Set(mest.map(r => par(r.fra, r.til)));
  valgListe.forEach(e => { const k = par(e.fromName, e.toName); if (kjent.has(k)) return; kjent.add(k); mest.push({ nøkkel: 'valg:' + k, fra: e.fromName, til: e.toName, lagret: false, favId: null, dir: histToDir(e), modi: modiFor(e.fromName, e.toName, favs, hist) }); });
  mest.forEach((r, i) => { const m = mestScore({ kand: r, hist, favs, valg: valgListe, nå, nær }); r.score = m.score; r.grunn = m.grunn; r._i = i; });
  mest.sort((a, b) => b.score - a.score || a._i - b._i);
  const mestBrukt = mest.filter(r => !skjultSett.has(par(r.fra, r.til))).filter(r => passer(r.modi, r.fra, r.til)).slice(0, MAKS_MEST);

  // Linje 3: reiseplanens grupper (flere etapper), nyeste avgang først er ikke nødvendig — i tidsrekkefølge som plan-visningen.
  const reiserUt = reiser(plan).filter(r => r.legs.length >= 1).map(r => {
    // KJEDEN, ikke bare etappens første linje (v1.218.485): én lagret etappe kan selv ha et bytte (T3 › buss 79). Én definisjon: `etappeKjede`/`planBytter` (api/plan.js), som reiseplanen og planlinja bruker.
    const f = r.legs[0], s = r.legs[r.legs.length - 1], kjede = r.legs.flatMap(etappeKjede), modi = reiseModus(kjede), by = planBytter(r.legs);
    return { id: r.id, type: reiseType(r.legs), gjentak: reiseGjentak(r.legs), fra: (f.from && f.from.name) || null, til: (s.to && s.to.name) || null, antallEtapper: r.legs.length, bytter: by.antall, byttesteder: by.steder, modi, avgangMs: Date.parse(f.depIso), ankomstMs: s.arrIso ? Date.parse(s.arrIso) : null, linjer: kjede.map(l => ({ kode: l.line || null, modus: l.mode || null, farge: l.lineColour || null })) };
  }).filter(r => !skjultSett.has('reise:' + r.id)).filter(r => aktiv === 'alle' || r.modi.includes(aktiv));

  // Linje 4: nylig brukt = sist brukt først (én rad pr. strekning), samme modus-regel.
  // Reist (bekreftet, `smartHist`) og åpnet (valgt i Auto-rute, `api/ruteValg.js`) i én liste: én rad pr. strekning, nyeste først. `kilde` sier hva vi vet: «reist» eller bare «åpnet».
  const sett = new Set(), nyl = [];
  const kandidater = [
    ...[...(hist || [])].filter(e => e && e.fromName && e.toName && (e.count ?? 1) >= 1).map(e => ({ e, kilde: 'reist' })),
    ...(Array.isArray(valg) ? valg : []).filter(e => e && e.fromName && e.toName).map(e => ({ e, kilde: 'åpnet' })),
  ].sort((a, b) => (b.e.lastUsed || 0) - (a.e.lastUsed || 0));
  kandidater.forEach(({ e, kilde }) => {
    const k = par(e.fromName, e.toName); if (sett.has(k)) return; sett.add(k);
    nyl.push({ nøkkel: k, fra: e.fromName, til: e.toName, sistMs: e.lastUsed || 0, modi: (() => { const m = modiAv(e); return m.length ? m : [...new Set((hist || []).filter(h => h && par(h.fromName, h.toName) === k).flatMap(modiAv))]; })(), dir: null, hist: e, kilde });
  });
  const nylige = nyl.filter(r => !skjultSett.has(par(r.fra, r.til))).filter(r => passer(r.modi, r.fra, r.til)).slice(0, MAKS_NYLIGE);

  return { chips, mestBrukt, reiser: reiserUt, nylige, skjultUkjent: ukjent.size, nå };
}
