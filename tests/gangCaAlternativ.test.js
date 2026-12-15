// Reisekort iterasjon 8 (v1.218.550): alternativer fra et annet stopp får «ca.» når gangen dit er anslått, ikke målt (som anbefalt-kortet).
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { radGangCa } from '../src/views/auto.js';
import { tavleRadHtml } from '../src/ui/tavleRad.js';

beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); });
const NÅ = Date.parse('2026-12-15T18:00:00Z');
describe('radGangCa', () => {
  const fra = { id: 'S2', name: 'Mortensrud' };
  it('ca. bare for rad fra annet stopp med anslått gang', () => {
    expect(radGangCa({ _fra: fra }, () => ({ mins: 9, målt: false }))).toBe(true);
    expect(radGangCa({ _fra: fra }, () => ({ mins: 9, målt: true }))).toBe(false);
    expect(radGangCa({ _fra: fra }, () => null)).toBe(false);              // ukjent er ikke «ca.»: tallet vises da ikke heller
    expect(radGangCa({}, () => ({ mins: 9, målt: false }))).toBe(false);   // rader fra tavlas eget stopp viser ikke tallet
    expect(radGangCa(null, () => ({ mins: 9, målt: false }))).toBe(false);
  });
});
describe('raden', () => {
  const rad = ca => { const d = document.createElement('div'); d.innerHTML = tavleRadHtml({ ms: NÅ + 20 * 60000, gang: 9, gåOm: 11, gangCa: ca, rekker: true, innstilt: false, herNavn: 'Stenbråten', d: { frontText: 'Oslo S', lines: [{ code: '37', mode: 'bus', colour: '#E60000' }] }, call: { _fra: { name: 'Mortensrud' }, quay: { publicCode: '2' }, realtime: true } }, NÅ, 0, () => []); return d.querySelector('.at-fra-stopp').textContent; };
  it('«ca. 9 min å gå» når anslått, «9 min å gå» når målt', () => {
    expect(rad(true)).toContain('fra Mortensrud · ca. 9 min å gå');
    expect(rad(false)).toContain('fra Mortensrud · 9 min å gå');
  });
  it('auto.js setter gangCa fra samme gangMålt-kilde som anbefalt-kortet', () => {
    expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/x\.gangCa = radGangCa\(x\.call, s => \{ const k = medKoord\(s\); return k \? _gangMålt\(k\) : null; \}\);/);
  });
});
