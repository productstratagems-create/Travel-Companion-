// Hvorfor byttet gangnøkkelen (walkKey)? Én ren klassifisering; bare kategori, aldri koordinater.
import { describe, it, expect } from 'vitest';
import { walkKeyÅrsak, ÅRSAKER, KILDER } from '../src/api/walkKeyÅrsak.js';

const M = 1 / 111_320, STOPP = { lat: 59.9, lon: 10.75 }, P = (n = 0, e = 0) => ({ lat: 59.91234 + n * M, lon: 10.75678 + e * M });
const hendelse = (forrige, ny, tilbake = false) => walkKeyÅrsak({ forrige, ny, tilbake });

describe('walkKeyÅrsak', () => {
  it('kategoriene er faste og i rekkefølge (indeksen lagres)', () => { expect([...ÅRSAKER]).toEqual(['FØRSTE', 'MÅL', 'TILBAKE', 'FLIPP', 'SMÅ_STEG', 'BEVEGELSE']); expect([...KILDER]).toEqual(['auto', 'tavle', 'valgt', 'ukjent']); });
  it('ingen forrige nøkkel (kald start, eller tilbake fra «ved stoppet»): FØRSTE', () => { expect(hendelse(null, { fra: P(), stopp: STOPP })).toBe('FØRSTE'); });
  it('samme sted, annet stopp: MÅL (ikke bevegelse)', () => { expect(hendelse({ fra: P(), stopp: STOPP }, { fra: P(), stopp: { lat: 59.95, lon: 10.8 } })).toBe('MÅL'); });
  it('stoppet flytter seg under avrundingen (< 0,00005°): fortsatt samme mål, så det er posisjonen som avgjør', () => { expect(hendelse({ fra: P(), stopp: STOPP }, { fra: P(0, 3), stopp: { lat: STOPP.lat + 0.00001, lon: STOPP.lon } })).toBe('FLIPP'); });
  it('under 5 m mellom punktene: FLIPP (avrundingsgrensen krysset av støy, ikke bevegelse)', () => { expect(hendelse({ fra: P(), stopp: STOPP }, { fra: P(0, 3), stopp: STOPP })).toBe('FLIPP'); expect(hendelse({ fra: P(), stopp: STOPP }, { fra: P(4.9), stopp: STOPP })).toBe('FLIPP'); });
  it('5–11 m: SMÅ_STEG; 11 m og mer: BEVEGELSE (grensene er walkKeys egen rutenett, ca. 11 m)', () => {
    expect(hendelse({ fra: P(), stopp: STOPP }, { fra: P(6), stopp: STOPP })).toBe('SMÅ_STEG'); expect(hendelse({ fra: P(), stopp: STOPP }, { fra: P(10.9), stopp: STOPP })).toBe('SMÅ_STEG');
    expect(hendelse({ fra: P(), stopp: STOPP }, { fra: P(11.5), stopp: STOPP })).toBe('BEVEGELSE'); expect(hendelse({ fra: P(), stopp: STOPP }, { fra: P(200), stopp: STOPP })).toBe('BEVEGELSE');
  });
  it('tilbake til forrige nøkkel (A→B→A) går foran størrelsen på steget og foran MÅL, men ikke foran FØRSTE', () => {
    expect(hendelse({ fra: P(), stopp: STOPP }, { fra: P(40), stopp: STOPP }, true)).toBe('TILBAKE'); expect(hendelse({ fra: P(), stopp: STOPP }, { fra: P(0, 2), stopp: STOPP }, true)).toBe('TILBAKE');
    expect(hendelse(null, { fra: P(), stopp: STOPP }, true)).toBe('FØRSTE'); expect(hendelse({ fra: P(), stopp: STOPP }, { fra: P(), stopp: { lat: 59.95, lon: 10.8 } }, true)).toBe('TILBAKE');   // A→B→A mellom to mål (v1.218.625)
  });
  it('ugyldige punkter gir BEVEGELSE ikke en krasj, og resultatet er bare en kategori (ingen koordinater)', () => {
    const r = hendelse({ fra: { lat: NaN, lon: 1 }, stopp: STOPP }, { fra: P(), stopp: STOPP }); expect(r).toBe('BEVEGELSE'); expect(typeof r).toBe('string');   // ukjent avstand regnes som hopp, ikke som støy expect(hendelse(undefined, undefined)).toBe('FØRSTE');
  });
});
