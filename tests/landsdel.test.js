import { describe, it, expect } from 'vitest';
import { LANDSDELER, FYLKER, landsdelAv } from '../src/landsdel.js';

describe('landsdel (v1.218.446)', () => {
  it('femten fylker, hver i nøyaktig én av fem landsdeler, og alle landsdeler har fylker', () => {
    expect(Object.keys(FYLKER)).toHaveLength(15);
    Object.values(FYLKER).forEach(f => expect(LANDSDELER).toContain(f.landsdel));
    LANDSDELER.forEach(l => expect(Object.values(FYLKER).some(f => f.landsdel === l)).toBe(true));
  });
  it('fylkesnumrene fra opptakene: 03 Oslo, 50 Trøndelag, 34 Innlandet, 46 Vestland', () => {
    expect(landsdelAv({ fylkeNr: '03' })).toBe('Østlandet'); expect(landsdelAv({ fylkeNr: '50' })).toBe('Trøndelag');
    expect(landsdelAv({ fylkeNr: '34' })).toBe('Østlandet'); expect(landsdelAv({ fylkeNr: '46' })).toBe('Vestlandet');
  });
  it('avgjørelsene: Telemark er Østlandet, Agder er Sørlandet, Rogaland er Vestlandet, Nord-Norge har tre fylker', () => {
    expect(landsdelAv({ fylkeNr: '40' })).toBe('Østlandet'); expect(landsdelAv({ fylkeNr: '42' })).toBe('Sørlandet'); expect(landsdelAv({ fylkeNr: '11' })).toBe('Vestlandet');
    expect(['18', '55', '56'].map(n => landsdelAv({ fylkeNr: n }))).toEqual(['Nord-Norge', 'Nord-Norge', 'Nord-Norge']);
  });
  it('nummer foran navn; navn som reserve; ukjent og delte gamle fylker gir null', () => {
    expect(landsdelAv({ fylkeNr: '46', fylke: 'Oslo' })).toBe('Vestlandet');
    expect(landsdelAv({ fylke: 'Trøndelag' })).toBe('Trøndelag'); expect(landsdelAv({ fylke: ' vestland ' })).toBe('Vestlandet');
    for (const g of ['Viken', 'Troms og Finnmark', 'Vestfold og Telemark', 'Utlandet']) expect(landsdelAv({ fylke: g })).toBeNull();
    expect(landsdelAv(null)).toBeNull(); expect(landsdelAv({})).toBeNull(); expect(landsdelAv({ fylkeNr: '99' })).toBeNull();
  });
  it('fylkesnummer uten ledende null (3 i stedet for 03) treffer også', () => { expect(landsdelAv({ fylkeNr: '3' })).toBe('Østlandet'); });
});
