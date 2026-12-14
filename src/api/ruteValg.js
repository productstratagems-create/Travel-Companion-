/**
 * RUTER DU HAR ÅPNET (v1.218.534). Hjems «Nylige» viser også ruter du har valgt/åpnet i Auto-rute, ikke bare reiser GPS-en har bekreftet.
 * Et valg er IKKE en reise (api/smart.js: «å ha åpnet en rute er ikke det samme som å ha reist den»): derfor egen liten logg, egen merkelapp («åpnet»),
 * og den leses ikke av vaner eller rangering (Mest brukt veier den lavt, `mestBrukt.js`). Lokal; slettes med «slett alt appen husker».
 */
import { storage } from '../storage.js';
import { testPosPå } from './testPos.js';
import { strekningsnøkkel } from '../strekningsnøkkel.js';

export const RUTEVALG_KEY = 't.ruteValg';
export const RUTEVALG_MAKS = 30;
export const RUTEVALG_TIDER = 10;   // de siste åpningene per rute, til nedtoning per åpning (som Firefox' frecency: utvalg av siste besøk)

function _les() {
  try { const v = JSON.parse(storage.get(RUTEVALG_KEY) || '[]'); return Array.isArray(v) ? v.filter(e => e && e.fromName && e.toName) : []; } catch { return []; }
}
/** Siste åpnede ruter, nyeste først. Samme felt som `smartHist` (fromName, toName, fromStopId, toStopId, toLat, toLon, lastUsed), så `histToDir` kan bygge ruta. Ren mot lagringen. */
export function lesRuteValg() { return _les().sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0)); }

/** Noter at ruta er valgt (`dir`: appens rute-objekt). Samme strekning to ganger = én rad med ny tid. Ingenting ved testposisjon eller uten fra/til. */
export function noterRuteValg(dir, nå = Date.now()) {
  if (!dir || !dir.from || !dir.to || testPosPå()) return;
  const k = strekningsnøkkel(dir.from, dir.to);
  const alle = _les().filter(e => strekningsnøkkel(e.fromName, e.toName) !== k);
  const før = _les().find(e => strekningsnøkkel(e.fromName, e.toName) === k);
  alle.push({ fromName: dir.from, toName: dir.to, fromStopId: dir.stopId || null, toStopId: dir.toStopId || null,
    toLat: Number.isFinite(dir._toLat) ? dir._toLat : null, toLon: Number.isFinite(dir._toLon) ? dir._toLon : null,
    lastUsed: nå, antall: ((før && før.antall) || 0) + 1, tider: [...(((før && før.tider) || (før && før.lastUsed ? [før.lastUsed] : []))), nå].slice(-RUTEVALG_TIDER) });
  alle.sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0));
  try { storage.set(RUTEVALG_KEY, JSON.stringify(alle.slice(0, RUTEVALG_MAKS))); } catch { /* lagring full: loggen er bare bekvemmelighet */ }
}
