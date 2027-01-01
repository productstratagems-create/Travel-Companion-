// v1.218.819 — «Menyen under Lagre åpner seg, men lukker seg umiddelbart» (skjermbilde 15:09). Skjermen tegnes på nytt hvert sekund og `#s-ctas` bygges på nytt, så en ny <details> var lukket. Som reiseplan-folden (`foldÅpen`) husker Lagre nå at den er åpnet.
// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
const sel = await import('../src/views/selected.js');

const veksle = (d, åpen) => { d.open = åpen; d.dispatchEvent(new Event('toggle')); };
describe('Lagre-folden husker at den er åpnet', () => {
  it('REPRODUKSJON: åpnes den, huskes det (en ny, lukket <details> ved neste tegning skal settes åpen)', () => {
    document.body.innerHTML = '<details class="cta-lagre"><summary>Lagre</summary></details>';
    const d = document.querySelector('.cta-lagre');
    expect(sel.lagreÅpen()).toBe(false);
    veksle(d, true);
    expect(sel.lagreÅpen()).toBe(true);
    veksle(d, false);
    expect(sel.lagreÅpen()).toBe(false);
  });
  it('reiseplan-folden og Lagre-folden er to ulike tilstander', () => {
    document.body.innerHTML = '<details class="itin-fold"></details><details class="cta-lagre"></details>';
    veksle(document.querySelector('.cta-lagre'), true);
    expect(sel.lagreÅpen()).toBe(true); expect(sel.foldÅpen()).toBe(false);
    veksle(document.querySelector('.itin-fold'), true);
    expect(sel.foldÅpen()).toBe(true);
    veksle(document.querySelector('.itin-fold'), false); veksle(document.querySelector('.cta-lagre'), false);
  });
  it('kilde: folden bygges med husket tilstand og nullstilles sammen med reiseplanen', () => {
    const s = readFileSync('src/views/selected.js', 'utf8');
    expect(s).toContain('lagreDel.open = _lagreÅpen;');
    expect(s).toMatch(/_foldÅpen = false;\s*\n\s*_lagreÅpen = false;/);
  });
});

describe('«hvis byttet ryker»-foldene husker det samme', () => {
  it('åpnes den, huskes det per bytte; lukkes den, glemmes det', () => {
    document.body.innerHTML = '<details class="rl-reserve-fold" data-rl-res="1"></details><details class="rl-reserve-fold" data-rl-res="2"></details>';
    const [a, b] = document.querySelectorAll('.rl-reserve-fold');
    veksle(a, true);
    expect(sel.reserveÅpen(1)).toBe(true); expect(sel.reserveÅpen(2)).toBe(false);
    veksle(b, true); veksle(a, false);
    expect(sel.reserveÅpen(1)).toBe(false); expect(sel.reserveÅpen(2)).toBe(true);
    veksle(b, false);
  });
  it('reiselop setter open fra kalleren, og nøkkelen er byttets indeks', async () => {
    const { reiselop } = await import('../src/ui/reiselop.js');
    const T0 = Date.UTC(2026, 10, 3, 21, 49), iso = m => new Date(T0 + m * 60000).toISOString();
    const kall = (n, m) => ({ quay: { stopPlace: { id: 'X' + n, name: n } }, aimedDepartureTime: iso(m), expectedDepartureTime: iso(m), aimedArrivalTime: iso(m), expectedArrivalTime: iso(m) });
    const ben = (fra, til, m0, m1, kode, mode) => ({ mode, fromPlace: { name: fra }, toPlace: { name: til }, serviceJourney: { id: kode, line: { publicCode: kode, presentation: { colour: 'e60000' } }, estimatedCalls: [kall(fra, m0), kall(til, m1)] },
      fromEstimatedCall: { expectedDepartureTime: iso(m0), aimedDepartureTime: iso(m0), quay: { publicCode: 'A' }, destinationDisplay: { frontText: til } }, toEstimatedCall: { expectedArrivalTime: iso(m1), aimedArrivalTime: iso(m1), quay: { publicCode: 'B' } } });
    const legs = [ben('A', 'B', 0, 5, '73', 'bus'), { mode: 'foot', fromPlace: { name: 'B' }, toPlace: { name: 'B' }, expectedStartTime: iso(5), expectedEndTime: iso(6) }, ben('B', 'C', 20, 30, 'L2', 'rail')];
    const lag = o => reiselop(legs, { fra: 'A', til: 'C', ekstraMin: 0, neste: () => ({ dep: T0 + 40 * 60000, ankCa: T0 + 55 * 60000 }), ...o });
    expect(lag({})).not.toMatch(/rl-reserve-fold" data-rl-res="1" open/);
    expect(lag({ reserveÅpen: k => k === 1 })).toMatch(/rl-reserve-fold" data-rl-res="1" open/);
    expect(lag({ reserveÅpen: k => k === 0 })).not.toMatch(/data-rl-res="1" open/);
  });
  it('kilde: selected.js sender reserveÅpen til reiselop og nullstiller', () => {
    const s = readFileSync('src/views/selected.js', 'utf8');
    expect(s).toMatch(/neste: _neste,\s*\n\s*reserveÅpen,/);
    expect(s).toContain('_reserveÅpen.clear();');
  });
});
