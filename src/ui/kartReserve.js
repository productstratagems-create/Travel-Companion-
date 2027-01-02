/**
 * KARTET SVIKTER ALDRI HVITT (v1.218.718). Stadia (grunnkartet) svarer «Account Limit Exceeded» med en flis som er et gyldig BILDE — så Leaflets `tileerror` fyrer aldri,
 * og brukeren så et hvitt felt (skjermbilde 23:33). Derfor spør vi selv: én fast flis, med `fetch`, på oppstart, hvert 10. minutt og når appen blir synlig igjen. Svarer Stadia ikke
 * med 200 + bilde, står kartene på Kartverkets gråtonekart til Stadia virker igjen. Ren kjerne (tilstand + sjekk); DOM og fliser hører hjemme i `map.js`.
 * PROBE: Stadias eksakte svar ved overskredet grense, og at flisene har CORS, kan ikke prøves herfra. Vi leser bare statuskoden; en gyldig 200-flis med feiltekst kan vi ikke skille fra en ekte.

 * BRUKEREN VELGER (v1.218.840): kartet er Stadia eller Kartverket (`t.kart`). Uten eget valg er det Kartverket (v1.218.841). Sjekken gjelder det valgte, og det andre er reserven. `kartVises()` er det ene svaret på hvilket kart som står nå.
 */
import { storage } from '../storage.js';

export const SJEKK_FLIS = 'https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/10/541/276.png';   // z10 over Trondheim
export const RESERVE_URL = 'https://cache.kartverket.no/v1/wmts/1.0.0/topograatone/default/webmercator/{z}/{y}/{x}.png';
/**
 * KARTET I GANGRUTA (v1.218.845): Norges grunnkart. Hvite gater, lyse bygninger og større gatenavn enn gråtonekartet, så ruta er det tydeligste på
 * skjermen. Mørkt tema bruker gråtoneutgaven: snur vi fargene på den andre, blir bakken brun. Tegnes på forespørsel (WMS, `no-store`), derfor bare her,
 * der utsnittet er lite, og derfor aldri i service workeren. `px` er bildets bredde; `opplosning` styrer hvor store navnene er.
 */
export const gangkartUrl = (mørk, px) => 'https://wms.geonorge.no/skwms1/wms.norges_grunnkart' + (mørk ? '_graatone' : '')
  + '?service=WMS&version=1.3.0&request=GetMap&layers=Norges_grunnkart' + (mørk ? '_graatone' : '') + '&styles=&crs=EPSG:3857&format=image/png&transparent=FALSE'
  + '&width=' + px + '&height=' + px + '&map_resolution=' + (px > GANG_FLIS ? 150 : 90) + '&bbox={bbox}';
/** Rutene er store (CSS-piksler): gatenavn kuttes ved rutekanten, så færre kanter er bedre. */
export const GANG_FLIS = 512;
export const SJEKK_MS = 10 * 60000;
const KART = {
  stadia: { navn: 'Stadia', flis: SJEKK_FLIS, andre: 'kartverket' },
  kartverket: { navn: 'Kartverket', flis: RESERVE_URL.replace('{z}', 10).replace('{y}', 276).replace('{x}', 541), andre: 'stadia' },
};

const _tilstand = { svikter: false, sist: null, grunn: null };
const _lyttere = new Set();
let _iFlukt = null;   // kartet det spørres om akkurat nå
/** Kartet når brukeren ikke har valgt selv (v1.218.841). */
export const STANDARD_KART = 'kartverket';
/** Kartet brukeren har valgt, ellers standarden. */
export const kartValg = () => { const v = storage.get('t.kart'); return KART[v] ? v : STANDARD_KART; };
/** Viser kartene reserven, fordi det valgte ikke svarer? */
export const påReserve = () => _tilstand.svikter;
/** Kartet som vises nå. */
export const kartVises = () => _tilstand.svikter ? KART[kartValg()].andre : kartValg();
export const kartTilstand = () => ({ ..._tilstand, leverandør: kartVises() });
export const onKartLeverandør = fn => { _lyttere.add(fn); return () => _lyttere.delete(fn); };
const varsle = () => _lyttere.forEach(fn => { try { fn(kartTilstand()); } catch { /* */ } });
export function _nullstill() { _tilstand.svikter = false; _tilstand.sist = null; _tilstand.grunn = null; _iFlukt = null; }   // lyttere beholdes: map.js registrerer seg én gang ved innlasting

/** Linja under valget i Innstillinger; tom når det ikke er noe å si. */
export function kartStatus() {
  const valg = kartValg();
  if (påReserve()) return KART[valg].navn + ' svarer ikke nå · viser ' + KART[KART[valg].andre].navn + '.';
  return valg === 'kartverket' ? 'I Gangruta dreier gatenavnene med kartet. Stadia holder dem rett vei.' : '';
}

/** Brukeren bytter kart: alle kart bytter med én gang, og det nye sjekkes. */
export function settKartValg(valg, opts) {
  const før = kartValg();
  storage.set('t.kart', valg);   // lagres også når det alt var standarden: nå er det ditt valg
  if (kartValg() === før) return null;
  _tilstand.svikter = false; _tilstand.grunn = null; varsle();
  return sjekkKart(opts);
}

/** Én sjekk av det valgte kartet. Aldri to samtidig av samme kart. `fetchFn` kan byttes i test. Gir { ok, grunn }. Endrer tilstanden og varsler bare ved bytte. */
export async function sjekkKart({ fetchFn = (typeof fetch === 'function' ? fetch : null), nå = Date.now() } = {}) {
  const valg = kartValg();
  if (_iFlukt === valg || !fetchFn) return null;
  _iFlukt = valg;
  let ok = false, grunn = null;
  try {
    const r = await fetchFn(KART[valg].flis + '?probe=' + nå, { mode: 'cors', cache: 'no-store', signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
    const type = (r.headers && r.headers.get && r.headers.get('content-type')) || '';
    if (!r.ok) grunn = r.status === 429 ? 'grense nådd (429)' : 'HTTP ' + r.status;
    else if (type && !/image\//.test(type)) grunn = 'ikke et bilde (' + type + ')';
    else ok = true;
  } catch (e) { grunn = e && (e.name === 'TimeoutError' || e.name === 'AbortError') ? 'tidsavbrudd' : 'nett eller CORS'; }
  finally { if (_iFlukt === valg) _iFlukt = null; }
  if (valg !== kartValg()) return null;   // brukeren byttet mens vi spurte: svaret gjelder et annet kart
  const endret = _tilstand.svikter === ok;
  _tilstand.sist = nå; _tilstand.svikter = !ok; _tilstand.grunn = ok ? null : grunn;
  if (endret) varsle();
  return { ok, grunn };
}

/** Starter sjekkene: nå, hvert SJEKK_MS og når siden blir synlig. Gir en stopper. */
export function startKartSjekk(doc = (typeof document !== 'undefined' ? document : null), opts = {}) {
  sjekkKart(opts);
  const id = setInterval(() => sjekkKart(opts), SJEKK_MS);
  const vis = () => { if (doc && doc.visibilityState === 'visible') sjekkKart(opts); };
  if (doc) doc.addEventListener('visibilitychange', vis);
  return () => { clearInterval(id); if (doc) doc.removeEventListener('visibilitychange', vis); };
}
