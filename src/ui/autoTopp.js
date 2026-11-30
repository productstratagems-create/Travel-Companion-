/**
 * Fast topp i Auto-visningen (v1.218.348): tittel, kart, ↻ ⋮ og stoppnavnet står fast
 * mens lista ruller under; kartet krymper med rullingen og stoppnavnet blir stående.
 * Mønsteret Google Maps, Citymapper og Apple Maps bruker (kart + liste som glir).
 *
 * KARTHØYDE = clamp(MIN, FULL − scrollY, FULL). FULL er kartets naturlige høyde ved
 * scrollY = 0 (4:3 eller 16:9, målt, ikke antatt). Bare høyden styres her; hva kartet
 * viser, hvordan det rammes inn og rangeringen er uberørt (kartregler §4).
 */
export const KART_MIN_PX = 84;

/** Ren: høyden kartet skal ha ved denne rullingen, eller null (naturlig høyde). */
export function kartHøyde(scrollY, full, min = KART_MIN_PX) {
  if (!Number.isFinite(scrollY) || !Number.isFinite(full) || full <= min) return null;
  if (scrollY <= 0) return null;
  return Math.round(Math.max(min, Math.min(full, full - scrollY)));
}

let _bundet = false, _full = null, _tid = 0, _ramme = 0;

function _oppdater() {
  _ramme = 0;
  const v = document.getElementById('v-auto');
  const kart = document.getElementById('auto-map');
  const topp = document.getElementById('auto-topp');
  if (!v || !kart || !topp || v.style.display === 'none') return;
  const synlig = kart.offsetParent !== null && !kart.classList.contains('expanded');
  const y = window.scrollY || document.documentElement.scrollTop || 0;
  if (!synlig || y <= 0) {
    topp.style.removeProperty('--auto-kart-h');
    if (synlig) _full = kart.offsetHeight;   // naturlig høyde, målt ved y = 0
    return;
  }
  if (_full == null || !topp.style.getPropertyValue('--auto-kart-h')) _full = _full || kart.offsetHeight;
  const h = kartHøyde(y, _full);
  if (h == null) topp.style.removeProperty('--auto-kart-h');
  else topp.style.setProperty('--auto-kart-h', h + 'px');
  // Kartet tegnes på nytt først når rullingen har stoppet, ikke hver ramme.
  clearTimeout(_tid);
  _tid = setTimeout(() => { if (window._invalidateAutoMap) window._invalidateAutoMap(); }, 140);
}

/** Bindes én gang ved oppstart. Passiv scroll-lytter, én rAF per ramme. */
export function bindAutoTopp() {
  if (_bundet || typeof window === 'undefined') return;
  _bundet = true;
  window.addEventListener('scroll', () => { if (!_ramme) _ramme = requestAnimationFrame(_oppdater); }, { passive: true });
  // Kartformen (4:3 / 16:9) eller bredden endres: målet gjelder på nytt.
  window.addEventListener('resize', () => { _full = null; });
}
