/**
 * VIA-KJEDE (v1.218.501): «fra → via → til» som to vanlige reisesøk, kjedet på via-stedet. Reserve når Enturs eget via-søk svarer tomt eller avvises —
 * brukeren fikk en tom liste uten forklaring. Rent: søkene er injiserte (`hentA(atMs)`, `hentB(atMs)` → tripPatterns). Ingen nett, state eller DOM.
 * Samme form som Enturs tripPatterns ({ duration, legs }), så tavla og avgangsdetaljene virker uendret; reisen merkes `_via`.
 */
export const VIA_MIN_BYTTE_MIN = 2;      // minste tid på via-stedet mellom ankomst og neste avgang (som sjekk-reisen)
export const VIA_MAKS_START = 3;         // høyst så mange første-halvdeler kjedes (høyst 1 + 3 = 4 søk)

const ms = s => (s ? Date.parse(s) : NaN);
const start = l => ms(l.expectedStartTime || l.aimedStartTime), slutt = l => ms(l.expectedEndTime || l.aimedEndTime);
const kollektiv = tp => ((tp && tp.legs) || []).filter(l => l && l.mode && l.mode !== 'foot');
const førsteMs = tp => { const l = (tp.legs || []).find(x => x && Number.isFinite(start(x))); return l ? start(l) : NaN; };
const sisteMs = tp => { const l = (tp.legs || []).slice().reverse().find(x => x && Number.isFinite(slutt(x))); return l ? slutt(l) : NaN; };
/** Gange på via-stedet uten noe å gå (< 1 min) hører ikke hjemme midt i en reise. */
const kort = l => l && l.mode === 'foot' && Number.isFinite(start(l)) && Number.isFinite(slutt(l)) && slutt(l) - start(l) < 60_000;

/** Slår to delreiser sammen til én: etappene etter hverandre, uten tomme gå-biter i skjøten. */
export function skjøt(a, b, viaNavn) {
  const la = (a.legs || []).slice(), lb = (b.legs || []).slice();
  if (kort(la[la.length - 1])) la.pop();
  if (kort(lb[0])) lb.shift();
  const legs = la.concat(lb), tp = { legs, _via: viaNavn || true, _viaKjede: true };
  const t0 = førsteMs(tp), t1 = sisteMs(tp);
  tp.duration = Number.isFinite(t0) && Number.isFinite(t1) ? Math.round((t1 - t0) / 1000) : (a.duration || 0) + (b.duration || 0);
  return tp;
}

/**
 * @param hentA (atMs) → fra→via-reiser fra atMs;  hentB (atMs) → via→til-reiser fra atMs
 * @returns {{ reiser: object[], anrop: number }} sortert på ankomst; tom liste når ingen kjede finnes (via-stedet ligger ikke på en rimelig reise)
 */
export async function viaKjede(hentA, hentB, atMs, { viaNavn = null, minBytteMin = VIA_MIN_BYTTE_MIN, maks = VIA_MAKS_START } = {}) {
  let anrop = 1;
  const A = ((await hentA(atMs)) || []).filter(tp => kollektiv(tp).length && Number.isFinite(sisteMs(tp))).sort((x, y) => førsteMs(x) - førsteMs(y)).slice(0, maks);
  const ut = [], sett = new Set();
  for (const a of A) {
    const fra = sisteMs(a) + minBytteMin * 60_000; anrop++;
    const b = ((await hentB(fra)) || []).filter(tp => kollektiv(tp).length && førsteMs(tp) >= fra).sort((x, y) => førsteMs(x) - førsteMs(y))[0];
    if (!b) continue;
    const tp = skjøt(a, b, viaNavn), nøkkel = førsteMs(tp) + '>' + sisteMs(tp);
    if (!sett.has(nøkkel)) { sett.add(nøkkel); ut.push(tp); }
  }
  return { reiser: ut.sort((x, y) => sisteMs(x) - sisteMs(y)), anrop };
}
