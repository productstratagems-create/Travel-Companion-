// Enturs ikoner i Hjem: ÉN definisjon (ui/modusIkon.js) bygd på linjemerke.js (IKON/modusGlyf/LINJE_FARGE). Ukjent modus gir aldri en feil glyf.
import { describe, it, expect } from 'vitest';
import { modusBrikke, modusKjede, kollektivKlynge } from '../../src/ui/modusIkon.js';
import { IKON, LINJE_FARGE } from '../../src/ui/linjemerke.js';

const html = s => { const d = document.createElement('div'); d.innerHTML = s; return d; };
describe('modusBrikke', () => {
  it('Enturs glyf for modusen på Linjes farge for modusen, med lesbar etikett', () => {
    for (const m of ['bus', 'metro', 'tram', 'rail', 'water']) {
      const b = html(modusBrikke(m)).firstChild; expect(b.classList.contains('mi-brikke')).toBe(true); expect(b.getAttribute('style')).toContain(LINJE_FARGE[m]);
      expect(b.querySelector('svg path').getAttribute('d')).toBe(IKON[m].d[0]); expect(b.getAttribute('aria-label')).toMatch(/buss|T-bane|trikk|tog|båt/);
    }
  });
  it('ukjent modus: tom streng (aldri en gjettet glyf)', () => { expect(modusBrikke('hyperloop')).toBe(''); expect(modusBrikke(null)).toBe(''); });
});
describe('modusKjede (kombinasjon)', () => {
  it('brikker i reisens rekkefølge med pil mellom; unike; ukjente utelates', () => {
    const d = html(modusKjede(['metro', 'bus', 'metro', 'tull'])); expect([...d.querySelectorAll('.mi-brikke')].map(x => x.dataset.modus)).toEqual(['metro', 'bus']); expect(d.querySelectorAll('.mi-pil').length).toBe(1);
  });
  it('maks 3 synlige og «+N» for resten', () => {
    const d = html(modusKjede(['metro', 'bus', 'tram', 'rail', 'water'])); expect(d.querySelectorAll('.mi-brikke').length).toBe(3); expect(d.querySelector('.mi-mer').textContent).toBe('+2');
  });
  it('ingen kjente modi: klynge (kollektiv), ikke tom og ikke en gjettet modus', () => { const d = html(modusKjede([])); expect(d.querySelector('.mi-klynge')).toBeTruthy(); expect(d.querySelector('.mi-brikke')).toBeNull(); });
});
describe('kollektivKlynge', () => {
  it('fire Entur-glyfer (buss, T-bane, trikk, tog) i dempet form', () => { const d = html(kollektivKlynge()); expect([...d.querySelectorAll('.mi-klynge svg')].length).toBe(4); expect(d.querySelector('.mi-klynge').getAttribute('aria-label')).toBe('kollektiv'); });
});
