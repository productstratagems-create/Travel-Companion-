#!/usr/bin/env node
/**
 * TRACER B0: OPPLEVELSESPAKKE — kjeden start → reise → opplevelse → lunsj → opplevelse → retur (ingen appendring).
 *
 * Spørsmål: finnes det i det hele tatt en pakke med to opplevelser og lunsj, med kollektiv imellom og retur innen
 * seneste hjemkomst, fra et vanlig startpunkt — og hva sier vi ærlig når den ikke lar seg bevise?
 *
 * Dette er en TRACER, ikke produktkode: kjernen under er skrevet for å kunne flyttes til src/pakker/* i B1, men
 * ingenting i appen importerer den. Den leser eksisterende moduler (Ett bytte-utforskeren, opplevelseskildene,
 * places.js, route.js, queries.js) uten å endre dem.
 *
 * TRE KLASSER AV «DET GIKK IKKE», som aldri blandes:
 *   feil   — API-feil (nettverk, HTTP, begge stedskilder nede). Sier ingenting om reisen.            API_FEIL_*
 *   tomt   — kilden svarte, men uten noe vi kunne bruke. Er IKKE bevis på at reisen er umulig.      TOMT_*
 *   ukjent — data vi ikke har (åpningstid, gangrute). Beholdes som ukjent, med maskinlesbar årsak.  *_UKJENT_*, *_MANGLER
 *   brudd  — BEKREFTET: alle ledd er dokumentert og kjeden holder ikke (retur for sent, stengt, overlapp …).  BRUDD_*
 *
 * ÉN STATUSAVLEDNING (`valider`): KREVER NY KONTROLL (utløpt søk) → IKKE GJENNOMFØRBAR (brudd) → USIKKER
 * (feil/tomt/ukjent/ufullstendig) → GJENNOMFØRBAR. Mappes på opsjonsmodellens BEKREFTELSE (not_checked / not_feasible /
 * unknown / confirmed).
 *
 * RETURSØKET ER IKKE UTTØMMENDE OG IKKE OPTIMALISERT. `tripGQL` støtter ikke `arriveBy`, så returen søkes framover
 * (første avgang som rekker + buffer) og den FAKTISKE ankomsttiden kontrolleres mot seneste hjemkomst. Se `RETURSØK`.
 *
 * OPPHOLDSTIDENE ER SCENARIOANTAKELSER (turrute/utsikt 60, museum/kultur 90, park 45, måltid 60 min): ikke målt, ikke
 * bekreftet. De følger hver pakke og står i resultatdataene (`antakelser`, `etapper[].detalj.opphold`).
 *
 * Kjør fra repo-roten (live krever nett; sandkassen når ikke Entur/Valhalla/Overpass — bruk CI, se
 * .github/workflows/pakker-live.yml):
 *   TZ=Europe/Oslo npx vite-node scratchpad/tracerPakker.mjs --live [--start mortensrud,nesttun] [--ut /tmp/pakker]
 *   TZ=Europe/Oslo npx vite-node scratchpad/tracerPakker.mjs --mock           (konstruerte kilder, ingen nett)
 * Skriver JSON + sammendrag (markdown) til utmappen (standard scratchpad/data).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseOpeningHours } from '../src/api/places.js';
import { canCatch } from '../src/reiseberegning.js';
import { velgVisning, erSynlig, innganger } from '../src/opplevelser.js';
import { utenMat, opplevelseGrunnlag, erMat, erKirke } from '../src/opplevelserScore.js';
import { SPEED_MPN } from '../src/walkSpeed.js';

/* ── Antakelser, grenser og dokumenterte begrensninger ─────────────────── */
export const MIN = 60_000;
/** Søk eldre enn dette krever ny kontroll (samme som GRUNNLAG_GYLDIG_MS i src/opplevelser.js). */
export const SØK_GYLDIG_MS = 10 * MIN;

/** SCENARIOANTAKELSER (godkjent 30.11.): ikke målt, ikke bekreftet. */
export const ANTAKELSER = Object.freeze({
  merking: 'scenarioantakelser — ikke målt eller bekreftet',
  oppholdMin: Object.freeze({ 'turrute/utsikt': 60, 'museum/kultur': 90, park: 45, 'annet (standard)': 60 }),
  måltidMin: 60,
  gangtempo: 'middels',
  gangbufferMin: 2,        // «ekstra tid» (t.walkBuf) i appen; her en fast scenarioverdi
  maksGangMin: 15,         // pakkeparameter (sist brukt i appen), ikke global innstilling
});

/** Retursøkets begrensninger, skrevet inn i hvert resultat (krav: ikke hev at det er uttømmende). */
export const RETURSØK = Object.freeze({
  metode: 'framover: søk fra klar tid + gangbuffer, første avgang som rekker, faktisk ankomst kontrolleres mot seneste hjemkomst',
  arriveBy: false,
  uttømmende: false,
  optimalisert: false,
  merknad: 'tripGQL støtter ikke arriveBy. Søket ser bare de få reisene Entur returnerer (numTripPatterns) fra et tidspunkt: det kan finnes en senere avgang som også rekker, en raskere vei, eller et annet bytte vi ikke så. «Retur for sent» gjelder derfor de reisene søket fant, ikke alle mulige.',
});

/* ── Tid: Europe/Oslo ─────────────────────────────────────────────────── */
const OSLO = 'Europe/Oslo';
const _deler = ms => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: OSLO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
  .formatToParts(new Date(ms)).filter(p => p.type !== 'literal').map(p => [p.type, +p.value]));
/** En Date vars LOKALE felt (getDay/getHours) viser Oslo-tid: `parseOpeningHours` leser lokale felt, og maskinen kan stå i UTC. */
export const osloDate = ms => { const p = _deler(ms); return new Date(p.year, p.month - 1, p.day, p.hour, p.minute, p.second); };
export const osloKlokke = ms => (Number.isFinite(ms) ? new Date(ms).toLocaleTimeString('nb-NO', { timeZone: OSLO, hour: '2-digit', minute: '2-digit' }) : '–');
export const osloDato = ms => new Date(ms).toLocaleDateString('sv-SE', { timeZone: OSLO });
/** Oslo-veggtid → ms (to runder: sommertid). */
export function osloMs(år, mnd, dag, time, min = 0) {
  let ms = Date.UTC(år, mnd - 1, dag, time, min);
  for (let i = 0; i < 2; i++) { const p = _deler(ms); ms -= (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Date.UTC(år, mnd - 1, dag, time, min)); }
  return ms;
}
/** Neste lørdag (etter `nå`, Oslo-dag) som { tidligst 10:00, senest 20:00 }. */
export function nesteLørdag(nå, fra = [10, 0], til = [20, 0]) {
  const d0 = new Date(osloDato(nå) + 'T12:00:00Z');
  const dagerTil = ((6 - d0.getUTCDay()) + 7) % 7 || 7;
  const d = new Date(d0.getTime() + dagerTil * 86_400_000);
  const [å, m, dd] = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
  return { dato: `${å}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`, tidligst: osloMs(å, m, dd, ...fra), senest: osloMs(å, m, dd, ...til) };
}

/* ── Opphold og åpningstid (rene) ─────────────────────────────────────── */
const INNENDØRS_UNDER = new Set(['museum', 'galleri', 'kulturhus', 'teater', 'akvarium', 'badeland', 'historisk kirke', 'kirke', 'herregård']);
/** Krever opplevelsen åpningstid for å kunne rekkes? Turruter, utsikt, parker: nei. Innendørs: ja. */
export const erInnendørs = o => (o.under || []).some(u => INNENDØRS_UNDER.has(u)) || erKirke(o);
/** Oppholdet for en opplevelse, som scenarioantakelse. */
export function oppholdFor(o) {
  const u = new Set(o.under || []), h = new Set(o.hoved || []);
  let type = 'annet (standard)';
  if (u.has('museum') || u.has('galleri') || u.has('kulturhus') || u.has('teater') || (h.has('kultur') && !o.rute)) type = 'museum/kultur';
  else if (u.has('park') || u.has('hage') || h.has('park')) type = 'park';
  else if (o.rute || h.has('friluftsliv') || h.has('natur') || u.has('utsiktspunkt') || u.has('topp')) type = 'turrute/utsikt';
  return { type, min: ANTAKELSER.oppholdMin[type], kilde: 'scenarioantakelse' };
}

/**
 * Åpningstid for et sted ved ankomst. Ukjent beholdes som ukjent, med maskinlesbar årsak.
 * @returns { status:'åpen'|'stengt'|'stenger-for-tidlig'|'ukjent', kode?, label }
 */
/**
 * OSM skriver ofte regelgrupper med komma: «Mo-Fr 11:00-22:00, Sa-Su 13:00-23:00». `parseOpeningHours` (places.js, uendret)
 * kjenner bare «;» mellom regler og ga ukjent på dette i live-kjøringen. Her gjøres bare den ene, utvetydige omskrivingen:
 * komma rett etter et klokkeslett og FØR en ny ukedagsvelger blir «;». Månedsområder («Jan-Apr …»), helligdager, «sunrise» osv.
 * røres ikke og forblir ukjent. Originalteksten beholdes i resultatet.
 */
export const normaliserÅpning = raw => (raw ? String(raw).replace(/(\d{1,2}:\d{2}),\s+(?=(?:Mo|Tu|We|Th|Fr|Sa|Su)\b)/g, '$1; ') : raw);
export function åpningVedAnkomst(rawHours, ankomstMs, trengtMin, kodeUkjent) {
  if (!rawHours) return { status: 'ukjent', kode: kodeUkjent, label: 'åpningstid ukjent' };
  const norm = normaliserÅpning(rawHours);
  const h = parseOpeningHours(norm, osloDate(ankomstMs));
  if (!h) return { status: 'ukjent', kode: kodeUkjent.replace('UKJENT', 'IKKE_TOLKBAR'), label: 'åpningstid kunne ikke tolkes: ' + rawHours, rå: rawHours };
  const ekstra = { rå: rawHours, ...(norm !== rawHours ? { normalisert: norm } : {}) };
  if (!h.isOpen) return { status: 'stengt', label: h.label, ...ekstra };
  if (Number.isFinite(h.minsLeft) && h.minsLeft < trengtMin) return { status: 'stenger-for-tidlig', label: h.label + ' (' + h.minsLeft + ' min igjen, ' + trengtMin + ' trengs)', ...ekstra };
  return { status: 'åpen', label: h.label, ...ekstra };
}

/** Lunsjsted blant kandidatene: kjent åpent slår ukjent; stengt/stenger for tidlig kastes; nærmest innen klassen. Ren. */
export function velgMåltid(steder, ankomstMs, måltidMin = ANTAKELSER.måltidMin) {
  const vurdert = (steder || []).filter(s => s && s.name && Number.isFinite(s.lat))
    .map(s => ({ sted: s, åpning: åpningVedAnkomst(s.rawHours, ankomstMs, måltidMin, 'ÅPNINGSTID_UKJENT_MÅLTID') }));
  const kastet = vurdert.filter(v => v.åpning.status === 'stengt' || v.åpning.status === 'stenger-for-tidlig');
  const brukbare = vurdert.filter(v => v.åpning.status === 'åpen' || v.åpning.status === 'ukjent')
    .sort((a, b) => (a.åpning.status === 'åpen' ? 0 : 1) - (b.åpning.status === 'åpen' ? 0 : 1) || (a.sted.dist || 0) - (b.sted.dist || 0));
  return brukbare.length ? { valgt: brukbare[0], kastet: kastet.length, vurdert: vurdert.length } : { valgt: null, kastet: kastet.length, vurdert: vurdert.length };
}

/* ── Entur-mønstre (rene) ─────────────────────────────────────────────── */
const _t = s => (s ? Date.parse(s) : NaN);
const _start = l => _t(l.expectedStartTime || l.aimedStartTime);
const _slutt = l => _t(l.expectedEndTime || l.aimedEndTime);
/** Tidene i ett Entur-mønster: når du går fra stedet, første kollektivavgang, ankomst, linjer, bytter, sanntid. */
export function mønsterTider(tp) {
  const legs = (tp && tp.legs) || [], kol = legs.filter(l => l && l.mode && l.mode !== 'foot');
  if (!legs.length) return null;
  const k0 = kol[0], avg = k0 ? _t((k0.fromEstimatedCall && (k0.fromEstimatedCall.expectedDepartureTime || k0.fromEstimatedCall.aimedDepartureTime)) || k0.expectedStartTime || k0.aimedStartTime) : NaN;
  const linjer = kol.map(l => { const ln = l.serviceJourney && l.serviceJourney.line; return { kode: ln && ln.publicCode, modus: l.mode, farge: ln && ln.presentation && ln.presentation.colour, fra: l.fromPlace && l.fromPlace.name, til: l.toPlace && l.toPlace.name }; });
  return { start: _start(legs[0]), slutt: _slutt(legs[legs.length - 1]), avgang: avg, kollektiv: kol.length > 0, linjer, bytter: Math.max(0, kol.length - 1),
    sanntid: kol.length ? kol.every(l => !!(l.fromEstimatedCall && l.fromEstimatedCall.realtime)) : null };
}

/* ── Planlegging: framover i tid, med kilder injisert ─────────────────── */
const geo = p => ({ navn: p.navn || p.name, lat: p.lat, lon: p.lon, ...(p.id ? { stopId: p.id } : {}) });

/**
 * Bygger kjeden framover. Hver etappe får `status` (ok|tom|feil|ukjent). Feiler eller mangler et ledd, stopper kjeden
 * der (etappene som ikke kunne beregnes finnes ikke — de gjettes aldri), og valideringen sier USIKKER med årsak.
 *
 * @param ramme { start:{navn,lat,lon}, tidligst, senest, maksGangMin, gangbufferMin, gangtempo }
 * @param valg  { p1, p2 (stopp), A, B (opplevelser), steder (lunsjkandidater nær A) }
 * @param kilder { kollektiv(fra,til,ms,n), gå(fra,til) }
 */
export async function planlegg(ramme, valg, kilder) {
  const etapper = [];
  const buf = ramme.gangbufferMin ?? ANTAKELSER.gangbufferMin;
  const tempo = SPEED_MPN[ramme.gangtempo || ANTAKELSER.gangtempo] || SPEED_MPN.middels;
  const { p1, p2, A, B } = valg;
  let klar = ramme.tidligst, stopp = false;
  const push = e => { etapper.push(e); return e; };

  async function kollektiv(id, fra, til, krav, { retur = false } = {}) {
    if (stopp) return null;
    const res = await kilder.kollektiv(fra, til, krav.søkMs, 3);
    const base = { id, type: 'kollektiv', fra: geo(fra), til: geo(til), kilde: 'entur', ...(retur ? { retur: true } : {}) };
    if (!res || res.status === 'feil') {
      stopp = true;
      return push({ ...base, start: krav.søkMs, slutt: null, status: 'feil', detalj: { kode: 'API_FEIL_ENTUR', feil: (res && res.feil) || 'ukjent feil' } });
    }
    const alle = (res.mønstre || []).map(tp => ({ tp, t: mønsterTider(tp) })).filter(x => x.t && x.t.kollektiv);
    // `tripGQL` søker litt BAKOVER i tid (lookback): bare avganger som faktisk rekker teller.
    const egnet = alle.filter(x => (krav.minStart == null || x.t.start >= krav.minStart) && (krav.minAvgang == null || canCatch(x.t.avgang, buf, krav.minAvgang)));
    if (!alle.length) {
      stopp = true;
      return push({ ...base, start: krav.søkMs, slutt: null, status: 'tom', detalj: { kode: 'TOMT_RESULTAT_ENTUR', tekst: 'Entur svarte uten kollektivreise i søket — ikke bevis på at reisen er umulig', mønstreFunnet: 0 } });
    }
    if (!egnet.length) {
      stopp = true;
      return push({ ...base, start: krav.søkMs, slutt: null, status: 'tom', detalj: { kode: 'TOMT_INGEN_AVGANG_ETTER_KLAR_TID', tekst: `${alle.length} reise(r) i svaret, ingen som rekkes fra klar tid — ikke bevis på at ingen rekkes`, mønstreFunnet: alle.length, egnet: 0 } });
    }
    const valgt = (retur ? egnet.slice().sort((a, b) => a.t.slutt - b.t.slutt) : egnet.slice().sort((a, b) => a.t.avgang - b.t.avgang))[0];
    const start = krav.minAvgang != null ? krav.minAvgang : valgt.t.start;   // fra stoppet: klar tid (ventetiden er en del av etappen)
    const e = push({ ...base, start, slutt: valgt.t.slutt, status: 'ok', sanntid: valgt.t.sanntid,
      detalj: { avgang: valgt.t.avgang, ankomst: valgt.t.slutt, klarMs: krav.minAvgang ?? null, bufferMin: krav.minAvgang != null ? buf : null,
        ventMin: krav.minAvgang != null ? Math.max(0, Math.round((valgt.t.avgang - krav.minAvgang) / MIN)) : 0,
        linjer: valgt.t.linjer, bytter: valgt.t.bytter, mønstreFunnet: alle.length, egnet: egnet.length,
        ...(retur ? { mønstreSett: egnet.map(x => ({ avgang: x.t.avgang, ankomst: x.t.slutt })) } : {}), tp: valgt.tp } });
    klar = valgt.t.slutt;
    return e;
  }

  async function gå(id, fra, til) {
    if (stopp) return null;
    const r = await kilder.gå(fra, til);
    const base = { id, type: 'gå', fra: geo(fra), til: geo(til), kilde: 'valhalla' };
    if (!r || r.status !== 'ok' || !Number.isFinite(r.m)) {
      stopp = true;
      return push({ ...base, start: klar, slutt: null, status: 'ukjent', detalj: { kode: 'GANGRUTE_MANGLER', tekst: 'ingen gangrute fra Valhalla (feil og «ingen rute» kan ikke skilles) — ikke bevis på at stedet ikke kan nås til fots' } });
    }
    const min = Math.max(1, Math.ceil(r.m / tempo));
    return push({ ...base, start: klar, slutt: (klar += min * MIN), status: 'ok', detalj: { gangM: Math.round(r.m), gangMin: min, tempoMpMin: tempo, polylinje: r.polylinje || null } });
  }

  function opphold(id, o, sted) {
    if (stopp) return null;
    const ant = oppholdFor(o);
    const innendørs = erInnendørs(o);
    const e = { id, type: 'opphold', fra: geo(sted), til: geo(sted), kilde: 'plan', start: klar, slutt: klar + ant.min * MIN, status: 'ok',
      detalj: { opphold: { min: ant.min, type: ant.type, kilde: ant.kilde }, navn: o.navn },
      åpningstid: innendørs ? { status: 'ukjent', kode: 'ÅPNINGSTID_UKJENT_OPPLEVELSE', label: 'åpningstid ukjent (ingen åpningstid i opplevelsesdataene)' } : { status: 'ikke-krevd', label: 'utendørs: åpningstid ikke relevant' } };
    klar = e.slutt;
    return push(e);
  }

  // E1: hjemmefra → stopp 1 (Entur inkluderer gangen fra startpunktet)
  await kollektiv('E1', ramme.start, p1, { søkMs: klar, minStart: ramme.tidligst });
  await gå('G1', p1, A);
  const o1 = opphold('O1', A, A);
  // Lunsj nær A: valgt etter provisorisk ankomst (luftlinje/tempo), kontrollert på nytt etter faktisk gangrute.
  const provisorisk = o1 ? o1.slutt + Math.ceil(((valg.steder && valg.steder[0] && valg.steder[0].dist) || 300) / tempo) * MIN : null;
  const mv = provisorisk != null ? velgMåltid(valg.steder, provisorisk) : null;
  const L = mv && mv.valgt ? mv.valgt.sted : null;
  if (!stopp && !L) {
    stopp = true;
    // Ingen lunsj funnet er tomt (kilden svarte), ikke bevis på at ingen lunsj finnes.
    push({ id: 'M', type: 'måltid', fra: geo(A), til: geo(A), kilde: 'places', start: klar, slutt: null, status: 'tom',
      detalj: { kode: (valg.steder || []).length ? 'TOMT_INGEN_ÅPNE_LUNSJSTEDER' : 'TOMT_INGEN_LUNSJSTEDER', tekst: `${(valg.steder || []).length} kandidat(er), ${mv ? mv.kastet : 0} stengt ved ankomst — ikke bevis på at ingen lunsj finnes` } });
  }
  if (L) await gå('G2', A, L);
  let måltid = null;
  if (L && !stopp) {
    const ank = klar, åpning = åpningVedAnkomst(L.rawHours, ank, ANTAKELSER.måltidMin, 'ÅPNINGSTID_UKJENT_MÅLTID');
    måltid = push({ id: 'M', type: 'måltid', fra: geo(L), til: geo(L), kilde: 'plan', start: ank, slutt: ank + ANTAKELSER.måltidMin * MIN, status: 'ok',
      detalj: { opphold: { min: ANTAKELSER.måltidMin, type: 'måltid', kilde: 'scenarioantakelse' }, navn: L.name }, åpningstid: åpning });
    klar = måltid.slutt;
    await gå('G3', L, p1);
  }
  // E2: stopp 1 → stopp 2 (stopp→stopp: bare kollektiv og byttegang inni Entur)
  if (!stopp && !(p1.id && p2.id)) {
    stopp = true;
    push({ id: 'E2', type: 'kollektiv', fra: geo(p1), til: geo(p2), kilde: 'plan', start: klar, slutt: null, status: 'ukjent', detalj: { kode: 'STOPP_ID_MANGLER', tekst: 'stopp uten id: reisesøk stopp→stopp kan ikke gjøres' } });
  }
  if (!stopp) await kollektiv('E2', p1, p2, { søkMs: klar + buf * MIN, minAvgang: klar });
  await gå('G4', p2, B);
  opphold('O2', B, B);
  await gå('G5', B, p2);
  // E3: retur til startpunktet (koordinat; Entur inkluderer gangen hjem)
  await kollektiv('E3', p2, ramme.start, { søkMs: klar + buf * MIN, minAvgang: klar }, { retur: true });

  return { etapper, kjedeFerdig: etapper.length > 0 && etapper[etapper.length - 1].id === 'E3' && etapper[etapper.length - 1].status === 'ok' };
}

/* ── Validering og statusavledning (ren; uavhengig av planleggeren) ───── */
const ORD = Object.freeze({ confirmed: 'GJENNOMFØRBAR', unknown: 'USIKKER', not_feasible: 'IKKE GJENNOMFØRBAR', not_checked: 'KREVER NY KONTROLL' });
/** Forventet rekkefølge på etappene i en komplett dag. */
export const KJEDE = Object.freeze(['E1', 'G1', 'O1', 'G2', 'M', 'G3', 'E2', 'G4', 'O2', 'G5', 'E3']);

/**
 * Kontrollerer hele dagen etappe for etappe og avleder status. Ingen pakke er gjennomførbar fordi stedene hver for seg kan
 * nås: kronologi, rekking av avganger, opphold, gangegrense, åpningstid og retur kontrolleres på etappene selv.
 */
export function valider(etapper, { nå, søkt, senest, maksGangMin = ANTAKELSER.maksGangMin } = {}) {
  const brudd = [], feil = [], tomt = [], ukjent = [];
  const b = (kode, etappe, tekst) => brudd.push({ kode, etappe, tekst });
  const es = etapper || [];
  // Fra etappenes egen status (selvstendig: samme svar uansett hvem som bygde dem).
  for (const e of es) {
    const d = e.detalj || {};
    if (e.status === 'feil') feil.push({ kode: d.kode || 'API_FEIL_' + String(e.kilde || '').toUpperCase(), etappe: e.id, tekst: d.feil || 'feil' });
    else if (e.status === 'tom') tomt.push({ kode: d.kode || 'TOMT_RESULTAT_' + String(e.kilde || '').toUpperCase(), etappe: e.id, tekst: d.tekst || 'tomt svar — ikke bevis på umulighet' });
    else if (e.status === 'ukjent') ukjent.push({ kode: d.kode || 'UKJENT', etappe: e.id, tekst: d.tekst || 'ukjent' });
    if (e.åpningstid && e.åpningstid.status === 'ukjent') ukjent.push({ kode: e.åpningstid.kode, etappe: e.id, tekst: e.åpningstid.label });
    if (e.åpningstid && (e.åpningstid.status === 'stengt' || e.åpningstid.status === 'stenger-for-tidlig')) b('BRUDD_ÅPNINGSTID', e.id, e.åpningstid.label);
  }
  // Kronologi: ingen etappe begynner før forrige er ferdig, og ingen slutter før den begynner.
  for (let i = 0; i < es.length; i++) {
    const e = es[i];
    if (Number.isFinite(e.start) && Number.isFinite(e.slutt) && e.slutt < e.start) b('BRUDD_KRONOLOGI_NEGATIV', e.id, 'slutter før den begynner');
    const prev = es[i - 1];
    if (prev && Number.isFinite(prev.slutt) && Number.isFinite(e.start) && e.start < prev.slutt) b('BRUDD_KRONOLOGI_OVERLAPP', e.id, `begynner ${osloKlokke(e.start)} før ${prev.id} er ferdig ${osloKlokke(prev.slutt)}`);
    // Oppholdet må være minst så langt som planlagt.
    const o = e.detalj && e.detalj.opphold;
    if (o && Number.isFinite(e.start) && Number.isFinite(e.slutt) && (e.slutt - e.start) < o.min * MIN) b('BRUDD_OPPHOLD_FOR_KORT', e.id, `${Math.round((e.slutt - e.start) / MIN)} min av ${o.min} planlagt`);
    // Gangtid til neste avgang: avgangen må rekkes med bufferen.
    if (e.type === 'kollektiv' && e.status === 'ok' && e.detalj && e.detalj.klarMs != null && !canCatch(e.detalj.avgang, e.detalj.bufferMin || 0, e.detalj.klarMs)) b('BRUDD_REKKER_IKKE_AVGANG', e.id, `avgang ${osloKlokke(e.detalj.avgang)} rekkes ikke fra ${osloKlokke(e.detalj.klarMs)} + buffer`);
    // Maks gangtid per gangetappe.
    if (e.type === 'gå' && e.status === 'ok' && e.detalj.gangMin > maksGangMin) b('BRUDD_MAKS_GANGTID', e.id, `${e.detalj.gangMin} min gange, maks ${maksGangMin}`);
  }
  // Retur: FAKTISK ankomsttid mot seneste hjemkomst (ikke uttømmende — se RETURSØK).
  const retur = es.find(e => e.id === 'E3');
  if (retur && retur.status === 'ok' && Number.isFinite(senest) && retur.slutt > senest) {
    b('BRUDD_RETUR_FOR_SENT', 'E3', `returen ankommer ${osloKlokke(retur.slutt)}, seneste hjemkomst ${osloKlokke(senest)} — for de ${retur.detalj.egnet} reisene søket fant (ikke uttømmende)`);
  }
  // Er du fortsatt på vei UT etter seneste hjemkomst, er returen umulig innen rammen: bekreftet av etappene selv (ikke et søk).
  const forSent = Number.isFinite(senest) ? es.find(e => e.id !== 'E3' && e.status === 'ok' && Number.isFinite(e.slutt) && e.slutt > senest) : null;
  if (forSent) b('BRUDD_FOR_SENT_FØR_RETUR', forSent.id, `${forSent.id} er ferdig ${osloKlokke(forSent.slutt)}, etter seneste hjemkomst ${osloKlokke(senest)}, og returen er ikke begynt`);
  // Ufullstendig kjede er ukjent, ikke umulig.
  const ids = new Set(es.map(e => e.id));
  const manglende = KJEDE.filter(id => !ids.has(id));
  const ufullstendig = manglende.length > 0;
  if (ufullstendig) ukjent.push({ kode: 'KJEDE_UFULLSTENDIG', etappe: null, tekst: 'etapper ikke beregnet: ' + manglende.join(', ') });
  // Utløpt søk, eller første avgang er passert.
  const førsteAvgang = es.filter(e => e.type === 'kollektiv' && e.status === 'ok').map(e => e.detalj.avgang).filter(Number.isFinite).sort((x, y) => x - y)[0];
  const utløpt = Number.isFinite(nå) && ((Number.isFinite(søkt) && nå - søkt > SØK_GYLDIG_MS) || (Number.isFinite(førsteAvgang) && førsteAvgang < nå));
  const status = utløpt ? 'not_checked' : brudd.length ? 'not_feasible' : (feil.length || tomt.length || ukjent.length) ? 'unknown' : 'confirmed';
  return { status, ord: ORD[status], brudd, feil, tomt, ukjent, søkt: søkt ?? null, ufullstendig, retursøk: RETURSØK };
}

/** Nøkkeltall for kortet (fra etappene, aldri hardkodet). */
export function nøkkeltall(etapper) {
  const dur = e => (Number.isFinite(e.start) && Number.isFinite(e.slutt) ? Math.round((e.slutt - e.start) / MIN) : 0);
  const es = etapper || [], f = es.find(e => Number.isFinite(e.start)), s = [...es].reverse().find(e => Number.isFinite(e.slutt));
  return { totalMin: f && s ? Math.round((s.slutt - f.start) / MIN) : null,
    reiseMin: es.filter(e => e.type === 'kollektiv').reduce((a, e) => a + dur(e), 0),
    gangMin: es.filter(e => e.type === 'gå').reduce((a, e) => a + dur(e), 0),
    bytter: es.filter(e => e.type === 'kollektiv').reduce((a, e) => a + ((e.detalj && e.detalj.bytter) || 0), 0),
    ventMin: es.filter(e => e.type === 'kollektiv').reduce((a, e) => a + ((e.detalj && e.detalj.ventMin) || 0), 0) };
}

/* ── Sammensetning og orkestrering ────────────────────────────────────── */
/** Kombinasjoner (p1,p2) i én retning: A ved p1 og B ved p2 (ulike stopp ⇒ kollektiv mellom). Ren; gjenbruker velgVisning. */
export function kombinasjoner(stopper, opplevelserVed, maks = 2) {
  const kandidat = id => utenMat(((opplevelserVed.get(id) && opplevelserVed.get(id).liste) || []).filter(o => !erMat(o) && erSynlig(o)));
  const ut = [];
  for (let i = 0; i < stopper.length; i++) for (let j = 0; j < stopper.length; j++) {
    if (i === j) continue;
    const a = velgVisning(kandidat(stopper[i].id), 1, null)[0];
    const b = velgVisning(kandidat(stopper[j].id).filter(o => !a || o.navn !== a.navn), 1, null)[0];
    if (a && b) ut.push({ p1: stopper[i], p2: stopper[j], A: a, B: b });
    if (ut.length >= maks) return ut;
  }
  return ut;
}

/**
 * Hele kjeden fra ett startpunkt. `forsøk` forklarer presist hvorfor en retning ikke ga pakke (ferdigkriterium 3).
 * @param kilder { retninger(start,ramme), opplevelser(stopp), steder(sted,radius), kollektiv, gå, nå() }
 */
export async function kjørStart(start, ramme, kilder, { maksPakker = 3, maksRetninger = 3 } = {}) {
  const forsøk = [], pakker = [];
  const søkt = kilder.nå ? kilder.nå() : Date.now();
  const rr = await kilder.retninger(start, ramme);
  if (!rr || rr.status === 'feil') { forsøk.push({ utfall: 'ingen_pakke', kode: 'API_FEIL_ETT_BYTTE', tekst: (rr && rr.feil) || 'utforskeren feilet' }); return { start, ramme, pakker, forsøk, retninger: 0 }; }
  if (!rr.retninger.length) { forsøk.push({ utfall: 'ingen_pakke', kode: 'TOMT_INGEN_RETNINGER', tekst: 'ett bytte ga ingen steder herfra' }); return { start, ramme, pakker, forsøk, retninger: 0 }; }
  for (const r of rr.retninger.slice(0, maksRetninger)) {
    if (pakker.length >= maksPakker) break;
    const ved = new Map(); let feil = 0;
    for (const s of r.punkter) { const o = await kilder.opplevelser(s); ved.set(s.id, o); if (o && o.status === 'feil') feil++; }
    const komb = kombinasjoner(r.punkter, ved, 2);
    if (!komb.length) { forsøk.push({ retning: r.navn, utfall: 'ingen_pakke', kode: feil ? 'API_FEIL_OPPLEVELSESKILDER' : 'TOMT_FÅ_OPPLEVELSER_VED_ULIKE_STOPP', tekst: feil ? `${feil} av ${r.punkter.length} stopp: kildene feilet` : 'under to stopp med opplevelser i denne retningen' }); continue; }
    for (const k of komb) {
      if (pakker.length >= maksPakker) break;
      const st = await kilder.steder(k.A, 600);
      if (st.status === 'feil') { forsøk.push({ retning: r.navn, utfall: 'ingen_pakke', kode: 'API_FEIL_STEDSSØK', tekst: st.feil || 'begge stedskildene feilet' }); continue; }
      const valg = { ...k, steder: st.steder || [] };
      const pl = await planlegg({ ...ramme, start }, valg, kilder);
      const kontroll = valider(pl.etapper, { nå: kilder.nå ? kilder.nå() : Date.now(), søkt, senest: ramme.senest, maksGangMin: ramme.maksGangMin });
      const M = pl.etapper.find(e => e.id === 'M');
      pakker.push({ id: `${r.navn}-${k.p1.id}-${k.p2.id}`, retning: r.navn,
        tittel: [opplevelseGrunnlag(k.A).etikett, 'lunsj', opplevelseGrunnlag(k.B).etikett].join(' · '),
        opplevelser: [k.A, k.B].map(o => ({ navn: o.navn, grunnlag: opplevelseGrunnlag(o), opphold: oppholdFor(o), innendørs: erInnendørs(o) })),
        måltid: M && M.status === 'ok' ? { navn: M.detalj.navn, åpning: M.åpningstid } : null,
        stopp: { p1: geo(k.p1), p2: geo(k.p2) },
        etapper: pl.etapper.map(e => ({ ...e, detalj: { ...e.detalj, tp: undefined, polylinje: e.detalj && e.detalj.polylinje ? { punkter: e.detalj.polylinje.length } : undefined } })),
        nøkkeltall: nøkkeltall(pl.etapper), kontroll });
    }
  }
  if (!pakker.length && !forsøk.length) forsøk.push({ utfall: 'ingen_pakke', kode: 'INGEN_KOMBINASJON', tekst: 'ingen retning ga en komplett kombinasjon' });
  return { start, ramme, pakker, forsøk, retninger: rr.retninger.length };
}

/* ── Sammendrag (markdown, til jobbsammendraget) ──────────────────────── */
export function sammendragMd(res) {
  const L = [`# Pakker — ${res.modus} (${res.kjørt})`, '', `**Antakelser** (${ANTAKELSER.merking}): opphold ${JSON.stringify(ANTAKELSER.oppholdMin)}, måltid ${ANTAKELSER.måltidMin} min, buffer ${ANTAKELSER.gangbufferMin} min, maks gange ${ANTAKELSER.maksGangMin} min.`, '',
    `**Retursøk:** ${RETURSØK.merknad}`, ''];
  for (const s of res.startpunkter) {
    L.push(`## ${s.navn} — ${s.ramme.dato} ${osloKlokke(s.ramme.tidligst)}–${osloKlokke(s.ramme.senest)}`);
    if (!s.pakker.length) L.push('_ingen pakke_');
    for (const p of s.pakker) {
      L.push(`### ${p.tittel} — **${p.kontroll.ord}** (${p.retning})`, `- opplevelser: ${p.opplevelser.map(o => `${o.navn} (${o.grunnlag.etikett}, opphold ${o.opphold.min} min ${o.opphold.kilde}${o.innendørs ? ', innendørs' : ''})`).join('; ')}`,
        `- lunsj: ${p.måltid ? `${p.måltid.navn} — ${p.måltid.åpning.label}` : '–'}`, `- tall: ${JSON.stringify(p.nøkkeltall)}`);
      for (const e of p.etapper) L.push(`  - ${e.id} ${e.type} ${osloKlokke(e.start)}→${osloKlokke(e.slutt)} [${e.status}]${e.detalj && e.detalj.opphold ? ` opphold ${e.detalj.opphold.min} min (${e.detalj.opphold.kilde})` : ''}${e.detalj && e.detalj.linjer ? ' ' + e.detalj.linjer.map(l => l.kode).join('→') : ''}`);
      for (const k of ['brudd', 'feil', 'tomt', 'ukjent']) if (p.kontroll[k].length) L.push(`- ${k}: ${p.kontroll[k].map(x => x.kode).join(', ')}`);
    }
    for (const f of s.forsøk) L.push(`- forsøk uten pakke${f.retning ? ' (' + f.retning + ')' : ''}: \`${f.kode}\` — ${f.tekst}`);
    L.push('');
  }
  return L.join('\n');
}

/* ── Live-adaptere (bare i live-kjøring; leser eksisterende moduler uten å endre dem) ─ */
async function liveKilder() {
  const [{ enturFetch, fetchMedFrist }, { tripGQL }, { fetchWalkRoute }, { measurePath }, { fetchNearbyPlaces, PLACE_CATS }, { utforsk }, ett, ok] = await Promise.all([
    import('../src/api/http.js'), import('../src/api/queries.js'), import('../src/api/route.js'), import('../src/ui/path.js'), import('../src/api/places.js'),
    import('../src/nettverksutforsker.js'), import('../src/ettBytte.js'), import('../src/api/opplevelserKilder.js')]);
  const hentEntur = (_n, req) => enturFetch(req.url, { method: req.method, body: req.body, headers: req.body ? { 'Content-Type': 'application/json' } : {} })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const json = url => fetchMedFrist(url, { headers: { Accept: 'application/json' } }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const tekst = url => fetchMedFrist(url).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); });
  const spredt = (xs, n) => (xs.length <= n ? xs.slice() : Array.from({ length: n }, (_, i) => xs[Math.round(i * (xs.length - 1) / (n - 1))]));
  const URL = 'https://api.entur.io/journey-planner/v3/graphql';
  const lunsj = PLACE_CATS.find(c => c.label === 'lunsj').amenities;
  return {
    nå: () => Date.now(),
    async retninger(start, ramme) {
      try {
        const res = await utforsk({ posisjon: { lat: start.lat, lon: start.lon }, tid: new Date(ramme.tidligst).toISOString() }, { hent: hentEntur });
        const feilet = ((res && res.rapport && res.rapport.feiledeKall) || []).length > 0;
        const svar = ett.ettByttePer(res, { lat: start.lat, lon: start.lon }, 'retning');
        if (feilet && svar.ingen) return { status: 'feil', feil: 'utforskeren: kall feilet' };
        const rader = (svar.rader || []).slice().sort((a, b) => Math.min(...a.punkter.map(p => p.m ?? Infinity)) - Math.min(...b.punkter.map(p => p.m ?? Infinity)));
        return { status: 'ok', retninger: rader.map(r => ({ navn: r.retningNavn, punkter: spredt(r.punkter.filter(p => p.id && Number.isFinite(p.lat)), 3).map(p => ({ id: p.id, navn: p.navn || p.name, lat: p.lat, lon: p.lon, m: p.m })) })).filter(r => r.punkter.length >= 2) };
      } catch (e) { return { status: 'feil', feil: String(e && e.message || e) }; }
    },
    async opplevelser(stopp) {
      try {
        const r = await ok.hentOpplevelser(stopp, { hent: { json, tekst, smil: async () => ({ rader: [], mangler: true }) } });
        if (!r) return { status: 'feil', liste: [] };
        const alleFeil = ['turrute', 'miljodir', 'wikidata'].every(k => r.status && r.status[k] === 'feil');
        return { status: alleFeil ? 'feil' : (r.liste.length ? 'ok' : 'tom'), liste: r.liste, kilder: r.status };
      } catch (e) { return { status: 'feil', liste: [], feil: String(e && e.message || e) }; }
    },
    async steder(sted, radius) {
      try { const s = await fetchNearbyPlaces(sted.lat, sted.lon, lunsj, 12, radius); return s.length ? { status: 'ok', steder: s } : { status: 'tom', steder: [] }; }
      catch (e) { return { status: 'feil', feil: String(e && e.message || e), steder: [] }; }
    },
    async gå(fra, til) {
      const linje = await fetchWalkRoute({ lat: fra.lat, lon: fra.lon }, { lat: til.lat, lon: til.lon });
      const mål = linje && linje.length ? measurePath(linje) : null;
      return mål && Number.isFinite(mål.total) ? { status: 'ok', m: mål.total, polylinje: linje } : { status: 'mangler' };
    },
    async kollektiv(fra, til, ms, n) {
      // Samme argumentliste som reisesøkGql (src/reisebekreftelse.js): minimal, keepTime, coach, ider.
      const f = fra.id ? fra.id : { lat: fra.lat, lon: fra.lon }, t = til.id ? til.id : { lat: til.lat, lon: til.lon };
      const q = tripGQL(f, t, null, n, 1.3, ms, true, true, true, false, false, false, false, true);
      try {
        const j = await hentEntur('pakker: kollektiv', { url: URL, method: 'POST', body: JSON.stringify({ query: q }) });
        if (j && j.errors && j.errors.length) return { status: 'feil', feil: 'GraphQL: ' + String(j.errors[0].message).slice(0, 160) };
        return { status: 'ok', mønstre: (j && j.data && j.data.trip && j.data.trip.tripPatterns) || [] };
      } catch (e) { return { status: 'feil', feil: String(e && e.message || e) }; }
    },
  };
}

/* ── Hovedprogram ─────────────────────────────────────────────────────── */
const STARTPUNKT = { mortensrud: 'mortensrud_dag', nesttun: 'nesttun_dag', ranheim: 'ranheim_dag', tretten: 'tretten_dag' };
export async function main(argv = process.argv.slice(2)) {
  // --sammendrag fil.json: skriv markdown-sammendraget av et tidligere resultat (uten nett).
  const si = argv.indexOf('--sammendrag');
  if (si >= 0) { console.log(sammendragMd(JSON.parse(fs.readFileSync(argv[si + 1], 'utf8')))); return null; }
  const arg = (k, std) => { const i = argv.indexOf('--' + k); return i >= 0 ? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true) : std; };
  const live = argv.includes('--live'), mock = argv.includes('--mock');
  if (!live && !mock) { console.error('Bruk --live, --mock eller --sammendrag fil.json'); process.exit(2); }
  const valgte = String(arg('start', Object.keys(STARTPUNKT).join(','))).split(',').map(s => s.trim()).filter(Boolean);
  const ut = String(arg('ut', 'scratchpad/data'));
  const { lastOpptak } = await import('../tests/fixtures/entur/avspilling.js');
  const kilder = live ? await liveKilder() : (await import('../tests/fixtures/pakker/konstruerteKilder.js')).konstruerteKilder();
  const nå = Date.now(), dag = nesteLørdag(nå);
  const resultat = { kjørt: new Date(nå).toISOString(), modus: live ? 'live' : 'mock (konstruerte kilder, ingen nett)', antakelser: ANTAKELSER, retursøk: RETURSØK,
    miljø: { tz: process.env.TZ || null, geoapifyNøkkelFinnes: !!process.env.VITE_GEOAPIFY_KEY, noder: process.version }, startpunkter: [] };
  for (const navn of valgte) {
    if (!STARTPUNKT[navn]) { console.error('ukjent startpunkt: ' + navn); continue; }
    const pos = lastOpptak(STARTPUNKT[navn]).scenario.posisjon;
    const ramme = { ...dag, maksGangMin: ANTAKELSER.maksGangMin, gangbufferMin: ANTAKELSER.gangbufferMin, gangtempo: ANTAKELSER.gangtempo, antallOpplevelser: 2, måltid: 'lunsj' };
    console.error(`▶ ${navn} ${dag.dato}`);
    resultat.startpunkter.push({ navn, ...(await kjørStart({ navn, lat: pos.lat, lon: pos.lon }, ramme, kilder)) });
  }
  fs.mkdirSync(ut, { recursive: true });
  fs.writeFileSync(path.join(ut, 'pakker-resultat.json'), JSON.stringify(resultat, null, 2));
  const md = sammendragMd(resultat);
  fs.writeFileSync(path.join(ut, 'pakker-sammendrag.md'), md);
  console.log(md);
  return resultat;
}

// Under vite-node er argv[1] vite-node selv (skriptet er fjernet fra argv), så hovedprogrammet kjennes på flaggene. Aldri under vitest.
const _erHovedprogram = !process.env.VITEST && (process.argv.includes('--live') || process.argv.includes('--mock') || process.argv.includes('--sammendrag')
  || (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])));
if (_erHovedprogram) main().catch(e => { console.error(e); process.exit(1); });
