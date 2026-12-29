/** v1.218.763: rettelser fra live-valideringen — (1) frist-søket finner SENESTE avgang, (2) gange alene er en gyldig reise. FIKTIVE data. */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { deltakerKomponenter, alternativer, vurderKandidat, STATUS } from '../src/mote/modell.js';
import { søkDeltaker, planlegg } from '../src/mote/motor.js';
import { deltakerLinje } from '../src/mote/visning.js';
import { reise, T0, m } from './moteFikstur.js';
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(T0); });
afterEach(() => vi.useRealTimers());
const MIN = 60000, KLAR = T0, FRIST = T0 + 120 * MIN;
/** De 4 NESTE avgangene fra søketidspunktet (hver 10. min, 5 min gange + 20 min kollektiv), slik Entur svarer framover i tid. */
const framover = () => vi.fn(async (fra, til, ms, n) => { const t = (ms - T0) / MIN; return Array.from({ length: n }, (_, i) => reise({ gå: 5, d: t + 10 + 10 * i, a: t + 30 + 10 * i })); });
const fot = (a, b) => ({ legs: [{ mode: 'foot', expectedStartTime: m(a), expectedEndTime: m(b), aimedStartTime: m(a), aimedEndTime: m(b), fromPlace: { name: 'A' }, toPlace: { name: 'B' } }] });
describe('frist: seneste avgang som fortsatt rekker fram (feil 1)', () => {
  it('REPRODUKSJON: med frist går personen sent, ikke rett etter «klar»', async () => {
    const reiser = framover();
    const { tps } = await søkDeltaker(reiser, { lat: 1, lon: 1 }, { lat: 2, lon: 2 }, { klarMs: KLAR, fristMs: FRIST });
    const k = deltakerKomponenter(tps, { klarMs: KLAR, fristMs: FRIST });
    expect(k.status).toBe(STATUS.OK); expect(k.gåKl).toBeGreaterThanOrEqual(T0 + 85 * MIN); expect(FRIST - k.ank).toBeLessThanOrEqual(10 * MIN);
    expect(reiser).toHaveBeenCalledTimes(2);
  });
  it('det andre søket ligger rundt frist − reisetid − 10 min (reisetid = korteste + 5)', async () => {
    const reiser = framover(); await søkDeltaker(reiser, {}, {}, { klarMs: KLAR, fristMs: FRIST });
    const andre = reiser.mock.calls[1][2]; expect(andre).toBe(FRIST - (25 + 5) * MIN - 10 * MIN);
  });
  it('uten frist: ett søk, som før', async () => {
    const reiser = framover(); const r = await søkDeltaker(reiser, {}, {}, { klarMs: KLAR, fristMs: null });
    expect(reiser).toHaveBeenCalledTimes(1); expect(r.fristSøk).toBeUndefined();
  });
  it('feiler bare det andre søket: det første brukes og det sies', async () => {
    let n = 0; const reiser = vi.fn(async (f, t, ms, k) => { if (++n === 2) throw new Error('nett'); return [reise({ d: 20, a: 40 })]; });
    const r = await søkDeltaker(reiser, {}, {}, { klarMs: KLAR, fristMs: FRIST });
    expect(r.tps.length).toBe(1); expect(r.fristSøk).toBe('bare første');
    expect(deltakerKomponenter(r.tps, { klarMs: KLAR, fristMs: FRIST, fristSøk: r.fristSøk }).fristSøk).toBe('bare første');
  });
  it('feiler det første søket: null (ukjent), ikke krasj', async () => {
    const r = await søkDeltaker(async () => { throw new Error('nett'); }, {}, {}, { klarMs: KLAR, fristMs: FRIST });
    expect(r.tps).toBeNull();
  });
  it('med frist er «tidligst felles ankomst» ikke en grunn; «minst samlet tid underveis» er det', () => {
    const k = (ank, venting) => ({ status: STATUS.OK, ank: T0 + ank * MIN, reiseMin: 20, gangMin: 5, bytter: 0, margin: null, startMargin: 5 });
    const v = a => ({ id: 'x' + a, navn: 'X' + a, v: vurderKandidat([{ navn: 'A', k: k(a) }, { navn: 'B', k: k(a + 5) }], { fristMs: FRIST }) });
    const alt = alternativer([v(100), v(110)], 3, { frist: true });
    expect(alt.flatMap(a => a.grunner)).not.toContain('tidligst felles ankomst'); expect(alt.flatMap(a => a.grunner)).toContain('minst samlet tid underveis');
  });
  it('planlegg bruker søkDeltaker: to søk per person med frist', async () => {
    const reiser = framover();
    await planlegg({ deltakere: [{ navn: 'A', fra: { lat: 1, lon: 1 } }, { navn: 'B', fra: { lat: 1.1, lon: 1.1 } }], kandidater: [{ id: 'k', navn: 'K', pos: { lat: 2, lon: 2 } }], klarMs: KLAR, fristMs: FRIST, reiser });
    expect(reiser).toHaveBeenCalledTimes(4);
  });
});
describe('gange alene er en gyldig reise (feil 2)', () => {
  it('REPRODUKSJON: bare gange i svaret var «ukjent» — nå ok, til fots', () => {
    const k = deltakerKomponenter([fot(0, 12)], { klarMs: KLAR });
    expect(k.status).toBe(STATUS.OK); expect(k.tilFots).toBe(true); expect(k.gangMin).toBe(12); expect(k.linjer).toEqual([]); expect(k.bytter).toBe(0); expect(k.ank).toBe(T0 + 12 * MIN);
  });
  it('med frist går personen frist − varighet', () => {
    const k = deltakerKomponenter([fot(0, 12)], { klarMs: KLAR, fristMs: FRIST });
    expect(k.gåKl).toBe(FRIST - 12 * MIN); expect(k.ank).toBe(FRIST);
  });
  it('gange over 45 min velges ikke; gange lengre enn kollektivreisen velges ikke', () => {
    expect(deltakerKomponenter([fot(0, 50)], { klarMs: KLAR }).status).toBe(STATUS.UKJENT);
    const k = deltakerKomponenter([fot(0, 30), reise({ gå: 3, d: 8, a: 20 })], { klarMs: KLAR });
    expect(k.tilFots).toBeUndefined();
    const k2 = deltakerKomponenter([fot(0, 6), reise({ gå: 3, d: 8, a: 40 })], { klarMs: KLAR });
    expect(k2.tilFots).toBe(true);
  });
  it('tom/feilet er fortsatt ukjent', () => { expect(deltakerKomponenter([], { klarMs: KLAR }).status).toBe(STATUS.UKJENT); expect(deltakerKomponenter(null, { klarMs: KLAR }).status).toBe(STATUS.UKJENT); });
  it('visningen sier «til fots», ikke «→ linje»', () => {
    const t = deltakerLinje({ navn: 'Kari', ventMin: 0, k: deltakerKomponenter([fot(0, 12)], { klarMs: KLAR }) });
    expect(t).toMatch(/til fots/); expect(t).not.toMatch(/ingen bytte/);
  });
});
describe('verktøyet deler definisjonen (kontrollsettet får samme fiks)', () => {
  const s = readFileSync('scripts/mote-validering.mjs', 'utf8');
  it('bruker søkDeltaker, ikke et eget enkeltsøk', () => { expect(s).toContain('søkDeltaker('); expect(s).not.toMatch(/tps = await reiser\(d\.fra, kd\.pos, klar, 4\)/); });
});
describe('gange anslått fra avstand når Entur ikke svarer med rene gangreiser (v1.218.764)', () => {
  const SPD = 80, kol = (a) => reise({ gå: 3, d: 8, a });
  it('REPRODUKSJON: bare kollektiv i svaret og 600 m luftlinje — tidligere ikke-gange; nå anslått til fots (ceil(600×1,3/80)=10)', () => {
    const k = deltakerKomponenter([kol(60)], { klarMs: KLAR, avstandM: 600, gangMpm: SPD });
    expect(k.tilFots).toBe(true); expect(k.anslag).toBe(true); expect(k.gangMin).toBe(10);
  });
  it('uten avstand: som før (kollektiv)', () => { expect(deltakerKomponenter([kol(60)], { klarMs: KLAR }).tilFots).toBeUndefined(); });
  it('tom/feilet svar med nær avstand: gange anslått; langt: ukjent', () => {
    expect(deltakerKomponenter([], { klarMs: KLAR, avstandM: 900, gangMpm: SPD }).anslag).toBe(true);
    expect(deltakerKomponenter([], { klarMs: KLAR, avstandM: 3000, gangMpm: SPD }).status).toBe(STATUS.UKJENT);
  });
  it('anslaget over taket (45 min) brukes ikke; anslaget slår ikke en kortere kollektivreise', () => {
    expect(deltakerKomponenter([], { klarMs: KLAR, avstandM: 2800, gangMpm: SPD }).status).toBe(STATUS.UKJENT);
    expect(deltakerKomponenter([kol(15)], { klarMs: KLAR, avstandM: 900, gangMpm: SPD }).tilFots).toBeUndefined();
  });
  it('målt gangreise går foran anslag', () => { expect(deltakerKomponenter([fot(0, 7)], { klarMs: KLAR, avstandM: 900, gangMpm: SPD }).anslag).toBeUndefined(); });
  it('med frist går personen frist − anslått gangtid', () => { expect(deltakerKomponenter([], { klarMs: KLAR, fristMs: FRIST, avstandM: 600, gangMpm: SPD }).gåKl).toBe(FRIST - 10 * MIN); });
  it('søkDeltaker gir avstand i meter; visningen sier «ca.»', async () => {
    const r = await søkDeltaker(async () => [], { lat: 59.9, lon: 10.7 }, { lat: 59.909, lon: 10.7 }, { klarMs: KLAR });
    expect(r.avstandM).toBeGreaterThan(900); expect(r.avstandM).toBeLessThan(1100);
    expect(deltakerLinje({ navn: 'K', ventMin: 0, k: deltakerKomponenter([], { klarMs: KLAR, avstandM: 600, gangMpm: SPD }) })).toMatch(/til fots \(ca\. /);
  });
  it('verktøyet sender avstand videre', () => { expect(readFileSync('scripts/mote-validering.mjs', 'utf8')).toContain('avstandM: sd.avstandM'); });
  it('planlegg: deltaker 600 m fra møtestedet blir til fots uten at Entur gir gangreise', async () => {
    const r = await planlegg({ deltakere: [{ navn: 'A', fra: { lat: 59.9, lon: 10.7 } }, { navn: 'B', fra: { lat: 59.95, lon: 10.8 } }], kandidater: [{ id: 'k', navn: 'K', pos: { lat: 59.9054, lon: 10.7 } }], klarMs: KLAR, gangMpm: 80, reiser: async () => [reise({ gå: 3, d: 8, a: 60 })] });
    expect(r.alternativer[0].v.deltakere[0].k.tilFots).toBe(true);
  });
});
describe('v1.218.767: med frist teller reise + venting (samlet tid underveis), ikke bare venting', () => {
  const k = (reiseMin, ank) => ({ status: STATUS.OK, ank: FRIST - ank * MIN, gåKl: FRIST - (ank + reiseMin) * MIN, linjer: [], reiseMin, gangMin: 5, bytter: 0, margin: null, startMargin: 5 });
  /** Samme to personer; A: lang reise men liten venting, B: kort reise men mer venting. */
  const sted = (id, [r1, v1], [r2, v2]) => ({ id, navn: id, v: vurderKandidat([{ navn: 'P', k: k(r1, v1) }, { navn: 'Q', k: k(r2, v2) }], { fristMs: FRIST }) });
  const A = sted('A', [58, 3], [55, 5]), B = sted('B', [32, 12], [30, 14]);
  it('definisjonen: samletTidMin = samlet reise + samlet venting', () => { for (const x of [A, B]) expect(x.v.samletTidMin).toBe(x.v.samletReiseMin + x.v.samletVentMin); });
  it('REPRODUKSJON: A har minst venting (8 mot 26) men mest tid (121 mot 88) — B vinner nå', () => {
    expect(A.v.samletVentMin).toBeLessThan(B.v.samletVentMin);
    const alt = alternativer([A, B], 3, { frist: true });
    expect(alt[0].id).toBe('B'); expect(alt.find(a => a.id === 'B').grunner).toContain('minst samlet tid underveis');
    expect(alt.flatMap(a => a.grunner)).not.toContain('minst samlet venting');
  });
  it('fyll-rekkefølgen med frist følger tid (tredje sted)', () => {
    const C = sted('C', [40, 10], [40, 10]), alt = alternativer([A, B, C], 3, { frist: true });
    expect(alt.map(a => a.id)).toEqual(['B', 'C', 'A']);
  });
  it('uten frist er kriteriene som før (tidligst/kortest/tryggest) og tid brukes ikke', () => {
    const alt = alternativer([A, B], 3, { frist: false }); expect(alt.flatMap(a => a.grunner).join()).not.toMatch(/tid underveis/);
  });
  it('visningen viser samlet tid underveis', async () => {
    const { moteResultatHtml } = await import('../src/mote/visning.js');
    const alt = alternativer([A, B], 3, { frist: true });
    expect(moteResultatHtml({ alternativer: alt, vurderte: [A, B], kall: 4, utvidet: false, begrenset: false })).toMatch(/samlet tid underveis \d+/);
  });
});
