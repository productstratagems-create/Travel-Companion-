import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { flyFristMs, søkevinduer, senestTekst, fristDato } from '../src/flyAnkomst.js';
import { flyFristHtml } from '../src/ui/flyFrist.js';
import { readFileSync } from 'fs';
const NOW = new Date(2026, 11, 16, 20, 0, 0).getTime();
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NOW); });
afterEach(() => vi.useRealTimers());
describe('flyfrist med dato', () => {
  it('dato + klokke tolkes lokalt; fortid og ugyldig gir null; HH:MM som før', () => {
    expect(flyFristMs('2026-12-19T06:30', NOW)).toBe(new Date(2026, 11, 19, 6, 30).getTime());
    expect(flyFristMs('2026-12-15T06:30', NOW)).toBeNull();
    expect(flyFristMs('2026-13-45T99:99', NOW)).toBeNull();
    expect(flyFristMs('06:30', NOW)).toBe(new Date(2026, 11, 17, 6, 30).getTime());
  });
  it('frist om 3 døgn: vinduene ligger relativt til fristen, ikke nå', () => {
    const f = flyFristMs('2026-12-19T06:30', NOW), v = søkevinduer(f, NOW);
    expect(v.length).toBe(4); expect(v.every(t => t > NOW + 24 * 3600000)).toBe(true);
  });
  it('dato i teksten bare når den ikke er i dag', () => {
    const idag = new Date(2026, 11, 16, 22, 0).getTime(), senere = new Date(2026, 11, 19, 6, 12).getTime();
    expect(fristDato(idag, NOW)).toBe('');
    expect(fristDato(senere, NOW)).not.toBe('');
    expect(senestTekst({ avgangMs: idag, ankMs: idag + 3e5, margMin: 5 }, NOW)).toMatch(/^Reis senest kl\. 22:00/);
    expect(senestTekst({ avgangMs: senere, ankMs: senere + 3e5, margMin: 5 }, NOW)).toMatch(/^Reis senest .+ kl\. 06:12/);
  });
  it('feltet er datetime-local med min/max og uttrykt frist', () => {
    const f = flyFristMs('2026-12-19T06:30', NOW), h = flyFristHtml({ navn: 'Gardermoen', frist: '2026-12-19T06:30', fristMs: f, tilstand: 'henter' });
    expect(h).toContain('type="datetime-local"'); expect(h).toContain('min="2026-12-16T20:00"'); expect(h).toContain('max="2020' === 'x' ? '' : 'max="2026-12-30T20:00"');
    expect(h).toContain('fly-frist-uttrykt'); expect(h).toContain('kl. 06:30');
    expect(flyFristHtml({ navn: 'G' })).not.toContain('fly-frist-uttrykt');
  });
  it('auto.js bruker ikke lenger type=time for fristen', () => {
    expect(readFileSync('src/ui/flyFrist.js', 'utf8')).not.toContain('type="time"');
  });
});
