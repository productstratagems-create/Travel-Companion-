/** Fokusvisning, handlingsboksen (v1.218.639): «Din neste avgang» bygget av SAMME inndata som anbefalingskortet — én definisjon av «gå om», margin og «rekker». */
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { fokusHandlingHtml, kortElementer, KORT_ELEMENTER, KORT_FASER, faseFor } from '../src/ui/fokusHandling.js';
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

const AV = { navn: 'Jernbanetorget', ms: NÅ + 40 * 60000 };
const kort = (o = {}) => fokusHandlingHtml({ a: anb(o.rad), gang: GANG, margin: mT(o.m), nå: NÅ, fase: o.fase, av: 'av' in o ? o.av : AV });
const els = h => { const d = document.createElement('div'); d.innerHTML = h; return [...d.querySelectorAll('[data-el]')].map(n => n.dataset.el); };

describe('KONTEKSTSTYRT: hver opplysning står bare i fasen der den svarer på et spørsmål', () => {
  it('orienterer (appen vet ikke): mest — tog, hero, avgang, hvor, hvor langt, spor, av', () => {
    const h = kort({ fase: '' });
    expect(els(h)).toEqual(expect.arrayContaining(['tog', 'hero', 'avgang', 'sted', 'gang', 'spor', 'av']));
    const t = tekst(h);
    expect(t).toContain('Kolsås'); expect(t).not.toMatch(/gå om|gå nå/); expect(t).toMatch(/avgang om\s*8\s*min/); expect(t).toContain(clk(NÅ + 8 * 60000));
    expect(t).toContain('Mortensrud'); expect(t).toContain('5 min å gå'); expect(t).toContain('plattform 1');
    expect(t).toContain('Jernbanetorget'); expect(t).toContain(clk(AV.ms));
    expect(h).toContain('aria-label="Din neste avgang"');
  });
  it('«orienterer» og tom fase er samme', () => { expect(kort({ fase: 'orienterer' })).toBe(kort({ fase: '' })); expect(faseFor('')).toBe('orienterer'); });
  it('på vei: gangtid som «igjen», stedet og sporet; ingen «Av»', () => {
    const h = kort({ fase: 'på vei' });
    expect(els(h)).toEqual(['tog', 'avgang', 'hero', 'sted', 'gang', 'spor']);
    expect(tekst(h)).toContain('5 min igjen'); expect(tekst(h)).not.toContain('Jernbanetorget');
  });
  it('venter: bare tog, hero, avgang og spor — hverken sted, gangtid eller «Av»', () => {
    const h = fokusHandlingHtml({ a: anb({ gåOm: 0 }), gang: { mins: 0, målt: true, ved: true }, margin: mT(), nå: NÅ, fase: 'venter', av: AV });
    expect(els(h)).toEqual(['tog', 'spor', 'avgang', 'hero']);   // plattformen i linja (v1.218.784)
    expect(tekst(h)).toMatch(/går om\s*8\s*min/);
  });
  it('ombord: ingen boks her (eget kort, skive 2)', () => { expect(kort({ fase: 'ombord' })).toBe(''); });
  it('tabellen er sannheten: elementene i HTML er de tabellen sier for fasen', () => {
    for (const f of KORT_FASER) {
      const fraTabell = kortElementer(f);
      const h = fokusHandlingHtml({ a: anb(), gang: GANG, margin: mT(), nå: NÅ, fase: f, av: AV });
      for (const id of els(h).filter(i => i !== 'status')) expect(fraTabell, f + ':' + id).toContain(id === 'hero' ? 'hero' : id);
    }
  });
  it('hvert element har sitt eget spørsmål (ingen deler)', () => {
    const q = KORT_ELEMENTER.map(e => e.spørsmål);
    expect(new Set(q).size).toBe(q.length);
    expect(new Set(KORT_ELEMENTER.map(e => e.id)).size).toBe(KORT_ELEMENTER.length);
  });
  it('INGEN OPPLYSNING STÅR TO GANGER: samme klokkeslett eller stedsnavn forekommer ikke to ganger i noen fase', () => {
    const tilf = [{}, { rad: { ms: NÅ + 90 * 60000, gåOm: 80 } }, { rad: { gåOm: 0 } }, { m: { posGrå: true } }, { rad: { rekker: false, gåOm: -4 } }];
    for (const f of ['', 'på vei', 'venter']) for (const o of tilf) {
      const t = tekst(kort({ ...o, fase: f }));
      for (const tid of t.match(/\b\d{2}:\d{2}\b/g) || []) expect(t.split(tid).length - 1, f + ' ' + tid + ' i «' + t + '»').toBe(1);
      for (const navn of ['Mortensrud', 'Jernbanetorget', 'Kolsås']) expect(t.split(navn).length - 1, f + ' ' + navn).toBeLessThanOrEqual(1);
    }
  });
  it('lenge til avgang: klokkeslettet ER heroen, og står ikke også som «avgang»', () => {
    const h = kort({ fase: '', rad: { ms: NÅ + 90 * 60000, gåOm: 80 } });
    expect(els(h)).not.toContain('avgang'); expect(tekst(h)).toContain(clk(NÅ + 90 * 60000));
  });
  it('mangler data: ingen tom plass — uten «av», gangtid eller spor står de ikke', () => {
    expect(els(kort({ fase: '', av: null }))).not.toContain('av');
    const uten = fokusHandlingHtml({ a: anb({ call: { quay: null, _fra: { name: 'Mortensrud' } } }), gang: null, margin: mT(), nå: NÅ, fase: '', av: null });
    expect(els(uten)).not.toContain('gang'); expect(els(uten)).not.toContain('spor');
  });
  it('«Av» står ikke når avgangen ikke kan nås eller er innstilt', () => {
    expect(els(kort({ fase: '', rad: { rekker: false, gåOm: -4 } }))).not.toContain('av');
    expect(els(kort({ fase: '', rad: { innstilt: true } }))).not.toContain('av');
  });
});

describe('statusord bare ved AVVIK; heroen bærer normaltilstanden', () => {
  it('normal margin: ingen statusord, ingen margintekst, «Rekker» står ikke; stram margin: v1.218.781 forklarer fargen med appens egen tekst (bevisst endret)', () => {
    expect(tekst(kort({ fase: '', m: {}, rad: {} }))).not.toMatch(/Rekker|stramt|margin/i);
    const stram = tekst(kort({ fase: '', m: { gåOm: -1 }, rad: { gåOm: -1 } }));
    expect(stram).toMatch(/Stramt/); expect(stram).not.toMatch(/Rekker/);
  });
  it('stram margin: heroen får advarselsfargen (ord + farge, aldri farge alene)', () => {
    const h = kort({ fase: '', rad: { gåOm: -1 }, m: { gåOm: -1 } });
    expect(h).toMatch(/class="fh-tall fh-stram"/); expect(tekst(h)).not.toContain('gå nå');
    expect(kort({ fase: '' })).not.toContain('fh-stram');
  });
  it('usikker margin: «Usikkert om du rekker» i alle faser, aldri «Rekker»', () => {
    for (const f of ['', 'på vei', 'venter']) {
      const t = tekst(kort({ fase: f, m: { posGrå: true } }));
      expect(t).toContain('Usikkert om du rekker'); expect(t).not.toMatch(/\bRekker\b/);
    }
  });
  it('anslått gangtid er usikker margin', () => {
    const t = tekst(fokusHandlingHtml({ a: anb(), gang: { mins: 5, målt: false, ved: false }, margin: mT({ målt: false }), nå: NÅ, fase: '' }));
    expect(t).toContain('Usikkert'); expect(t).toContain('ca. 5 min å gå');
  });
  it('rekker ikke: «Rekker ikke» i alle faser, og tallet er avgangen, ikke «gå om»', () => {
    for (const f of ['', 'på vei', 'venter']) {
      const t = tekst(fokusHandlingHtml({ a: anb({ rekker: false, gåOm: -4 }), gang: GANG, margin: null, nå: NÅ, fase: f }));
      expect(t).toContain('Rekker ikke'); expect(t).not.toMatch(/gå om/);
    }
  });
  it('innstilt: «Innstilt» i alle faser, ingen nedtelling, ingen avgangstid', () => {
    for (const f of ['', 'på vei', 'venter']) {
      const h = kort({ fase: f, rad: { innstilt: true } });
      expect(tekst(h)).toContain('Innstilt'); expect(tekst(h)).not.toMatch(/gå om|Rekker\b/);
      expect(els(h)).not.toContain('hero'); expect(els(h)).not.toContain('avgang');
    }
  });
});

describe('utseende som ikke skal tilbake', () => {
  it('ingen tilbyderlogo (Ruters røde #) i handlingskortet', () => {
    expect(kort({ fase: '' })).not.toContain('lm-logo');
    expect(kort({ fase: '', rad: { d: { frontText: 'Kolsås', lines: [{ id: 'RUT:Line:3', code: '3', mode: 'metro' }] } } })).not.toMatch(/lm-par|lm-logo|<img/);
  });
  it('ingen ny tekst «Din neste avgang» som overskrift (kortet er skiltet selv) og ingen «Ankomst»-rad', () => {
    expect(tekst(kort({ fase: '' }))).not.toMatch(/Ankomst|Stram margin/);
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
      const fokus = fokusHandlingHtml({ a, gang: g, margin, nå: NÅ, fase: '' });
      expect(tallFraFokus(fokus)).toBe(tallFraKort(kort));
      expect(tallFraFokus(fokus)).not.toBe('');
    });
  }
});

describe('endret avgangssted', () => {
  it('«Gå til» er det nye stedet og tidene gjelder det (ikke det gamle), uten oppdiktet spor', () => {
    const a = anb({ rekk: { stopp: { navn: 'Bøler' }, ms: NÅ + 12 * 60000, gangMin: 4, målt: true, fra: 'Mortensrud' } });
    const t = tekst(fokusHandlingHtml({ a, gang: GANG, margin: mT(), nå: NÅ }));
    expect(t).toContain('Bøler');
    expect(t).toContain(clk(NÅ + 12 * 60000));
    expect(t).not.toContain('plattform 1');
    expect(t).toContain('Bøler');
  });
});

describe('sikkerhet mot injeksjon', () => {
  it('navn escapes', () => {
    const h = fokusHandlingHtml({ a: anb({ herNavn: '<img src=x>', call: { quay: { publicCode: '1' }, _fra: { name: '<b>X</b>' } }, d: { frontText: '<script>1</script>', lines: [{ code: '3', mode: 'bus' }] } }), gang: GANG, margin: mT(), nå: NÅ });
    expect(h).not.toMatch(/<script>|<img src=x>|<b>X<\/b>/);
  });
});
