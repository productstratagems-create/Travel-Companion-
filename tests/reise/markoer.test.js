// Etikett-HTML for stoppmarkører (ren): linje · minutter, «nå», +N, escaping.
import { describe, it, expect, vi } from 'vitest';
vi.mock('leaflet', () => ({ default: { divIcon: o => o } }));
import { stoppEtikettHtml, makeStoppEtikettIcon } from '../../src/ui/mapIcons.js';
describe('stoppEtikettHtml', () => {
  it('første avgang som «linje · N min», «nå» ved 0 eller mindre, +N for flere', () => {
    expect(stoppEtikettHtml({ avg: [{ linje: '300', min: 8 }] })).toContain('300 · 8 min</span>'); expect(stoppEtikettHtml({ avg: [{ linje: '300', min: 0 }] })).toContain('300 · nå'); expect(stoppEtikettHtml({ avg: [{ linje: '300', min: -1 }] })).toContain('300 · nå');
    expect(stoppEtikettHtml({ avg: [{ linje: '300', min: 8 }, { linje: '67', min: 9 }, { linje: '77', min: 9 }] })).toContain('300 · 8 min +2');
  });
  it('uten avgang bare prikken; manglende minutter gir bare linjen; HTML escapes', () => {
    expect(stoppEtikettHtml({ avg: [] })).not.toContain('rs-mark-tekst'); expect(stoppEtikettHtml(null)).toContain('rs-mark-prikk'); expect(stoppEtikettHtml({ avg: [{ linje: '300', min: null }] })).toContain('>300</span>');
    expect(stoppEtikettHtml({ avg: [{ linje: '<b>"x"', min: 1 }] })).not.toContain('<b>'); expect(makeStoppEtikettIcon({ avg: [] }).className).toBe('rs-mark-ikon');
  });
});
