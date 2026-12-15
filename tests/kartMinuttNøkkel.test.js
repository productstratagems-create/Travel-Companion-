// Reisekort iterasjon 14 (v1.218.555): med valgt reise (kortLinje) mangler kartnøkkelen minuttledd, så brikketeksten «73 · 6 min» sto til noe annet endret seg.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { minuttNøkkel } from '../src/anbefaling.js';

describe('minuttNøkkel', () => {
  it('endres med minuttet, ikke med sekundene', () => {
    const t = Date.UTC(2026, 11, 16, 7, 0, 5);
    expect(minuttNøkkel(t)).toBe(minuttNøkkel(t + 40000));
    expect(minuttNøkkel(t)).not.toBe(minuttNøkkel(t + 60000));
  });
});
describe('auto.js: minuttledd også når en reise er valgt i Reisekort', () => {
  const k = readFileSync('src/views/auto.js', 'utf8');
  it('nøkkelen har |m for kortLinje i kortformen', () => {
    expect(k).toMatch(/\(_reisekort && kortLinje \? '\|m' \+ minuttNøkkel\(Date\.now\(\)\) : ''\)/);
  });
});
