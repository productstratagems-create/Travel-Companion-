// Flyplass steg 3 (v1.218.561): «være ved flyplassen kl. X» — framover-vinduer og filtrering på FAKTISK ankomst (tripGQL støtter ikke arriveBy). Ingen antakelser om innsjekk/sikkerhet.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { søkevinduer, senesteReiser, senestTekst, flyFristMs, FLY_VINDU_TIMER } from '../src/flyAnkomst.js';
import { FLYPLASSER, flyMål } from '../src/api/flyplasser.js';

const H = 3600000, M = 60000;
// Klokkeslett i LOKAL tid (testen skal virke i alle tidssoner, også sandkassens UTC).
const lokal = (dag, hhmm) => { const [h, m] = hhmm.split(':').map(Number); return new Date(2026, 11, dag, h, m, 0).getTime(); };
const nå = lokal(16, '04:00');
const tid = (hhmm, dag = '2026-12-16') => lokal(Number(dag.slice(-2)), hhmm);
describe('flyFristMs', () => {
  it('«07:30» i dag, eller i morgen når klokkeslettet er passert; ugyldig = null', () => {
    expect(flyFristMs('07:30', nå)).toBe(tid('07:30'));
    expect(flyFristMs('03:00', nå)).toBe(tid('03:00', '2026-12-17'));
    for (const v of ['', null, undefined, '25:00', '7:5', 'abc']) expect(flyFristMs(v, nå)).toBeNull();
  });
});
describe('søkevinduer', () => {
  it('fire framover-vinduer før fristen, aldri før nå, aldri etter fristen', () => {
    const v = søkevinduer(tid('12:00'), nå);
    expect(v).toEqual(FLY_VINDU_TIMER.map(h => tid('12:00') - h * H)); expect(v.every(t => t >= nå && t < tid('12:00'))).toBe(true);
  });
  it('frist om under 4 t: vinduene klippes til nå og dubletter fjernes; frist i fortiden: ingen', () => {
    const v = søkevinduer(nå + 2 * H, nå); expect(v[0]).toBe(nå); expect(new Set(v).size).toBe(v.length); expect(v.length).toBeLessThan(FLY_VINDU_TIMER.length);
    expect(søkevinduer(nå - H, nå)).toEqual([]); expect(søkevinduer(NaN, nå)).toEqual([]);
  });
});
const tp = (avgang, ank, kode) => ({ legs: [
  { mode: 'foot', expectedStartTime: new Date(avgang - 5 * M).toISOString(), expectedEndTime: new Date(avgang).toISOString() },
  { mode: 'rail', expectedStartTime: new Date(avgang).toISOString(), expectedEndTime: new Date(ank).toISOString(), serviceJourney: { line: { publicCode: kode } }, fromPlace: { name: 'Oslo S' }, toPlace: { name: 'Oslo lufthavn' } }] });
describe('senesteReiser', () => {
  const frist = tid('08:00');
  const tps = [tp(tid('05:30'), tid('06:05'), 'F1'), tp(tid('06:30'), tid('07:05'), 'F2'), tp(tid('07:00'), tid('07:35'), 'F3'), tp(tid('07:30'), tid('08:05'), 'F4'), tp(tid('03:00'), tid('03:35'), 'F0')];
  it('bare reiser som er framme innen fristen; den SENESTE du kan ta først; høyst 3', () => {
    const r = senesteReiser(tps, frist, nå);
    expect(r.map(x => x.linjer[0].kode)).toEqual(['F3', 'F2', 'F1']);   // F4 (ank 08:05) forkastes; F0 gikk 03:00, før nå (04:00)
  });
  it('marginen er minutter mellom ankomst og frist, og avgangen står med', () => {
    const [x] = senesteReiser(tps, frist, nå); expect(x.margMin).toBe(25); expect(x.avgangMs).toBe(tid('07:00')); expect(x.ankMs).toBe(tid('07:35'));
  });
  it('ingen reise holder fristen → tom liste (ikke «ingen reiser finnes»: det sier kalleren med forklaring)', () => { expect(senesteReiser([tp(tid('07:30'), tid('08:30'), 'F9')], frist, nå)).toEqual([]); expect(senesteReiser([], frist, nå)).toEqual([]); expect(senesteReiser(null, frist, nå)).toEqual([]); });
});
describe('senestTekst', () => {
  it('«Reis senest kl. 07:00 — framme 07:35 · 25 min før»; ingen innsjekk antatt', () => {
    const t = senestTekst({ avgangMs: tid('07:00'), ankMs: tid('07:35'), margMin: 25 }, tid('06:00'));
    expect(t).toBe('Reis senest kl. 07:00 — framme 07:35 · 25 min før'); expect(t).not.toMatch(/innsjekk|sikkerhet/i);
  });
});
describe('flyMål (én definisjon av målet)', () => {
  it('stopp-id når den finnes, ellers koordinat; navnet er kortnavnet', () => {
    const osl = FLYPLASSER.find(f => f.kode === 'OSL'), bgo = FLYPLASSER.find(f => f.kode === 'BGO');
    expect(flyMål(osl)).toEqual({ id: 'NSR:StopPlace:58211', name: 'Gardermoen' });
    expect(flyMål({ ...bgo, stoppId: null })).toEqual({ lat: bgo.lat, lon: bgo.lon, name: 'Flesland' }); expect(flyMål(null)).toBeNull();
  });
  it('Auto og Reise bruker flyMål', () => {
    expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/valg === 'fly'[^\n]*flyMål\(/); expect(readFileSync('src/views/reise/inngang.js', 'utf8')).toMatch(/retning === 'fly'[^\n]*flyMål\(/);
  });
});
