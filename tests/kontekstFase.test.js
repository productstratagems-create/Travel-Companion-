import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { kontekstFase, faseTittel } from '../src/kontekstFase.js';
import { anbefalingKortHtml } from '../src/ui/anbefalingKort.js';
const b = { ombord: false, harAnbefalt: true, distM: 300, atStoppM: 120, retning: 'mot', posGrå: false, minTilAvgang: 5 };
describe('kontekstFase', () => {
  it('tabell', () => {
    expect(kontekstFase(b).fase).toBe('på vei');
    expect(kontekstFase({ ...b, distM: 60, retning: 'staar' }).fase).toBe('venter');
    expect(kontekstFase({ ...b, retning: 'fra' }).fase).toBe('orienterer');
    expect(kontekstFase({ ...b, retning: null }).fase).toBe('orienterer');
    expect(kontekstFase({ ...b, ombord: true }).fase).toBe('ombord');
    expect(kontekstFase({ ...b, harAnbefalt: false }).fase).toBe('orienterer');
  });
  it('ingen påstand med grå posisjon eller når avgangen er gått (ukjent ≠ ja)', () => {
    expect(kontekstFase({ ...b, posGrå: true })).toMatchObject({ fase: 'orienterer', tillit: 0 });
    expect(kontekstFase({ ...b, minTilAvgang: -3, distM: 50 }).fase).toBe('orienterer');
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
    expect(s).toMatch(/roligVerdi\(_roFase, råFase\.fase, String, nå, \{ nullMs: 8000, byttMs: 8000 \}\)/);
    expect(s).toContain("logEvent('fase'");
    expect(s).toMatch(/anbefalingKortHtml\(\{ fase: _fasePå,/);
  });
});
