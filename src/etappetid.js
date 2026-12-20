/**
 * ETAPPETID (v1.218.611) — ÉN definisjon av når en etappe starter/slutter og når et reiseforslag er framme.
 * Enturs `expected…Time` (sanntid) foran `aimed…Time` (rutetid); siste etappes slutt er ankomsten, aldri start + varighet.
 * Lå før som private kopier i `hjemover.js`, `reiseTil.js`, `opplevelser.js` og (ny i v1.218.610) avstigningsvurderingen — som lett driver fra hverandre.
 * Ren, uten importer. Gir NaN når tiden mangler.
 */
export const legStart = l => Date.parse(l && (l.expectedStartTime || l.aimedStartTime));
export const legSlutt = l => Date.parse(l && (l.expectedEndTime || l.aimedEndTime));
/** Når reiseforslaget (tripPattern) er framme: siste etappes slutt, eller NaN. */
export const framme = tp => { const l = (tp && tp.legs) || []; return l.length ? legSlutt(l[l.length - 1]) : NaN; };
