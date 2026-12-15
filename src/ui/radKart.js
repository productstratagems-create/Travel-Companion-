/**
 * KART ↔ RAD (Reisekort iterasjon 11, v1.218.553): et trykk på en avgangsbrikke på kartet viser raden den gjelder i kortet.
 * Brikken og raden bærer samme to fakta, linje og avgangstid (`data-linje`, `data-ms`); ingen ny data og ingen gjetting: finnes ikke raden (filtrert bort, i «du ikke rekker»-folden), skjer ingenting. Ren DOM-hjelp.
 */
export const RAD_TOL_MS = 30000;

/** Raden (`.at-rad`) med samme linje og avgang innen toleransen; nærmeste i tid. Null ved ingen treff. */
export function finnRadEl(rot, { linje, ms } = {}) {
  if (!rot || !linje || !Number.isFinite(ms)) return null;
  let best = null, bestD = Infinity;
  rot.querySelectorAll('.at-rad[data-ms]').forEach(el => {
    if (el.dataset.linje !== String(linje)) return;
    const d = Math.abs(Number(el.dataset.ms) - ms);
    if (d <= RAD_TOL_MS && d < bestD) { best = el; bestD = d; }
  });
  return best;
}

/** Uthev raden en stund og scroll den til syne. Uthevingen fjernes av seg selv. */
export function visRadEl(el, varighetMs = 1500) {
  if (!el) return;
  el.classList.add('rad-markert');
  if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  setTimeout(() => el.classList.remove('rad-markert'), varighetMs);
}
