/**
 * REISE: DEN FELLES VISNINGSMODELLEN (ren). Fra fakta (`inn`, bygget av inngang.js) og den avgjorte situasjonen (`m`, fra situasjon.js) lages det ÉN modell som DOM-laget tegner:
 * situasjonshode, NESTE HANDLING (alltid det tydeligste), kart, reiseforløp og alternativer, med rekkefølge og visuell vekt etter situasjonen.
 * Dette laget dømmer ingenting selv: «rekker du den» kommer fra situasjon.rekker (appens canCatch), fase fra reisefase.js, tider/stopp fra reisen. Mangler grunnlaget, står det «vet ikke», aldri en antakelse.
 *
 * Inndata (`inn`, alle felt valgfrie):
 *   nå, posisjon {kind,label,usable,grå,acc}, sanntid ('fersk'|'gammel'|…)
 *   discover { status:'laster'|'ok'|'tom'|'feil'|'ingen-posisjon', stopp:[{navn,lat,lon,gangMin,gangKilde,rader:[Rad]}], mot:[Rad], hjem:[Rad] }
 *     Rad { id, linje:{code,bg,fg,mode}, mot (frontText), nesteMs, flereMs:[ms], gangMin, avgangFra (stoppnavn) }
 *   valgt { rad:Rad, fraNavn, tilNavn, avgangMs, ankomstMs, gangMin, gangKilde, quay, stopp:[{navn,ms}], alternativer:[Rad] }
 *   jny { dest, from, arrival:{time,clk}, legs:[{lineCode,lineBg,lineFg,mode,frontText,fromStation,toStation,depTime,arrTime,quay,gåEtter,blisittende,stops}], _toLat,_toLon }
 *   fase { fase, i, next, minIgjen }, fremdrift { next, left, at } (fra journeyStrip._journeyProgress for aktiv etappe), her {lat,lon}
 */
import { rekker, SITUASJON as S } from './situasjon.js';
import { fmtMins, varighetTekst, gåOmTekstLinje } from '../../ui/fmt.js';
import { velgAnbefalt, KOMBI_MIN_GEVINST_MIN } from '../../anbefaling.js';
import { oppdatertTekst } from '../../oppdatert.js';
import { marginTekst } from '../../anbefaling.js';
import { radAnkomst } from '../../ui/stoppVelger.js';
import { stoppIgjenTekst, nesteStoppTekst } from '../../ui/stoppOrd.js';

const NAVN = { DISCOVER: 'Finn en reise', SELECTED: 'Reise valgt', APPROACHING: 'På vei til avgangen', ONBOARD: 'Om bord', TRANSFER: 'Bytte', ARRIVING: 'Nærmer seg målet', COMPLETED: 'Reisen er ferdig', UNKNOWN: 'Reisen' };
export const REKKEFØLGE = Object.freeze({
  DISCOVER: ['hode', 'kart', 'neste', 'alternativer', 'forløp'], SELECTED: ['hode', 'kart', 'neste', 'forløp', 'alternativer'], APPROACHING: ['hode', 'kart', 'neste', 'forløp', 'alternativer'],
  ONBOARD: ['hode', 'kart', 'neste', 'forløp', 'alternativer'], TRANSFER: ['hode', 'kart', 'neste', 'forløp', 'alternativer'], ARRIVING: ['hode', 'kart', 'neste', 'forløp', 'alternativer'],
  COMPLETED: ['hode', 'kart', 'neste', 'alternativer', 'forløp'], UNKNOWN: ['hode', 'kart', 'neste', 'forløp', 'alternativer'],
});
/** Visuell vekt (stor/middels/liten) for kart og forløp pr. situasjon; neste handling er alltid «hoved». */
/** Situasjonene der kartet KAN skjules (knapp), men det er synlig som standard: arket med neste handling ligger over kartet (designet). */
export const KART_KAN_SKJULES = new Set([S.DISCOVER, S.SELECTED, S.COMPLETED]);
export const VEKT = Object.freeze({
  DISCOVER: { kart: 'middels', forløp: 'liten', alternativer: 'stor' }, SELECTED: { kart: 'middels', forløp: 'stor', alternativer: 'liten' }, APPROACHING: { kart: 'stor', forløp: 'middels', alternativer: 'liten' },
  ONBOARD: { kart: 'middels', forløp: 'stor', alternativer: 'liten' }, TRANSFER: { kart: 'stor', forløp: 'middels', alternativer: 'middels' }, ARRIVING: { kart: 'stor', forløp: 'middels', alternativer: 'liten' },
  COMPLETED: { kart: 'liten', forløp: 'liten', alternativer: 'stor' }, UNKNOWN: { kart: 'middels', forløp: 'middels', alternativer: 'liten' },
});

/** Transportmidlene i sammenligningen: rekkefølge og navn (modusen settes av adapteren med auto.filterModus — én definisjon). */
export const MODI = Object.freeze([['metro', 'T-bane'], ['tram', 'Trikk'], ['bus', 'Buss'], ['rail', 'Tog'], ['water', 'Båt']]);
const MODUSNAVN = Object.fromEntries(MODI);
const modusAv = r => (r && r.linje && r.linje.modus) || 'bus';

const pad = n => String(n).padStart(2, '0');
export const kl = v => { if (v == null) return null; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const minTil = (ms, nå) => (Number.isFinite(ms) && Number.isFinite(nå) ? Math.floor((ms - nå) / 60000) : null);
export const omMin = (m) => (m == null ? null : m <= 0 ? 'nå' : 'om ' + fmtMins(m));
const linjeTekst = l => (l ? [l.mode === 'bus' ? 'Buss' : l.mode === 'tram' ? 'Trikk' : l.mode === 'metro' ? 'T-bane' : l.mode === 'rail' ? 'Tog' : l.mode === 'water' ? 'Båt' : null, l.code].filter(Boolean).join(' ') : '');
const klTid = t => (t && (t.clk || kl(t.time))) || null;

/** Posisjonen som FØLGEN for brukeren, ikke som sensormåling (AGENTS.md: «si hva usikkerheten betyr for valget»). */
export function posisjonTekst(p) {
  if (!p) return { tekst: 'Posisjon ukjent', grå: true, kind: 'ukjent' };
  if (p.grå) return { tekst: p.kind === 'avslatt' ? 'Posisjon er avslått – vi vet ikke om du rekker' : 'Posisjonen er gammel – vi vet ikke om du rekker', grå: true, kind: p.kind };
  if (!p.usable) return { tekst: p.kind === 'leter' ? 'Leter etter posisjonen din' : 'Posisjon ikke tilgjengelig', grå: p.kind !== 'leter', kind: p.kind };
  if (p.kind === 'unoyaktig' || p.kind === 'framskrevet' || (Number.isFinite(p.acc) && p.acc > 100)) return { tekst: 'Posisjonen er ca.' + (Number.isFinite(p.acc) ? ' ±' + p.acc + ' m' : ' unøyaktig'), grå: false, kind: p.kind };
  return { tekst: 'Du er her', grå: false, kind: p.kind };
}

/** «ca. 4 min å gå til X», eller «du er ved X» når gangtiden er under ett minutt. null uten gangtid. */
export const gangTekst = (min, navn) => (min == null ? null : min <= 0 ? `du er ved ${navn}` : `ca. ${fmtMins(min)} å gå til ${navn}`);
/** Fakta-raden i neste handling: SPOR · GÅR hh:mm · GÅ OM n min / GÅ NÅ. Bare det vi vet: uten spor utelates sporet, uten rekker-grunnlag utelates «gå om». */
const faktaRad = ({ spor, avgangMs, gåOm }) => [spor ? { etikett: 'spor', verdi: String(spor) } : null, Number.isFinite(avgangMs) ? { etikett: 'går', verdi: kl(avgangMs) } : null, gåOm ? { etikett: 'gå', verdi: gåOm.replace(/^gå /, '') } : null].filter(Boolean);
const rekkerTekst = (r, gangMin, avgangMs, nå, p) => {
  if (r === 'rekker') { const slack = minTil(avgangMs, nå) - gangMin; return { tekst: slack <= 1 ? 'Du rekker den – gå nå' : 'Du rekker den', tone: slack <= 1 ? 'varsel' : 'ok' }; }
  if (r === 'rekker-ikke') return { tekst: 'Du rekker ikke denne – neste står under', tone: 'varsel' };
  return { tekst: p && p.grå ? 'Vi vet ikke hvor du er – sjekk gangtiden selv' : 'Vi vet ikke om du rekker den', tone: 'ukjent' };
};

/** «gå nå» / «gå om 8 min»: bare når du rekker den (god posisjon og kjent gangtid); ellers null. Over en time fram: klokkeslett. */
const gåOmTekst = (min, rek, nå) => (rek !== 'rekker' || !Number.isFinite(min) ? null : gåOmTekstLinje(min, nå));
/** «24 min» fra avgang til ankomst; null uten begge tider (si ikke mer enn vi vet). */
export const reisetidTekst = (fraMs, tilMs) => { const m = Number.isFinite(fraMs) && Number.isFinite(tilMs) ? Math.round((tilMs - fraMs) / 60000) : null; return m != null && m > 0 ? fmtMins(m) : null; };
const radTekst = (r, nå) => ({ id: r.id, linje: r.linje, ms: r.nesteMs, gåOmMin: r.rekker === 'rekker' && Number.isFinite(r.gåOm) ? r.gåOm : null, til: (r.framme && r.framme.navn) || null, frammeMs: r.framme && Number.isFinite(r.framme.ms) ? r.framme.ms : null, mot: r.mot, tid: kl(r.nesteMs), om: omMin(minTil(r.nesteMs, nå)), min: minTil(r.nesteMs, nå), neste: (r.flereMs || []).filter(x => x > r.nesteMs).slice(0, 2).map(kl), gangMin: r.gangMin ?? null, fra: r.avgangFra || null, rekker: r.rekker || 'vet-ikke',
  spor: r.spor || null, gåOm: gåOmTekst(r.gåOm, r.rekker, nå), framme: r.framme && Number.isFinite(r.framme.ms) ? `framme ${kl(r.framme.ms)}` : null,
  reisetid: reisetidTekst(r.nesteMs, r.framme && r.framme.ms), gangM: Number.isFinite(r.gangM) ? Math.round(r.gangM) : null, direkte: true, anbefalt: !!r.anbefalt, modus: modusAv(r), merke: r.stedMerke || null });

/** Retningsknapper, kartfilter-merknad og sortering for DOM (null uten utvalg fra adapteren). */
function valgModell(u) {
  if (!u) return null;
  return { vis: !!u.vis, aktiv: u.aktiv, knapper: (u.knapper || []).map(k => ({ ...k, aktiv: k.id === u.aktiv })), merknad: u.merknad || null, hjemMangler: !!u.hjemMangler, sortering: u.sortering ? { tekst: u.sortering.tekst, desc: !!u.sortering.desc, meningsfull: !!u.sortering.meningsfull } : null };
}
/** «Hvor langt» (trinn 4): knapper bare når det er noe å velge mellom — minst to av nært/regionalt/nasjonalt har avganger. Tallene er før filteret. Ren. */
const REKKEVIDDE_ORD = { lokalt: 'nært', regionalt: 'regionalt', nasjonalt: 'nasjonalt' };
export function rekkeviddeModell(r) {
  if (!r || !r.tall) return null;
  const k = ['lokalt', 'regionalt', 'nasjonalt'].filter(x => r.tall[x] > 0 || r.valgt === x);
  if (k.length < 2) return null;
  return { valgt: r.valgt || null, knapper: [{ id: null, tekst: 'alle' }, ...k.map(x => ({ id: x, tekst: REKKEVIDDE_ORD[x], antall: r.tall[x] }))], ukjent: r.tall.ukjent || 0 };
}
/** «Dit du pleier nå»-kortene. Tittelen følger Auto-reise: «dit du pleier nå» når noe er en vane eller på vei dit, ellers «steder du har valgt før». Tomt uten vaner (ingen tom boks). */
function pleierModell(kort, gangMin, p, nå) {
  if (!Array.isArray(kort) || !kort.length) return null;
  return { tittel: kort.some(k => k.vane || k.retning === 'mot') ? 'Dit du pleier nå' : 'Steder du har valgt før', kort: kort.map(k => { const rek = rekker({ avgangMs: k.nesteMs, gangMin, posisjon: p, nå });
    return { id: k.radId || null, navn: k.navn, framme: `framme ${kl(k.framme)}`, reisetid: k.reisetid || null, grunn: k.grunn, linje: k.linje, mot: k.mot, spor: k.spor || null, gåOm: gåOmTekst(Number.isFinite(k.gåOm) ? k.gåOm : null, rek, nå), flere: k.flere > 0 ? `+${k.flere} ${k.flere === 1 ? 'annen vei' : 'andre veier'}` : null }; }) };
}
/** Høyst så mange kort i karusellen (første anslag). */
export const KARUSELL_MAKS = 5;
/** Neste-kortet for én avgang: tittel, fakta-rad (SPOR · GÅR · GÅ OM), gangtid og «du rekker den»/«vet ikke», «Velg denne». Brukes for beste avgang og for hvert kort i karusellen. */
/**
 * ÉN DEFINISJON AV «ANBEFALT» (trinn 3b, v1.218.460): samme `velgAnbefalt` som Auto-kort, med kriteriet brukeren har valgt (`inn.optimaliser`). Ankomst = bare til et av dine vanlige mål
 * (`radAnkomst`, som Auto); ukjent ankomst rangerer aldri. Foretrukket modus begrenser kandidatene (finnes ingen å rekke i den, faller vi tilbake til alle). Uten god posisjon er
 * gåOm ukjent, og «mest margin» betyr da ingenting: første avgang. Ren.
 */
/** Er bytte-reisen framme minst KOMBI_MIN_GEVINST_MIN min før beste direkte? (ms, ms) Ren. */
export const byttSlårDirekte = (direkteAnkMs, byttAnkMs) => byttAnkMs <= direkteAnkMs - KOMBI_MIN_GEVINST_MIN * 60000;
export function anbefaltRad(sortert, { god, pref, kriterium, vanlige, nå, bytter = [] }) {
  const kand = r => ({ ms: r.nesteMs, gåOm: Number.isFinite(r.gangMin) ? Math.floor((r.nesteMs - r.gangMin * 60000 - nå) / 60000) : NaN, rekker: god ? r.rekker === 'rekker' : true, innstilt: !!r.innstilt,
    ank: radAnkomst(r.call, { name: r.avgangFra }, vanlige, nå) || undefined, r });
  const krit = !god && kriterium === 'mest-margin' ? 'første-du-rekker' : kriterium;
  const pool = pref ? sortert.filter(r => modusAv(r) === pref) : [];
  const a = (pool.length ? velgAnbefalt(pool.map(kand), krit) : null) || velgAnbefalt(sortert.map(kand), krit);
  const direkte = { rad: a ? a.rad.r : null, prefRad: !!(pref && a && modusAv(a.rad.r) === pref), bytte: null };
  // REISE MED BYTTE I «ANBEFALT» (v1.218.489): samme kriterium, samme velgAnbefalt. Foretrukket modus du rekker slår alltid. Ellers vinner en bytte-reise bare når den er framme minst
  // KOMBI_MIN_GEVINST_MIN min før beste direkte (som radene i lista) — eller når ingen direkte avgang finnes; andre kriterier enn «tidligst framme» flytter den ikke foran en direkte du rekker.
  if (direkte.prefRad) return direkte;
  const kb = (bytter || []).filter(b => b && Number.isFinite(b.gåOm) && b.gåOm >= 0 && Number.isFinite(b.ankMs) && (!god || b.gåOm >= 0)).map(b => ({ ms: Number.isFinite(b.avgangMs) ? b.avgangMs : nå + b.gåOm * 60000, gåOm: b.gåOm, rekker: true, innstilt: false, ank: { ms: b.ankMs }, bytte: b }));
  if (!kb.length) return direkte;
  const bestB = velgAnbefalt(kb, 'tidligst-framme');
  if (!bestB) return direkte;
  if (!direkte.rad) return { ...direkte, bytte: bestB.rad.bytte };
  if (krit !== 'tidligst-framme' || !a || !a.rad.ank || !Number.isFinite(a.rad.ank.ms)) return direkte;
  return byttSlårDirekte(a.rad.ank.ms, bestB.rad.ank.ms) ? { ...direkte, bytte: bestB.rad.bytte } : direkte;
}
/** «mot nordøst» for stoppet avgangen går fra (fra adapteren; tom når den ikke hjelper: nær stoppet, i fart eller om bord). */
const retningFor = (d, navn) => { const s = (d.stopp || []).find(x => x.navn === navn); return (s && s.retning) || ''; };
function avgangsKort(r, nå, p, anbefalt = false) {
  const rt = rekkerTekst(r.rekker, r.gangMin, r.nesteMs, nå, p);
  return { ikon: 'avgang', fakta: faktaRad({ spor: r.spor, avgangMs: r.nesteMs, gåOm: gåOmTekst(r.gåOm, r.rekker, nå) }), tittel: `${linjeTekst(r.linje)} mot ${r.mot} ${omMin(minTil(r.nesteMs, nå))}`,
    under: (gangTekst(r.gangMin, r.avgangFra) ? gangTekst(r.gangMin, r.avgangFra).replace(/^./, c => c.toUpperCase()) + '. ' : '') + rt.tekst, tone: rt.tone, tid: r.nesteMs, rik: { navn: r.mot, linje: r.linje, ms: r.nesteMs, gåOmMin: r.rekker === 'rekker' && Number.isFinite(r.gåOm) ? r.gåOm : null, til: (r.framme && r.framme.navn) || null, frammeMs: r.framme && Number.isFinite(r.framme.ms) ? r.framme.ms : null, fra: r.avgangFra || null, gangMin: r.gangMin ?? null, rekker: r.rekker || 'vet-ikke', spor: r.spor || null, går: kl(r.nesteMs), om: omMin(minTil(r.nesteMs, nå)), gåOm: gåOmTekst(r.gåOm, r.rekker, nå), modus: modusAv(r) }, anbefalt, direkte: true, framme: r.framme && Number.isFinite(r.framme.ms) ? kl(r.framme.ms) : null, reisetid: reisetidTekst(r.nesteMs, r.framme && r.framme.ms), gangM: Number.isFinite(r.gangM) ? Math.round(r.gangM) : null,
    knapper: [{ id: 'velg', tekst: 'Velg denne', rad: r.id }] };
}
function discover(inn, m) {
  const d = inn.discover || { status: 'ingen-posisjon', stopp: [] }, nå = inn.nå, p = inn.posisjon;
  const gM = navn => { const s = (d.stopp || []).find(x => x.navn === navn); return s && Number.isFinite(s.gangM) ? s.gangM : null; };
  const alle = (d.stopp || []).flatMap(s => (s.rader || []).map(r => ({ ...r, avgangFra: s.navn, gangMin: s.gangMin ?? null, gangKilde: s.gangKilde ?? null, gangM: s.gangM ?? null, rekker: rekker({ avgangMs: r.nesteMs, gangMin: s.gangMin, posisjon: p, nå }) })));
  // Med utvalg (adapteren) er radene allerede filtrert og sortert (retning, kartfilter, type først); «beste» regnes likevel på tid blant dem du rekker.
  const liste = d.rader ? d.rader.filter(r => Number.isFinite(r.nesteMs)).map(r => ({ ...r, gangM: r.gangM ?? gM(r.avgangFra), rekker: rekker({ avgangMs: r.nesteMs, gangMin: r.gangMin, posisjon: p, nå }) })) : null;
  const sortert = (liste || alle).filter(r => Number.isFinite(r.nesteMs)).sort((a, b) => a.nesteMs - b.nesteMs);
  const god = !!(p && !p.grå && p.usable), pref = MODUSNAVN[d.foretrukket] ? d.foretrukket : null;
  // FORETRUKKET MODUS (brukerens eget valg, delt via t.autoSort): den første avgangen i den modusen du rekker styrer «Anbefalt». Finnes ingen, faller vi tilbake til første du rekker — og sier det.
  const { rad: beste, prefRad, bytte: besteBytte } = anbefaltRad(sortert, { god, pref, kriterium: inn.optimaliser || 'tidligst-framme', vanlige: inn.vanlige || [], nå, bytter: d.bytter || [] });
  const grunn = !beste ? null : pref ? (prefRad ? `Foretrukket: ${MODUSNAVN[pref]}` : `${MODUSNAVN[pref]} rekkes ikke herfra nå – første du rekker`) : null;
  // SAMMENLIGNING: beste avgang pr. transportmiddel (den første du rekker; uten god posisjon den tidligste).
  const perModus = MODI.map(([m, navn]) => { const g = sortert.filter(r => modusAv(r) === m); const r = g.find(x => (god ? x.rekker === 'rekker' : true)) || g[0] || null; return r && { ...radTekst(r, nå), modus: m, navn, foretrukket: pref === m, anbefalt: !!beste && r.id === beste.id }; }).filter(Boolean);
  const alleSkjult = !!(d.utvalg && d.utvalg.merknad && /^alt herfra er skjult/.test(d.utvalg.merknad));
  let neste;
  if (!sortert.length && alleSkjult) neste = { ikon: 'søk', tittel: 'Alt herfra er skjult av filteret', under: 'Slå på transportmiddel eller linjer i kartets filter for å se avgangene.', tone: 'info', knapper: [] };
  else if (d.status === 'laster') neste = { ikon: 'søk', tittel: 'Henter avganger nær deg …', under: null, tone: 'info', knapper: [] };
  else if (d.status === 'ingen-posisjon') neste = { ikon: 'pin', tittel: 'Finn din posisjon', under: 'Uten posisjon kan vi ikke si hvilke avganger du rekker. Søk etter reisemål, eller sett stedet selv.', tone: 'ukjent', knapper: [{ id: 'sted', tekst: 'Sett sted' }] };
  else if (d.status === 'feil') neste = { ikon: 'feil', tittel: 'Fikk ikke hentet avganger', under: 'Prøv igjen om litt.', tone: 'varsel', knapper: [{ id: 'oppdater', tekst: 'Prøv igjen' }] };
  else if (besteBytte && !beste) neste = byttKort(besteBytte, nå);   // ingen direkte avgang å anbefale, men en reise med bytte (v1.218.489)
  else if (!sortert.length && d.ingenHoldeplass) neste = { ikon: 'søk', tittel: 'Ingen holdeplass i nærheten', under: 'Søk etter et reisemål, eller gå nærmere en holdeplass.', tone: 'info', knapper: [] };
  else if (!sortert.length) neste = { ikon: 'søk', tittel: 'Ingen avganger like ved', under: 'Søk etter et reisemål for å se reisemuligheter.', tone: 'info', knapper: [] };
  else if (besteBytte) neste = byttKort(besteBytte, nå);   // bytte-reisen slår beste direkte (kriterium + 3 min)
  else if (beste) {
    const gåOmBeste = Number.isFinite(beste.gangMin) ? Math.floor((beste.nesteMs - beste.gangMin * 60000 - nå) / 60000) : NaN;
    const margin = marginTekst({ gåOm: gåOmBeste, buf: inn.buf || 0, målt: beste.gangKilde === 'gangrute', posGrå: !!(p && p.grå) });
    neste = { ...avgangsKort(beste, nå, p, true), grunn, margin, modus: modusAv(beste),
      // STOPPHODET (som Auto-tavle): «beste stopp herfra» + stoppnavnet stort + gangtid — det stoppet den anbefalte avgangen går fra.
      stopplinje: beste.avgangFra ? { navn: beste.avgangFra, gang: Number.isFinite(beste.gangMin) ? (beste.gangMin <= 0 ? 'du er ved stoppet' : varighetTekst(beste.gangMin) + ' å gå' + (retningFor(d, beste.avgangFra) ? ' · ' + retningFor(d, beste.avgangFra) : '')) : null, avvik: margin && margin.tone !== 'ok' ? margin : null } : null,
      stopphode: beste.avgangFra ? { etikett: Number.isFinite(beste.gangMin) && beste.gangMin <= 0 ? 'du er ved' : 'beste stopp herfra', navn: beste.avgangFra, gang: Number.isFinite(beste.gangMin) ? (beste.gangMin <= 0 ? null : varighetTekst(beste.gangMin) + ' å gå' + (retningFor(d, beste.avgangFra) ? ' · ' + retningFor(d, beste.avgangFra) : '')) : null } : null };
    // KARUSELL: beste avgang først, så de neste du rekker (uten god posisjon: de tidligste), én pr. linje og retning, høyst KARUSELL_MAKS. Kandidat 1 er alltid `neste`.
    const god = !!(p && !p.grå && p.usable), kand = sortert.filter(r => (god ? r.rekker === 'rekker' : true)).slice(0, KARUSELL_MAKS);
    if (kand.length >= 2) neste = { ...neste, kandidater: kand.map(r => avgangsKort(r, nå, p, !!beste && r.id === beste.id)) };
  }
  else neste = { ikon: 'avgang', tittel: 'Velg en avgang', under: 'Ingen avgang rekkes akkurat nå. Se alle under.', tone: 'info', knapper: [] };
  const oppg = k => (d[k] || []).slice(0, 3).map(r => radTekst({ ...r, gangMin: r.gangMin ?? null }, nå));
  // «REKKER IKKE»-FOLDEN (trinn 4): med god posisjon foldes avganger du ikke rekker bort fra lista og står under, aldri slettet. Uten god posisjon vet vi ikke: ingenting foldes.
  const basis = liste || sortert, ikkeRader = god ? basis.filter(r => r.rekker === 'rekker-ikke') : [], rekkerRader = god ? basis.filter(r => r.rekker !== 'rekker-ikke') : basis;
  const forløp = { type: 'oppgaver', rader: [{ nøkkel: 'mot', tittel: 'Mot sentrum', rader: oppg('mot') }, { nøkkel: 'hjem', tittel: 'Hjemover', rader: oppg('hjem') }].filter(g => g.rader.length), tom: 'Ingen snarveier å vise herfra.' };
  return { neste, forløp, alternativer: { bytter: byttTekster(d.bytter, nå, besteBytte && besteBytte.id), søkReiser: byttTekster(d.søkReiser, nå), søkStatus: d.søkStatus || null, søkSted: d.søkSted || null, byttStatus: d.byttStatus || null, oppdatert: oppdatertTekst(d.hentet, nå, d.påNett !== false), tittel: d.overskrift ? d.overskrift.replace(/^./, c => c.toUpperCase()) : 'Avganger nær deg', rader: (beste && rekkerRader.includes(beste) ? [beste, ...rekkerRader.filter(r => r !== beste)] : rekkerRader).slice(0, 8).map(r => { const x = radTekst({ ...r, anbefalt: !!beste && r.id === beste.id }, nå); if (beste && r.avgangFra === beste.avgangFra) x.fra = null; return x; }), ikkeRekker: ikkeRader.slice(0, 8).map(r => radTekst(r, nå)), tom: d.status === 'laster' ? 'Henter …' : !rekkerRader.length && ikkeRader.length ? 'Ingen avganger du rekker akkurat nå.' : alleSkjult ? 'Alle avganger er skjult av filteret.' : d.utvalg && d.utvalg.hjemMangler ? 'Du har ikke sagt hvor hjemover er. Legg til hjemover-stopp i Innstillinger.' : 'Ingen avganger å vise.',
      valg: valgModell(d.utvalg) ? { ...valgModell(d.utvalg), rekkevidde: rekkeviddeModell(d.rekkevidde) } : (rekkeviddeModell(d.rekkevidde) ? { vis: false, aktiv: 'alle', knapper: [], merknad: null, hjemMangler: false, sortering: null, rekkevidde: rekkeviddeModell(d.rekkevidde) } : null), pleier: pleierModell(d.pleier, d.stopp && d.stopp[0] && d.stopp[0].gangMin, p, nå) }, kart: { fokus: 'oversikt', tema: 'discover' },
    sammenlign: perModus.length >= 2 ? { rader: perModus, foretrukket: pref } : null };
}

const etappeRad = (l, i, aktivI, nå) => {
  const dep = l.depTime && new Date(l.depTime.time).getTime(), arr = l.arrTime && new Date(l.arrTime.time).getTime();
  const status = aktivI == null ? 'kommer' : i < aktivI ? 'ferdig' : i === aktivI ? 'aktiv' : 'kommer';
  return { type: 'etappe', status, linje: { code: l.lineCode, bg: l.lineBg, fg: l.lineFg, mode: l.mode }, mot: l.frontText, fra: l.fromStation, til: l.toStation, fraKl: klTid(l.depTime), tilKl: klTid(l.arrTime), spor: l.quay || null, gåEtterMin: l.gåEtter ?? null, blisittende: !!l.blisittende, forsinket: null, dep, arr };
};

function valgtDel(inn, m, medGang) {
  const v = inn.valgt, nå = inn.nå, p = inn.posisjon; if (!v) return null;
  const rek = rekker({ avgangMs: v.avgangMs, gangMin: v.gangMin, posisjon: p, nå });
  const forløp = { type: 'etapper', rader: [{ type: 'etappe', status: 'kommer', linje: v.rad && v.rad.linje, mot: v.rad && v.rad.mot, fra: v.fraNavn, til: v.tilNavn, fraKl: kl(v.avgangMs), tilKl: kl(v.ankomstMs), spor: v.quay || null, gåEtterMin: null, blisittende: false }], stopp: (v.stopp || []).map((s, i) => ({ navn: s.navn, kl: kl(s.ms), fra: i === 0, mål: i > 0 && s.navn === v.tilNavn, ofte: i > 0 && (v.ofte || []).includes(s.navn) })), ankomst: kl(v.ankomstMs) };
  return { rek, forløp, rt: rekkerTekst(rek, v.gangMin, v.avgangMs, nå, p), alt: { tittel: 'Andre avganger', rader: (v.alternativer || []).slice(0, 6).map(r => radTekst({ ...r, rekker: rekker({ avgangMs: r.nesteMs, gangMin: v.gangMin, posisjon: p, nå }) }, nå)), tom: 'Ingen andre avganger å vise.' } };
}

function selected(inn, m) {
  const v = inn.valgt, d = valgtDel(inn, m), nå = inn.nå; if (!v || !d) return discover(inn, m);
  const gang = v.gangMin != null ? `${gangTekst(v.gangMin, v.fraNavn)}${v.gangMin > 0 && v.gangKilde !== 'gangrute' ? ' (anslag)' : ''}` : `Gå til ${v.fraNavn}`;
  return { neste: { ikon: 'avgang', tittel: `${linjeTekst(v.rad && v.rad.linje)} mot ${v.rad && v.rad.mot} ${kl(v.avgangMs)}`, fakta: faktaRad({ spor: v.quay, avgangMs: v.avgangMs, gåOm: gåOmTekst(Number.isFinite(v.gangMin) ? Math.floor((v.avgangMs - v.gangMin * 60000 - nå) / 60000) : null, d.rek, nå) }), under: `${gang}${v.ankomstMs ? ' · ankommer ' + kl(v.ankomstMs) : ''}. ${d.rt.tekst}`, tone: d.rt.tone, tid: v.avgangMs, rik: { navn: (v.rad && v.rad.mot) || v.tilNavn, linje: v.rad && v.rad.linje, spor: v.quay || null, går: kl(v.avgangMs), om: omMin(minTil(v.avgangMs, nå)), gåOm: gåOmTekst(Number.isFinite(v.gangMin) ? Math.floor((v.avgangMs - v.gangMin * 60000 - nå) / 60000) : null, d.rek, nå), modus: modusAv(v.rad) }, framme: kl(v.ankomstMs), reisetid: reisetidTekst(v.avgangMs, v.ankomstMs), gangM: Number.isFinite(v.gangM) ? Math.round(v.gangM) : null, direkte: true, knapper: [{ id: 'start', tekst: 'Start reisen' }, { id: 'avvelg', tekst: 'Velg en annen' }] }, forløp: d.forløp, alternativer: d.alt, kart: { fokus: 'gå', tema: 'valgt:' + (v.rad && v.rad.id) } };
}

/** Andre avganger nær deg mens du er på vei (uten et valgt-objekt, f.eks. etter gjenoppretting): avgangslisten, minus den du har startet reisen med. */
function alternativerFraListen(inn, m, l0, avgangMs) {
  const a = discover({ ...inn, jny: null }, m).alternativer, samme = r => !!l0 && r.mot === l0.frontText && r.tid === kl(avgangMs);
  return { tittel: 'Andre avganger', rader: a.rader.filter(r => !samme(r)), tom: 'Ingen andre avganger å vise.' };
}
function approaching(inn, m) {
  const v = inn.valgt, j = inn.jny, l0 = j && j.legs && j.legs[0], nå = inn.nå, p = inn.posisjon;
  const avgang = l0 && l0.depTime ? new Date(l0.depTime.time).getTime() : v && v.avgangMs, gangMin = v ? v.gangMin : inn.gangMin ?? null;
  const rek = rekker({ avgangMs: avgang, gangMin, posisjon: p, nå }), rt = rekkerTekst(rek, gangMin, avgang, nå, p), fraNavn = (l0 && l0.fromStation) || (v && v.fraNavn);
  const forløp = { type: 'etapper', rader: ((j && j.legs) || []).map((l, i) => etappeRad(l, i, null, nå)), ankomst: j && j.arrival ? klTid(j.arrival) : null };
  const kjør = l0 ? `${linjeTekst({ mode: l0.mode, code: l0.lineCode })} mot ${l0.frontText} ${kl(avgang)}` : `Avgang ${kl(avgang)}`;
  return { neste: { ikon: 'gå', fakta: faktaRad({ spor: l0 && l0.quay, avgangMs: avgang, gåOm: gåOmTekst(Number.isFinite(gangMin) ? Math.floor((avgang - gangMin * 60000 - nå) / 60000) : null, rek, nå) }), tittel: `Gå til ${fraNavn}`, under: `${gangMin != null ? (gangMin <= 0 ? 'du er ved stoppet · ' : `ca. ${varighetTekst(gangMin)} å gå · `) : ''}${kjør} (${omMin(minTil(avgang, nå))}). ${rt.tekst}`, tone: rt.tone, tid: avgang, knapper: [{ id: 'avslutt', tekst: 'Avbryt reisen' }] }, forløp, alternativer: v ? valgtDel(inn, m).alt : alternativerFraListen(inn, m, l0, avgang), kart: { fokus: 'gå', tema: 'gå:' + (l0 && l0.journeyId || fraNavn) } };
}

const stoppTekst = stoppIgjenTekst;
function ombord(inn, m) {
  const j = inn.jny, f = inn.fase || {}, i = f.i ?? 0, l = j.legs[i], nå = inn.nå, fr = inn.fremdrift || null;
  const forløp = { type: 'etapper', rader: j.legs.map((x, k) => etappeRad(x, k, i, nå)), ankomst: j.arrival ? klTid(j.arrival) : null, fremdrift: fr && { neste: fr.next, igjen: fr.left } };
  const avArr = l.arrTime ? new Date(l.arrTime.time).getTime() : null, sist = i === j.legs.length - 1;
  const bek = m.bekreftelse === 'bekreftet' ? 'Du er om bord' : m.bekreftelse === 'usikker' ? 'Du er trolig om bord' : 'Om bord etter rutetid';
  const nesteStopp = fr && fr.next ? nesteStoppTekst(fr.next) : `Gå av på ${l.toStation}`;
  const under = [stoppTekst(fr && fr.left), sist ? `Gå av ${l.toStation} ${klTid(l.arrTime) || ''}`.trim() : `Bytt på ${l.toStation} ${klTid(l.arrTime) || ''}`.trim(), bek, m.sanntidMerke === 'sanntid' ? 'sanntid' : (m.bekreftelse === 'rutetid' ? null : 'etter rutetid')].filter(Boolean).join(' · ');
  return { neste: { ikon: 'buss', tittel: nesteStopp, under, tone: m.bekreftelse === 'bekreftet' ? 'ok' : 'info', tid: avArr, knapper: [{ id: 'avslutt', tekst: 'Avslutt reisen' }] }, forløp, alternativer: { tittel: 'Alternativer', rader: [], tom: 'Ingen alternative avganger hentet underveis.' }, kart: { fokus: 'reise', tema: 'ombord:' + (l.journeyId || i) } };
}

function transfer(inn, m) {
  const j = inn.jny, f = inn.fase || {}, i = f.i ?? 0, l = j.legs[i], nx = j.legs[f.next ?? i + 1], nå = inn.nå;
  const forløp = { type: 'etapper', rader: j.legs.map((x, k) => etappeRad(x, k, f.next ?? i + 1, nå)), ankomst: j.arrival ? klTid(j.arrival) : null };
  const nxDep = nx && nx.depTime ? new Date(nx.depTime.time).getTime() : null, vent = minTil(nxDep, nå);
  const gange = l && l.gåEtter != null ? `${varighetTekst(l.gåEtter)} gange mellom stoppene` : null;
  const tittel = nx ? `${l.blisittende ? 'Bli sittende' : 'Bytt til'} ${linjeTekst({ mode: nx.mode, code: nx.lineCode })} mot ${nx.frontText}` : 'Bytt';
  const under = [nx ? `Går ${klTid(nx.depTime) || ''}${vent != null ? ' (' + omMin(vent) + ')' : ''}`.trim() : null, gange, vent != null && vent < 2 ? 'Knapp overgang – vurder alternativer' : null].filter(Boolean).join(' · ');
  return { neste: { ikon: 'bytte', fakta: faktaRad({ spor: nx && nx.quay, avgangMs: nxDep }), tittel, under: under || `Gå av på ${l && l.toStation}`, tone: vent != null && vent < 2 ? 'varsel' : 'ok', tid: nxDep, knapper: [{ id: 'avslutt', tekst: 'Avslutt reisen' }] }, forløp, alternativer: { tittel: 'Hvis byttet ikke går', rader: [], tom: 'Vi har ikke hentet alternative avganger for byttestedet.' }, kart: { fokus: 'bytte', tema: 'bytte:' + (nx && nx.journeyId || i) } };
}

function arriving(inn, m) {
  const j = inn.jny, f = inn.fase || {}, l = j.legs[j.legs.length - 1], nå = inn.nå, fr = inn.fremdrift || null;
  const forløp = { type: 'etapper', rader: j.legs.map((x, k) => etappeRad(x, k, j.legs.length - 1, nå)), ankomst: j.arrival ? klTid(j.arrival) : null };
  const gå = l.gåEtter != null ? `${varighetTekst(l.gåEtter)} å gå videre til målet` : null;
  return { neste: { ikon: 'avstigning', tittel: fr && fr.next ? `Gå av på ${l.toStation}` : `Gå av på ${l.toStation}`, under: [stoppTekst(fr && fr.left), f.minIgjen != null ? omMin(f.minIgjen) : null, gå, `Ankomst ${klTid(l.arrTime) || ''}`.trim()].filter(Boolean).join(' · '), tone: 'varsel', tid: l.arrTime ? new Date(l.arrTime.time).getTime() : null, knapper: [{ id: 'avslutt', tekst: 'Avslutt reisen' }] }, forløp, alternativer: { tittel: 'Videre herfra', rader: [], tom: 'Vi har ikke hentet videre reise fra målet ennå.' }, kart: { fokus: 'framme', tema: 'framme:' + (l.journeyId || '') } };
}

function completed(inn, m) {
  const j = inn.jny, nå = inn.nå, l = j && j.legs && j.legs[j.legs.length - 1], d = discover({ ...inn, jny: null }, m);
  const ank = l && l.arrTime ? klTid(l.arrTime) : null;
  return { neste: { ikon: 'ferdig', tittel: 'Du er framme!', sted: (l && l.toStation) || null, klokke: ank, under: [(l && l.toStation) || null, ank ? 'kl. ' + ank : null].filter(Boolean).join(' · ') + (l || ank ? '. ' : '') + (m.bekreftelse === 'bekreftet' ? 'Avstigning bekreftet.' : 'Ankomsten er beregnet etter rutetid, ikke bekreftet.'), tone: 'ok', tid: null,
    utforsk: [{ id: 'utforsk-pakker', tekst: 'Utflukt', under: 'Opplevelser i nærheten' }, { id: 'utforsk-rute', tekst: 'Rute', under: 'Få veibeskrivelse' }], knapper: [{ id: 'ny', tekst: 'Finn neste reise' }] }, forløp: { type: 'etapper', rader: ((j && j.legs) || []).map((x, k) => etappeRad(x, k, (j.legs || []).length, nå)), ankomst: ank }, alternativer: { ...d.alternativer, snarveier: (d.forløp && d.forløp.rader || []).map(g => ({ tittel: g.tittel, rader: g.rader })), tittel: 'Reisemuligheter herfra' }, kart: { fokus: 'oversikt', tema: 'ferdig' } };
}

function ukjent(inn, m) {
  const j = inn.jny, nå = inn.nå;
  return { neste: { ikon: 'ukjent', tittel: 'Reisen er i gang, men vi vet ikke hvor du er i den', under: 'Tidene for reisen mangler. Åpne Underveis for å se detaljene.', tone: 'ukjent', tid: null, knapper: [{ id: 'avslutt', tekst: 'Avslutt reisen' }] }, forløp: { type: 'etapper', rader: ((j && j.legs) || []).map((x, k) => etappeRad(x, k, null, nå)), ankomst: null }, alternativer: { tittel: 'Alternativer', rader: [], tom: 'Ingen alternativer å vise.' }, kart: { fokus: 'oversikt', tema: 'ukjent' } };
}

const BYGG = { DISCOVER: discover, SELECTED: selected, APPROACHING: approaching, ONBOARD: ombord, TRANSFER: transfer, ARRIVING: arriving, COMPLETED: completed, UNKNOWN: ukjent };

/** «Du ser ut til å være på …» (ren): én kandidat, eller flere ved tvil (ingen forhåndsvalgt). */
function hypoteseModell(h, valgt = {}) {
  const tvil = h.kind === 'ombord-tvil' && h.kandidater.length > 1;
  return { tvil, tittel: tvil ? 'Du er på en av disse' : 'Du ser ut til å være på', kandidater: h.kandidater.map(k => ({ id: k.id, linje: k.linje, mot: k.mot, neste: k.neste || null, valgt: (valgt && valgt[k.id]) || null, stopp: (k.stopp || []).map(s => ({ navn: s.navn, kl: kl(s.ms), ofte: !!s.ofte, mål: !!valgt && valgt[k.id] === s.navn })) })) };
}

/** Stoppene foran og overgangene fra dem (ren). `mangler` = vi har ikke stoppene (sies, gjettes ikke). */
function foranModell(f, nå) {
  return { mangler: !!f.mangler, kilde: f.kilde || 'rutetid', ved: f.ved || null, stopp: (f.stopp || []).map(s => ({ id: s.id, navn: s.navn, mål: !!s.mål, ofte: !!s.ofte, kl: kl(s.etaMs), minTil: minTil(s.etaMs, nå), om: omMin(minTil(s.etaMs, nå)),
    overganger: s.overganger ? { status: s.overganger.status, totalt: s.overganger.totalt || 0, rader: (s.overganger.rader || []).map(r => ({ linje: r.linje, mot: r.mot, kl: kl(r.depMs), mins: r.mins, spor: r.spor || null, relevant: !!r.relevant })) } : null })) };
}

/** @returns {{situasjon, hode, neste, forløp, alternativer, kart, rekkefølge, vekt, nøkkel}} — `nøkkel` endres bare når noe BRUKEREN SER endres (minuttavrundet), så DOM og kart ikke bygges på nytt per posisjonsfiks. */
/** Toppkortet når en reise med bytte er anbefalt: linjekjeden som tittel, «1 bytte · sted», gå om og framme. Knappen velger reisen (id «bytte:N»/«søk:N» → onBytte). Ren. */
export function byttKort(b, nå) {
  const kjede = b.linjer.map(l => l.kode).join(' › '), antall = b.bytter === 1 ? '1 bytte' : b.bytter + ' bytter';
  const gå = b.gåOm <= 0 ? 'Gå nå' : 'Gå ' + gåOmTekstLinje(b.gåOm).replace(/^gå /, ''), framme = Number.isFinite(b.ankMs) ? 'framme ' + kl(b.ankMs) : null;
  const raskere = (b.fakta || []).find(f => /raskere|senere|omtrent/.test(f));
  return { ikon: 'avgang', fakta: [], tittel: kjede + ' · ' + antall + (b.via ? ' · ' + b.via : ''), under: [gå, framme, raskere].filter(Boolean).join(' · ') + '.', tone: 'ok', tid: b.avgangMs ?? null,
    grunn: 'Tidligst framme, selv med ' + antall, anbefalt: true, bytte: { id: b.id, linjer: b.linjer, bytter: b.bytter }, knapper: [{ id: 'velg', tekst: 'Velg denne', rad: b.id }] };
}
/** Reiser med bytte som tekstrader («1 bytte · Bogerud», gå om, framme, fakta). Ren. */
export function byttTekster(bytter, nå, anbefaltId = null) {
  return (bytter || []).map(b => ({ id: b.id, anbefalt: !!anbefaltId && b.id === anbefaltId, linjer: b.linjer, tekst: (b.bytter === 1 ? '1 bytte' : b.bytter + ' bytter') + (b.via ? ' · ' + b.via : ''), gåOm: Number.isFinite(b.gåOm) ? (b.gåOm <= 0 ? 'gå nå' : gåOmTekstLinje(b.gåOm)) : null,
    framme: Number.isFinite(b.ankMs) ? kl(b.ankMs) : null, fra: b.fra || null, gangMin: b.gangMin ?? null, fakta: b.fakta || [] }));
}
export function bygg(inn, m) {
  const sit = (m && m.situasjon) || S.DISCOVER, del = BYGG[sit](inn || {}, m || {}), pt = posisjonTekst(inn && inn.posisjon);
  // Datagrunnlaget («sanntid»/«etter rutetid») merkes bare for en aktiv reise; avgangslisten har sine egne tider.
  const hode = { situasjon: sit, etikett: NAVN[sit], tittel: del.neste.tittel, status: [sit === S.ONBOARD || sit === S.COMPLETED ? (m.bekreftelse === 'bekreftet' ? 'bekreftet' : m.bekreftelse === 'usikker' ? 'usikker' : 'beregnet') : null].filter(Boolean), posisjon: pt, datagrunnlag: !(inn && inn.jny) ? null : (m && m.sanntidMerke === 'sanntid' ? 'sanntid' : 'rutetid'), fakta: [inn && inn.valgt ? 'valgt' : null, inn && inn.jny ? 'aktiv' : null].filter(Boolean),
    // Utgangspunktet for utvalget i DISCOVER: «beste stopp herfra» (som Autos «DU ER VED …»).
    pille: [S.APPROACHING, S.ONBOARD, S.TRANSFER, S.ARRIVING].includes(sit) ? 'På vei' : null,
    ankomst: [S.APPROACHING, S.ONBOARD, S.TRANSFER, S.ARRIVING].includes(sit) && inn && inn.jny && inn.jny.arrival && klTid(inn.jny.arrival) ? 'Ankomst ca. ' + klTid(inn.jny.arrival) : null,
    stopp: sit === S.DISCOVER && inn && inn.discover && inn.discover.her && inn.discover.her.navn ? `Du er ved ${inn.discover.her.navn}${Number.isFinite(inn.discover.her.gangMin) && inn.discover.her.gangMin > 0 ? ` · ca. ${inn.discover.her.gangMin} min å gå` : ''}` : null };
  // Kartet er skjult som standard der du velger avgang (Finn/Valgt/Ferdig) og synlig der det viser gangruta og reisen.
  const kanSkjules = KART_KAN_SKJULES.has(sit);
  hode.visPosisjon = !(sit === S.DISCOVER && hode.stopp && pt.tekst === 'Du er her');   // én brikke når stoppbrikken allerede sier hvor du er og posisjonen er god
  const modell = { situasjon: sit, hode, neste: del.neste, hypotese: sit === S.DISCOVER && inn && inn.ombordHypotese ? hypoteseModell(inn.ombordHypotese, inn.hypoteseMål) : null, sammenlign: del.sammenlign || null, foran: (sit === S.ONBOARD || sit === S.ARRIVING) && inn && inn.foran ? foranModell(inn.foran, inn.nå) : null, kart: { ...del.kart, kanSkjules, skjultStandard: false }, forløp: del.forløp, alternativer: del.alternativer, rekkefølge: REKKEFØLGE[sit], vekt: VEKT[sit] };
  // Kartet har sin EGEN nøkkel (tema): posisjon og klokke er ikke med. Resten av visningen bygges på nytt når teksten endres.
  modell.nøkkel = JSON.stringify([sit, (del.neste.kandidater || []).map(k => [k.knapper[0].rad, k.tittel, k.under, k.fakta, k.anbefalt]), del.neste.tittel, del.neste.anbefalt, del.neste.reisetid, del.neste.framme, del.neste.grunn, modell.foran, modell.hypotese, (del.sammenlign ? [del.sammenlign.foretrukket, del.sammenlign.rader.map(r => [r.modus, r.id, r.om, r.gåOm, r.rekker, r.reisetid])] : null), del.neste.under, del.neste.tone, pt.tekst, hode.datagrunnlag, del.forløp, del.alternativer.rader.map(r => [r.id, r.om, r.rekker, r.gåOm, r.framme, r.anbefalt, r.reisetid, r.gangM]), del.alternativer.valg, del.alternativer.pleier]);
  return modell;
}
