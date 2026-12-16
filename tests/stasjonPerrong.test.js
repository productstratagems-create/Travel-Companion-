// Reisekort iterasjon 17 (v1.218.560): inne på stasjonen regnes gangen til radens EGEN perrong, og «inne på stasjonen» er stasjonens størrelse — ikke en fast radius på 120 m.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { stasjonsRadius, gangTilPerrong, STASJON_MAKS_M } from '../src/stasjon.js';
import { radGang } from '../src/views/auto.js';

const SPD = 5000 / 60;
// Oslo S-lignende: stoppestedet midt i, perrongene opptil ~190 m unna.
const OSLO_S = { lat: 59.9110, lon: 10.7500 };
const P = (kode, dLat, dLon) => ({ id: 'Q' + kode, kode, lat: OSLO_S.lat + dLat, lon: OSLO_S.lon + dLon });
const PLATT = [P('1', 0.0004, 0.0000), P('19', 0.0000, 0.0034)];   // ca. 45 m nord, ca. 190 m øst
describe('stasjonsRadius', () => {
  it('minst 120 m; ellers lengste avstand til en perrong + 30 m; tak 400 m', () => {
    expect(stasjonsRadius(OSLO_S, [])).toBe(120); expect(stasjonsRadius(OSLO_S, null)).toBe(120);
    const r = stasjonsRadius(OSLO_S, PLATT); expect(r).toBeGreaterThan(200); expect(r).toBeLessThan(240);
    expect(stasjonsRadius(OSLO_S, [P('X', 0, 0.02)])).toBe(STASJON_MAKS_M);
  });
});
describe('gangTilPerrong', () => {
  const nær19 = { lat: OSLO_S.lat, lon: OSLO_S.lon + 0.0030 };   // 170 m øst: UTENFOR 120 m, men innenfor stasjonen
  it('inne på stasjonen: tiden til RADENS perrong (spor 19 er nær, spor 1 er lenger unna)', () => {
    const a = gangTilPerrong({ pos: nær19, stopp: OSLO_S, plattformer: PLATT, kode: '19', spd: SPD });
    const b = gangTilPerrong({ pos: nær19, stopp: OSLO_S, plattformer: PLATT, kode: '1', spd: SPD });
    expect(a.mins).toBe(0); expect(a.perrong).toBe('19'); expect(b.mins).toBeGreaterThan(a.mins); expect(b.dist).toBeGreaterThan(a.dist);
  });
  it('utenfor stasjonen, ukjent perrong, ukjent kode eller ingen posisjon: null (da gjelder stoppestedet som før)', () => {
    expect(gangTilPerrong({ pos: { lat: OSLO_S.lat + 0.01, lon: OSLO_S.lon }, stopp: OSLO_S, plattformer: PLATT, kode: '1', spd: SPD })).toBeNull();
    expect(gangTilPerrong({ pos: nær19, stopp: OSLO_S, plattformer: PLATT, kode: '77', spd: SPD })).toBeNull();
    expect(gangTilPerrong({ pos: nær19, stopp: OSLO_S, plattformer: PLATT, kode: undefined, spd: SPD })).toBeNull();
    expect(gangTilPerrong({ pos: null, stopp: OSLO_S, plattformer: PLATT, kode: '1', spd: SPD })).toBeNull();
    expect(gangTilPerrong({ pos: nær19, stopp: OSLO_S, plattformer: undefined, kode: '1', spd: SPD })).toBeNull();
  });
  it('ingen buffer og ingen minstetid: samme regel som ved stoppet', () => {
    const rett = { lat: PLATT[0].lat + 0.0001, lon: PLATT[0].lon };   // ca. 11 m fra spor 1
    expect(gangTilPerrong({ pos: rett, stopp: OSLO_S, plattformer: PLATT, kode: '1', spd: SPD }).mins).toBe(0);
  });
});
describe('radGang med perrong', () => {
  it('perrongens gangtid går foran stoppestedets når den finnes', () => {
    const call = { quay: { publicCode: '19' } };
    expect(radGang(call, 9, () => 9, () => 0)).toBe(0);
    expect(radGang(call, 9, () => 9, () => null)).toBe(9);
    expect(radGang(call, 9, () => 9)).toBe(9);
    expect(radGang({ _fra: { id: 'x' }, quay: { publicCode: '1' } }, 9, () => 4, () => null)).toBe(4);
  });
  it('auto.js regner perrongen med stasjonsradius og bruker den i både «rekker» og raden', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/radGang\(call, gang, gangTilStopp, perrongGang\)/); expect(a).toMatch(/x\.gang = radGang\(x\.call, gang, gangTilStopp, perrongGang\)/);
    expect(a).toMatch(/gangTilPerrong\(\{ pos: hvorErDu\(\)\.ll/);
    expect(a).toMatch(/_hentPlattformer\(tid\)\.then\(\(\) => _renderBody/);   // perrongene hentes for tavlas stopp
  });
});
