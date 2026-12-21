/** Fokusvisning, handlingsboksen (v1.218.639): «Din neste avgang» bygget av SAMME inndata som anbefalingskortet — én definisjon av «gå om», margin og «rekker». */
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { fokusHandlingHtml } from '../src/ui/fokusHandling.js';
import { anbefalingKortHtml, margeTone } from '../src/ui/anbefalingKort.js';
import { marginTekst } from '../src/anbefaling.js';
import { clk } from '../src/ui/fmt.js';

const NÅ = Date.parse('2026-12-01T22:00:00Z');
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); });
afterEach(() => vi.useRealTimers());

const rad = (o = {}) => ({
  ms: NÅ + 8 * 60000, gåOm: 3, rekker: true, innstilt: false, herNavn: 'Mortensrud',
  d: { frontText: 'Kolsås', lines: [{ id: 'RUT:Line:3', code: '3', colour: '#e60000', mode: 'bus' }] },
  call: { realtime: true, quay: { id: 'NSR:Quay:1', publicCode: '1' }, _fra: { name: 'Mortensrud' }, serviceJourney: { id: 'sj1' } },
  ank: { ms: NÅ + 33 * 60000, navn: 'Kolsås' }, ...o,
});
const anb = (o) => ({ rad: rad(o), grunn: 'første-du-rekker', alternativer: [] });
const mT = (o = {}) => marginTekst({ gåOm: 3, buf: 1, målt: true, posGrå: false, minTilAvgang: 8, ...o });
const GANG = { mins: 5, målt: true, ved: false };
const tekst = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.replace(/\s+/g, ' ').trim(); };

describe('innholdet: det brukeren skal gjøre', () => {
  it('linje, retning, gå om, avgangstid, hvor, spor, ankomst og margin', () => {
    const h = fokusHandlingHtml({ a: anb(), gang: GANG, margin: mT(), nå: NÅ });
    const t = tekst(h);
    expect(t).toContain('Din neste avgang');
    expect(t).toContain('Rekker');
    expect(t).toContain('Kolsås');
    expect(t).toMatch(/gå om\s*3\s*min/);
    expect(t).toContain(clk(NÅ + 8 * 60000));
    expect(t).toContain('Mortensrud');
    expect(t).toContain('plattform 1');
    expect(t).toContain(clk(NÅ + 33 * 60000));
    expect(t).toContain('1 min margin');
    expect(h).toContain('aria-label="Din neste avgang"');
  });
  it('ingen anbefaling gir ingen boks', () => {
    expect(fokusHandlingHtml({ a: null, nå: NÅ })).toBe('');
    expect(fokusHandlingHtml({ a: { rad: null }, nå: NÅ })).toBe('');
  });
  it('spor/plattform som ikke er kjent finnes ikke i teksten (ingen oppdiktet verdi)', () => {
    const h = fokusHandlingHtml({ a: anb({ call: { realtime: true, quay: null, _fra: { name: 'Mortensrud' } } }), gang: GANG, margin: mT(), nå: NÅ });
    expect(tekst(h)).not.toMatch(/plattform|spor|kai/);
  });
  it('tog sier «spor», ikke «plattform»', () => {
    const h = fokusHandlingHtml({ a: anb({ d: { frontText: 'Drammen', lines: [{ id: 'VY:Line:L1', code: 'L1', mode: 'rail' }] } }), gang: GANG, margin: mT(), nå: NÅ });
    expect(tekst(h)).toContain('spor 1');
  });
});

describe('«rekker» sier ikke mer enn appen vet (grå prikk = ingen rekker/rekker ikke)', () => {
  it('usikker margin: «Usikkert», aldri «Rekker»', () => {
    const t = tekst(fokusHandlingHtml({ a: anb(), gang: GANG, margin: mT({ posGrå: true }), nå: NÅ }));
    expect(t).toContain('Usikkert');
    expect(t).not.toMatch(/\bRekker\b/);
  });
  it('anslått gangtid er usikker margin', () => {
    const t = tekst(fokusHandlingHtml({ a: anb(), gang: { mins: 5, målt: false, ved: false }, margin: mT({ målt: false }), nå: NÅ }));
    expect(t).toContain('Usikkert');
  });
  it('stram margin: «Rekker — stramt»', () => {
    const t = tekst(fokusHandlingHtml({ a: anb({ gåOm: -1 }), gang: GANG, margin: mT({ gåOm: -1 }), nå: NÅ }));
    expect(t).toContain('stramt');
  });
  it('rekker ikke: «Rekker ikke», og tallet er avgangen, ikke «gå om»', () => {
    const t = tekst(fokusHandlingHtml({ a: anb({ rekker: false, gåOm: -4 }), gang: GANG, margin: null, nå: NÅ }));
    expect(t).toContain('Rekker ikke');
    expect(t).not.toMatch(/gå om/);
  });
  it('innstilt: «Innstilt», ingen nedtelling, ingen ankomst', () => {
    const t = tekst(fokusHandlingHtml({ a: anb({ innstilt: true }), gang: GANG, margin: mT(), nå: NÅ }));
    expect(t).toContain('Innstilt');
    expect(t).not.toMatch(/gå om|Rekker\b/);
    expect(t).not.toContain(clk(NÅ + 33 * 60000));
  });
});

describe('ÉN definisjon: samme tall som anbefalingskortet', () => {
  const tallFraKort = h => { const d = document.createElement('div'); d.innerHTML = h; const m = d.querySelector('.at-min'); if (m) m.querySelectorAll('small').forEach(n => n.remove()); return m ? m.textContent.replace(/\s+/g, ' ').trim() : ''; };
  const tallFraFokus = h => { const d = document.createElement('div'); d.innerHTML = h; const m = d.querySelector('.fh-tall'); if (m) m.querySelectorAll('small').forEach(n => n.remove()); return m ? m.textContent.replace(/\s+/g, ' ').trim() : ''; };
  const tilfeller = {
    'gå om 3': [{ gåOm: 3 }, GANG],
    'gå nå': [{ gåOm: 0 }, GANG],
    'ved stoppet, går om 8': [{ gåOm: 0 }, { mins: 0, målt: true, ved: true }],
    'ved stoppet, går nå': [{ ms: NÅ + 20000, gåOm: 0 }, { mins: 0, målt: true, ved: true }],
    'lenge til (klokkeslett)': [{ ms: NÅ + 90 * 60000, gåOm: 80 }, GANG],
    'rekker ikke, avgang om 8': [{ rekker: false, gåOm: -4 }, GANG],
    'uten gangtid': [{ gåOm: undefined }, null],
    'endret avgangssted (rekk)': [{ rekk: { stopp: { navn: 'Bøler' }, ms: NÅ + 12 * 60000, gangMin: 4, målt: true, fra: 'Mortensrud' } }, GANG],
  };
  for (const [navn, [o, g]] of Object.entries(tilfeller)) {
    it(navn, () => {
      const a = anb(o), margin = mT();
      const kort = anbefalingKortHtml({ a, i: 0, margin, nå: NÅ, gang: g });
      const fokus = fokusHandlingHtml({ a, gang: g, margin, nå: NÅ });
      expect(tallFraFokus(fokus)).toBe(tallFraKort(kort));
      expect(tallFraFokus(fokus)).not.toBe('');
    });
  }
  it('margin-teksten er den samme som kortets (margeTone)', () => {
    const m = mT();
    expect(tekst(fokusHandlingHtml({ a: anb(), gang: GANG, margin: m, nå: NÅ }))).toContain(margeTone(m.tone, m.min, m.ved).tekst);
  });
});

describe('endret avgangssted', () => {
  it('«Gå til» er det nye stedet og tidene gjelder det (ikke det gamle), uten oppdiktet spor', () => {
    const a = anb({ rekk: { stopp: { navn: 'Bøler' }, ms: NÅ + 12 * 60000, gangMin: 4, målt: true, fra: 'Mortensrud' } });
    const t = tekst(fokusHandlingHtml({ a, gang: GANG, margin: mT(), nå: NÅ }));
    expect(t).toContain('Bøler');
    expect(t).toContain(clk(NÅ + 12 * 60000));
    expect(t).not.toContain('plattform 1');
  });
});

describe('sikkerhet mot injeksjon', () => {
  it('navn escapes', () => {
    const h = fokusHandlingHtml({ a: anb({ herNavn: '<img src=x>', call: { quay: { publicCode: '1' }, _fra: { name: '<b>X</b>' } }, d: { frontText: '<script>1</script>', lines: [{ code: '3', mode: 'bus' }] } }), gang: GANG, margin: mT(), nå: NÅ });
    expect(h).not.toMatch(/<script>|<img src=x>|<b>X<\/b>/);
  });
});
