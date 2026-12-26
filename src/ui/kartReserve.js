/**
 * KARTET SVIKTER ALDRI HVITT (v1.218.718). Stadia (grunnkartet) svarer «Account Limit Exceeded» med en flis som er et gyldig BILDE — så Leaflets `tileerror` fyrer aldri,
 * og brukeren så et hvitt felt (skjermbilde 23:33). Derfor spør vi selv: én fast flis, med `fetch`, på oppstart, hvert 10. minutt og når appen blir synlig igjen. Svarer Stadia ikke
 * med 200 + bilde, står kartene på Kartverkets gråtonekart til Stadia virker igjen. Ren kjerne (tilstand + sjekk); DOM og fliser hører hjemme i `map.js`.
 * PROBE: Stadias eksakte svar ved overskredet grense, og at flisene har CORS, kan ikke prøves herfra. Vi leser bare statuskoden; en gyldig 200-flis med feiltekst kan vi ikke skille fra en ekte.
 */
export const SJEKK_FLIS = 'https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/10/541/276.png';   // z10 over Trondheim
export const RESERVE_URL = 'https://cache.kartverket.no/v1/wmts/1.0.0/topograatone/default/webmercator/{z}/{y}/{x}.png';
export const SJEKK_MS = 10 * 60000;

const _tilstand = { leverandør: 'stadia', sist: null, grunn: null };
const _lyttere = new Set();
let _iFlukt = false;
export const kartTilstand = () => ({ ..._tilstand });
export const påReserve = () => _tilstand.leverandør === 'kartverket';
export const onKartLeverandør = fn => { _lyttere.add(fn); return () => _lyttere.delete(fn); };
export function _nullstill() { _tilstand.leverandør = 'stadia'; _tilstand.sist = null; _tilstand.grunn = null; _iFlukt = false; }   // lyttere beholdes: map.js registrerer seg én gang ved innlasting

/** Én sjekk. Aldri to samtidig. `fetchFn` kan byttes i test. Gir { ok, grunn }. Endrer tilstanden og varsler bare ved bytte. */
export async function sjekkStadia({ fetchFn = (typeof fetch === 'function' ? fetch : null), nå = Date.now() } = {}) {
  if (_iFlukt || !fetchFn) return null;
  _iFlukt = true;
  let ok = false, grunn = null;
  try {
    const r = await fetchFn(SJEKK_FLIS + '?probe=' + nå, { mode: 'cors', cache: 'no-store', signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
    const type = (r.headers && r.headers.get && r.headers.get('content-type')) || '';
    if (!r.ok) grunn = r.status === 429 ? 'grense nådd (429)' : 'HTTP ' + r.status;
    else if (type && !/image\//.test(type)) grunn = 'ikke et bilde (' + type + ')';
    else ok = true;
  } catch (e) { grunn = e && (e.name === 'TimeoutError' || e.name === 'AbortError') ? 'tidsavbrudd' : 'nett eller CORS'; }
  finally { _iFlukt = false; }
  _tilstand.sist = nå;
  const ny = ok ? 'stadia' : 'kartverket', endret = ny !== _tilstand.leverandør;
  _tilstand.grunn = ok ? null : grunn; _tilstand.leverandør = ny;
  if (endret) _lyttere.forEach(fn => { try { fn(kartTilstand()); } catch { /* */ } });
  return { ok, grunn };
}

/** Starter sjekkene: nå, hvert SJEKK_MS og når siden blir synlig. Gir en stopper. */
export function startKartSjekk(doc = (typeof document !== 'undefined' ? document : null), opts = {}) {
  sjekkStadia(opts);
  const id = setInterval(() => sjekkStadia(opts), SJEKK_MS);
  const vis = () => { if (doc && doc.visibilityState === 'visible') sjekkStadia(opts); };
  if (doc) doc.addEventListener('visibilitychange', vis);
  return () => { clearInterval(id); if (doc) doc.removeEventListener('visibilitychange', vis); };
}
