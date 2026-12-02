/**
 * «FORTSETT UTFLUKTEN»: kortlevd tilstand slik at en omlasting av PWA-en (iOS, etter en ekstern lenke eller bakgrunn) ikke kaster brukeren ut av Utflukt til Auto-reise. Leaf-modul; `storage`
 * og `nå` kan injiseres. TTL 30 min. Lagrer bare det som trengs for å komme tilbake: oppsett, den ene åpne turen (pakken), fane, trinn og åpent ark — ALDRI resultatlisten eller posisjonsspor.
 * Skrives bare når brukeren forlater Utflukt med en tur åpen (ekstern lenke / siden skjules); slettes etter bruk, ved utløp og av «slett alt appen husker». Avhenger ikke av «appen husker»-bryteren:
 * det er kortlevd funksjonstilstand, ikke historikk (produkteierens valg, 30 min i localStorage). Alle feil svelges.
 */
import { storage as standardLager } from '../storage.js';

export const FORTSETT_NØKKEL = 't.utfluktFortsett';
export const FORTSETT_TTL_MS = 30 * 60_000;
const VERSJON = 1, TRINN = ['detaljer', 'gjennom'];

/** @param snap { oppsett:{dato,tid,antall,lunsj,start}, valgt:{id,fraLagret}, pakke, fane, trinn, ark|null } */
export function lagreFortsett(snap, nå = Date.now(), lager = standardLager) {
  try {
    if (!snap || !snap.valgt || !snap.valgt.id || !snap.pakke || typeof snap.pakke !== 'object' || !TRINN.includes(snap.trinn)) return;
    const o = snap.oppsett || {}, st = o.start && Number.isFinite(o.start.lat) && Number.isFinite(o.start.lon) ? { navn: o.start.navn ?? null, lat: o.start.lat, lon: o.start.lon, ...(o.start.id ? { id: o.start.id } : {}) } : null;
    lager.set(FORTSETT_NØKKEL, JSON.stringify({ v: VERSJON, lagret: nå, oppsett: { dato: o.dato ?? null, tid: o.tid ?? null, antall: o.antall ?? null, lunsj: o.lunsj ?? null, start: st },
      valgt: { id: snap.valgt.id, fraLagret: !!snap.valgt.fraLagret }, pakke: snap.pakke, fane: snap.fane || 'tidslinje', trinn: snap.trinn, ark: snap.ark && snap.ark.type ? { type: snap.ark.type, navn: snap.ark.navn ?? null } : null }));
  } catch { /* kvote/privat modus: appen fungerer som før */ }
}
/** Gyldig tilstand eller null. Utløpt, korrupt, ukjent versjon eller feil form gir null (og utløpt slettes). */
export function lesFortsett(nå = Date.now(), lager = standardLager) {
  try {
    const rå = lager.get(FORTSETT_NØKKEL); if (!rå) return null;
    const s = JSON.parse(rå);
    if (!s || s.v !== VERSJON || !Number.isFinite(s.lagret) || s.lagret > nå) return null;
    if (nå - s.lagret >= FORTSETT_TTL_MS) { slettFortsett(lager); return null; }
    if (!s.valgt || !s.valgt.id || !s.pakke || typeof s.pakke !== 'object' || !TRINN.includes(s.trinn)) return null;
    return s;
  } catch { return null; }
}
export function slettFortsett(lager = standardLager) { try { lager.remove(FORTSETT_NØKKEL); } catch { /* */ } }
