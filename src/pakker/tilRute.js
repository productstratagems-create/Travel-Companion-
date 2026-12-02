/**
 * ETAPPE → RUTEFELT (leveranse 2). Ren. Én definisjon av hva et reise-ledd i en pakke betyr når brukeren vil se det i reiser (tavla):
 * hvor fra, hvor til (med stoppId når motoren kjenner den), og når. Brukes av «Start utflukten» og av hvert transportledd i tidslinjen.
 * Startsteder fra brukeren har ikke alltid id i motoren; da brukes startstedets egen id/navn når koordinatene er de samme (aldri en gjetning på andre steder).
 * `ms` = første kollektivavgang (raden som åpnes); `startMs` = når etappen begynner, med gange først (der ruten må søkes fra: ellers er avgangen «uoppnåelig»).
 * @returns { fra:{label,id,lat,lon}, til:{...}, ms, startMs, etappeId, rolle, linje, hhmm } | null  — null for ledd som ikke er beregnet kollektiv.
 */
/** HH:MM i Oslo-tid, uavhengig av nettleserens språkformat (alltid kolon, 24 t). */
const HHMM = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const samme = (a, b) => a && b && Math.abs(a.lat - b.lat) < 1e-4 && Math.abs(a.lon - b.lon) < 1e-4;
export function tilRute(p, etappeId, start = null) {
  const e = p && Array.isArray(p.etapper) ? p.etapper.find(x => x.id === etappeId) : null;
  if (!e || e.type !== 'kollektiv' || e.status !== 'ok' || !e.fra || !e.til) return null;
  const sted = x => { const s = start && samme(x, start) ? start : null; return { label: (s && s.navn) || x.navn || null, id: x.stoppId || (s && (s.id || s.stoppId)) || null, lat: x.lat, lon: x.lon }; };
  const ms = Date.parse((e.kollektiv && e.kollektiv.avgang) || e.start);
  if (!Number.isFinite(ms)) return null;
  const linje = (e.kollektiv && e.kollektiv.linjer && e.kollektiv.linjer[0] && e.kollektiv.linjer[0].kode) || null;   // første kollektivlinje: det tavla raden åpnes på
  const s0 = Date.parse(e.start), startMs = Number.isFinite(s0) ? Math.min(s0, ms) : ms;   // når du GÅR (hjemmefra / fra stoppet); første kollektivavgang er `ms`
  return { fra: sted(e.fra), til: sted(e.til), ms, startMs, etappeId: e.id, rolle: e.rolle || null, linje, hhmm: HHMM.format(ms) };
}
/** Etappe-id-ene i en pakke som kan åpnes i reiser, i rekkefølge. */
export const rutbareEtapper = p => (p && p.etapper || []).filter(e => e.type === 'kollektiv' && e.status === 'ok').map(e => e.id);
