/** Anbefalt avstigning per tur (v1.218.644): husk hva «Gå av ved X» sa for hver kollektivetappe, så regnskapet kan svare «fulgte du den?». */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { avstigningPerTur, anbefaltPerTur, derEtter, slåOppEtter, noterAnbefalt, slåOpp, ryddAnbefalt, AA_MAKS, AA_TIMER, besteMønster } from '../src/avstigningsanbefaling.js';
import { sentrumAvstigning } from '../src/avstigningsvalg.js';

const NÅ = Date.parse('2026-12-01T08:00:00Z');
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); });
afterEach(() => vi.useRealTimers());

const t = min => new Date(NÅ + min * 60000).toISOString();
const leg = (mode, sj, til, id, a, b) => ({ mode, serviceJourney: sj ? { id: sj } : null, toPlace: til ? { name: til, quay: id ? { stopPlace: { id } } : null } : null, expectedStartTime: t(a), expectedEndTime: t(b) });
const direkte = (sj, til, id, slutt) => ({ legs: [leg('bus', sj, til, id, 0, slutt)] });
const medBytte = { legs: [leg('bus', 'SJ1', 'Bøler', 'NSR:B', 0, 10), leg('foot', null, 'Bøler T', null, 10, 12), leg('metro', 'SJ2', 'Jernbanetorget', 'NSR:J', 14, 30), leg('foot', null, 'Torget', null, 30, 33)] };

describe('hvilke turer og hvilke stopp pr. tur', () => {
  it('ett oppslag pr. kollektivetappe i mønsteret som er tidligst framme (bytte gir to)', () => {
    const tregere = direkte('SJX', 'Annet', 'NSR:X', 90);
    expect(avstigningPerTur([tregere, medBytte])).toEqual([
      { turId: 'SJ1', stopp: { id: 'NSR:B', name: 'Bøler' }, så: { gangMin: 2, bytte: { kode: '', front: '', ms: expect.any(Number), spor: null, pos: null }, slutt: false, mål: null, målPos: null } },
      { turId: 'SJ2', stopp: { id: 'NSR:J', name: 'Jernbanetorget' }, så: { gangMin: 3, bytte: null, slutt: true, mål: 'Torget', målPos: null } },
    ]);
  });
  it('gange gir ikke oppslag; etapper uten turId eller stoppnavn hoppes over (ingenting oppdiktes)', () => {
    const tp = { legs: [leg('foot', null, 'A', null, 0, 5), leg('bus', null, 'B', 'NSR:B', 5, 9), leg('bus', 'SJ3', null, null, 9, 12), leg('bus', 'SJ4', 'C', null, 12, 20)] };
    expect(avstigningPerTur([tp])).toEqual([{ turId: 'SJ4', stopp: { id: null, name: 'C' }, så: { gangMin: null, bytte: null, slutt: true, mål: null, målPos: null } }]);
  });
  it('tomt, null og mønster uten tider gir tom liste', () => {
    expect(avstigningPerTur([])).toEqual([]); expect(avstigningPerTur(null)).toEqual([]);
    expect(avstigningPerTur([{ legs: [{ mode: 'bus', serviceJourney: { id: 'S' }, toPlace: { name: 'X' } }] }])).toEqual([]);
  });
  it('ÉN definisjon: samme mønster som sentrumAvstigning velger', () => {
    const a = direkte('SJA', 'Sentrum A', 'NSR:A', 40), b = direkte('SJB', 'Sentrum B', 'NSR:Bb', 25);
    expect(besteMønster([a, b])).toBe(b);
    expect(sentrumAvstigning([a, b]).navn).toBe('Sentrum B');
    expect(avstigningPerTur([a, b])[0].stopp.name).toBe('Sentrum B');
  });
});

describe('hva linja faktisk anbefalte (hjem/jobb)', () => {
  const perMål = [{ mål: { id: 'H1', name: 'Hjem A' }, mønstre: [direkte('SJ-H1', 'Hjem A', 'H1', 30)] }, { mål: { id: 'H2', name: 'Hjem B' }, mønstre: [direkte('SJ-H2', 'Hjem B', 'H2', 20)] }];
  it('avvik: stoppene fra det ANBEFALTE målets mønstre, ikke det foretrukne', () => {
    const v = { status: 'avvik', anbefalt: { id: 'H2', name: 'Hjem B' }, foretrukket: { id: 'H1' } };
    expect(anbefaltPerTur(v, perMål, true)).toMatchObject([{ turId: 'SJ-H2', stopp: { id: 'H2', name: 'Hjem B' } }]);
  });
  it('foretrukket: stoppene til det foretrukne målet', () => {
    expect(anbefaltPerTur({ status: 'foretrukket', anbefalt: { id: 'H1' } }, perMål, true)).toMatchObject([{ turId: 'SJ-H1', stopp: { id: 'H1', name: 'Hjem A' } }]);
  });
  it('«fant ingen reise», «ingen preferanse», «ingen data», tom tekst og ukjent mål er ikke en anbefaling', () => {
    for (const status of ['foretrukket-uten-reise', 'ingen-preferanse', 'ingen-data']) expect(anbefaltPerTur({ status, anbefalt: { id: 'H2' } }, perMål, true), status).toEqual([]);
    expect(anbefaltPerTur({ status: 'avvik', anbefalt: { id: 'H2' } }, perMål, false)).toEqual([]);
    expect(anbefaltPerTur({ status: 'avvik', anbefalt: { id: 'ukjent' } }, perMål, true)).toEqual([]);
    expect(anbefaltPerTur(null, perMål, true)).toEqual([]);
  });
});

describe('registeret: lokalt, lite og kortlivet', () => {
  const p = (turId, name, id = null) => ({ turId, stopp: { id, name } });
  it('noterer og slår opp, ukjent tur gir null', () => {
    const r = noterAnbefalt([], [p('T1', 'X', 'NSR:X')], NÅ);
    expect(slåOpp(r, 'T1', NÅ)).toEqual({ id: 'NSR:X', name: 'X' });
    expect(slåOpp(r, 'T2', NÅ)).toBeNull(); expect(slåOpp(r, null, NÅ)).toBeNull(); expect(slåOpp(null, 'T1', NÅ)).toBeNull();
  });
  it('samme tur oppdateres (nyeste anbefaling gjelder); uendret gir samme objekt (ingen skriving)', () => {
    let r = noterAnbefalt([], [p('T1', 'X')], NÅ);
    const r2 = noterAnbefalt(r, [p('T1', 'X')], NÅ + 5000);
    expect(r2).toBe(r);
    r = noterAnbefalt(r, [p('T1', 'Y')], NÅ + 10000);
    expect(r).toHaveLength(1); expect(slåOpp(r, 'T1', NÅ + 10000).name).toBe('Y');
  });
  it('utløper etter AA_TIMER og ryddes; taket AA_MAKS beholder de nyeste', () => {
    expect(AA_TIMER).toBe(48); expect(AA_MAKS).toBe(40);
    const r = noterAnbefalt([], [p('T1', 'X')], NÅ);
    expect(slåOpp(r, 'T1', NÅ + AA_TIMER * 3600_000 - 1000)).not.toBeNull();
    expect(slåOpp(r, 'T1', NÅ + AA_TIMER * 3600_000 + 1000)).toBeNull();
    expect(ryddAnbefalt(r, NÅ + AA_TIMER * 3600_000 + 1000)).toEqual([]);
    let s = [];
    for (let i = 0; i < AA_MAKS + 5; i++) s = noterAnbefalt(s, [p('T' + i, 'S' + i)], NÅ + i);
    expect(s).toHaveLength(AA_MAKS); expect(slåOpp(s, 'T0', NÅ + 100)).toBeNull(); expect(slåOpp(s, 'T' + (AA_MAKS + 4), NÅ + 100)).not.toBeNull();
  });
  it('lagrer bare stoppnavn/id og tid — aldri koordinater', () => {
    const r = noterAnbefalt([], [{ turId: 'T1', stopp: { id: 'NSR:X', name: 'X', lat: 59.9, lon: 10.7 } }], NÅ);
    expect(JSON.stringify(r)).not.toMatch(/lat|lon|59\.9|10\.7/);
  });
});

describe('koblingen', () => {
  const auto = readFileSync('src/views/auto.js', 'utf8');
  it('nøkkelen er registrert og slettes med regnskapet', () => {
    expect(readFileSync('src/storage.js', 'utf8')).toContain("'t.avstigningsanbefalt'");
    expect(readFileSync('src/views/settings.js', 'utf8')).toContain("storage.remove('t.avstigningsanbefalt')");
  });
  it('auto.js noterer bare når linja vises, og slår opp tur-id-en ved avstigning', () => {
    expect(auto).toMatch(/const AVST_ANB_KEY = 't\.avstigningsanbefalt';/);
    expect(auto).toMatch(/_noterAvstigningVist\(/);
    expect(auto).toMatch(/slåOpp\(/);
  });
  it('isolasjon: modulen importerer ikke ferdsel/bevegelse', () => {
    const k = readFileSync('src/avstigningsanbefaling.js', 'utf8');
    expect(k).not.toMatch(/ferdsel|bevegelse/);
  });
});

describe('«Av:» i handlingskortet (v1.218.645)', () => {
  const auto = readFileSync('src/views/auto.js', 'utf8');
  it('avstigningMål: bare avvik og foretrukket er en anbefaling, og den trenger navn og tid', async () => {
    const { avstigningMål } = await import('../src/avstigningsvalg.js');
    const a = { id: 'X', name: 'Jernbanetorget', framme: NÅ + 60000 };
    expect(avstigningMål({ status: 'avvik', anbefalt: a })).toEqual({ navn: 'Jernbanetorget', ms: NÅ + 60000, lat: null, lon: null });   // v1.218.706
    expect(avstigningMål({ status: 'foretrukket', anbefalt: a })).toEqual({ navn: 'Jernbanetorget', ms: NÅ + 60000, lat: null, lon: null });   // v1.218.706
    for (const status of ['foretrukket-uten-reise', 'ingen-preferanse', 'ingen-data']) expect(avstigningMål({ status, anbefalt: a }), status).toBeNull();
    expect(avstigningMål({ status: 'avvik', anbefalt: { ...a, framme: null } })).toBeNull();
    expect(avstigningMål({ status: 'avvik', anbefalt: { ...a, name: '' } })).toBeNull();
    expect(avstigningMål(null)).toBeNull();
  });
  it('auto.js gir kortet fasen og «Av» (samme kilder som linja under kortet)', () => {
    expect(auto).toMatch(/fokusHandlingHtml\(\{[^}]*fase: første \? _fasePå : '', av: første \? _avFokus : null/);   // v1.218.770: bare det første (globale) kortet
    expect(auto).toMatch(/const _avFokus = _atRetning === .mot. \?/);   // v1.218.697: regnes alltid (kartet tegner linja til samme avstigning)
  });
});

describe('hva som skjer ETTER avstigningen (v1.218.646)', () => {
  const med = (extra) => ({ legs: [leg('metro', 'SJ1', 'Jernbanetorget', 'NSR:J', 0, 20), ...extra] });
  const bytteLeg = { ...leg('bus', 'SJ9', 'Sentrum', 'NSR:S', 25, 40), line: { publicCode: '81' }, fromEstimatedCall: { destinationDisplay: { frontText: 'Ullevål' }, quay: { publicCode: '4' } } };
  it('gange rett etter: gangMin; ingen flere kollektivetapper: slutt', () => {
    expect(derEtter(med([leg('foot', null, 'Torget', null, 20, 25)]).legs, 0)).toEqual({ gangMin: 5, bytte: null, slutt: true, mål: 'Torget', målPos: null });
  });
  it('bytte: linje og retning for neste kollektivetappe, med gangen mellom', () => {
    expect(derEtter(med([leg('foot', null, 'X', null, 20, 23), bytteLeg]).legs, 0)).toEqual({ gangMin: 3, bytte: { kode: '81', front: 'Ullevål', ms: NÅ + 25 * 60000, spor: '4', pos: null }, slutt: false, mål: null, målPos: null });
  });
  it('bytte uten gange (samme plattform): gangMin er null, ikke 0 eller oppdiktet', () => {
    expect(derEtter(med([bytteLeg]).legs, 0)).toEqual({ gangMin: null, bytte: { kode: '81', front: 'Ullevål', ms: NÅ + 25 * 60000, spor: '4', pos: null }, slutt: false, mål: null, målPos: null });
  });
  it('gange som kommer ETTER et bytte hører ikke til dette stoppet', () => {
    const r = derEtter(med([bytteLeg, leg('foot', null, 'Z', null, 40, 50)]).legs, 0);
    expect(r.gangMin).toBeNull(); expect(r.slutt).toBe(false);
  });
  it('registeret husker «så», og slår det opp (utløper som resten)', () => {
    const så = { gangMin: 5, bytte: null, slutt: true };
    const r = noterAnbefalt([], [{ turId: 'T1', stopp: { id: 'A', name: 'X' }, så }], NÅ);
    expect(slåOppEtter(r, 'T1', NÅ)).toEqual({ stopp: { id: 'A', name: 'X' }, ...så });
    expect(slåOppEtter(r, 'T1', NÅ + 49 * 3600_000)).toBeNull(); expect(slåOppEtter(r, 'T2', NÅ)).toBeNull();
    expect(noterAnbefalt(r, [{ turId: 'T1', stopp: { id: 'A', name: 'X' }, så: { ...så, gangMin: 7 } }], NÅ + 1000)).not.toBe(r);
  });
});

describe('koordinater til framme-kortet (v1.218.649)', () => {
  const med = (extra) => ({ legs: [leg('metro', 'SJ1', 'Jernbanetorget', 'NSR:J', 0, 20), ...extra] });
  it('målPos fra siste toPlace og bytte.pos fra neste fromPlace; manglende/ugyldige blir null', () => {
    const ll = (la, lo) => ({ latitude: la, longitude: lo });
    const sist = { ...leg('foot', null, 'Torget', null, 20, 25), toPlace: { name: 'Torget', ...ll(59.91, 10.75) } };
    expect(derEtter(med([sist]).legs, 0).målPos).toEqual({ lat: 59.91, lon: 10.75 });
    const by = { ...leg('bus', 'SJ9', 'Z', null, 30, 40), line: { publicCode: '81' }, fromPlace: { name: 'A', ...ll(59.92, 10.76) } };
    expect(derEtter(med([by]).legs, 0).bytte.pos).toEqual({ lat: 59.92, lon: 10.76 });
    expect(derEtter(med([{ ...sist, toPlace: { name: 'T', latitude: 'x', longitude: null } }]).legs, 0).målPos).toBeNull();
  });
});

describe('linjekode i ekte form (v1.218.651)', () => {
  it('bytte.kode leses fra serviceJourney.line.publicCode', () => {
    const by = { ...leg('bus', 'SJ9', 'Z', null, 30, 40), serviceJourney: { id: 'SJ9', line: { publicCode: 'L1' } }, fromEstimatedCall: { destinationDisplay: { frontText: 'Ullevål' } } };
    expect(derEtter({ legs: [leg('metro', 'SJ1', 'X', 'NSR:X', 0, 20), by] }.legs, 0).bytte.kode).toBe('L1');
  });
});
