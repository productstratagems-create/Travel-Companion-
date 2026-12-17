/**
 * OVERGANGER VED NESTE STOPP FOR TUREN DU SITTER PÅ (v1.218.575). Reisekort: når appen ser ut til at du er ombord en tur, står en åpen seksjon «Bytte ved <stopp> · om N min» øverst i lista.
 * Ren: ingen DOM, intet nett. Bruker `vedOgNeste` (turens neste stopp og når turen er der) og `overganger` (fra ANKOMSTEN, ikke fra nå; turen selv og linja du sitter på er utelatt;
 * «ikke rekker» og innstilt utelatt). Legger det globale filteret (src/kartfilter.js) oppå — én definisjon, ingen ny overgangsregel.
 */
import { vedOgNeste } from './api/ombord.js';
import { overganger } from './overganger.js';
import { modusFor, linjeNøkkelFor } from './kartfilter.js';

/** Brettet uten skjulte transportmidler og linjer. Ren. */
export function utenSkjulteBrett(board, modi, linjer) {
  const m = modi || new Set(), l = linjer || new Set();
  if (!m.size && !l.size) return board || [];
  return (board || []).filter(c => { const ln = (c && c.ln) || {}; return !(m.has(modusFor(ln.transportMode)) || l.has(linjeNøkkelFor(ln.id, ln.publicCode))); });
}

/**
 * @param k   turen du sitter på (kandidat: { nøkkel, linje, call })
 * @param board fetchArrBoard-rader for neste stopp (eller null mens de hentes)
 * @returns {{stopp:{id,name,at}, ankMs:number, minTil:number, ov:{rader,totalt}|null}|null} null uten tur eller uten neste stopp med kjent tid
 */
export function overgangVisning({ k, nå, fiks = null, board = null, ofte = [], ekstraMin = 0, skjulteModi = null, skjulteLinjer = null } = {}) {
  if (!k) return null;
  const vn = vedOgNeste(k, nå, fiks), st = vn && vn.neste;
  if (!st || !st.id || !Number.isFinite(st.at)) return null;
  const minTil = Math.max(0, Math.round((st.at - nå) / 60000));
  const ov = Array.isArray(board)
    ? overganger(utenSkjulteBrett(board, skjulteModi, skjulteLinjer), st.at, { linje: k.linje, journeyId: k.call && k.call.serviceJourney && k.call.serviceJourney.id, ofte, ekstraMin })
    : null;
  return { stopp: { id: st.id, name: st.name, at: st.at }, ankMs: st.at, minTil, ov };
}
