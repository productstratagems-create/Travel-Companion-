import { describe, it, expect } from 'vitest';
import { vedMåletHtml } from '../src/ui/vedMålet.js';
const bar = i => ({ name: 'Bar ' + i, gruppe: 'bar', lat: 59.91, lon: 10.75, dist: 50 + i });
const anker = { name: 'Jernbanetorget' };
describe('«Ved målet» uten rest-tall (v1.218.722)', () => {
  it('19 barer: tre rader, ingen «bar 19»', () => {
    const h = vedMåletHtml({ anker, valgte: ['bar'], v: { status: 'ok', steder: Array.from({ length: 19 }, (_, i) => bar(i)) } });
    expect(h.match(/data-ved-sted/g)).toHaveLength(3); expect(h).not.toMatch(/bar 19/); expect(h).not.toContain('auto-steder-status');
  });
  it('delvis: varselet står, uten tall', () => {
    const h = vedMåletHtml({ anker, valgte: ['bar'], v: { status: 'ok', delvis: true, steder: [bar(1)] } });
    expect(h).toContain('noen grupper kunne ikke hentes'); expect(h).not.toMatch(/bar 1\b(?!\d)/);
  });
});
