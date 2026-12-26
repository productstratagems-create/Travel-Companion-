import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { STED_CATS, STEDSGRUPPER, gruppeForTid, startGruppe } from '../src/stedsgrupper.js';
const kl = h => new Date(2026, 11, 26, h, 0, 0);
describe('Underveis bruker Reisekorts grupper (v1.218.714)', () => {
  it('chips = STEDSGRUPPER: samme id, rekkefølge, emoji og ord; kategoristreng fra gruppen', () => {
    expect(STED_CATS.map(c => c.id)).toEqual(STEDSGRUPPER.map(g => g.id));
    STED_CATS.forEach((c, i) => { expect(c.label).toBe(STEDSGRUPPER[i].kort); expect(c.emoji).toBe(STEDSGRUPPER[i].emoji); expect(c.amenities).toBe(STEDSGRUPPER[i].kat.join(',')); });
  });
  it('gruppeForTid: hele døgnet gir en kjent gruppe, og tabellen er den vi sier', () => {
    const ider = new Set(STEDSGRUPPER.map(g => g.id));
    for (let h = 0; h < 24; h++) expect(ider.has(gruppeForTid(kl(h)))).toBe(true);
    expect([8, 11, 15, 19, 22, 4].map(h => gruppeForTid(kl(h)))).toEqual(['kaffe', 'mat', 'kaffe', 'mat', 'bar', 'mat']);
  });
  it('startGruppe: første valgte fra Reisekort vinner, ellers klokka', () => {
    expect(startGruppe(['kultur', 'bar'], kl(11))).toBe('bar'); expect(startGruppe([], kl(11))).toBe('mat'); expect(startGruppe(['ukjent'], kl(8))).toBe('kaffe');
  });
  it('kilde: track.js har ikke lenger egne kategorier', () => {
    const t = readFileSync('src/views/track.js', 'utf8');
    expect(t).toContain("STED_CATS as PLACE_CATS"); expect(t).not.toMatch(/timeCategory[^=]*from '..\/api\/places/); expect(t).toContain('startGruppe(lesValgteGrupper())');
  });
});
