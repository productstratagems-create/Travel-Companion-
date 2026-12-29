/** v1.218.761: fasit fra valideringen. Kandidatene er ekte `SENTRA`-kode på de fire scenariene; resten er KJENTE SVAKHETER låst som karakteriseringer (flippes når de rettes). */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { STEDER, SCENARIER, KONTROLL, gap } from '../scripts/mote-validering.mjs';
import { sentreForDeltakere } from '../src/mote/kandidater.js';
import { planlegg } from '../src/mote/motor.js';
import { reise, T0 } from './moteFikstur.js';
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(T0); });
afterEach(() => vi.useRealTimers());
const D = s => s.folk.map(n => ({ navn: n, fra: { lat: STEDER[n][0], lon: STEDER[n][1] } }));
describe('fasit (HISTORISK, før v1.218.765): statiske SENTRA-kandidater — `sentreForDeltakere` beholdes som sentrum-kilde; appen bruker nå `kandidaterForDeltakere`', () => {
  const navn = id => sentreForDeltakere(D(SCENARIER.find(s => s.id === id))).map(k => k.navn);
  it('de tre første er alltid de tre Oslo-punktene (innen ~1,2 km av hverandre)', () => {
    for (const id of [1, 2, 3, 4]) expect(navn(id).slice(0, 3).every(n => n.startsWith('Oslo (punkt')), 'scenario ' + id).toBe(true);
  });
  it('Sandvika/Lillestrøm-scenariet har Lillestrøm som kandidat nr. 5 — utenfor første runde (FØRSTE_PASS = 3)', () => {
    expect(navn(3)).toEqual(['Oslo (punkt 1)', 'Oslo (punkt 2)', 'Oslo (punkt 3)', 'Ski', 'Lillestrøm']);
  });
  it('Mortensrud/Majorstuen: Sandvika og Lillestrøm er med, men bare i utvidet runde', () => { expect(navn(1).slice(3)).toEqual(['Sandvika', 'Lillestrøm']); });
});
describe('RETTET i v1.218.763 (var KJENT SVAKHET): med frist er «tidligst felles ankomst» lik for alle møtesteder — og står ikke lenger som grunn', () => {
  it('felles ankomst er fristen overalt; grunnen er «minst samlet tid underveis», ikke «tidligst»', async () => {
    const fristMs = T0 + 60 * 60000;
    const r = await planlegg({ deltakere: D(SCENARIER[0]), kandidater: sentreForDeltakere(D(SCENARIER[0])), klarMs: T0, fristMs, reiser: async () => [reise({ d: 10, a: 30 })] });
    expect(new Set(r.vurderte.map(v => v.v.møteMs))).toEqual(new Set([fristMs]));
    expect(r.alternativer.some(a => a.grunner.includes('tidligst felles ankomst'))).toBe(false);
    expect(r.alternativer.some(a => a.grunner.includes('minst samlet tid underveis'))).toBe(true);
  });
});
describe('verktøyet bruker appens egen motor, ikke en kopi', () => {
  const s = readFileSync('scripts/mote-validering.mjs', 'utf8');
  it('importerer planlegg, deltakerKomponenter, vurderKandidat og fetchTripFra fra src/', () => {
    for (const x of ["'../src/mote/motor.js'", "'../src/mote/modell.js'", "'../src/mote/kandidater.js'", "'../src/api/entur.js'"]) expect(s).toContain(x);
  });
  it('appens forslag kommer fra planlegg() — ikke en lokal erstatning', () => { expect(s).toContain('const app = await planlegg({'); expect(s).toContain('await fetchTripFra(fra, til, ms, n)'); });
  it('kontrollsettet er merket og har ingen overlapp i id med appens kandidater', () => {
    expect(KONTROLL.every(k => k.id.startsWith('kontroll:'))).toBe(true); expect(s).toContain('IKKE appens kandidater');
  });
  it('gap(): positivt når kontrollsettet er bedre; null uten gjennomførbare', () => {
    const v = (t, l) => ({ navn: 'x', v: { status: 'ok', møteMs: t * 60000, lengsteReiseMin: l, samletReiseMin: l * 2, samletVentMin: 5, bytterTotalt: 1 } });
    expect(gap([v(100, 40)], [v(90, 30)]).tidligst.gapMin).toBe(10); expect(gap([v(100, 40)], [v(90, 30)]).lengste.gapMin).toBe(10);
    expect(gap([], [v(90, 30)]).tidligst).toBeNull();
  });
});
