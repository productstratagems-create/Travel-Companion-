/**
 * HVORFOR BYTTET GANGNØKKELEN? (diagnostikk, ren). `walkKey` er posisjonen avrundet til 4 desimaler (≈ 11 m rutenett). Et nøkkelbytte betyr et nytt gangrutekall. Her klassifiseres
 * ÅRSAKEN, så vi kan skille avrundingsstøy (stille bruker, GPS-støy over en rutenettgrense) fra reell bevegelse og fra at målet byttet. Resultatet er bare en kategori:
 * aldri koordinater, tidspunkt eller rekkefølge.
 *   FØRSTE     ingen forrige nøkkel (kald start, ny rute, eller tilbake fra «ved stoppet»)
 *   TILBAKE    nøkkelen er den samme som før forrige bytte (A→B→A innen kort tid) — den tydeligste unødvendige uroen. FØR MÅL (v1.218.625): da drift-målingen v3 viste 184 MÅL og 0 TILBAKE for stille brukere, skjulte MÅL-prioriteten nettopp A→B→A mellom to mål.
 *   MÅL        stoppet/målet byttet (ikke posisjonen)
 *   FLIPP      punktene er under 5 m fra hverandre, men nøkkelen byttet: avrundingsgrensen krysset av støy
 *   SMÅ_STEG   5–11 m: ca. ett rutenett; kan være bevegelse eller støy
 *   BEVEGELSE  11 m eller mer: reell forflytning (eller et hopp)
 * Rekkefølgen under er prioriteten.
 */
import { metresBetween } from '../haversine.js';

export const ÅRSAKER = Object.freeze(['FØRSTE', 'MÅL', 'TILBAKE', 'FLIPP', 'SMÅ_STEG', 'BEVEGELSE']);
/** Hvilken skjerm kalte `ensureApproach` (v1.218.625, grov kategori; indeksen lagres): drift-målingen kan da skille to skjermer som veksler om gangruta. */
export const KILDER = Object.freeze(['auto', 'tavle', 'valgt', 'ukjent']);
export const FLIPP_M = 5, RUTENETT_M = 11;
const r4 = n => Number(n).toFixed(4);
const målNøkkel = p => (p ? r4(p.lat) + ',' + r4(p.lon) : null);

/** @param forrige {fra, stopp} | null  @param ny {fra, stopp}  @param tilbake sann når nøkkelen er den samme som før forrige bytte (innen kort tid) */
export function walkKeyÅrsak({ forrige, ny, tilbake = false } = {}) {
  if (!forrige || !ny) return 'FØRSTE';
  if (tilbake) return 'TILBAKE';
  if (målNøkkel(forrige.stopp) !== målNøkkel(ny.stopp)) return 'MÅL';
  const s = metresBetween(forrige.fra, ny.fra);
  if (!Number.isFinite(s)) return 'BEVEGELSE';
  return s < FLIPP_M ? 'FLIPP' : s < RUTENETT_M ? 'SMÅ_STEG' : 'BEVEGELSE';
}
