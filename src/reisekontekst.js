/**
 * REISEKONTEKST (v1.218.608) — to likeverdige personlige reisekontekster, HJEM og JOBB, med felles struktur og felles regler (produktstrategien kap. 8.3).
 * Før fantes bare «hjemover» (src/hjemover.js); «jobb» var en profilrolle uten egen chip. Nå eier denne modulen lagring, profilreserve og «går retningen mot dette stedet?».
 * Geografisk referanse = listen av stopp brukeren har valgt. Foretrukket avstigning og andre preferanser kommer som egne felt senere (kap. 8.3, 8.5) og skal aldri overskrive referansen.
 * Ren utenom storage-kallene. `hjemover.js` er en tynn adapter for hjem; lagringsnøkkelen `t.hjemoverStopp` er uendret.
 */
import { storage } from './storage.js';
import { lesSagt } from './profil.js';
import { fastSvar } from './fasteStopp.js';
import { stopKey } from './stopId.js';

export const KONTEKST_MAKS = 12;
/** id → lagringsnøkkel, profilrolle og navnet brukeren ser. Hjem og jobb er like; ingen av dem er «den vanlige». */
export const KONTEKSTER = {
  hjem: { key: 't.hjemoverStopp', rolle: 'hjem', tekst: 'hjemover' },
  jobb: { key: 't.jobboverStopp', rolle: 'jobb', tekst: 'jobbover' },
};

const _def = id => { const d = KONTEKSTER[id]; if (!d) throw new Error('ukjent reisekontekst: ' + id); return d; };

/** Stoppene brukeren selv har valgt: [{ id, name }] (uten profilreserve). */
export function egneStopp(id) {
  let v = null;
  try { v = JSON.parse(storage.get(_def(id).key) || 'null'); } catch { v = null; }
  return Array.isArray(v) ? v.filter(s => s && s.id && s.name) : [];
}

/** Profilens svar (hvor du reiser fra om morgenen / på vei hjem) + stoppene rundt, som liste. Ren. */
export function fraProfil(sagt, id) {
  const h = fastSvar(sagt, _def(id).rolle);
  if (!h) return [];
  const ut = [], sett = new Set();
  [{ stopId: h.stopId, navn: h.navn }, ...(h.nær || [])].forEach(n => {
    const sid = n && n.stopId ? String(n.stopId).split('|')[0] : null;
    if (sid && n.navn && !sett.has(sid) && ut.length < KONTEKST_MAKS) { sett.add(sid); ut.push({ id: sid, name: n.navn }); }
  });
  return ut;
}

/** Konteksten slik den gjelder nå: egen liste først; uten den profilens svar. */
export function kontekstStopp(id) {
  const egen = egneStopp(id);
  if (egen.length) return egen;
  let sagt = null;
  try { sagt = lesSagt(); } catch { sagt = null; }
  return fraProfil(sagt, id);
}

function _lagre(id, liste) {
  try { storage.set(_def(id).key, JSON.stringify(liste.slice(0, KONTEKST_MAKS))); } catch { /* privat modus */ }
}
export function leggTilStopp(id, s) {
  if (!s || !s.id || !s.name) return kontekstStopp(id);
  const l = kontekstStopp(id).filter(x => x.id !== s.id);
  l.push({ id: s.id, name: s.name });
  _lagre(id, l);
  return kontekstStopp(id);
}
export function fjernStopp(id, stoppId) {
  _lagre(id, kontekstStopp(id).filter(x => x.id !== stoppId));
  return kontekstStopp(id);
}

/** ÉN definisjon: går en retning mot dette stedet? `fram` = stoppene den kjører videre til. På id først, så navn. Ren. */
export function gårMot(fram, liste) {
  if (!liste || !liste.length || !fram || !fram.length) return false;
  const ider = new Set(liste.map(s => s.id));
  const navn = new Set(liste.map(s => stopKey(s.name)).filter(Boolean));
  return fram.some(st => (st.id && ider.has(st.id)) || navn.has(stopKey(st.name)));
}
