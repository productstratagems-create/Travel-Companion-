// Reisekort iterasjon 15 (v1.218.558, «Kartet er urolig»): inngangene som flimret (gangtid, kortets anbefaling) går gjennom ÉN ro-funksjon før de når kartnøkkelen.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { roligVerdi } from '../src/ui/kartHysterese.js';

const S = 1000;
describe('roligVerdi', () => {
  it('første verdi gjelder med en gang', () => {
    const t = {}; expect(roligVerdi(t, 17, String, 0)).toBe(17);
  });
  it('null som varer kortere enn nullMs er støy: forrige verdi står', () => {
    const t = {}; roligVerdi(t, 17, String, 0);
    expect(roligVerdi(t, null, String, 1 * S, { nullMs: 10 * S })).toBe(17);
    expect(roligVerdi(t, null, String, 9 * S, { nullMs: 10 * S })).toBe(17);
    expect(roligVerdi(t, null, String, 11 * S, { nullMs: 10 * S })).toBeNull();   // varig: da er det sant
  });
  it('en verdi som kommer tilbake nullstiller ventetiden', () => {
    const t = {}; roligVerdi(t, 17, String, 0);
    roligVerdi(t, null, String, 1 * S, { nullMs: 10 * S }); expect(roligVerdi(t, 17, String, 2 * S, { nullMs: 10 * S })).toBe(17);
    expect(roligVerdi(t, null, String, 3 * S, { nullMs: 10 * S })).toBe(17); expect(roligVerdi(t, null, String, 12 * S, { nullMs: 10 * S })).toBe(17);   // ny nedtelling fra 3 s
    expect(roligVerdi(t, null, String, 14 * S, { nullMs: 10 * S })).toBeNull();
  });
  it('bytte mellom to verdier må holde i byttMs (0 = med en gang)', () => {
    const t = {}; roligVerdi(t, 'A', x => x, 0);
    expect(roligVerdi(t, 'B', x => x, 1 * S, { byttMs: 3 * S })).toBe('A'); expect(roligVerdi(t, 'B', x => x, 3 * S, { byttMs: 3 * S })).toBe('A'); expect(roligVerdi(t, 'B', x => x, 4 * S, { byttMs: 3 * S })).toBe('B');
    expect(roligVerdi(t, 'C', x => x, 4.5 * S, { byttMs: 0 })).toBe('C');
  });
  it('flimmer hvert sekund (verdi/null/verdi/null …) gir ÉN verdi gjennom 60 s — det kartet så', () => {
    const t = {}; const sett = new Set();
    for (let i = 0; i < 60; i++) sett.add(roligVerdi(t, i % 2 ? null : 17, String, i * S, { nullMs: 10 * S }));
    expect([...sett]).toEqual([17]);
    const t2 = {}; const s2 = []; for (let i = 0; i < 60; i++) s2.push(roligVerdi(t2, i % 3 ? { id: 'a' } : { id: 'b' }, o => o.id, i * S, { byttMs: 3 * S }));
    expect(new Set(s2.map(o => o.id)).size).toBe(1);
  });
  it('objektet som gjelder er det siste som svarte til verdien (ikke et gammelt)', () => {
    const t = {}; const a1 = { id: 'a', v: 1 }, a2 = { id: 'a', v: 2 };
    roligVerdi(t, a1, o => o.id, 0); expect(roligVerdi(t, a2, o => o.id, 1 * S)).toBe(a2);
  });
});
describe('auto.js bruker ro-funksjonen på det som flimret', () => {
  const k = readFileSync('src/views/auto.js', 'utf8');
  it('gangtiden i kartnøkkelen og kortets anbefaling til kartet', () => {
    expect(k).toMatch(/roligVerdi\(_roGangG, _gs \? _gs\.mins : null, String, Date\.now\(\), \{ nullMs: KART_RO_NULL_MS, byttMs: 0 \}\)/);
    expect(k).toMatch(/roligVerdi\(_roAnb, _råAnb, o => anbefalingKartNøkkel/);
  });
});
