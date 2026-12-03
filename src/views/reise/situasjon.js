/**
 * REISE: TILSTANDSMODELLEN (ren, uten DOM, kart og tilstand). Avgjør hvilken av de sju presentasjonssituasjonene visningen er i.
 *
 *   DISCOVER   finne en reisemulighet          SELECTED   en reise er valgt (ikke startet)
 *   APPROACHING på vei til avgangen            ONBOARD    om bord
 *   TRANSFER   bytte                           ARRIVING   nærmer seg målet
 *   COMPLETED  reisen er ferdig                UNKNOWN    aktiv reise uten grunnlag for fase (ikke en av de sju: ingen falske overganger)
 *
 * FAKTA HOLDES ADSKILT (aldri blandet til én «sannhet»):
 *   valgt        brukeren har valgt en reise (en avgang), men ikke startet den       → SELECTED
 *   aktiv        reisen er startet (state.jny finnes)                                → resten
 *   hypotese     appen gjetter et mål; er ALDRI en valgt reise                       → ingen effekt
 *   fase         hvor i en aktiv reise vi er, fra klokke/rutetid (utledet i inngang.js): vent | ombord | bytte | framme | ferdig
 *   ombord       ombord() sitt signal: ombord | ombord-tvil | vet-ikke               → bare BEKREFTELSE, aldri situasjon
 *   bevegelse    moving/stationary/…                                                 → ingen effekt: «moving» er ikke «går», og «går» er ikke «bekreftet»
 *   posisjon     posState(): påvirker bare «rekker du den» (`rekker`), aldri situasjonen
 *   sanntid      liveness(): påvirker bare merket «sanntid» / «etter rutetid»
 *
 * RO: en posisjonsfiks kan aldri skifte situasjon. Brukerhandlinger (velg, avvelg, start, avslutt) gjelder umiddelbart; datadrevne skifter
 * (APPROACHING→ONBOARD, ONBOARD→TRANSFER/ARRIVING/COMPLETED …) må holde i DWELL_MS før de gjelder, og går bare langs LOVLIG.
 */
import { canCatch } from '../../reiseberegning.js';
import { GRÅ_POS } from '../../position.js';

export const SITUASJON = Object.freeze({ DISCOVER: 'DISCOVER', SELECTED: 'SELECTED', APPROACHING: 'APPROACHING', ONBOARD: 'ONBOARD', TRANSFER: 'TRANSFER', ARRIVING: 'ARRIVING', COMPLETED: 'COMPLETED', UNKNOWN: 'UNKNOWN' });
const S = SITUASJON;
export const FASER = Object.freeze(['vent', 'ombord', 'bytte', 'framme', 'ferdig']);
/** Hvor lenge et datadrevet skifte må holde før det gjelder (ro: ingen blafring på én tikk). */
export const DWELL_MS = 8000;

/** Lovlige overganger (fra → til). Å bli i samme situasjon er alltid lovlig og står ikke her. UNKNOWN kan nås fra og gå til alle aktive situasjoner. */
export const LOVLIG = Object.freeze({
  [S.DISCOVER]: [S.SELECTED],
  [S.SELECTED]: [S.DISCOVER, S.APPROACHING],
  [S.APPROACHING]: [S.DISCOVER, S.ONBOARD, S.UNKNOWN],
  [S.ONBOARD]: [S.TRANSFER, S.ARRIVING, S.COMPLETED, S.DISCOVER, S.UNKNOWN],
  [S.TRANSFER]: [S.ONBOARD, S.ARRIVING, S.COMPLETED, S.DISCOVER, S.UNKNOWN],
  [S.ARRIVING]: [S.COMPLETED, S.DISCOVER, S.UNKNOWN],
  [S.COMPLETED]: [S.DISCOVER],
  [S.UNKNOWN]: [S.DISCOVER, S.APPROACHING, S.ONBOARD, S.TRANSFER, S.ARRIVING, S.COMPLETED],
});
// Brukerdrevne skifter gjelder umiddelbart; alt annet (datadrevet) må holde i DWELL_MS.
const BRUKERDREVET = new Set(['DISCOVER>SELECTED', 'SELECTED>DISCOVER', 'SELECTED>APPROACHING', 'APPROACHING>DISCOVER', 'ONBOARD>DISCOVER', 'TRANSFER>DISCOVER', 'ARRIVING>DISCOVER', 'COMPLETED>DISCOVER', 'UNKNOWN>DISCOVER']);
const FASE_TIL_SITUASJON = { vent: S.APPROACHING, ombord: S.ONBOARD, bytte: S.TRANSFER, framme: S.ARRIVING, ferdig: S.COMPLETED };

/**
 * Hva fakta sier akkurat nå (ingen historikk, ingen hysterese).
 * @returns {{situasjon, grunn, bekreftelse, sanntidMerke, gangBekreftet, grunnlag}}
 *   bekreftelse: ONBOARD 'bekreftet' (ombord) | 'usikker' (ombord-tvil) | 'rutetid' (intet signal); COMPLETED 'bekreftet' (avstigning bekreftet) | 'beregnet'; ellers 'valgt' / 'beregnet' / null.
 */
export function utled(i) {
  const f = i || {};
  const aktiv = !!f.aktiv, valgt = !!f.valgt;
  const grunnlag = { valgt, aktiv, fase: f.fase || null };
  const sanntidMerke = f.sanntid === 'fersk' ? 'sanntid' : 'rutetid';
  const ut = (situasjon, grunn, bekreftelse = null) => ({ situasjon, grunn, bekreftelse, sanntidMerke, gangBekreftet: false, grunnlag });   // gangBekreftet er alltid false: ingen bevegelsesbasert gangantakelse i denne modellen
  if (!aktiv) return valgt ? ut(S.SELECTED, 'valgt-reise', 'valgt') : ut(S.DISCOVER, 'ingen-valgt');
  if (!FASER.includes(f.fase)) return ut(S.UNKNOWN, 'mangler-grunnlag');
  const sit = FASE_TIL_SITUASJON[f.fase];
  if (sit === S.ONBOARD) return ut(sit, 'etappe-i-gang', f.ombord === 'ombord' ? 'bekreftet' : f.ombord === 'ombord-tvil' ? 'usikker' : 'rutetid');
  if (sit === S.COMPLETED) return ut(sit, 'ferdig', f.avstigningBekreftet ? 'bekreftet' : 'beregnet');
  return ut(sit, 'fase-' + f.fase, sit === S.APPROACHING ? 'valgt' : 'beregnet');
}

/** Utgangspunkt uten historikk. */
export function ny() { return { situasjon: null, siden: null, kandidat: null, kandidatSiden: null, grunn: null, bekreftelse: null, sanntidMerke: 'rutetid', gangBekreftet: false, avvist: null, grunnlag: null }; }

/**
 * Neste modelltilstand fra forrige + fakta. Muterer ikke `forrige`. Posisjon og bevegelse leses ikke her (se overskriften).
 * @param opt.gjenopprett  true ved innstegning i Reise: det som faktisk er (f.eks. en reise startet i Underveis) godtas direkte uten lovlig-sjekk og uten dwell.
 */
export function avgjør(forrige, inn, nå, opt = {}) {
  const u = utled(inn), t = Number.isFinite(nå) ? nå : (inn && inn.nå) || Date.now();
  const ta = (situasjon, ekstra = {}) => ({ ...ny(), situasjon, siden: forrige && forrige.situasjon === situasjon && forrige.siden != null ? forrige.siden : t, grunn: u.grunn, bekreftelse: u.bekreftelse, sanntidMerke: u.sanntidMerke, gangBekreftet: false, grunnlag: u.grunnlag, ...ekstra });
  if (!forrige || !forrige.situasjon || opt.gjenopprett) return ta(u.situasjon);
  const nå_ = forrige.situasjon;
  if (u.situasjon === nå_) return ta(nå_);                                        // samme situasjon: bare merkene (bekreftelse, sanntid) følger fakta
  if (!LOVLIG[nå_].includes(u.situasjon)) return { ...forrige, ...{ grunn: 'ulovlig-overgang', avvist: u.situasjon, kandidat: null, kandidatSiden: null, bekreftelse: forrige.bekreftelse, sanntidMerke: u.sanntidMerke } };
  if (BRUKERDREVET.has(nå_ + '>' + u.situasjon)) return ta(u.situasjon);
  // datadrevet: kandidaten må holde uavbrutt i DWELL_MS
  const siden = forrige.kandidat === u.situasjon && Number.isFinite(forrige.kandidatSiden) ? forrige.kandidatSiden : t;
  if (t - siden >= DWELL_MS) return ta(u.situasjon);
  return { ...forrige, kandidat: u.situasjon, kandidatSiden: siden, avvist: null, bekreftelse: forrige.bekreftelse, sanntidMerke: u.sanntidMerke };
}

/**
 * «Rekker du den?» — bare med god posisjon og kjent gangtid (grå/utløpt/manglende posisjon gir 'vet-ikke', aldri «rekker ikke» av stillhet).
 * Selve regelen er appens ene definisjon (`canCatch`).
 * @returns 'rekker' | 'rekker-ikke' | 'vet-ikke'
 */
export function rekker({ avgangMs, gangMin, posisjon, nå }) {
  const p = posisjon;
  if (!p || !p.usable || p.grå || GRÅ_POS.has(p.kind)) return 'vet-ikke';
  if (!Number.isFinite(avgangMs) || !Number.isFinite(gangMin)) return 'vet-ikke';
  return canCatch(avgangMs, gangMin, nå) ? 'rekker' : 'rekker-ikke';
}
