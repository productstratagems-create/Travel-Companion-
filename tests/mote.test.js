/** v1.218.760: møtemodellen — komponenter, ingen totalscore, ukjent ≠ umulig. FIKTIVE data (tests/moteFikstur.js). */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { deltakerKomponenter, vurderKandidat, alternativer, byttemargin, STATUS, KRITERIER } from '../src/mote/modell.js';
import { planlegg, MAKS_DELTAKERE, MAKS_KANDIDATER } from '../src/mote/motor.js';
import { sentreForDeltakere, geografiskMidtpunkt } from '../src/mote/kandidater.js';
import { reise, T0, m } from './moteFikstur.js';
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(T0); });
afterEach(() => vi.useRealTimers());
const KLAR = T0;
describe('deltakerKomponenter', () => {
  it('uten frist: tidligst framme; komponentene står der', () => {
    const k = deltakerKomponenter([reise({ d: 20, a: 40 }), reise({ d: 10, a: 50 })], { klarMs: KLAR });
    expect(k.status).toBe(STATUS.OK); expect(k.ank).toBe(T0 + 40 * 60000); expect(k.reiseMin).toBe(25); expect(k.gangMin).toBe(5); expect(k.bytter).toBe(0);
    expect(k.startMargin).toBe(15);
  });
  it('med frist: går SENEST og er likevel framme innen fristen', () => {
    const k = deltakerKomponenter([reise({ d: 10, a: 30 }), reise({ d: 20, a: 40 }), reise({ d: 30, a: 60 })], { klarMs: KLAR, fristMs: T0 + 45 * 60000 });
    expect(k.ank).toBe(T0 + 40 * 60000);
  });
  it('umulig (bekreftet) er ikke ukjent', () => {
    expect(deltakerKomponenter([reise({ d: 10, a: 90 })], { klarMs: KLAR, fristMs: T0 + 30 * 60000 }).status).toBe(STATUS.UMULIG);
    expect(deltakerKomponenter(null, { klarMs: KLAR }).status).toBe(STATUS.UKJENT);
    expect(deltakerKomponenter([], { klarMs: KLAR }).status).toBe(STATUS.UKJENT);
  });
  it('byttemargin = tid mellom etappene minus gangen imellom', () => {
    expect(byttemargin(reise({ d: 10, a: 20, byt: { d: 24, a: 40 } }))).toBe(4);
    expect(byttemargin(reise({ d: 10, a: 20 }))).toBeNull();
  });
});
describe('vurderKandidat og alternativer (ingen totalscore)', () => {
  const k = (ank, reiseMin, margin = null) => ({ status: STATUS.OK, ank: T0 + ank * 60000, reiseMin, gangMin: 5, bytter: 0, margin, startMargin: 5 });
  const v = (a, b) => vurderKandidat([{ navn: 'A', k: a }, { navn: 'B', k: b }]);
  it('felles ankomst = den siste; venting for den første', () => {
    const r = v(k(30, 25), k(50, 45));
    expect(r.møteMs).toBe(T0 + 50 * 60000); expect(r.deltakere[0].ventMin).toBe(20); expect(r.samletVentMin).toBe(20); expect(r.lengsteReiseMin).toBe(45);
    expect(Object.keys(r)).not.toContain('score');
  });
  it('én ukjent deltaker gjør møtestedet ukjent, ikke «ok»', () => {
    expect(v(k(30, 25), { status: STATUS.UKJENT }).status).toBe(STATUS.UKJENT);
    expect(v(k(30, 25), { status: STATUS.UMULIG }).status).toBe(STATUS.UMULIG);
  });
  it('tre kriterier, sammenslått når samme sted vinner flere; hver har sin grunn', () => {
    const x = { id: 'x', navn: 'X', v: v(k(30, 20, 9), k(40, 30, 9)) }, y = { id: 'y', navn: 'Y', v: v(k(35, 15, 2), k(45, 25, 2)) };
    const a = alternativer([x, y]);
    expect(a.find(e => e.id === 'x').grunner).toEqual(['tidligst felles ankomst', 'tryggest margin']);
    expect(a.find(e => e.id === 'y').grunner).toEqual(['korteste lengste reise']);
    expect(KRITERIER.length).toBe(3);
  });
});
describe('motoren: alle møtesteder, begrenset', () => {
  const D = [{ navn: 'A', fra: { lat: 59.9, lon: 10.7 } }, { navn: 'B', fra: { lat: 59.95, lon: 10.8 } }];
  const K = n => Array.from({ length: n }, (_, i) => ({ id: 'k' + i, navn: 'K' + i, pos: { lat: 59.9 + i / 100, lon: 10.75 } }));
  it('v766: ALLE møtesteder prøves (også når det første holder) — ellers blir sentrum aldri prøvd', async () => {
    const reiser = vi.fn(async () => [reise({ d: 10, a: 30 })]);
    const r = await planlegg({ deltakere: D, kandidater: K(5), klarMs: KLAR, reiser });
    expect(reiser).toHaveBeenCalledTimes(5 * 2); expect(r.kall).toBe(10); expect(r.utvidet).toBe(false);
  });
  it('fremdrift kalles etter hvert møtested, og en feil i den stopper ikke søket', async () => {
    const f = vi.fn(); await planlegg({ deltakere: D, kandidater: K(4), klarMs: KLAR, reiser: async () => [reise({ d: 10, a: 30 })], fremdrift: f });
    expect(f.mock.calls).toEqual([[1, 4], [2, 4], [3, 4], [4, 4]]);
    const r = await planlegg({ deltakere: D, kandidater: K(2), klarMs: KLAR, reiser: async () => [reise({ d: 10, a: 30 })], fremdrift: () => { throw new Error('x'); } });
    expect(r.vurderte.length).toBe(2);
  });
  it('grensene sies høyt og holdes: maks deltakere og møtesteder', async () => {
    const reiser = vi.fn(async () => [reise({ d: 10, a: 30 })]);
    const r = await planlegg({ deltakere: [...D, ...D], kandidater: K(9), klarMs: KLAR, reiser });
    expect(r.begrenset).toBe(true); expect(MAKS_DELTAKERE).toBe(3); expect(MAKS_KANDIDATER).toBe(6);
    expect(reiser.mock.calls.length).toBe(MAKS_DELTAKERE * MAKS_KANDIDATER);   // 3 personer × 6 møtesteder, ikke 4 × 9
  });
  it('en feilet søk blir «ukjent», ikke krasj', async () => {
    const r = await planlegg({ deltakere: D, kandidater: K(1), klarMs: KLAR, reiser: async () => { throw new Error('nett'); } });
    expect(r.vurderte[0].v.status).toBe(STATUS.UKJENT); expect(r.alternativer).toEqual([]);
  });
});
describe('møtestedene', () => {
  const Oslo = [{ navn: 'A', fra: { lat: 59.91, lon: 10.75 } }, { navn: 'B', fra: { lat: 59.95, lon: 10.8 } }];
  it('Oslo-sentrum er med for to osloboere; ingenting for to personer i hver sin landsdel', () => {
    expect(sentreForDeltakere(Oslo).some(s => s.navn.startsWith('Oslo'))).toBe(true);
    expect(sentreForDeltakere([{ navn: 'A', fra: { lat: 60.39, lon: 5.32 } }, { navn: 'B', fra: { lat: 69.65, lon: 18.95 } }])).toEqual([]);
  });
  it('midtpunktet er bare et tall, ikke en kandidat', () => {
    expect(geografiskMidtpunkt(Oslo).lat).toBeCloseTo(59.93, 2);
    expect(sentreForDeltakere(Oslo).every(s => !/midt/i.test(s.id))).toBe(true);
  });
});
