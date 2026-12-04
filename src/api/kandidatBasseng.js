/**
 * DET DELTE KANDIDATBASSENGET (flyttet fra views/auto.js, v1.218.361).
 *
 * Ett basseng for hele appen: turene (med sine estimatedCalls) fra ALLE avgangshentinger – Auto-reise, Auto-tavle, Rute og Reise – ikke bare fra
 * stoppet Auto-reise-skjermen viser. Dommen om hvilken tur du er om bord på (src/ombordTilstand.js) leser tavla OG bassenget, uavhengig av om en
 * bestemt visning har kjørt. Mates ved kilden (api/entur.js, `matBasseng`) uten nye kall.
 *
 * Opprinnelig (v1.218.142): analysen «Auto-reise i tette områder» – kandidatene kom bare fra tavla til stoppet som stod på skjermen.
 */
export const BASSENG_MS = 15 * 60_000;
export const BASSENG_MAKS = 400;
const _sisteAnkomst = c => {
  const ec = (c && c.serviceJourney && c.serviceJourney.estimatedCalls) || [];
  const t = ec.length ? ec[ec.length - 1] : c;
  return Date.parse((t && (t.expectedArrivalTime || t.aimedArrivalTime || t.expectedDepartureTime || t.aimedDepartureTime)) || '');
};
export function bassengInn(basseng, kall, nå) {
  (kall || []).forEach(c => {
    const id = c && c.serviceJourney && c.serviceJourney.id;
    if (id) basseng.set(id, { call: c, sett: nå });
  });
  return bassengUt(basseng, nå);
}
/** Beskjær: sett for lenge siden, eller turen er helt ferdig. Og et tak. */
export function bassengUt(basseng, nå) {
  for (const [id, v] of basseng) {
    const slutt = _sisteAnkomst(v.call);
    if (nå - v.sett > BASSENG_MS || (Number.isFinite(slutt) && slutt < nå)) basseng.delete(id);
  }
  if (basseng.size > BASSENG_MAKS) [...basseng.entries()].sort((a, b) => a[1].sett - b[1].sett)
    .slice(0, basseng.size - BASSENG_MAKS).forEach(([id]) => basseng.delete(id));
  return basseng;
}
/** Tavla først (den er ferskest), så bassengets turer som ikke står der. */
export function kandidatKall(rå, basseng, nå) {
  if (basseng) bassengUt(basseng, nå);
  const sett = new Set((rå || []).map(c => c && c.serviceJourney && c.serviceJourney.id));
  return [...(rå || []), ...[...((basseng && basseng.values()) || [])].map(v => v.call)
    .filter(c => !sett.has(c.serviceJourney.id))];
}

/** Det ene bassenget alle visninger deler. */
export const DELT_BASSENG = new Map();
/** Mat det delte bassenget med kall fra en avgangshenting (kalles av entur-laget). Tåler tomt/ugyldig; aldri unntak. */
export function matBasseng(kall, nå = Date.now()) {
  try { if (Array.isArray(kall) && kall.length) bassengInn(DELT_BASSENG, kall, nå); } catch { /* bassenget er et tillegg */ }
}
