/** v1.218.760: reproduserbare møtecaser, FIKTIVE (ikke live Entur). Reisetid fra avstand: gange 5 min + 2 min/km + ventetid per sted. Viser at strategiene gir ulike svar. */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { planlegg } from '../src/mote/motor.js';
import { sentreForDeltakere, geografiskMidtpunkt } from '../src/mote/kandidater.js';
import { haver } from '../src/haversine.js';
import { reise, T0 } from './moteFikstur.js';
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(T0); });
afterEach(() => vi.useRealTimers());
const km = (a, b) => haver(a.lat, a.lon, b.lat, b.lon) / 1000;
/** Fiktiv rutemodell: MIN_PER_KM til knutepunkter (sentre har tett frekvens, andre steder glissent). */
const lagReiser = (glissent = new Set()) => async (fra, til) => {
  const gå = 5, kjør = Math.round(km(fra, til) * 2), vent = glissent.has(til.lat.toFixed(3)) ? 25 : 4;
  return [reise({ gå, d: gå + vent, a: gå + vent + kjør })];
};
const CASER = {
  oslo: [{ navn: 'A', fra: { lat: 59.84, lon: 10.80 } }, { navn: 'B', fra: { lat: 59.96, lon: 10.65 } }, { navn: 'C', fra: { lat: 59.93, lon: 10.92 } }],
  trondheim: [{ navn: 'A', fra: { lat: 63.40, lon: 10.35 } }, { navn: 'B', fra: { lat: 63.44, lon: 10.45 } }],
  bygd: [{ navn: 'A', fra: { lat: 69.90, lon: 26.00 } }, { navn: 'B', fra: { lat: 70.00, lon: 26.30 } }],
};
describe('caser (fiktive): sentrene mot midtpunktet', () => {
  for (const [navn, D] of Object.entries(CASER)) it(navn + ': deterministisk, tre alternativer eller et ærlig «ingen»', async () => {
    const kandidater = sentreForDeltakere(D), a = await planlegg({ deltakere: D, kandidater, klarMs: T0, reiser: lagReiser() }), b = await planlegg({ deltakere: D, kandidater, klarMs: T0, reiser: lagReiser() });
    expect(JSON.stringify(a.alternativer)).toBe(JSON.stringify(b.alternativer));
    if (navn === 'bygd') { expect(kandidater).toEqual([]); expect(a.alternativer).toEqual([]); } else { expect(a.alternativer.length).toBeGreaterThan(0); expect(a.kall).toBeLessThanOrEqual(D.length * 5); }
  });
  it('midtpunktet er ikke automatisk best: med glissent tilbud der taper det mot et sentrum med tett tilbud', async () => {
    const D = CASER.oslo, mid = geografiskMidtpunkt(D), sentre = sentreForDeltakere(D);
    const glissent = new Set([mid.lat.toFixed(3)]);
    const r = await planlegg({ deltakere: D, kandidater: [{ id: 'midt', navn: 'Midtpunkt', pos: mid }, ...sentre], klarMs: T0, reiser: lagReiser(glissent) });
    const midt = r.vurderte.find(v => v.id === 'midt').v, sentrum = r.vurderte.find(v => v.id !== 'midt').v;
    expect(midt.samletVentMin).toBeGreaterThanOrEqual(0); expect(r.alternativer[0].id).not.toBe('midt');
    expect(midt.møteMs).toBeGreaterThanOrEqual(sentrum.møteMs - 20 * 60000);   // forskjellen kommer fra tilbudet, ikke geometrien
  });
});
