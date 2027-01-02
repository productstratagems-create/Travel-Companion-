/**
 * FOTOGRAF OG LISENS FOR TURBILDENE I UTFLUKT (v1.218.844).
 *
 * Et foto uten fotograf og lisens vises ikke. Turlista ber om mange på en gang,
 * så det som spørres i samme øyeblikk samles i ett kall. Ukjent kreditering
 * huskes; et kall som sviktet, prøves igjen neste gang.
 */
import { json, bildeinfoUrl } from './opplevelserKilder.js';
import { parseBildeinfoer } from '../opplevelser.js';

const MAKS = 50, BREDDE = 960;   // Commons tar 50 titler per kall; 960 er en av standardbreddene
let _kø = null; const _svar = new Map();
export function _tømBildekreditt() { _kø = null; _svar.clear(); }

export function hentBildekreditt(fil, hent = json) {
  if (_svar.has(fil)) return _svar.get(fil);
  if (!_kø || _kø.filer.length >= MAKS) {
    const kø = _kø = { filer: [] };
    kø.svar = new Promise(r => setTimeout(r, 0)).then(() => { if (_kø === kø) _kø = null; return hent(bildeinfoUrl(kø.filer, BREDDE)); }).then(j => parseBildeinfoer(j, kø.filer));
  }
  const kø = _kø; kø.filer.push(fil);
  const s = kø.svar.then(m => m.get(fil) || null, () => { _svar.delete(fil); return null; });
  _svar.set(fil, s); return s;
}
