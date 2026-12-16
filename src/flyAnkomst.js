/**
 * «VÆRE VED FLYPLASSEN KL. X» (v1.218.561, flyplass steg 3). Brukeren sier når hun må være ved flyplassen; appen sier når hun må reise.
 * Entur-wrapperen `tripGQL` støtter ikke `arriveBy` (se src/pakker/konstanter.js): vi søker FRAMOVER i flere vinduer før fristen og filtrerer på reisens FAKTISKE ankomst — som
 * sjekk-reisen (`src/reiseSjekk.js`, «startavgangene nærmest ønsket tid»). Søket er ikke uttømmende (en sen avgang mellom to vinduer kan gå glipp av), og det sies i teksten.
 * APPEN ANTAR INGENTING om innsjekk eller sikkerhetskontroll og kjenner ikke flytiden: tiden brukeren skriver ER tiden hun må være ved flyplassen. Ren.
 */
import { reiseRader } from './reiseTil.js';
import { clk } from './ui/fmt.js';

/** Hvor mange timer FØR fristen hvert framover-søk starter (de nærmeste først i tid): 4 søk. */
export const FLY_VINDU_TIMER = [4, 2.5, 1.5, 1];
/** Høyst så mange reiser vises. */
export const FLY_MAKS = 3;
const H = 3600000, M = 60000;

/** «07:30» → ms for neste forekomst (i dag, ellers i morgen); ugyldig → null. */
export function flyFristMs(hhmm, nå) {
  const m = typeof hhmm === 'string' ? hhmm.match(/^([01]\d|2[0-3]):([0-5]\d)$/) : null;
  if (!m || !Number.isFinite(nå)) return null;
  const d = new Date(nå); d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return d.getTime() > nå ? d.getTime() : d.getTime() + 24 * H;
}

/** Starttidene for framover-søkene: aldri før nå, aldri på/etter fristen, uten dubletter. Frist i fortiden → []. */
export function søkevinduer(senestMs, nå) {
  if (!Number.isFinite(senestMs) || !Number.isFinite(nå) || senestMs <= nå) return [];
  const ut = [];
  for (const h of FLY_VINDU_TIMER) { const t = Math.max(senestMs - h * H, nå); if (t < senestMs && !ut.includes(t)) ut.push(t); }
  return ut;
}

/**
 * Reisene som er framme innen fristen, den SENESTE du kan ta først (høyst FLY_MAKS). `tps` = Enturs tripPatterns fra alle vinduene (dubletter fjernes av `reiseRader`).
 * @returns [{ linjer, bytter, avgangMs, ankMs, margMin, tp }]
 */
export function senesteReiser(tps, senestMs, nå) {
  if (!Array.isArray(tps) || !Number.isFinite(senestMs)) return [];
  return reiseRader(tps, nå, null)
    .filter(r => r.type === 'kollektiv' && Number.isFinite(r.ank) && r.ank <= senestMs && r.gåOm >= 0)
    .sort((a, b) => b.ank - a.ank).slice(0, FLY_MAKS)
    .map(r => {
      const l = (r.tp && r.tp.legs || []).find(x => x && x.mode && x.mode !== 'foot'), t = l && (l.expectedStartTime || l.aimedStartTime);
      return { ...r, avgangMs: t ? Date.parse(t) : null, ankMs: r.ank, margMin: Math.floor((senestMs - r.ank) / M) };   // hele reiseRader-raden (kombiKall/«åpne» trenger tp)
    });
}

/** «Reis senest kl. 07:00 — framme 07:35 · 25 min før». Ren. */
export function senestTekst(r) {
  if (!r || !Number.isFinite(r.avgangMs) || !Number.isFinite(r.ankMs)) return '';
  return 'Reis senest kl. ' + clk(r.avgangMs) + ' — framme ' + clk(r.ankMs) + (Number.isFinite(r.margMin) ? ' · ' + r.margMin + ' min før' : '');
}
