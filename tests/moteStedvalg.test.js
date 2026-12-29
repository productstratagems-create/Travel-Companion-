/** v1.218.769: validering av adresse-/stedsfeltene i møteplanleggeren. FIKTIVE geokodertreff (api.entur.io nås ikke herfra). */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { sjekkTekst, løsSted, klynger, utenforDekning, samme, posisjonsFeil, statusTekst, _nullstillStedCache, MAKS_ALTERNATIVER, FEILTEKST } from '../src/mote/stedvalg.js';

const T = (label, lat, lon) => ({ label, lat, lon });
const LILLESTRØM = [T('Lillestrøm stasjon, Lillestrøm', 59.9556, 11.0497), T('Lillestrøm stasjon (tog)', 59.9557, 11.0498), T('Lillestrøm, By', 59.9700, 11.0800), T('Lillestrøm skole', 59.9400, 11.0200), T('Lillestrøm kirke', 59.9300, 11.0000), T('Lillestrøm bad', 59.9200, 10.9900)];
beforeEach(() => _nullstillStedCache());
describe('sjekkTekst', () => {
  it('tom, kort, lang og kontrolltegn; ellers ok og trimmet', () => {
    expect(sjekkTekst('')).toEqual({ feil: 'tom' }); expect(sjekkTekst('   ')).toEqual({ feil: 'tom' }); expect(sjekkTekst(null)).toEqual({ feil: 'tom' });
    expect(sjekkTekst('ab')).toEqual({ feil: 'kort' }); expect(sjekkTekst('x'.repeat(121))).toEqual({ feil: 'lang' }); expect(sjekkTekst('Oslo\u0007')).toEqual({ feil: 'tegn' });
    expect(sjekkTekst('  Oslo  ')).toEqual({ ok: true, tekst: 'Oslo' }); expect(sjekkTekst('x'.repeat(120)).ok).toBe(true); expect(sjekkTekst('abc').ok).toBe(true);
  });
});
describe('løsSted', () => {
  it('REPRODUKSJON (dagens stille første treff): flertydig sted gir valgt + alternativer, og tilstanden sier hva som ble valgt', async () => {
    const r = await løsSted('Lillestrøm', { søk: async () => LILLESTRØM });
    expect(r.status).toBe('ok'); expect(r.valgt.label).toBe('Lillestrøm stasjon, Lillestrøm');
    expect(r.alternativer.length).toBe(MAKS_ALTERNATIVER); expect(r.alternativer.map(a => a.label)).not.toContain('Lillestrøm stasjon (tog)');   // samme sted (klynge), ikke et alternativ
    expect(statusTekst(r, 'Lillestrøm').tekst).toContain('Lillestrøm stasjon, Lillestrøm');
  });
  it('ingen treff ≠ søket feilet', async () => {
    expect((await løsSted('Lilestrøm', { søk: async () => [] })).status).toBe('ingen');
    expect((await løsSted('Lilestrøm2', { søk: async () => { throw new Error('nett'); } })).status).toBe('feil');
    expect(statusTekst({ status: 'ingen' }, 'Lilestrøm').tekst).toMatch(/Fant ikke «Lilestrøm»/); expect(statusTekst({ status: 'feil' }).tekst).toMatch(/Kunne ikke søke/);
  });
  it('nettfeil bufres ikke (kan gå over), vellykket svar bufres (ett oppslag per tekst)', async () => {
    let n = 0; const søk = async () => { n++; if (n === 1) throw new Error('x'); return [T('Oslo', 59.9, 10.7)]; };
    expect((await løsSted('Oslo S', { søk })).status).toBe('feil'); expect((await løsSted('Oslo S', { søk })).status).toBe('ok'); await løsSted('oslo s', { søk }); expect(n).toBe(2);
  });
  it('utenfor Norge er ikke ok', async () => {
    const r = await løsSted('Paris', { søk: async () => [T('Paris, Frankrike', 48.85, 2.35)] }); expect(r.status).toBe('utenfor'); expect(statusTekst(r).tekst).toMatch(/utenfor Norge/);
    expect(utenforDekning({ lat: 59.9, lon: 10.7 })).toBe(false); expect(utenforDekning({ lat: 70.9, lon: 28 })).toBe(false); expect(utenforDekning({ lat: 48, lon: 2 })).toBe(true); expect(utenforDekning(null)).toBe(true);
  });
  it('ugyldig tekst gir ikke et oppslag', async () => {
    const søk = vi.fn(); const r = await løsSted('ab', { søk }); expect(r).toEqual({ status: 'ugyldig', feil: 'kort' }); expect(søk).not.toHaveBeenCalled(); expect(statusTekst(r).tekst).toBe(FEILTEKST.kort);
  });
});
describe('klynger, samme og posisjonsfeil', () => {
  it('300 m-klynge: to rader på samme sted er ett sted; treff uten koordinater droppes', () => {
    expect(klynger([T('a', 59.9, 10.7), T('b', 59.9005, 10.7005), T('c', 60.0, 10.9), { label: 'x' }]).map(x => x.label)).toEqual(['a', 'c']);
  });
  it('samme(): under 200 m', () => { expect(samme({ lat: 59.9, lon: 10.7 }, { lat: 59.9005, lon: 10.7005 })).toBe(true); expect(samme({ lat: 59.9, lon: 10.7 }, { lat: 59.95, lon: 10.7 })).toBe(false); expect(samme(null, { lat: 1, lon: 1 })).toBe(false); });
  it('posisjonsfeil: avslått ≠ utilgjengelig ≠ for lang tid ≠ ukjent', () => {
    const s = [1, 2, 3, 0].map(posisjonsFeil); expect(new Set(s).size).toBe(4); expect(s[0]).toMatch(/avslått/); expect(s[2]).toMatch(/for lang tid/);
  });
});
describe('visningen bruker de samme funksjonene', () => {
  const v = readFileSync('src/mote/visning.js', 'utf8');
  it('importerer fra stedvalg og har ikke lenger «første treff»-funksjonen', () => {
    expect(v).toContain("from './stedvalg.js'"); expect(v).not.toContain('stedFraTekst'); expect(v).toContain('aria-live="polite"');
  });
});
