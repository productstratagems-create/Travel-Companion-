/** Felles byggere for pakke-testene (deterministiske; KONSTRUERT, ikke live). */
import { lagScenario } from '../../src/pakker/scenario.js';
import { MIN } from '../../src/pakker/konstanter.js';
import { konstruerteKilder, mønster, START, RAMME_VERDIER, KONSTRUERT_NÅ } from '../fixtures/pakker/konstruerteKilder.js';
export { MIN, konstruerteKilder, mønster, START, RAMME_VERDIER, KONSTRUERT_NÅ };

export const scenario = (o = {}) => lagScenario({ start: START, ...RAMME_VERDIER, ...o });
/** Stoppene konstruerteKilder.retninger() gir for START (samme tall som fixturen). */
export const STOPP = [0, 1, 2].map(i => ({ id: 'NSR:StopPlace:90' + (i + 1), navn: 'Sørstopp ' + (i + 1), ...[{ lat: START.lat - 0.06, lon: START.lon + 0.02 }, { lat: START.lat - 0.09, lon: START.lon + 0.05 }, { lat: START.lat - 0.12, lon: START.lon + 0.03 }][i] }));
export const ved = (p, dLat = 0.001, dLon = 0.001) => ({ lat: p.lat + dLat, lon: p.lon + dLon });
export const kafé = (navn, p, o = {}) => ({ name: navn, ...ved(p, o.dLat ?? 0.001, o.dLon ?? 0.001), dist: o.dist ?? 100, osmId: o.osmId ?? 'n/' + navn, ...(o.rawHours !== undefined ? { rawHours: o.rawHours } : { rawHours: 'Mo-Su 08:00-22:00' }), ...(o.kitchenHours ? { kitchenHours: o.kitchenHours } : {}), ...(o.lunch !== undefined ? { lunch: o.lunch } : {}) });
export const turrute = (navn, stopp, o = {}) => ({ navn, ...ved(stopp, 0.002, 0.002), luft: 300, rute: { type: 'Fotrute', betydning: '2' }, kat: [], hoved: ['friluftsliv'], under: ['turrute'], kilder: [{ kilde: 'turrute' }], sitelinks: 0, ...o });
export const museum = (navn, stopp) => ({ navn, ...ved(stopp, 0.002, 0.002), luft: 300, kat: [{ sterk: true }], hoved: ['kultur'], under: ['museum'], kilder: [{ kilde: 'wikidata' }, { kilde: 'osm' }], sitelinks: 12 });

/** En komplett, kronologisk gyldig kjede med styrbare varigheter (min). Returnerer etapper i V1-rekkefølge. */
export function lagKjede({ t0 = Date.parse('2026-12-05T09:00:00Z'), e1Min = 50, ventE2 = 10, ventE3 = 10, e3Min = 40, padMin = 0 } = {}) {
  const es = []; let t = t0;
  const gå = (id, min) => { es.push({ id, type: 'gå', status: 'ok', start: t, slutt: t + min * MIN, detalj: { gangMin: min } }); t += min * MIN; };
  const opp = (id, min, type = 'opphold') => { es.push({ id, type, status: 'ok', start: t, slutt: t + min * MIN, detalj: { opphold: { min, type: 'x', kilde: 'scenarioantakelse' } }, åpningstid: id === 'M' ? { status: 'åpen', label: 'åpent' } : { status: 'ikke-krevd' } }); t += min * MIN; };
  const kol = (id, vent, varMin, extra = {}) => { const klar = t; es.push({ id, type: 'kollektiv', status: 'ok', start: klar, slutt: klar + (vent + varMin) * MIN, detalj: { klarMs: klar, bufferMin: 2, avgang: klar + vent * MIN, ankomst: klar + (vent + varMin) * MIN, ventMin: vent, bytter: 0 }, ...extra }); t += (vent + varMin) * MIN; };
  es.push({ id: 'E1', type: 'kollektiv', status: 'ok', start: t, slutt: t + e1Min * MIN, detalj: { avgang: t + 2 * MIN, ankomst: t + e1Min * MIN, klarMs: null, bufferMin: null, ventMin: 0, bytter: 0 } }); t += e1Min * MIN;
  gå('G1', 5); opp('O1', 60); gå('G2', 5); opp('M', 60, 'måltid'); gå('G3', 5);
  kol('E2', ventE2, 20); gå('G4', 5); opp('O2', 60 + padMin); gå('G5', 5);
  kol('E3', ventE3, e3Min, { retur: true });
  return es;
}

/** En analyse-post (som analyse.poster() lager) fra en konstruert kjede. */
export function lagPost(nøkkel, dato, kjedeO = {}, { ord = 'GJENNOMFØRBAR', lunsj = null } = {}) {
  const etapper = lagKjede(kjedeO), t0 = etapper[0].start;
  return { nøkkel, dato, ukedag: 'lørdag', modus: 'analyse', startNavn: nøkkel.split('|')[0], scenario: { senest: t0 + 10 * 60 * MIN, maksGangMin: 15 }, nå: t0 - 60 * MIN,
    pakke: { id: nøkkel, variant: 'V1', etapper, kontroll: { ord, feil: [], tomt: [], ukjent: [], brudd: [], ufullstendig: false }, retur: null, lunsj, stopp: { p1: { stopId: 'p1' }, p2: { stopId: 'p2' } }, retning: 'sør' } };
}
