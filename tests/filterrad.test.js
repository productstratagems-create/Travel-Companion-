import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ikkeKort, ikkeTekst } from '../src/ui/tavleRad.js';

const css = readFileSync('src/style/settings.css', 'utf8'), src = readFileSync('src/views/auto.js', 'utf8');
describe('Reisekort: én filterrad med chips (v1.218.584)', () => {
  it('kort form av «ikke rekker» har samme tall som den lange', () => {
    const x = (innstilt) => ({ innstilt });
    expect(ikkeKort([x(false)])).toBe('1 ikke rekker'); expect(ikkeKort([x(false), x(false), x(true)])).toBe('2 ikke rekker · 1 innstilt'); expect(ikkeKort([x(true)])).toBe('1 innstilt'); expect(ikkeKort([])).toBe('');
    expect(ikkeTekst([x(false)])).toBe('1 avgang du ikke rekker');   // den lange står uendret (tooltip, Auto-tavle)
  });
  it('CSS: flex-rad med wrap, chips med pille-form, åpen fold full bredde, «velg»-teksten skjult', () => {
    expect(css).toMatch(/#v-auto\.reisekort #auto-fast\{display:flex;flex-wrap:wrap;gap:6px;/);
    expect(css).toMatch(/#auto-fast > details\{flex:0 1 auto;[^}]*border-radius:999px/);
    expect(css).toMatch(/#auto-fast > details\[open\]\{flex:1 0 100%;/);
    expect(css).toMatch(/#auto-fast > details > summary small\{display:none\}/);
    expect(css).toMatch(/#auto-fast > \.dest-prev-empty\{flex:1 0 100%\}/);
  });
  it('kilde: Reisekort bruker kort form og beholder den lange som tooltip; Auto-tavle uendret', () => {
    expect(src).toMatch(/<summary title="' \+ esc\(ikkeTekst\(del\.ikke\)\) \+ '">' \+ esc\(_reisekort \? ikkeKort\(del\.ikke\) : ikkeTekst\(del\.ikke\)\)/);
  });
});
