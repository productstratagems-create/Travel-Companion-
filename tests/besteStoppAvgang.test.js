// «Beste stopp herfra» = stoppet den anbefalte avgangen går fra (v1.218.495). Skjermbilde: overskriften sa Stenbråten, kortet sa «fra Mortensrud».
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({})); vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: () => {} })); vi.mock('../src/ui/log.js', () => ({ logMsg: () => {}, setDot: () => {} }));
import { pickStop, PICK_MARGIN_M, PICK_HYSTERESE_MS, velgHodeStopp, ANBEFALT_STOPP_GEVINST_MIN } from '../src/besteStopp.js';

const STEN = { id: 'S', name: 'Stenbråten', distM: 800 }, MORT = { id: 'M', name: 'Mortensrud', distM: 960 };
const band = () => 1;   // samme avstandsbånd: bare viktighet skiller

describe('pickStop: tilbudsdrevet bytte til et stopp som er lenger unna', () => {
  it('før-bildet: utfordreren (rangert først på viktighet) er lenger unna → ble ALDRI valgt', () => {
    const lista = [MORT, STEN], t0 = 1_000_000;
    expect(pickStop(lista, STEN, false, band, t0).stop.id).toBe('S');                       // første fiks: holder (hysterese)
    expect(pickStop(lista, STEN, false, band, t0 + PICK_HYSTERESE_MS + 1).stop.id).toBe('M');   // stabilt rangert først → overtar
  });
  it('flimmervern: bytter ikke så lenge utfordreren ikke har holdt seg; ny utfordrer starter klokka på nytt', () => {
    const t0 = 2_000_000;
    pickStop([MORT, STEN], STEN, false, band, t0); expect(pickStop([MORT, STEN], STEN, false, band, t0 + 5000).stop.id).toBe('S');
    pickStop([STEN, MORT], STEN, false, band, t0 + 6000);   // STEN er øverst igjen: utfordrer-klokka nullstilles
    expect(pickStop([MORT, STEN], STEN, false, band, t0 + 6000 + PICK_HYSTERESE_MS - 1000).stop.id).toBe('S');
  });
  it('en nærmere utfordrer innen 40 m holdes som før (kun meter som skiller)', () => { const n = { id: 'N', distM: 780 }; expect(pickStop([n, STEN], STEN, false, band, 3_000_000).stop.id).toBe('S'); expect(PICK_MARGIN_M).toBe(40); });
  it('annet bånd bytter straks, som før', () => { expect(pickStop([MORT, STEN], STEN, false, s => (s.id === 'M' ? 0 : 1), 4_000_000).stop.id).toBe('M'); });
});

describe('velgHodeStopp: overskriften følger anbefalt avgang, med ro', () => {
  it('ingen anbefaling: ankeret', () => { expect(velgHodeStopp({ ankerId: 'S', anbefalt: null })).toBe('S'); });
  it('skjermbildet: anbefalt fra Mortensrud, anker Stenbråten → Mortensrud', () => { expect(velgHodeStopp({ ankerId: 'S', anbefalt: { stoppId: 'M', ankMs: 1000 }, forrige: null })).toBe('M'); });
  it('samme stopp som ankeret: ankeret (forrige er ikke lenger rekkbart)', () => { expect(velgHodeStopp({ ankerId: 'S', anbefalt: { stoppId: 'S', ankMs: 1 }, forrige: { stoppId: 'M', ankMs: null } })).toBe('S'); expect(velgHodeStopp({ ankerId: 'S', anbefalt: { stoppId: 'S', ankMs: 1 } })).toBe('S'); });
  it('ro: forrige anbefalte stopp beholdes når det nye er < 3 min bedre; byttes ved ≥ 3 min eller når forrige ikke lenger rekkes', () => {
    const MIN = 60000, f = { stoppId: 'M', ankMs: 100 * MIN };
    expect(velgHodeStopp({ ankerId: 'S', anbefalt: { stoppId: 'S', ankMs: 98 * MIN }, forrige: f })).toBe('M');
    expect(velgHodeStopp({ ankerId: 'S', anbefalt: { stoppId: 'S', ankMs: 97 * MIN }, forrige: f })).toBe('S'); expect(ANBEFALT_STOPP_GEVINST_MIN).toBe(3);
    expect(velgHodeStopp({ ankerId: 'S', anbefalt: { stoppId: 'S', ankMs: 98 * MIN }, forrige: { stoppId: 'M', ankMs: null } })).toBe('S');
  });
  it('ukjent ankomst (ingen vanlige mål): følger anbefalingen (første du rekker), ingen hysterese å måle', () => { expect(velgHodeStopp({ ankerId: 'S', anbefalt: { stoppId: 'M', ankMs: null }, forrige: { stoppId: 'S', ankMs: null } })).toBe('M'); });
});

describe('skjermene leser det', () => {
  const a = readFileSync('src/views/auto.js', 'utf8');
  it('Reisekort/Auto-tavle: overskriften tegnes for hodestoppet (velgHodeStopp), ikke bare _stop', () => { expect(a).toMatch(/velgHodeStopp\(/); expect(a).toMatch(/stopHeadHtml\(hodeStopp,/); });
  it('Reise: stopplinja er avledet av den anbefalte radens stopp (samme regel R1)', () => { expect(readFileSync('src/views/reise/visningsmodell.js', 'utf8')).toMatch(/stopplinje: beste\.avgangFra/); });
});
