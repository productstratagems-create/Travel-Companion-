import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
const src = readFileSync('src/views/auto.js', 'utf8');
describe('flyplass viser reiser med bytte', () => {
  it('lista (andre ankomster) er ikke målestokk for flyplass', () => {
    expect(src).toMatch(/besteAnk: _atRetning !== 'fly' && listaAnk\.length/);
  });
  it('egen slakk og flere reiser hentes for flyplass', () => {
    expect(src).toMatch(/slakkMin: _atRetning === 'fly' \? KOMBI_FLY_SLAKK_MIN/);
    expect(src).toMatch(/valg === 'fly' \? 10 : 6\)/);
  });
});
describe('Reise: samme regel for flyplass', () => {
  const r = readFileSync('src/views/reise/inngang.js', 'utf8');
  it('ingen listeankomst som målestokk, egen slakk, flere reiser', () => {
    expect(r).toMatch(/besteAnk: \(valg\.retning \|\| lesRetning\(\)\) === 'fly' \? null/);
    expect(r).toMatch(/retning === 'fly' \? KOMBI_FLY_SLAKK_MIN/);
    expect(r).toMatch(/retning === 'fly' \? 10 : 6/);
  });
});
