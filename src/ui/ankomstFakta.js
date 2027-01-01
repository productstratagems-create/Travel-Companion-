/**
 * ANKOMST: STED OG TID HØRER SAMMEN (v1.218.820). Rapportert med skjermbilde: «→ målet ditt 16:21», men linja stopper på Oslo S 16:14 og 16:21 er tiden du er framme ETTER 7 min gange. Et sted og en tid fra to ulike steder ble lest som ett faktum.
 * Én definisjon, ren (ingen DOM/state): enten ankomsten er funnet PÅ linja ved mål-stoppet (én rad), eller den deles i avstigningen (stoppet linja går til, med tid og spor fra linja selv) og, bare når en gåtur følger, målet (gangminutter, sluttid og reisetid).
 *
 * @param {{påLinja:({navn:string,spor?:string,ms:number}|null), alight:({navn:string,spor?:string,ms:number}|null), finalMs:number, gåMin:(number|null), målNavn:string, min:(number|null)}} o
 * @returns {Array<{sted:string, spor:string, ms:number, min:(number|null), gå:(number|null)}>}
 */
export function ankomstRader(o) {
  const { påLinja, alight, finalMs, gåMin, målNavn, min } = o || {};
  const m = Number.isFinite(min) ? min : null;
  if (påLinja && Number.isFinite(påLinja.ms)) return [{ sted: påLinja.navn, spor: påLinja.spor || '', ms: påLinja.ms, min: m, gå: null }];
  if (alight && alight.navn && Number.isFinite(alight.ms)) {
    const gåVidere = Number.isFinite(gåMin) && gåMin > 0 && Number.isFinite(finalMs) && finalMs !== alight.ms;
    const rad1 = { sted: alight.navn, spor: alight.spor || '', ms: alight.ms, min: gåVidere ? null : m, gå: null };
    return gåVidere ? [rad1, { sted: målNavn, spor: '', ms: finalMs, min: m, gå: gåMin }] : [rad1];
  }
  return Number.isFinite(finalMs) ? [{ sted: målNavn, spor: '', ms: finalMs, min: m, gå: null }] : [];
}
