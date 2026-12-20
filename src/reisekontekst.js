/**
 * REISEKONTEKST (v1.218.608) — to likeverdige personlige reisekontekster, HJEM og JOBB, med felles struktur og felles regler (produktstrategien kap. 8.3).
 * Før fantes bare «hjemover» (src/hjemover.js); «jobb» var en profilrolle uten egen chip. Nå eier denne modulen lagring, profilreserve og «går retningen mot dette stedet?».
 * Geografisk referanse = listen av stopp brukeren har valgt. Foretrukket avstigning (v1.218.609) er en EGEN preferanse under egen nøkkel: den overskriver aldri referansen, og referansen aldri den (kap. 8.3).
 * Brukeren eier alt (kap. 8.5): se, endre, slette ett felt, slette hele konteksten. En lagret tom liste er et BEVISST valg («ingen stopp») og skjuler profilreserven; ingenting lagret = reserven gjelder.
 * Personvern: bare {id, navn} lagres — aldri koordinater eller adresse.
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

/** Lagret liste: null = brukeren har ikke valgt noe (profilreserven gjelder); [] = brukeren har bevisst ingen stopp. */
export function lagretListe(id) {
  let v = null;
  try { v = JSON.parse(storage.get(_def(id).key) || 'null'); } catch { v = null; }
  return Array.isArray(v) ? v.filter(s => s && s.id && s.name) : null;
}
/** Stoppene brukeren selv har valgt: [{ id, name }] (uten profilreserve). */
export function egneStopp(id) { return lagretListe(id) || []; }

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
  const egen = lagretListe(id);
  if (egen) return egen;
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

/** FORETRUKKET AVSTIGNING (v1.218.609): én valgfri preferanse per kontekst, {id, name} eller null. Lagres atskilt fra referansen. */
export const FORETRUKKET_KEY = 't.reisemaalForetrukket';
function _lesForetrukket() {
  let v = null;
  try { v = JSON.parse(storage.get(FORETRUKKET_KEY) || 'null'); } catch { v = null; }
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}
export function foretrukket(id) {
  _def(id);
  const f = _lesForetrukket()[id];
  return f && f.id && f.name ? { id: f.id, name: f.name } : null;
}
export function settForetrukket(id, s) {
  _def(id);
  if (!s || !s.id || !s.name) return foretrukket(id);
  const v = _lesForetrukket(); v[id] = { id: s.id, name: s.name };
  try { storage.set(FORETRUKKET_KEY, JSON.stringify(v)); } catch { /* privat modus */ }
  return foretrukket(id);
}
export function fjernForetrukket(id) {
  _def(id);
  const v = _lesForetrukket(); delete v[id];
  try { storage.set(FORETRUKKET_KEY, JSON.stringify(v)); } catch { /* privat modus */ }
  return null;
}
/** Slett hele konteksten: stoppene (bevisst tom liste, så profilreserven ikke dukker opp igjen) og preferansen. Den andre konteksten røres ikke. */
export function slettKontekst(id) {
  _lagre(id, []); fjernForetrukket(id);
}

/** ÉN definisjon: går en retning mot dette stedet? `fram` = stoppene den kjører videre til. På id først, så navn. Ren. */
export function gårMot(fram, liste) {
  if (!liste || !liste.length || !fram || !fram.length) return false;
  const ider = new Set(liste.map(s => s.id));
  const navn = new Set(liste.map(s => stopKey(s.name)).filter(Boolean));
  return fram.some(st => (st.id && ider.has(st.id)) || navn.has(stopKey(st.name)));
}
