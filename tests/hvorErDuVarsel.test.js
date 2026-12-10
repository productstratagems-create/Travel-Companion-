import { describe, it, expect, beforeEach } from 'vitest';
import { signatur, abonner, sjekk, _tilbakestill } from '../src/hvorErDuVarsel.js';

const h = (o = {}) => ({ kilde: 'gps', ll: { lat: 59.9, lon: 10.75 }, grå: false, valgtAvvik: { spør: false }, stopp: { navn: 'Torget' }, ...o });
describe('abonnement på hvorErDu (steg 6)', () => {
  beforeEach(() => _tilbakestill());
  it('varsler første gang og så bare når noe en leser skiller på endres', () => {
    let n = 0; abonner(() => n++);
    expect(sjekk(h())).toBe(true); expect(n).toBe(1);
    expect(sjekk(h({ ll: { lat: 59.90001, lon: 10.75 } }))).toBe(false);          // ca. 1 m: ingen endring
    expect(sjekk(h({ ll: { lat: 59.902, lon: 10.75 } }))).toBe(true);             // ca. 200 m
    expect(sjekk(h({ ll: { lat: 59.902, lon: 10.75 }, grå: true }))).toBe(true);
    expect(sjekk(h({ ll: { lat: 59.902, lon: 10.75 }, grå: true, valgtAvvik: { spør: true } }))).toBe(true);
    expect(sjekk(h({ ll: { lat: 59.902, lon: 10.75 }, grå: true, valgtAvvik: { spør: true }, stopp: { navn: 'Annet' } }))).toBe(true);
    expect(n).toBe(5);
  });
  it('avregistrering virker, og én feilende leser stopper ikke de andre', () => {
    let a = 0, b = 0; const av = abonner(() => { a++; throw new Error('x'); }); abonner(() => b++);
    sjekk(h()); expect(a).toBe(1); expect(b).toBe(1);
    av(); sjekk(h({ kilde: 'valgt' })); expect(a).toBe(1); expect(b).toBe(2);
  });
  it('signatur uten posisjon er stabil', () => { expect(signatur(null)).toBe(''); expect(signatur(h({ ll: null }))).toBe(signatur(h({ ll: null }))); });
});
