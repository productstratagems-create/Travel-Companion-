import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { velgAnbefalt, stabiliserAnbefalt, KOMBI_MIN_GEVINST_MIN } from '../src/anbefaling.js';
import { velgHodeStopp } from '../src/besteStopp.js';
const MIN = 60000, T = 1e12;
const rad = (stopp, gåOm, ankMin, o = {}) => ({ stopp, ms: T + (gåOm + 10) * MIN, gåOm, rekker: true, innstilt: false, ank: { ms: T + ankMin * MIN }, gang: 11, ...o });
const stoppAv = x => x.stopp;
describe('anbefalingen har ro, overskriften følger kortet (v1.218.727)', () => {
  const smør = rad('SMØR', 5, 30), slett = rad('SLETT', 1, 29);   // Slettaelva er 1 min bedre
  const rekker = [smør, slett];
  it('REPRODUKSJON: rå anbefaling = Slettaelva, overskriften (ro) holder Smørblomstvegen → to svar', () => {
    const rå = velgAnbefalt(rekker);
    expect(stoppAv(rå.rad)).toBe('SLETT');
    const hode = velgHodeStopp({ ankerId: 'X', anbefalt: { stoppId: 'SLETT', ankMs: slett.ank.ms }, forrige: { stoppId: 'SMØR', ankMs: smør.ank.ms } });
    expect(hode).toBe('SMØR');   // før: hode ≠ kortets stopp
  });
  it('etter: kortet står på forrige stopp når det nye ikke er ≥ 3 min bedre — og overskriften er det samme', () => {
    const anb = stabiliserAnbefalt(velgAnbefalt(rekker), rekker, 'SMØR', stoppAv);
    expect(stoppAv(anb.rad)).toBe('SMØR');
    expect(velgHodeStopp({ ankerId: 'X', anbefalt: { stoppId: stoppAv(anb.rad), ankMs: anb.rad.ank.ms }, forrige: { stoppId: 'SMØR', ankMs: smør.ank.ms } })).toBe(stoppAv(anb.rad));
    expect(anb.alternativer).toContain(slett); expect(anb.alternativer).not.toContain(smør);
  });
  it('≥ 3 min bedre bytter; forrige rekkes ikke / har ingen ankomst / ingen forrige: uendret', () => {
    const mye = rad('SLETT', 1, 30 - KOMBI_MIN_GEVINST_MIN);
    expect(stoppAv(stabiliserAnbefalt(velgAnbefalt([smør, mye]), [smør, mye], 'SMØR', stoppAv).rad)).toBe('SLETT');
    const ikke = { ...smør, rekker: false };
    expect(stoppAv(stabiliserAnbefalt(velgAnbefalt([ikke, slett]), [ikke, slett], 'SMØR', stoppAv).rad)).toBe('SLETT');
    const uten = { ...smør, ank: null };
    const a0 = velgAnbefalt([uten, slett]); expect(stabiliserAnbefalt(a0, [uten, slett], 'SMØR', stoppAv)).toBe(a0);   // < 2 ankomster: velgAnbefalt tar første; stabilisering endrer ikke
    const b0 = velgAnbefalt([{ ...slett, ank: null }, smør]); expect(stabiliserAnbefalt(b0, [{ ...slett, ank: null }, smør], 'SMØR', stoppAv)).toBe(b0);   // anbefalt uten ankomst: uendret
    expect(stoppAv(stabiliserAnbefalt(velgAnbefalt(rekker), rekker, null, stoppAv).rad)).toBe('SLETT');
    expect(stabiliserAnbefalt(null, rekker, 'SMØR', stoppAv)).toBeNull();
  });
  it('kilde: auto.js stabiliserer anbefalingen som kortet og overskriften leser', () => {
    expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/const anb = _reisekort && tilFots \? stabiliserAnbefalt\(velgAnbefalt\(del\.rekker, _krit\), del\.rekker, _hodeStoppId, _stoppAvRad, undefined, _vedId\)/);
  });
});
