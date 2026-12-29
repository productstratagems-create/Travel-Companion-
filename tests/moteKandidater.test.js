/** v1.218.765: kandidatgenerering (egne områder, knutepunkt mellom deltakerne, sentrum, spredning). FIKTIVE stopp (injisert `stoppNær`), ikke live Entur. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { kandidaterForDeltakere, søkepunkter, spredningsrekkefølge, MIN_AVSTAND_M, MAKS_EGNE, MAKS_KNUTEPUNKT } from '../src/mote/kandidater.js';
import { haver } from '../src/haversine.js';
import { MAKS_KANDIDATER } from '../src/mote/motor.js';
const D = (...p) => p.map((x, i) => ({ navn: 'P' + (i + 1), fra: { lat: x[0], lon: x[1] } }));
/** Fiktivt stoppnett: et stopp (bane) ved hvert heltall-ish rutepunkt, buss ved siden av. */
const NETT = [
  { id: 'A-bane', name: 'A', lat: 59.88, lon: 10.84, mode: 'metro' }, { id: 'A-buss', name: 'A buss', lat: 59.8805, lon: 10.8405, mode: 'bus' },
  { id: 'B-bane', name: 'B', lat: 59.93, lon: 10.71, mode: 'metro' },
  { id: 'M-bane', name: 'Mellom', lat: 59.905, lon: 10.78, mode: 'rail' }, { id: 'M-buss', name: 'Mellom buss', lat: 59.9052, lon: 10.7802, mode: 'bus' },
];
const stoppNær = async (lat, lon) => NETT.filter(s => haver(lat, lon, s.lat, s.lon) < 3000).map(s => ({ ...s, dist: haver(lat, lon, s.lat, s.lon) }));
const P = D([59.8814, 10.8363], [59.9296, 10.7134]);
describe('kandidatgenerering', () => {
  it('REPRODUKSJON: nytt utvalg har egne områder + knutepunkt + sentrum, ikke tre Oslo-punkter', async () => {
    const r = await kandidaterForDeltakere(P, { stoppNær });
    const g = r.kandidater.map(k => k.gruppe);
    expect(g).toContain('egen'); expect(g).toContain('knutepunkt'); expect(g).toContain('sentrum');
    expect(r.kandidater.filter(k => k.gruppe === 'egen').length).toBeGreaterThanOrEqual(1);
    expect(r.kandidater.length).toBeLessThanOrEqual(MAKS_KANDIDATER);
  });
  it('bane/T-bane foran buss: knutepunktet er bane-stoppet, ikke bussen ved siden av', async () => {
    const r = await kandidaterForDeltakere(P, { stoppNær });
    const kn = r.kandidater.filter(k => k.gruppe === 'knutepunkt'); expect(kn.length).toBeGreaterThan(0);
    expect(kn.every(k => k.modus !== 'bus')).toBe(true);
  });
  it('ingen kandidater ligger nærmere hverandre enn MIN_AVSTAND_M', async () => {
    const k = (await kandidaterForDeltakere(P, { stoppNær })).kandidater;
    for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) expect(haver(k[i].pos.lat, k[i].pos.lon, k[j].pos.lat, k[j].pos.lon)).toBeGreaterThanOrEqual(MIN_AVSTAND_M);
  });
  it('tak: egne ≤ MAKS_EGNE og knutepunkt ≤ MAKS_KNUTEPUNKT, også med tre personer', async () => {
    const r = await kandidaterForDeltakere(D([59.8814, 10.8363], [59.9296, 10.7134], [59.96, 10.88], [59.9, 10.6]), { stoppNær });
    expect(r.kandidater.filter(k => k.gruppe === 'egen').length).toBeLessThanOrEqual(MAKS_EGNE); expect(r.kandidater.filter(k => k.gruppe === 'knutepunkt').length).toBeLessThanOrEqual(MAKS_KNUTEPUNKT);
  });
  it('tyngdepunktet er bare søkepunkt for tre personer, aldri kandidat-id', async () => {
    expect(søkepunkter(D([1, 1], [2, 2], [3, 5])).length).toBe(4);
    const r = await kandidaterForDeltakere(D([59.8814, 10.8363], [59.9296, 10.7134], [59.96, 10.88]), { stoppNær });
    expect(r.kandidater.every(k => !/midt|tyngde/i.test(k.id))).toBe(true);
  });
  it('bygd uten stopp: tilbakefall til sentrum der det finnes, ellers tom — og sagt (ingenStopp)', async () => {
    const r = await kandidaterForDeltakere(P, { stoppNær: async () => [] });
    expect(r.tilbakefall).toBe(true); expect(r.ingenStopp).toEqual(['P1', 'P2']);
    const t = await kandidaterForDeltakere(D([69.9, 26.0], [70.0, 26.3]), { stoppNær: async () => [] });
    expect(t.kandidater).toEqual([]);
  });
  it('oppslag som kaster behandles som «ingen stopp», ikke krasj', async () => {
    const r = await kandidaterForDeltakere(P, { stoppNær: async () => { throw new Error('nett'); } });
    expect(r.ingenStopp.length).toBe(2);
  });
  it('samme stopp for to personer gir ikke to kandidater (ingen to nærmere enn MIN_AVSTAND_M)', async () => {
    const k = (await kandidaterForDeltakere(D([59.8814, 10.8363], [59.8815, 10.8364]), { stoppNær })).kandidater;
    for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) expect(haver(k[i].pos.lat, k[i].pos.lon, k[j].pos.lat, k[j].pos.lon)).toBeGreaterThanOrEqual(MIN_AVSTAND_M);
  });
  it('spredningsrekkefølge: neste er lengst fra de valgte', () => {
    const k = (id, lat, lon, gruppe = 'egen') => ({ id, pos: { lat, lon }, gruppe });
    const o = spredningsrekkefølge([k('a', 59.9, 10.7), k('b', 59.9005, 10.7005), k('c', 60.1, 11.0), k('x', 59.95, 10.8, 'knutepunkt')]);
    expect(o[0].id).toBe('x'); expect(o[1].id).toBe('c');
  });
});
describe('én definisjon: appen og verktøyet bruker kandidaterForDeltakere', () => {
  it('visning.js og scripts/mote-validering.mjs kaller den (ikke sentreForDeltakere direkte)', () => {
    for (const f of ['src/mote/visning.js', 'scripts/mote-validering.mjs']) { const s = readFileSync(f, 'utf8'); expect(s, f).toContain('kandidaterForDeltakere('); expect(s, f).not.toMatch(/=\s*sentreForDeltakere\(/); }
  });
});
describe('visning og motor bærer gruppen videre', () => {
  it('stedType sier hva slags sted det er; motor beholder gruppe/hvem på vurderingen', async () => {
    const { stedType } = await import('../src/mote/visning.js'); const { planlegg } = await import('../src/mote/motor.js');
    expect(stedType({ gruppe: 'egen', hvem: 'Kari' })).toBe('nær Kari'); expect(stedType({ gruppe: 'knutepunkt' })).toBe('knutepunkt mellom dere'); expect(stedType({ gruppe: 'sentrum' })).toBe('sentrum'); expect(stedType({})).toBe('');
    const r = await planlegg({ deltakere: P, kandidater: [{ id: 'k', navn: 'K', pos: { lat: 59.9, lon: 10.75 }, gruppe: 'egen', hvem: 'P1' }], klarMs: 0, reiser: async () => [] });
    expect(r.vurderte[0].gruppe).toBe('egen'); expect(r.vurderte[0].hvem).toBe('P1');
  });
});
describe('utvalget (skjerpet etter mutanttest)', () => {
  const eko = async (lat, lon) => [{ id: lat.toFixed(4) + ',' + lon.toFixed(4), name: 'S' + lat.toFixed(3), lat, lon, mode: 'rail', dist: 0 }];
  it('med et ekte stoppnett i hvert punkt holdes taket: ≤ 3 egne og ≤ 2 knutepunkt', async () => {
    const r = await kandidaterForDeltakere(D([59.80, 10.60], [60.00, 10.80], [59.90, 11.10], [59.70, 10.90]), { stoppNær: eko });
    expect(r.kandidater.filter(k => k.gruppe === 'egen').length).toBeGreaterThan(0); expect(r.kandidater.filter(k => k.gruppe === 'egen').length).toBeLessThanOrEqual(MAKS_EGNE); expect(r.kandidater.filter(k => k.gruppe === 'knutepunkt').length).toBe(MAKS_KNUTEPUNKT);
  });
  it('bane/T-bane velges foran et buss-knutepunkt som ligger mer «spredt»', async () => {
    const bane = (lat) => ({ id: 'b' + lat, name: 'B', lat, lon: 10.8, mode: 'rail' }), buss = lat => ({ id: 'x' + lat, name: 'X', lat, lon: 10.8, mode: 'bus' });
    const stopp = async (lat) => (Math.abs(lat - 59.80) < 0.001 || Math.abs(lat - 60.00) < 0.001 ? [bane(lat)] : Math.abs(lat - 59.9) < 0.001 ? [buss(59.9)] : [bane(lat)]);
    const r = await kandidaterForDeltakere(D([59.80, 10.8], [60.00, 10.8]), { stoppNær: stopp });
    const kn = r.kandidater.filter(k => k.gruppe === 'knutepunkt');
    expect(kn.length).toBe(2); expect(kn.every(k => k.modus === 'rail')).toBe(true);
  });
});

describe('v1.218.766: utvalg etter rolle, ikke spredning (regresjonen fra live-kjøringen)', () => {
  // FIKTIVT nett: stort knutepunkt (metro+rail+buss) sentralt, små bussstopp i ytterkant, og et bussstopp 300 m fra Oslo-sentrum.
  const STOR = [{ id: 'S|metro', name: 'Stort', lat: 59.9060, lon: 10.7800, mode: 'metro' }, { id: 'S|rail', name: 'Stort', lat: 59.9060, lon: 10.7800, mode: 'rail' }, { id: 'S|bus', name: 'Stort', lat: 59.9060, lon: 10.7800, mode: 'bus' }];
  const YTTER = [{ id: 'Y1|bus', name: 'Ytter1', lat: 59.8700, lon: 10.8300, mode: 'bus' }, { id: 'Y2|bus', name: 'Ytter2', lat: 59.9400, lon: 10.7300, mode: 'bus' }, { id: 'R|bus', name: 'Ruseløkka', lat: 59.9130, lon: 10.7530, mode: 'bus' }];
  const ALLE = [...STOR, ...YTTER, { id: 'E1|metro', name: 'Egen1', lat: 59.8814, lon: 10.8363, mode: 'metro' }, { id: 'E2|metro', name: 'Egen2', lat: 59.9296, lon: 10.7134, mode: 'metro' }];
  const nett = async (lat, lon) => ALLE.filter(s => haver(lat, lon, s.lat, s.lon) < 3500).map(s => ({ ...s, dist: haver(lat, lon, s.lat, s.lon) }));
  it('REPRODUKSJON: de tre første er [sentrum, stort knutepunkt, egen] — ikke ytterkantene', async () => {
    const r = await kandidaterForDeltakere(P, { stoppNær: nett });
    expect(r.kandidater.slice(0, 3).map(k => k.gruppe)).toEqual(['sentrum', 'knutepunkt', 'egen']);
    expect(r.kandidater[1].navn).toBe('Stort');
    expect(r.kandidater.map(k => k.navn)).not.toContain('Ytter1');
  });
  it('sentrum faller aldri på avstandsregelen: stoppet 300 m unna faller i stedet', async () => {
    const r = await kandidaterForDeltakere(P, { stoppNær: nett });
    expect(r.kandidater.some(k => k.gruppe === 'sentrum')).toBe(true); expect(r.kandidater.map(k => k.navn)).not.toContain('Ruseløkka');
  });
  it('knutepunkt rangeres etter vekt og antall moduser, ikke etter spredning', async () => {
    const { rangerKnutepunkt, samleKnutepunkt } = await import('../src/mote/kandidater.js');
    const rangert = rangerKnutepunkt(samleKnutepunkt(ALLE), P);
    expect(rangert[0].name).toBe('Stort'); expect(rangert[0].moduser.length).toBe(3);
  });
  it('ved lik vekt og like mange moduser vinner minste samlede avstand til deltakerne (omvei)', async () => {
    const { rangerKnutepunkt } = await import('../src/mote/kandidater.js');
    const a = { id: 'a', name: 'A', lat: 59.905, lon: 10.78, moduser: ['metro'] }, b = { id: 'b', name: 'B', lat: 60.2, lon: 11.5, moduser: ['metro'] };
    expect(rangerKnutepunkt([b, a], P).map(k => k.id)).toEqual(['a', 'b']);
  });
  it('samleKnutepunkt slår sammen én rad per modus til ett knutepunkt', async () => {
    const { samleKnutepunkt } = await import('../src/mote/kandidater.js');
    const k = samleKnutepunkt(STOR); expect(k.length).toBe(1); expect(k[0].moduser.sort()).toEqual(['bus', 'metro', 'rail']);
  });
  it('søkepunktene er 7 langs linja for to personer', async () => {
    expect(søkepunkter(P).length).toBe(7);
  });
});
describe('sentrum har prioritet i avstandsregelen (skjerpet etter mutanttest)', () => {
  it('et stort knutepunkt 200 m fra sentrumspunktet faller; sentrum blir', async () => {
    const { sentreForDeltakere } = await import('../src/mote/kandidater.js');
    const s0 = sentreForDeltakere(P, { maks: 1 })[0].pos, nær = (mode) => ({ id: 'N|' + mode, name: 'Nær sentrum', lat: s0.lat + 0.0018, lon: s0.lon, mode });
    const nett = async () => [nær('metro'), nær('rail'), nær('tram'), nær('bus'), { id: 'F|bus', name: 'Fjern', lat: 59.93, lon: 10.80, mode: 'bus' }];
    const r = await kandidaterForDeltakere(P, { stoppNær: nett });
    expect(r.kandidater.map(k => k.navn)).not.toContain('Nær sentrum'); expect(r.kandidater.some(k => k.gruppe === 'sentrum')).toBe(true);
  });
});
