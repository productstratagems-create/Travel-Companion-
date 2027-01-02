/**
 * HØYDENE LANGS GANGRUTA (v1.218.846): Kartverkets åpne høydetjeneste, uten nøkkel. Spørres én gang per vei: går du en vei vi alt kjenner høydene på,
 * spørres ikke Kartverket igjen. Svarer den ikke, regnes gangtiden som flat.
 */
import { punkterLangs, lagProfil } from '../gangStigning.js';
import { dekkerProfil, saveStigning } from './walkDist.js';
import { logMsg } from '../ui/log.js';

/** Tjenesten tar høyst 50 punkter i ett kall. */
export const PER_KALL = 50;
const TIDSGRENSE_MS = 8000;
export const hoydeUrl = punkter => 'https://ws.geonorge.no/hoydedata/v1/punkt?koordsys=4258&punkter='
  + encodeURIComponent(JSON.stringify(punkter.map(p => [+p[1].toFixed(6), +p[0].toFixed(6)])));

const _underveis = new Set();
/** Hent og lagre bakkene på veien fra → stoppet. Kaster aldri; gir profilen, eller null. */
export async function hentStigning(stopp, rute, { fetchFn = fetch } = {}) {
  const punkter = punkterLangs(rute), nøkkel = stopp.lat + ',' + stopp.lon;
  if (!punkter.length || _underveis.has(nøkkel) || dekkerProfil(stopp, punkter)) return null;
  _underveis.add(nøkkel);
  try {
    const biter = [];
    for (let i = 0; i < punkter.length; i += PER_KALL) biter.push(punkter.slice(i, i + PER_KALL));
    const svar = await Promise.all(biter.map(async b => {
      const r = await fetchFn(hoydeUrl(b), { signal: AbortSignal.timeout(TIDSGRENSE_MS) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const p = (await r.json()).punkter;
      if (!Array.isArray(p)) throw new Error('ingen høyder');   // feil antall avvises i lagProfil
      return p.map(x => x && Number.isFinite(x.z) ? x.z : null);
    }));
    const profil = lagProfil(punkter, svar.flat());
    if (!profil) { logMsg('høyder langs gangruta: for få'); return null; }
    saveStigning(stopp, profil);
    logMsg('høyder langs gangruta: ' + profil[0][3] + ' m opp · tilsvarer ' + profil[0][2] + ' m ekstra', 'ok');
    return profil;
  } catch (e) {
    logMsg('høyder langs gangruta: ikke svar (' + (e && e.message) + ')');
    return null;
  } finally { _underveis.delete(nøkkel); }
}
