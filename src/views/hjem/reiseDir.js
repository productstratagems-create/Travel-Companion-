/**
 * EN LAGRET REISE SOM RUTE (v1.218.533): et trykk på et «Dine reiser»-kort åpner Auto-rute med reisens start og mål ferdig utfylt, så avgangene står der med en gang.
 * Samme `dir`-form som resten av appen bruker (`histToDir`, favoritter, vaner) — ingen egen rutemodell. Ren.
 */
import { histToDir } from '../../ui/favs.js';

/** `legs`: etappene til én reise (api/plan.js `reiser()`), i tidsrekkefølge. Mangler navn på start eller mål: null (ingenting å fylle ut). */
export function reiseDir(legs) {
  const l = Array.isArray(legs) ? legs.filter(Boolean) : [];
  if (!l.length) return null;
  const f = l[0].from || {}, s = l[l.length - 1].to || {};
  return histToDir({
    fromName: f.name || null, toName: s.name || null,
    fromStopId: f.id || null, toStopId: s.id || null,
    toLat: Number.isFinite(s.lat) ? s.lat : null, toLon: Number.isFinite(s.lon) ? s.lon : null,
  });
}
