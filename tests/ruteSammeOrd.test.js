// Rute-raden bruker Reisekort-radens ord og rekkefølge (v1.218.426): «framme» (ikke «ank.»), «går HH:MM», reisetid. Plasseringen er uendret (tidene øverst til høyre, destinasjonen beholder plassen sin).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ankomstHtml } from '../src/views/board.js';

const T = Date.UTC(2026, 11, 10, 6, 0), A = T + 25 * 60000;
const b = readFileSync('src/views/board.js', 'utf8');
const css = readFileSync('src/style/board.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('Rute: samme ord som Reisekort', () => {
  it('REPRODUKSJON: «framme», ikke «ank.»', () => {
    expect(ankomstHtml(A, T, { fra: T })).toMatch(/framme \d\d:\d\d/);
    expect(ankomstHtml(A, T, { fra: T })).not.toMatch(/ank\./);
    expect(ankomstHtml(A, T, { brudd: true, fra: T })).toMatch(/<s>framme /);
    expect(ankomstHtml(null, T, { fraStopptavle: true })).toMatch(/framme ukjent/);
  });
  it('rekkefølgen: framme først, så «går HH:MM», så reisetid; uten ankomst bare klokkeslettet', () => {
    const i = b.indexOf("'<div class=\"dep-times\">'");
    const blokk = b.slice(i, i + 900);
    expect(blokk.indexOf('ankomstHtml(arrT')).toBeGreaterThan(-1);
    expect(blokk.indexOf('ankomstHtml(arrT')).toBeLessThan(blokk.indexOf('radTider(depTs'));   // framme før «går»
    expect(b).toMatch(/'<span class="dep-dep' \+ \(arrT \? ' dep-gaar' : ''\) \+ '">' \+ \(arrT \? 'går ' : ''\) \+ d \+ '<\/span>'/);
  });
  it('typografien: framme i aksentfarge, «går» og reisetid dempet', () => {
    expect(css).toMatch(/\.dep-times \.dep-arr:not\(\.dep-varighet\):not\(\.dep-arr-brutt\)\{[^}]*color:var\(--accent\)/);
    expect(css).toMatch(/\.dep-gaar\{[^}]*color:var\(--text-muted\)/);
  });
});
