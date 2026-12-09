// «Underveis»-linja med linje, retning, spor, avgang og ankomst skal ikke brytes på to linjer (v1.218.421). Flere ledd (bytte) får fortsatt bryte (v1.218.309).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const css = readFileSync('src/style/selected.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const js = readFileSync('src/views/track.js', 'utf8');
describe('train-bar på én linje', () => {
  it('REPRODUKSJON: ett ledd bryter ikke; retningen kortes med ellipsis i stedet', () => {
    expect(css).toMatch(/\.train-bar:not\(\.fler-ledd\)\s*\{[^}]*flex-wrap:\s*nowrap/);
    expect(css).toMatch(/\.train-bar:not\(\.fler-ledd\) \.tb-dest\s*\{[^}]*min-width:\s*0[^}]*text-overflow:\s*ellipsis[^}]*white-space:\s*nowrap/);
  });
  it('spor, avgang og ankomst brytes aldri midt i', () => {
    expect(css).toMatch(/\.train-bar \.tb-dep\s*\{[^}]*white-space:\s*nowrap/);
  });
  it('flere ledd får fortsatt brytes (klasse satt av buildTrackBar)', () => {
    expect(js).toMatch(/classList\.toggle\('fler-ledd', legs\.length > 1\)/);
  });
});
