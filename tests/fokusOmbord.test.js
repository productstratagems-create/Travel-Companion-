/** Fokusvisning, ombord-kortet (v1.218.646): når du går av, hvor, og hva som skjer etterpå — Underveis' egne tall, ingen opplysning to ganger. */
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fokusOmbordHtml, sTekst } from '../src/ui/fokusOmbord.js';
import { clk } from '../src/ui/fmt.js';

const NÅ = Date.parse('2026-12-01T08:00:00Z');
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); });
afterEach(() => vi.useRealTimers());

const call = (id, name, min) => ({ expectedDepartureTime: new Date(NÅ + min * 60000).toISOString(), quay: { stopPlace: { id, name, latitude: 59.9, longitude: 10.7 } } });
const tur = () => ({ nøkkel: 'T1', linje: '3', front: 'Stortinget', farge: 'e07a2f', call: { serviceJourney: { id: 'SJ1', line: { publicCode: '3', transportMode: 'metro', presentation: { colour: 'e07a2f' } },
  estimatedCalls: [call('A', 'Ryen', -3), call('B', 'Bøler', 3), call('C', 'Tøyen', 8), call('D', 'Jernbanetorget', 12), call('E', 'Stortinget', 15)] } } });
const tekst = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.replace(/\s+/g, ' ').trim(); };
const els = h => { const d = document.createElement('div'); d.innerHTML = h; return [...d.querySelectorAll('[data-el]')].map(n => n.dataset.el); };

describe('hero: når du går av (Underveis egne tall)', () => {
  it('kjent mål (ofte reist til): «gå av om N min», stopp, klokkeslett og stopp igjen', () => {
    const h = fokusOmbordHtml({ k: tur(), nå: NÅ, ofte: ['Jernbanetorget'] });
    const t = tekst(h);
    expect(t).toMatch(/gå av om\s*12\s*min/); expect(t).toContain('Jernbanetorget'); expect(t).toContain(clk(NÅ + 12 * 60000));
    expect(t).toContain('3 stopp igjen'); expect(t).toContain('mot Stortinget');
    expect(h).toContain('aria-label="Du sitter på"');
  });
  it('ukjent mål: ærlig «siste stopp», aldri «gå av» (appen vet ikke hvor DU skal av)', () => {
    const t = tekst(fokusOmbordHtml({ k: tur(), nå: NÅ, ofte: [] }));
    expect(t).toMatch(/siste stopp om\s*15\s*min/); expect(t).not.toMatch(/gå av/); expect(t).toContain('Stortinget');
  });
  it('under ett minutt igjen: «gå av nå»', () => {
    const k = tur(); k.call.serviceJourney.estimatedCalls[3] = call('D', 'Jernbanetorget', 0.3);
    expect(tekst(fokusOmbordHtml({ k, nå: NÅ, ofte: ['Jernbanetorget'] }))).toContain('gå av nå');
  });
  it('ingen tur, tur uten stopp igjen eller uten kall: ingen kort', () => {
    expect(fokusOmbordHtml({ k: null, nå: NÅ })).toBe('');
    const k = tur(); k.call.serviceJourney.estimatedCalls = [call('A', 'Ryen', -3)];
    expect(fokusOmbordHtml({ k, nå: NÅ })).toBe('');
  });
});

describe('neste stopp: bare når det ikke ER avstigningen (ingen opplysning to ganger)', () => {
  it('flere stopp igjen: «neste» står; avstigning på neste stopp: «neste» utgår', () => {
    expect(els(fokusOmbordHtml({ k: tur(), nå: NÅ, ofte: ['Jernbanetorget'] }))).toContain('neste');
    expect(els(fokusOmbordHtml({ k: tur(), nå: NÅ, ofte: ['Bøler'] }))).not.toContain('neste');
  });
  it('samme stopp og samme klokkeslett står ikke to ganger', () => {
    for (const ofte of [['Jernbanetorget'], ['Bøler'], []]) {
      const t = tekst(fokusOmbordHtml({ k: tur(), nå: NÅ, ofte }));
      for (const tid of t.match(/\b\d{2}:\d{2}\b/g) || []) expect(t.split(tid).length - 1).toBe(1);
      for (const n of ['Bøler', 'Jernbanetorget']) expect(t.split(n).length - 1, n + ' ' + t).toBeLessThanOrEqual(1);
      // «mot Stortinget» (hvilket tog) og «siste stopp Stortinget» er to spørsmål med samme ord når målet er ukjent: bevisst, sagt høyt i docs.
      expect(t.split('Stortinget').length - 1).toBeLessThanOrEqual(ofte.length ? 1 : 2);
    }
  });
});

describe('«Så …»: bare når reisen som anbefalte akkurat dette stoppet sier noe', () => {
  const etter = (o = {}) => ({ stopp: { id: 'D', name: 'Jernbanetorget' }, gangMin: 5, bytte: null, slutt: true, ...o });
  it('gange til målet', () => { expect(tekst(fokusOmbordHtml({ k: tur(), nå: NÅ, ofte: ['Jernbanetorget'], etter: etter() }))).toContain('Så: 5 min gange til målet'); });
  it('bytte: linje, retning og gangen mellom', () => {
    const t = tekst(fokusOmbordHtml({ k: tur(), nå: NÅ, ofte: ['Jernbanetorget'], etter: etter({ bytte: { kode: '81', front: 'Ullevål' }, slutt: false }) }));
    expect(t).toContain('Så: bytt til 81 mot Ullevål · 5 min gange');
  });
  it('anbefalingen gjaldt et ANNET stopp enn der du går av: ingen «Så» (ikke gjett)', () => {
    expect(els(fokusOmbordHtml({ k: tur(), nå: NÅ, ofte: ['Tøyen'], etter: etter() }))).not.toContain('så');
  });
  it('uten data: ingen «Så»', () => {
    expect(els(fokusOmbordHtml({ k: tur(), nå: NÅ, ofte: ['Jernbanetorget'] }))).not.toContain('så');
    expect(sTekst(null)).toBe(''); expect(sTekst({ gangMin: null, bytte: null, slutt: true })).toBe('');
  });
});

describe('utseende og kobling', () => {
  it('Ruters tilbyderlogo (røde #) står ikke i kortet', () => {
    const k = tur(); k.call.serviceJourney.line.id = 'RUT:Line:3';
    expect(fokusOmbordHtml({ k, nå: NÅ, ofte: ['Jernbanetorget'] })).not.toMatch(/lm-par|lm-logo|<svg[^>]*viewBox="0 0 692/);
  });
  it('ingen tilbyderlogo, og navn escapes', () => {
    const k = tur(); k.front = '<script>1</script>'; k.call.serviceJourney.estimatedCalls[3].quay.stopPlace.name = '<img src=x>';
    const h = fokusOmbordHtml({ k, nå: NÅ, ofte: ['<img src=x>'] });
    expect(h).not.toMatch(/<script>|<img src=x>|lm-logo/);
  });
  it('auto.js bruker kortet bare med Fokus på, bekreftet tur og uten egen reise; handlingskortet står ellers', () => {
    const auto = readFileSync('src/views/auto.js', 'utf8');
    expect(auto).toMatch(/if \(!fokusPå\(\) \|\| !_reisekort \|\| state\.jny\) return '';/);
    expect(auto).toMatch(/ombordModus\(s\) !== 'ombord'\) return '';/);
    expect(auto).toMatch(/_ovRkHtml \+ _fokusFilterLinje \+ _aktivtValg \+ _avSteder \+ \(_ombFokusKort \|\| _etterKort \|\| \(anb && fokusPå\(\) \? fokusHandlingHtml\(/);
    expect(readFileSync('src/fokus.js', 'utf8')).toContain("'.fokus-ombord'");
  });
});
