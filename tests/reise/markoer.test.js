// Etikett-HTML for stoppmarkører (ren): linje · minutter, «nå», +N, escaping.
import { describe, it, expect, vi } from 'vitest';
vi.mock('leaflet', () => ({ default: { divIcon: o => o } }));
import { stoppEtikettHtml, makeStoppEtikettIcon } from '../../src/ui/mapIcons.js';
describe('stoppEtikettHtml', () => {
  it('første avgang som «linje · N min», «nå» ved 0 eller mindre, +N for flere', () => {
    expect(stoppEtikettHtml({ avg: [{ linje: '300', min: 8 }] })).toContain('300 · 8 min</span>'); expect(stoppEtikettHtml({ avg: [{ linje: '300', min: 0 }] })).toContain('300 · nå'); expect(stoppEtikettHtml({ avg: [{ linje: '300', min: -1 }] })).toContain('300 · nå');
    expect(stoppEtikettHtml({ avg: [{ linje: '300', min: 8 }, { linje: '67', min: 9 }, { linje: '77', min: 9 }] })).toContain('67 · 9 min +1');
  });
  it('uten avgang bare prikken; manglende minutter gir bare linjen; HTML escapes', () => {
    expect(stoppEtikettHtml({ avg: [] })).not.toContain('rs-mark-tekst'); expect(stoppEtikettHtml(null)).toContain('rs-mark-prikk'); expect(stoppEtikettHtml({ avg: [{ linje: '300', min: null }] })).toContain('>300</span>');
    expect(stoppEtikettHtml({ avg: [{ linje: '<b>"x"', min: 1 }] })).not.toContain('<b>'); expect(makeStoppEtikettIcon({ avg: [] }).className).toBe('rs-mark-ikon');
  });
});

import { avgTekst } from '../../src/ui/mapIcons.js';
describe('rekker / gå om / anbefalt på markøren', () => {
  it('avgTekst: «gå om N min» når du rekker, «gå nå» ved 0, ellers minutter', () => {
    expect(avgTekst({ linje: '3', min: 5, rekker: 'rekker', gåOm: 2 })).toBe('3 · gå om 2 min'); expect(avgTekst({ linje: '3', min: 5, rekker: 'rekker', gåOm: 0 })).toBe('3 · gå nå');
    expect(avgTekst({ linje: '73', min: 2, rekker: 'rekker-ikke', gåOm: -8 })).toBe('73 · 2 min'); expect(avgTekst({ linje: '73', min: 2, rekker: 'vet-ikke', gåOm: null })).toBe('73 · 2 min');
  });
  it('rekker ikke dempes (klasse), anbefalt fremheves, og målet merkes', () => {
    const h = stoppEtikettHtml({ anbefalt: true, avg: [{ linje: '3', min: 5, rekker: 'rekker', gåOm: 0, anbefalt: true, radId: 'a' }, { linje: '73', min: 2, rekker: 'rekker-ikke', radId: 'b' }] });
    expect(h).toContain('rs-mark--anbefalt'); expect(h).toMatch(/rs-mark-anbefalt[^>]*data-rad="a">3 · gå nå/); expect(h).toMatch(/rs-mark-ikke[^>]*data-rad="b">73 · 2 min/);
    expect(stoppEtikettHtml({ mål: true, avg: [] })).toContain('rs-mark--mål');
  });
});

describe('tilbudet rundt deg på markøren', () => {
  it('nærmeste stopp for et transportmiddel får modusglyf og gangtid i stedet for prikken; knutepunkt = flere glyfer', () => {
    const h = stoppEtikettHtml({ tilbud: [{ modus: 'metro', gangMin: 4 }, { modus: 'bus', gangMin: 4 }], avg: [{ linje: '3', min: 5 }] });
    expect(h).toContain('rs-mark--tilbud'); expect(h).not.toContain('rs-mark-prikk'); expect(h.match(/rs-mark-glyf"/g)).toHaveLength(2); expect(h).toContain('data-modus="metro"'); expect(h).toContain('<svg'); expect(h).toContain("gåtid: 4 min");
  });
  it('ved stoppet og ukjent gangtid; uten tilbud som før (prikk)', () => {
    expect(stoppEtikettHtml({ tilbud: [{ modus: 'bus', gangMin: 0 }], avg: [] })).toContain('ved stoppet'); expect(stoppEtikettHtml({ tilbud: [{ modus: 'bus', gangMin: null }], avg: [] })).not.toContain('rs-mark-gang');
    expect(stoppEtikettHtml({ avg: [] })).toContain('rs-mark-prikk');
  });
});

describe('gåtid på egen linje (v1.218.384)', () => {
  it('«gåtid: N min» først, avgangene på linja under', () => {
    const h = stoppEtikettHtml({ tilbud: [{ modus: 'bus', gangMin: 8 }], avg: [{ linje: '73', min: 2 }] });
    expect(h.indexOf('gåtid: 8 min')).toBeGreaterThan(-1); expect(h.indexOf('rs-mark-avgr')).toBeGreaterThan(h.indexOf('gåtid')); expect(h).not.toMatch(/gå 8 min/);
  });
});
