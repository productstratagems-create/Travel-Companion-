import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fmtMins } from '../src/ui/fmt.js';
import { reisetidTekst } from '../src/ui/reisetid.js';
describe('én skrivemåte for timer (v1.218.721)', () => {
  it('fmtMins: nå, min, hele timer uten «0 min», timer og minutter', () => {
    expect([0, 59, 60, 61, 119, 120, 112].map(fmtMins)).toEqual(['nå', '59 min', '1 t', '1 t 1 min', '1 t 59 min', '2 t', '1 t 52 min']);
  });
  it('samme tekst som reisetid; Underveis bruker fmtMins', () => {
    for (const m of [5, 60, 75, 340]) expect(fmtMins(m)).toBe(reisetidTekst(m));
    expect(readFileSync('src/views/track.js', 'utf8')).toMatch(/'om ' \+ fmtMins\(ma\)/);
  });
});
