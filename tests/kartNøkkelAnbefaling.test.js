// Reisekort iterasjon 7b (v1.218.549): kartets tegnenøkkel inneholder kortets anbefaling, så markeringen (iterasjon 4) ikke blir stående gammel.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { anbefalingKartNøkkel } from '../src/anbefaling.js';

const M = 60000;
describe('anbefalingKartNøkkel', () => {
  it('endres med stopp og avgangsminutt, ikke med sekundene', () => {
    const a = { stoppId: 'S1', ms: 100 * M + 5000 };
    expect(anbefalingKartNøkkel(a)).toBe(anbefalingKartNøkkel({ ...a, ms: 100 * M + 50000 }));
    expect(anbefalingKartNøkkel(a)).not.toBe(anbefalingKartNøkkel({ ...a, stoppId: 'S2' }));
    expect(anbefalingKartNøkkel(a)).not.toBe(anbefalingKartNøkkel({ ...a, ms: 101 * M }));
  });
  it('ingen anbefaling er en egen verdi', () => {
    expect(anbefalingKartNøkkel(null)).toBe('-');
    expect(anbefalingKartNøkkel(null)).not.toBe(anbefalingKartNøkkel({ stoppId: 'S1', ms: 0 }));
  });
  it('auto.js tar den med i nøkkelen som styrer kartets omtegning', () => {
    expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/\+ '\|a' \+ anbefalingKartNøkkel\(_anbKart\)/);
  });
});
