/**
 * BILDE AV STOPPET (v1.218.843) — hentingen. Lista følger med appen og hentes
 * når Gangruta åpnes; fotograf og lisens fra Commons først når bildet trengs.
 * Uten fotograf og lisens: ikke noe bilde (`parseBildeinfo`, samme regel som
 * severdighetene). Alt som svikter gir null, og prøves igjen neste gang.
 */
import { json, bildeinfoUrl } from './opplevelserKilder.js';
import { parseBildeinfo } from '../opplevelser.js';

let _liste = null; const _bilder = new Map();
export function _tømStoppbilder() { _liste = null; _bilder.clear(); }

export function hentStoppbilder(hent = json) {
  if (!_liste) _liste = Promise.resolve(hent('./data/stoppbilder.json')).catch(() => { _liste = null; return null; });
  return _liste;
}

const lastet = url => new Promise((ok, nei) => { const i = new Image(); i.onload = ok; i.onerror = nei; i.src = url; });
/** Ferdig lastet bilde med kreditt, eller null. */
export function hentStoppbilde(fil, hent = json) {
  if (!_bilder.has(fil)) _bilder.set(fil, Promise.resolve(hent(bildeinfoUrl(fil))).then(parseBildeinfo).then(b => b && lastet(b.url).then(() => b)).catch(() => null)
    .then(b => { if (!b) _bilder.delete(fil); return b; }));
  return _bilder.get(fil);
}
