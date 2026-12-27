import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { vedMåletHtml, synligeSteder, åpneStedArk, gåMin, RADER_PER_GRUPPE } from '../src/ui/vedMålet.js';
import { værLinjeTekst } from '../src/ui/værLinje.js';
const A = { id: 's1', name: 'Støren stasjon', lat: 63.03, lon: 10.28 };
const S = (name, gruppe, dist) => ({ name, gruppe, dist, lat: 63.03, lon: 10.28, amenity: 'x' });
const NOW = new Date('2026-12-26T12:00:00Z');
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NOW); });
afterEach(() => vi.useRealTimers());
describe('Ved målet (v1.218.713)', () => {
  it('rader: nærmeste per valgt gruppe, maks RADER_PER_GRUPPE, i gruppenes rekkefølge', () => {
    const l = synligeSteder([S('a', 'mat', 50), S('b', 'mat', 60), S('c', 'mat', 70), S('d', 'mat', 80), S('e', 'kultur', 10)], ['mat', 'kultur']);
    expect(l.map(s => s.name)).toEqual(['a', 'b', 'c', 'e']); expect(RADER_PER_GRUPPE).toBe(3);
  });
  it('html: «Ved <mål>», værlinje og tid å gå; escapes', () => {
    const vær = { temp: 3, feels: 0, forecast: [], icon: '' };
    const h = vedMåletHtml({ anker: { ...A, name: '<i>St</i>' }, valgte: ['mat'], v: { status: 'ok', steder: [S('<b>Torino</b>', 'mat', 504)] }, vær });
    expect(h).toContain('Ved &lt;i&gt;St'); expect(h).toContain('3° · føles som 0°'); expect(h).toContain(gåMin(504) + ' min å gå'); expect(h).not.toContain('<b>Torino</b>');
  });
  it('sier henter / ingen / feil hver for seg (samme ord som panelet), og tom uten anker eller valg', () => {
    expect(vedMåletHtml({ anker: A, valgte: ['mat'], v: null })).toContain('henter steder');
    expect(vedMåletHtml({ anker: A, valgte: ['mat'], v: { status: 'feil', grunn: 'tidsavbrudd', steder: [] } })).toContain('kunne ikke hente');
    expect(vedMåletHtml({ anker: A, valgte: ['mat'], v: { status: 'ok', steder: [] } })).toContain('funnet');
    expect(vedMåletHtml({ anker: null, valgte: ['mat'], v: null })).toBe(''); expect(vedMåletHtml({ anker: A, valgte: [], v: null })).toBe('');
  });
  it('værlinje: tom uten kjent vær eller ved feil', () => { expect(værLinjeTekst(null, null)).toBe(''); expect(værLinjeTekst({ _err: true }, null)).toBe(''); });
  it('ark: åpner, Esc lukker med fokus tilbake, utenfor og Lukk lukker, én om gangen', () => {
    const k = document.createElement('button'); document.body.append(k);
    åpneStedArk(document, S('Torino', 'mat', 504), 'Støren', k); åpneStedArk(document, S('Torino', 'mat', 504), 'Støren', k);
    expect(document.querySelectorAll('#vm-bakgrunn')).toHaveLength(1); expect(document.body.textContent).toContain('Torino');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); expect(document.getElementById('vm-bakgrunn')).toBeNull(); expect(document.activeElement).toBe(k);
    åpneStedArk(document, S('T', 'mat', 5), 'S', k); document.querySelector('[data-vm-lukk]').click(); expect(document.getElementById('vm-bakgrunn')).toBeNull();
  });
  it('kilde: Underveis og Reisekort deler værlinja; panelet bruker «Ved målet» og rad-klikk åpner arket', () => {
    expect(readFileSync('src/views/track.js', 'utf8')).toContain('værLinjeTekst(w, arrIso)');
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/avLinje: _avSteder, vedMålet: _vedMålet/); expect(a).toMatch(/\[data-ved-sted\][\s\S]{0,300}åpneStedArk/);
  });
});
