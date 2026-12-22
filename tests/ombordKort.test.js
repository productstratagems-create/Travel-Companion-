import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const s = readFileSync('src/views/auto.js', 'utf8'), css = readFileSync('src/style/settings.css', 'utf8');
describe('Reisekort ombord (v1.218.595)', () => {
  it('bekreftet tur gir overganger i stedet for anbefalt og stopplista; veien tilbake finnes', () => {
    expect(s).toMatch(/const _ombordBekreftet = _reisekort && !state\.jny && ombordModus\(hentOmbord\(\)\) === 'ombord';/);
    expect(s).toMatch(/const _ombordKort = _ombordBekreftet && !_ombordListe;/);
    expect(s).toMatch(/const _bodyHtml = _bilT === 'bil' \? _bilHtml : _bilHtml \+ \(_ombordKort \? \(_ovRkHtml \|\| '<div class="dest-prev-empty">ser etter overganger …<\/div>'\) \+ _ombordKnapp : _bodyHtml0 \+ _ombordKnapp\);/);
    expect(s).toContain("data-ombord-liste");
    expect(s).toMatch(/if \(!_ombordBekreftet\) _ombordListe = false;/);
  });
  it('toppen skjules bare ombord; «ser ut som» (ikke bekreftet) er uendret', () => {
    expect(css).toMatch(/#v-auto\.reisekort\.rk-ombord #auto-where,#v-auto\.reisekort\.rk-ombord \.rk-ikke\{display:none\}/);
    expect(s).toMatch(/classList\.toggle\('rk-ombord', _ombordKort\)/);
  });
});
