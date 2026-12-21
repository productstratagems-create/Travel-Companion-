/**
 * Låsen på reisen du sitter på.
 *
 * Rapportert: «Nå svitsjer den mellom stasjoner på en busslinje og en
 * tbanelinje under samme reise, det er ulogisk og gir ikke mening for et
 * menneske i tid og rom.»
 *
 * Tre grunner, lest i koden. Dommen (`ombord`) hadde ingen hukommelse og ble
 * regnet på nytt hvert sekund. Farten falt ved hvert stopp, dommen ble
 * `vet-ikke`, og «du er ved» falt tilbake til nærmeste stopp, som kunne være
 * T-banen. Og kandidatene kom fra tavla for stoppet som vises, så turen du
 * satt på kunne forsvinne når overskriften byttet stopp.
 *
 * Et menneske på en buss er på bussen til det går av. Låsen er det:
 *   LÅSES   når én tur følger deg (`ombord`), eller tvilen er avgjort av
 *           stoppene du har passert.
 *   HOLDES  gjennom stopp ved holdeplass og rødt lys, i inntil LÅS_STOPP_MS.
 *   SLIPPES når sporet går bort fra turen (du gikk av), turen er ved
 *           endestasjonen, eller du har stått stille for lenge.
 * En annen tur tar over bare etter at låsen er sluppet. Det er hysteresen.
 *
 * En bladmodul: ombord.js og haversine. Tersklene er valgt av resonnement og
 * ikke målt på en ekte tur. Reiseloggen (`ombord`, handling «låst» og
 * «sluppet») er bygget for å måle dem.
 */
import { metresBetween } from '../haversine.js';
import { iFart, nesteStopp, OMBORD_MAKS_AVVIK_M } from './ombord.js';

/** Så lenge du kan stå stille og fortsatt sitte på. Holdeplass, rødt lys, kø. */
export const LÅS_STOPP_MS = 3 * 60_000;
/** Så lenge sporet må gå bort fra turen før låsen slippes … */
export const LÅS_BRUDD_MS = 60_000;
/** … og med minst så mange fikser. Én dårlig fiks er ikke at du gikk av. */
export const LÅS_BRUDD_FIKSER = 3;
/** Et gjett som har holdt så lenge, i fart, og turen har passert minst så mange stopp siden, regnes som tolket (bekreftet uten spørsmål). Hypoteser, ikke målt (v1.218.598). */
/**
 * AVSTIGNING (v1.218.600): du er i gangfart ved et stopp på turen, og turen har rutetidsmessig FORLATT dette stopplet for minst AVSTIGNING_MS siden, men du er fortsatt der → du gikk av (bussen kjørte videre uten deg).
 * Å måle «borte fra ruta» virker ikke: noen få meter gange ligger langt innenfor OMBORD_MAKS_AVVIK_M. Raskere enn LÅS_BRUDD_MS; stillestående (< GANGFART_MIN_MS) og kjørefart slipper ikke.
 */
export const AVSTIGNING_MS = 30_000;
export const AVSTIGNING_VED_M = 100;
/** Avstigning skjer ved holdeplass/stasjon (v1.218.601): «stille» og «brudd» slipper bare ved et stopp på turen, ellers først etter en høy grense (en buss kan stå i kø/tunnel langt fra et stopp). */
export const LÅS_STILLE_HARD_MS = 15 * 60_000;
export const LÅS_BRUDD_VED_M = 250;
export const LÅS_BRUDD_HARD_MS = 3 * 60_000;
export const GANGFART_MIN_MS = 0.8;
/** AVSTIGNING KREVER ROLIG SPOR (v1.218.620): en som går av har ikke kjørt de siste AVSTIGNING_ROLIG_MS. Funnet på en ekte tur: et tog som bremset inn på plattformen ved Hellerud (93 s forsinket, så rutetabellen mente det alt hadde dratt) gikk i gangfart og ga falsk avstigning med fire stopp igjen. */
export const AVSTIGNING_ROLIG_MS = 15_000;
export const AVSTIGNING_ROLIG_MIN_SPENN_MS = 5_000;
/** Akselerasjon (v1.218.624): fikser nærmere enn dette teller som sammenhengende, og fartsøkningen over tre fikser må være minst dette (m/s) for å regnes som «tog som starter». */
export const AVSTIGNING_AKSEL_MAKS_DT_S = 2.5;
export const AVSTIGNING_AKSEL_MIN_MS = 0.8;
/** Ren: har sporet vært uten kjørefart de siste AVSTIGNING_ROLIG_MS, målt som avstand/tid mellom påfølgende fikser (ikke bare siste fartsmåling)? Krever ≥ 2 fikser som spenner minst AVSTIGNING_ROLIG_MIN_SPENN_MS. */
export function gangetSiste(spor, nå) {
  const f = (spor || []).filter(x => x && Number.isFinite(x.lat) && Number.isFinite(x.lon) && Number.isFinite(x.at) && x.at <= nå && nå - x.at <= AVSTIGNING_ROLIG_MS);
  if (f.length < 2 || f[f.length - 1].at - f[0].at < AVSTIGNING_ROLIG_MIN_SPENN_MS) return false;
  const fart = [];
  for (let i = 1; i < f.length; i++) {
    const dt = (f[i].at - f[i - 1].at) / 1000;
    if (dt > 0 && iFart(metresBetween(f[i - 1], f[i]) / dt)) return false;
    if (dt > 0 && dt <= AVSTIGNING_AKSEL_MAKS_DT_S) fart.push(metresBetween(f[i - 1], f[i]) / dt); else fart.length = 0;
  }
  /* ET TOG SOM ER I FERD MED Å STARTE ER IKKE EN SOM GÅR (v1.218.624): fra stillestand til kjørefart passerer toget gangfart, og rutetabellen (kallene til låsen er et øyeblikksbilde fra låsetidspunktet) sier at det «alt har dratt» når det er sent. Tre fikser på rad med stigende fart, minst AVSTIGNING_AKSEL_MIN_MS opp, og over stillestand: venter til farten har lagt seg. */
  const n = fart.length;
  if (n >= 3 && fart[n - 3] < fart[n - 2] && fart[n - 2] < fart[n - 1] && fart[n - 1] >= GANGFART_MIN_MS + 0.2 && fart[n - 1] - fart[n - 3] >= AVSTIGNING_AKSEL_MIN_MS) return false;
  return true;
}
const _tid = c => Date.parse((c && (c.expectedDepartureTime || c.aimedDepartureTime || c.expectedArrivalTime || c.aimedArrivalTime)) || '');
/** Ren: ligger posisjonen innen `radius` m av NOE stopp på turen (alle stopp, også passerte)? */
export function vedStoppIdag(k, f, radius = AVSTIGNING_VED_M) {
  const kall = (k && k.call && k.call.serviceJourney && k.call.serviceJourney.estimatedCalls) || [];
  if (!f || !Number.isFinite(f.lat) || !Number.isFinite(f.lon)) return false;
  const r = radius + (Number.isFinite(f.acc) ? Math.min(f.acc, 50) : 0);
  return kall.some(c => { const q = c && c.quay, sp = q && q.stopPlace, lat = sp && Number.isFinite(sp.latitude) ? sp.latitude : q && q.latitude, lon = sp && Number.isFinite(sp.longitude) ? sp.longitude : q && q.longitude;
    return Number.isFinite(lat) && Number.isFinite(lon) && metresBetween({ lat, lon }, f) <= r; });
}
/** Ren: er posisjonen innen AVSTIGNING_VED_M av et stopp på turen som turen forlot for ≥ AVSTIGNING_MS siden (høyst 3 min)? */
export function gikkAvVedStopp(k, f, nå) {
  const kall = (k && k.call && k.call.serviceJourney && k.call.serviceJourney.estimatedCalls) || [];
  return !!f && kall.some(c => {
    const t = _tid(c); if (!Number.isFinite(t) || nå - t < AVSTIGNING_MS || nå - t > 3 * 60_000) return false;
    const q = c.quay, sp = q && q.stopPlace, lat = sp && Number.isFinite(sp.latitude) ? sp.latitude : q && q.latitude, lon = sp && Number.isFinite(sp.longitude) ? sp.longitude : q && q.longitude;
    return Number.isFinite(lat) && Number.isFinite(lon) && metresBetween({ lat, lon }, f) <= AVSTIGNING_VED_M;
  });
}
export const TOLKET_MS = 90_000;
export const TOLKET_STOPP = 1;
const _tidK = c => Date.parse((c && (c.expectedDepartureTime || c.aimedDepartureTime || c.expectedArrivalTime || c.aimedArrivalTime)) || '');
/** Ren: skal et gjett nå regnes som tolket? */
export function tolketAvTid(lås, { nå, fartMS = null } = {}) {
  if (!lås || lås.kilde !== 'gjettet' || !Number.isFinite(lås.gjettetFra) || !Number.isFinite(nå)) return false;
  if (nå - lås.gjettetFra < TOLKET_MS || lås.stilleFra != null || !Number.isFinite(fartMS) || !iFart(fartMS)) return false;
  const kall = (lås.k && lås.k.call && lås.k.call.serviceJourney && lås.k.call.serviceJourney.estimatedCalls) || [];
  return kall.filter(c => { const t = _tidK(c); return t > lås.gjettetFra && t <= nå; }).length >= TOLKET_STOPP;
}

const _ok = f => f && Number.isFinite(f.lat) && Number.isFinite(f.lon) && Number.isFinite(f.at);

/** Fiksene der du var et annet sted enn turen skulle være. */
export function avvik(k, spor) {
  const ved = new Map(((k && k.forventet) || []).filter(Boolean).map(p => [p.at, p]));
  return (spor || []).filter(_ok).filter(f => {
    const p = ved.get(f.at);
    if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) return false;
    const acc = Number.isFinite(f.acc) ? f.acc : 0;
    return metresBetween(f, p) - acc > OMBORD_MAKS_AVVIK_M;
  });
}

const _kall = k => ((k && k.call && k.call.serviceJourney && k.call.serviceJourney.estimatedCalls) || [])
  .map(c => { const q = c.quay || {}, sp = q.stopPlace || {};
    return { lat: Number.isFinite(q.latitude) ? q.latitude : sp.latitude, lon: Number.isFinite(q.longitude) ? q.longitude : sp.longitude }; })
  .filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon));

/**
 * Korteste avstand i meter fra en fiks til strekningen mellom turens stopp.
 *
 * Rapportert: låsen slapp når T-banen, bussen eller trikken forlot en
 * stasjon. Avviket ble målt mot turens forventede PUNKT i tid. Sto bussen et
 * minutt ekstra, lå punktet 300–600 m foran deg på samme linje, og det så ut
 * som at du hadde gått av. Mot ruta er forsinkelse ikke avvik: du er på
 * strekningen, uansett hvor langt bak rutetiden.
 *
 * Rette linjer mellom stoppene. Det er grovt i svinger, derfor
 * OMBORD_MAKS_AVVIK_M (150 m) og fartskravet i `oppdaterLås`.
 */
export function avstandTilRute(kall, f) {
  if (!f || !Array.isArray(kall) || !kall.length) return Infinity;
  const kx = 111320 * Math.cos(f.lat * Math.PI / 180), ky = 110540;
  const xy = p => [(p.lon - f.lon) * kx, (p.lat - f.lat) * ky];
  let best = Infinity;
  for (let i = 0; i < kall.length; i++) {
    const [ax, ay] = xy(kall[i]);
    if (i === kall.length - 1) { best = Math.min(best, Math.hypot(ax, ay)); break; }
    const [bx, by] = xy(kall[i + 1]);
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

/**
 * Den siste sammenhengende rekka av fikser bort fra turen, som slutter i
 * den siste fiksen. Tom når den siste fiksen er på turen.
 */
/* RUTA: den ekte traséen når den er kjent, ellers rette streker mellom stoppene.
 * Rapportert (v1.218.21): «På T-banelinje 3 begynner appen å tro at bruker
 * plutselig er på tilstøtende busslinjer.» Målt mot Enturs trasé: 131 av 595
 * punkter på linje 3 ligger >150 m fra de rette strekene, ved Brynseng 300 m.
 * Du satt PÅ T-banen og så ut til å være utenfor ruta — og et gjett kunne da
 * byttes til en buss som gikk i nærheten. */
export function rutePunkter(k) {
  const f = k && k.form;
  if (Array.isArray(f) && f.length >= 2) return f.map(([lat, lon]) => ({ lat, lon }));
  return _kall(k);
}

export function sisteAvviksrekke(k, spor) {
  const fikser = (spor || []).filter(_ok);
  // Fra RUTA, ikke fra punktet i rutetiden (v1.217.1). Se `avstandTilRute`.
  const kall = rutePunkter(k);
  const bort = new Set(kall.length >= 2
    ? fikser.filter(f => avstandTilRute(kall, f) - (Number.isFinite(f.acc) ? f.acc : 0) > OMBORD_MAKS_AVVIK_M)
    : avvik(k, fikser));
  const ut = [];
  for (let i = fikser.length - 1; i >= 0 && bort.has(fikser[i]); i--) ut.unshift(fikser[i]);
  return ut;
}

/**
 * @param {object|null} lås {k, kilde: 'sikker'|'gjettet'|'valgt', stilleFra}
 * @param {{låstK?:object|null, vinner?:object|null, fartMS?:number|null, spor?:Array, nå:number}} o
 *   låstK   den låste turen, med forventet posisjon regnet ut på nytt mot sporet
 *   vinner  turen dommen peker på nå (én som følger deg, eller tvil avgjort)
 * @returns {{lås:object|null, hendelse:string|null}}
 */
export function oppdaterLås(lås, o) {
  const { låstK = null, vinner = null, vinnerKilde = 'sikker', fartMS = null, spor = [], lang = null, nå } = o || {};
  /* BRUDDET LESER DET LANGE SPORET når det finnes. Det korte er 12 fikser,
   * omtrent 12 s i appen, og kunne aldri spenne over LÅS_BRUDD_MS (60 s):
   * bruddet var i praksis av. Funnet da en mutant overlevde. */
  const bruddSpor = Array.isArray(lang) && lang.length >= LÅS_BRUDD_FIKSER ? lang : spor;
  if (lås) {
    const k = låstK || lås.k;
    /* ET GJETT KAN BYTTES når bevisene sier noe annet: en annen tur følger
     * deg alene (`sikker`), eller vinner på passerte stopp. Et valg du har
     * gjort selv (`valgt`), og en sikker lås, holdes. */
    // OG BARE NÅR GJETTET IKKE LENGER STEMMER: en linje som går ut fra samme
    // stasjon samtidig, tar ikke over så lenge du er på din egen rute.
    const utenfor = sisteAvviksrekke(k, spor).length > 0;
    if (lås.kilde === 'gjettet' && vinner && vinner.nøkkel !== k.nøkkel && vinnerKilde === 'sikker'
      && utenfor && nesteStopp(vinner, nå)) {
      return { lås: { k: vinner, kilde: 'sikker', stilleFra: null }, hendelse: 'byttet' };
    }
    if (!nesteStopp(k, nå)) return { lås: null, hendelse: 'sluppet:ende' };
    // EN STARTET REISE (v1.218.91): låsen kommer fra reisen du valgte, ikke
    // fra GPS — da slipper ikke GPS den heller. Bestilt: «Få visningen om
    // bord til å ta over uten GPS.» Den slippes ved endestasjonen over, eller
    // når du avslutter reisen.
    if (lås.kilde === 'reise') return { lås: { k, kilde: 'reise', stilleFra: null }, hendelse: null };
    // SAMMENHENGENDE, ikke summert. Funnet av funksjonsrutene (v1.216.2):
    // regelen telte alle avvikende fikser i sporet. To korte opphold ved
    // stopp som ligger tett ble til sammen «over 60 s og 3 fikser bort», og
    // låsen slapp på tog, buss, ekspressbuss og T-bane midt i turen. Nå
    // teller bare den siste sammenhengende rekka av avvik, fram til nå.
    // OG I GANGFART. Utenfor ruta i kjørefart, for eksempel der rette linjer
    // mellom stoppene skjærer en sving, er ikke at du gikk av.
    const rekke = sisteAvviksrekke(k, bruddSpor);
    // UKJENT FART ER IKKE STILLSTAND (v1.218.452): «du gikk av» og «du står stille» krever en KJENT, lav fart. Er farten ukjent (ingen fersk fiks: tunnel, bakgrunn), er det ingen observasjon å slippe låsen på.
    const kjentLav = Number.isFinite(fartMS) && !iFart(fartMS);
    // GIKK AV VED STOPPET: i gangfart, ved et stopp turen alt har forlatt (se `gikkAvVedStopp`).
    const gangfart = Number.isFinite(fartMS) && fartMS >= GANGFART_MIN_MS && !iFart(fartMS);
    const sist = (spor || []).filter(_ok).slice(-1)[0];
    if (gangfart && gangetSiste(spor, nå) && gikkAvVedStopp(k, sist, nå)) return { lås: null, hendelse: 'sluppet:avstigning' };
    const spennBort = rekke.length ? rekke[rekke.length - 1].at - rekke[0].at : 0;
    if (rekke.length >= LÅS_BRUDD_FIKSER && spennBort >= LÅS_BRUDD_MS && kjentLav
      && (vedStoppIdag(k, sist, LÅS_BRUDD_VED_M) || spennBort >= LÅS_BRUDD_HARD_MS)) {
      return { lås: null, hendelse: 'sluppet:brudd' };
    }
    const stilleFra = kjentLav ? (lås.stilleFra != null ? lås.stilleFra : nå) : null;   // ukjent eller rask fart: ingen kjent stillstand nå
    if (stilleFra != null && nå - stilleFra > LÅS_STOPP_MS && (vedStoppIdag(k, sist) || nå - stilleFra > LÅS_STILLE_HARD_MS)) return { lås: null, hendelse: 'sluppet:stille' };
    const holdt = { k, kilde: lås.kilde || 'sikker', stilleFra, gjettetFra: lås.gjettetFra };
    if (tolketAvTid(holdt, { nå, fartMS })) return { lås: { k, kilde: 'tolket', stilleFra, gjettetFra: lås.gjettetFra }, hendelse: 'tolket' };
    return { lås: holdt, hendelse: null };
  }
  /* INGEN NY LÅS PÅ EN TUR SOM ALT HAR FORLATT DETTE STOPPET (v1.218.623): rett etter at du gikk av på endestasjonen
   * (ekte tur, Mortensrud) fulgte GPS-hopp en tur som gikk 66 s tidligere, og appen sa «ombord» i 22 s. Samme definisjon
   * som avstigningen: `gikkAvVedStopp`. En tur du ikke rakk er ikke en tur du sitter på. */
  const sistFiks = (spor || []).filter(_ok).slice(-1)[0];
  if (vinner && nesteStopp(vinner, nå) && !gikkAvVedStopp(vinner, sistFiks, nå)) {
    return { lås: { k: vinner, kilde: vinnerKilde, stilleFra: null, gjettetFra: vinnerKilde === 'gjettet' ? nå : null }, hendelse: vinnerKilde === 'gjettet' ? 'gjettet' : 'låst' };
  }
  return { lås: null, hendelse: null };
}
