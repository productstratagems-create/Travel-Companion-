/**
 * «MEST BRUKT» PÅ HJEM: nylig vektet + situasjon (v1.218.511). Ren — ingen state/DOM; tid og nærstopp injiseres.
 * Før: livstidssummer + 5 for stjerne, uten tid/sted → listen endret seg nesten aldri. Nå: nyere reiser teller mer,
 * strekninger som passer NÅ (2-timers vindu, hverdag/helg) og som starter ved et stopp i nærheten løftes, og kortet sier hvorfor.
 * Tallene er HYPOTESER (ikke kalibrert mot ekte bruk). Nedtoningen er per vane-oppføring (én `lastUsed` per oppføring), ikke per tur.
 */
import { strekningsnøkkel } from './strekningsnøkkel.js';
import { erHelgLik } from './dagtype.js';

export const MEST_HALVERING_DAGER = 30;   // vekten halveres for hver 30. dag siden sist
export const STJERNE_BONUS = 2;           // var 5: en stjerne løfter, men låser ikke
export const SITUASJON_BONUS = 1;         // ×2 for oppføringer som passer nå
export const UTENFOR_SITUASJON = 0.25;    // de andre teller fortsatt, bare mindre
export const STED_BONUS = 1.5;            // «fra» er et stopp i nærheten
export const VALG_VEKT = 0.4;             // en åpnet rute (api/ruteValg.js) teller 0,4 av en bekreftet reise (v1.218.535)

const DAG = 86_400_000, norm = s => String(s || '').trim().toLowerCase();
const forfall = (sist, nå) => (Number.isFinite(sist) && sist > 0 ? Math.pow(0.5, Math.max(0, nå - sist) / (MEST_HALVERING_DAGER * DAG)) : 1);
/** 2-timers vindu ±1 (sirkulært over midnatt) og samme dagtype. */
const passerNå = (e, nå) => {
  const b = Math.floor(new Date(nå).getHours() / 2), d = Math.abs((Number.isFinite(e.bucket) ? e.bucket : -99) - b);
  return !!e.isWeekend === erHelgLik(nå) && Math.min(d, 12 - d) <= 1;
};

/**
 * @param kand {fra, til}  kandidat fra routeShortcuts; @param hist/favs som lagret; @param nå ms; @param nær Set med små bokstaver: navn på stopp i nærheten (tom = ukjent)
 * @returns {{ score:number, grunn:string }}
 */
export function mestScore({ kand, hist = [], favs = [], valg = [], nå = Date.now(), nær = null }) {
  const k = strekningsnøkkel(kand.fra, kand.til);
  let score = 0, antall = 0, passer = 0, stjerne = false, åpnet = false;
  for (const e of hist) {
    if (!e || !e.fromName || !e.toName || strekningsnøkkel(e.fromName, e.toName) !== k) continue;
    const v = e.count || 0; if (!v) continue;
    const p = passerNå(e, nå);
    antall += v; if (p) passer += v;
    score += v * forfall(e.lastUsed, nå) * (p ? 1 + SITUASJON_BONUS : UTENFOR_SITUASJON);
  }
  for (const f of favs) {
    if (!f || f.type === 'timed' || !f.from || !f.to || strekningsnøkkel(f.from, f.to) !== k) continue;
    stjerne = true; score += (f.uses || 0) * forfall(f.lastUsedAt || f.createdAt, nå) + STJERNE_BONUS;
  }
  // Åpnede ruter (v1.218.535): lav vekt per åpning. FRECENCY som Firefox (bevist for «mest brukt»): total × gjennomsnittlig ferskhet av et utvalg siste åpninger — så en rute du har åpnet MANGE ganger og nylig rangeres høyt, mens mange gamle åpninger plus én fersk ikke later som de er ferske. Ingen tak på antallet.
  for (const e of valg) {
    if (!e || !e.fromName || !e.toName || strekningsnøkkel(e.fromName, e.toName) !== k) continue;
    åpnet = true;
    const tider = Array.isArray(e.tider) && e.tider.length ? e.tider : [e.lastUsed];
    const snitt = tider.reduce((a, t) => a + forfall(t, nå), 0) / tider.length;
    score += Math.max(1, e.antall || 1) * VALG_VEKT * snitt;
  }
  const nærHer = !!(nær && nær.size && nær.has(norm(kand.fra)));
  if (nærHer) score *= STED_BONUS;
  // INGEN TELLINGER på kortene (v1.218.512): «reist 9 ganger» er en måling, ikke noe brukeren trenger for å velge — bare hvorfor den står der.
  const deler = [];
  if (stjerne) deler.push('stjernemerket');
  if (passer) deler.push('passer nå'); else if (nærHer) deler.push('starter nær deg');
  if (!deler.length && åpnet && !antall) deler.push('åpnet nylig');   // bare åpninger bak: si det (åpnet er ikke reist)
  return { score, grunn: deler.join(' · ') };
}
