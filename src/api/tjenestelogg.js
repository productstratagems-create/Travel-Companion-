/**
 * TJENESTELOGG (v1.218.710). Hva svarte Entur, Geoapify, Overpass … — per tjeneste, i Innstillinger. Bare status, tid og størrelse; ved feil årsak og noen få tegn av svaret.
 * Ingen svartekst fra vellykkede kall, ingen søkestreng (posisjon, nøkkel), ingenting lagres: borte når appen lukkes. `window.fetch` pakkes ÉN gang; svaret går uendret videre.
 */
export const RING_MAKS = 20;
const VERTER = [
  [/^api\.entur\.io\/journey-planner/, 'Entur reiseplanlegger'], [/^api\.entur\.io\/geocoder/, 'Entur geokoder'], [/^api\.entur\.io\/stop-places/, 'Entur stoppesteder'],
  [/^api\.entur\.io\/realtime/, 'Entur sanntid'], [/^api\.entur\.io\/mobility/, 'Entur mobilitet'], [/^api\.geoapify\.com/, 'Geoapify'],
  [/^(overpass-api\.de|overpass\.kumi\.systems)/, 'Overpass'], [/^valhalla1\.openstreetmap\.de/, 'Valhalla'], [/^api\.open-meteo\.com/, 'Open-Meteo'],
  [/^gbfs\.urbansharing\.com/, 'Oslo Bysykkel'], [/^(ws|wms|wfs)\.geonorge\.no/, 'Geonorge'], [/^query\.wikidata\.org/, 'Wikidata'],
  [/^(no\.wikipedia\.org|commons\.wikimedia\.org)/, 'Wikipedia/Commons'], [/^smilefjes\.mattilsynet\.no/, 'Mattilsynet'], [/^kart\.miljodirektoratet\.no/, 'Miljødirektoratet'],
  [/^cache\.kartverket\.no/, 'Kartverket'], [/^tiles\.stadiamaps\.com/, 'Kartfliser (Stadia)'],
];
/** Alle navn tabellen kan gi — «Takk til tjenestene» (ui/takkTjenester.js) bindes til denne, så listene ikke driver fra hverandre. */
export const TJENESTE_NAVN = Object.freeze([...new Set(VERTER.map(v => v[1]))]);
/** Tjenestens navn for en adresse, ellers null (da logges ikke kallet). */
export function tjenesteFor(url) {
  try { const u = new URL(url, 'https://x.invalid'); const k = u.host + u.pathname; const t = VERTER.find(([re]) => re.test(k)); return t ? t[1] : null; } catch { return null; }
}
/** Stien uten søkestreng — aldri posisjon eller nøkkel. */
export function renset(url) { try { return new URL(url, 'https://x.invalid').pathname; } catch { return ''; } }

const _lager = new Map();
export function tøm() { _lager.clear(); }
export function registrer(k) {
  const navn = k.tjeneste; if (!navn) return;
  const s = _lager.get(navn) || { navn, ok: 0, feil: 0, kall: [] };
  if (k.status >= 200 && k.status < 300) s.ok++; else s.feil++;
  s.kall.unshift({ tid: k.tid ?? Date.now(), metode: k.metode, sti: k.sti, status: k.status, ms: k.ms, bytes: k.bytes ?? null, feil: k.feil || null, utdrag: k.utdrag || null });
  if (s.kall.length > RING_MAKS) s.kall.length = RING_MAKS;
  _lager.set(navn, s);
}
export const sammendrag = () => [..._lager.values()].map(s => ({ ...s, sist: s.kall[0] })).sort((a, b) => a.navn.localeCompare(b.navn, 'nb'));
const kl = ms => new Date(ms).toTimeString().slice(0, 8);
export function somTekst() {
  return sammendrag().map(s => s.navn + ' — ' + s.ok + ' ok · ' + s.feil + ' feil\n' + s.kall.map(k => '  ' + kl(k.tid) + ' ' + k.metode + ' ' + k.sti + ' → ' + k.status + ' · ' + k.ms + ' ms' + (k.bytes != null ? ' · ' + k.bytes + ' B' : '') + (k.feil ? ' · ' + k.feil : '') + (k.utdrag ? ' · «' + k.utdrag + '»' : '')).join('\n')).join('\n') || 'Ingen kall ennå denne økta.';
}
const _årsak = (status, e) => (e ? (e.name === 'TimeoutError' || e.name === 'AbortError' ? 'tidsavbrudd' : 'nett') : status === 429 ? 'for mange forespørsler' : status >= 500 ? 'serverfeil' : status >= 400 ? 'avvist' : null);
export function installerTjenestelogg(w) {
  if (!w || typeof w.fetch !== 'function' || w.fetch._tjenestelogg) return;
  const orig = w.fetch.bind(w);
  const pakket = async (inn, opts) => {
    const url = typeof inn === 'string' ? inn : (inn && inn.url) || '', navn = tjenesteFor(url);
    if (!navn) return orig(inn, opts);
    const metode = ((opts && opts.method) || (inn && inn.method) || 'GET').toUpperCase(), sti = renset(url), t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const ms = () => Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
    try {
      const r = await orig(inn, opts);
      const bytes = Number(r.headers && r.headers.get && r.headers.get('Content-Length')) || null;
      const rad = { tjeneste: navn, metode, sti, status: r.status, ms: ms(), bytes, feil: _årsak(r.status), tid: Date.now() };
      if (r.ok) registrer(rad);
      else { try { r.clone().text().then(t => registrer({ ...rad, utdrag: String(t).replace(/\s+/g, ' ').slice(0, 300) }), () => registrer(rad)); } catch { registrer(rad); } }
      return r;
    } catch (e) { registrer({ tjeneste: navn, metode, sti, status: 0, ms: ms(), feil: _årsak(0, e), tid: Date.now() }); throw e; }
  };
  pakket._tjenestelogg = true; w.fetch = pakket;
}
