/**
 * FROSSEN FART (v1.218.452). Ekte turopptak (T-bane under bakken): samme fiks og tidsstempel gikk igjen i ca. 80 s, og farten sto fast på 5,58 m/s. Kalman-filteret framskriver posisjonen med
 * voksende usikkerhet, men FARTEN holdes uendret (ingen demping) — og `fartNå` ga den i 3 minutter mens posisjonen alt var «gammel» etter 60 s. Nå gjelder en fart like lenge som posisjonen.
 * Fiksturen er KONSTRUERT (jevn kjøring, ingen ekte koordinater).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { nyttFilter, oppdater, framskriv, fartVed, FRAMSKRIV_MAKS_MS } from '../src/kalman.js';
import { POS_STALE_MS } from '../src/position.js';

const T0 = 1_800_000_000_000, mLon = 111320 * Math.cos(59.9 * Math.PI / 180);
const fiks = s => ({ lat: 59.9, lon: 10.7 + (5.6 * s) / mLon, at: T0 + s * 1000, acc: 8 });
const filter = () => { let f = nyttFilter(fiks(0)); for (let s = 1; s <= 20; s++) f = oppdater(f, fiks(s)) || f; return f; };
const SISTE = T0 + 20_000;

describe('framskrivingen holder farten uendret (derfor må alderen sjekkes utenfor)', () => {
  it('REPRODUKSJON: 90 s uten fiks gir fortsatt ca. 5,6 m/s fra framskriv — det dagens fartNå ga', () => {
    const a = framskriv(filter(), SISTE + 90_000);
    expect(a.fartMS).toBeGreaterThan(5); expect(a.fartMS).toBeLessThan(6.2);
    expect(90_000).toBeLessThan(FRAMSKRIV_MAKS_MS);
  });
});

describe('fartVed: fart bare så lenge fiksen er fersk', () => {
  it('fersk fiks: fart; akkurat på grensen: fart; 1 ms over: ukjent', () => {
    const f = filter();
    expect(fartVed(f, SISTE + 5_000, POS_STALE_MS)).toBeGreaterThan(5);
    expect(fartVed(f, SISTE + POS_STALE_MS, POS_STALE_MS)).toBeGreaterThan(5);
    expect(fartVed(f, SISTE + POS_STALE_MS + 1, POS_STALE_MS)).toBeNull();
  });
  it('REPRODUKSJON: 80 s uten fiks (som i opptaket) er ukjent, ikke 5,58', () => { expect(fartVed(filter(), SISTE + 80_000, POS_STALE_MS)).toBeNull(); });
  it('uten filter eller uten gyldig tid: null; uten grense: bare framskrivingen', () => {
    expect(fartVed(null, SISTE, POS_STALE_MS)).toBeNull(); expect(fartVed(filter(), NaN, POS_STALE_MS)).toBeNull();
    expect(fartVed(filter(), SISTE + 90_000)).toBeGreaterThan(5);
  });
  it('geo.js: fartNå bruker posisjonens utløp (én definisjon av «gammel»), og prikken beholder sin 3 min', () => {
    const geo = readFileSync('src/geo.js', 'utf8');
    expect(geo).toMatch(/return fartVed\(_filter, t, POS_STALE_MS\);/);
    expect(geo).toMatch(/FRAMSKRIV_MAKS_MS/);   // framskrevetPos er uendret
  });
});
