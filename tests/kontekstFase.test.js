import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { kontekstFase, faseTittel } from '../src/kontekstFase.js';
import { anbefalingKortHtml } from '../src/ui/anbefalingKort.js';
const b = { ombord: false, harAnbefalt: true, distM: 300, atStoppM: 120, retning: 'mot', posGrå: false, minTilAvgang: 5, bevegelse: 'moving', modus: 'walking', transit: 'unknown' };
describe('kontekstFase', () => {
  it('tabell', () => {
    expect(kontekstFase(b).fase).toBe('på vei');
    expect(kontekstFase({ ...b, distM: 60, retning: 'staar', bevegelse: 'stationary' }).fase).toBe('venter');
    expect(kontekstFase({ ...b, retning: 'fra' }).fase).toBe('orienterer');
    expect(kontekstFase({ ...b, retning: null }).fase).toBe('orienterer');
    expect(kontekstFase({ ...b, ombord: true }).fase).toBe('ombord');
    expect(kontekstFase({ ...b, harAnbefalt: false }).fase).toBe('orienterer');
  });
  it('ingen påstand med grå posisjon eller når avgangen er gått (ukjent ≠ ja)', () => {
    expect(kontekstFase({ ...b, posGrå: true })).toMatchObject({ fase: 'orienterer', tillit: 0 });
    expect(kontekstFase({ ...b, minTilAvgang: -3, distM: 50 }).fase).toBe('orienterer');
  });
  it('S2a: nærhet alene er ikke nok — innenfor stoppet krever «på vei» at du faktisk beveger deg, «venter» at du står stille', () => {
    const n = { ...b, distM: 60 };
    expect(kontekstFase({ ...n, bevegelse: 'unknown', retning: 'mot' }).fase).toBe('orienterer');
    expect(kontekstFase({ ...n, bevegelse: 'moving', retning: 'mot' }).fase).toBe('på vei');
    expect(kontekstFase({ ...n, bevegelse: 'moving', retning: 'staar' }).fase).toBe('orienterer');
    expect(kontekstFase({ ...n, bevegelse: 'unknown', retning: 'staar' }).fase).toBe('orienterer');
    expect(kontekstFase({ ...n, bevegelse: 'stationary', retning: 'staar', modus: 'vehicle' }).fase).toBe('orienterer');
    expect(kontekstFase({ ...n, bevegelse: 'stationary', retning: 'staar', transit: 'uncertain' }).fase).toBe('venter');
  });
  it('bevis følger med', () => { expect(kontekstFase(b).bevis.length).toBeGreaterThan(0); });
});
describe('kortet sier det rolig', () => {
  const a = { rad: { d: { lines: [{ code: '74', mode: 'bus' }] }, ms: Date.now() + 300000, gåOm: 2, rekker: true, call: {} }, grunn: 'første-du-rekker' };
  it('tittel per fase; uten fase står «Anbefalt akkurat nå»', () => {
    expect(faseTittel('på vei')).toBe('Du er på vei til denne'); expect(faseTittel('venter')).toBe('Du venter på denne'); expect(faseTittel('orienterer')).toBe('');
    expect(anbefalingKortHtml({ a, i: 0, nå: Date.now(), meld: () => [], fase: 'på vei' })).toContain('Du er på vei til denne');
    expect(anbefalingKortHtml({ a, i: 0, nå: Date.now(), meld: () => [], fase: '' })).toContain('Anbefalt akkurat nå');
  });
  it('auto.js: rolig (8 s) og logget', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s).toMatch(/roligFase\(_roFase, st \? st\.id : null, råFase\.fase, nå\)/);   // S2a: ro knyttet til stoppet (8 s = ROFASE_MS)
    expect(s).toContain("logEvent('fase'");
    expect(s).toMatch(/anbefalingKortHtml\(\{ fase: _fasePå,/);
  });
});
