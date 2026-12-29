// Reisekort iterasjon 10 (v1.218.552): margin-folden sier «går», ikke «gå», når du står ved stoppet.
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { marginTekst } from '../src/anbefaling.js';
import { margeTone, anbefalingKortHtml } from '../src/ui/anbefalingKort.js';

beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); });
describe('marginTekst ved stoppet', () => {
  it('«Du står ved stoppet — avgangen går om N min», uten «Går du om» og uten bufferen som margin', () => {
    const m = marginTekst({ gåOm: 3, buf: 2, målt: true, posGrå: false, ved: true, minTilAvgang: 4 });
    expect(m.tekst).toBe('Du står ved stoppet — avgangen går om 4 min.');
    expect(m.tone).toBe('ok'); expect(m.min).toBeNull(); expect(m.ved).toBe(true);
    expect(m.tekst).not.toMatch(/Går du om|margin/);
  });
  it('under ett minutt: «går nå»; usikker posisjon er fortsatt usikker', () => {
    expect(marginTekst({ gåOm: 0, buf: 0, målt: true, ved: true, minTilAvgang: 0 }).tekst).toBe('Du står ved stoppet — avgangen går nå.');
    expect(marginTekst({ gåOm: 3, buf: 0, målt: true, posGrå: true, ved: true, minTilAvgang: 4 }).tone).toBe('usikker');
  });
  it('ikke ved stoppet: som før', () => {
    expect(marginTekst({ gåOm: 3, buf: 2, målt: true, posGrå: false }).tekst).toMatch(/Går du om 3 min/);
    expect(marginTekst({ gåOm: 3, buf: 2, målt: true, ved: false, minTilAvgang: 4 }).tekst).toMatch(/Går du om 3 min/);
  });
});
describe('korttekst og kort', () => {
  it('«Ved stoppet» i lukket fold', () => {
    expect(margeTone('ok', null, true)).toEqual({ ikon: '✓', tekst: 'Ved stoppet' });
    expect(margeTone('ok', 2, false).tekst).toBe('2 min margin');
  });
  const nå = Date.UTC(2026, 11, 16, 7, 0);
  const rad = { ms: nå + 4 * 60000, gåOm: 3, rekker: true, innstilt: false, herNavn: 'Bøler', d: { frontText: 'Stortinget', lines: [{ code: '3', mode: 'metro', colour: '#EC700C' }] }, call: { _fra: { name: 'Bøler' }, realtime: true } };
  it('kortet viser summary «Ved stoppet» og den åpne teksten', () => {
    const d = document.createElement('div');
    d.innerHTML = anbefalingKortHtml({ a: { rad, grunn: 'tidligst-framme', alternativer: [] }, i: 0, margin: marginTekst({ gåOm: 3, buf: 2, målt: true, ved: true, minTilAvgang: 4 }), nå, meld: null, gang: { mins: 1, målt: true, ved: true } });
    expect(d.querySelector('.anb-mer summary').textContent).toContain('Ved stoppet');
    expect(d.querySelector('.anb-margin').textContent).toContain('avgangen går om 4 min');
  });
  it('auto.js sender ved og tid til avgang til marginTekst', () => {
    // S1 (v1.218.616): kortet og regnskapet leser ÉN inndata, `_margInn`.
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/margin: marginTekst\(_margInn\)/);
    expect(a).toMatch(/const _margFor = \(rad, g\) => \(\{ gåOm: rad\.gåOm, ved: !!g && Number\.isFinite\(g\.dist\) && g\.dist <= AT_STOP_M, minTilAvgang: /);   // v1.218.770: ÉN definisjon per kort
    expect(a).toContain('const _margInn = anb ? _margFor(anb.rad, anbGang) : null;');
  });
});
