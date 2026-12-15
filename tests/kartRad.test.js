// Reisekort iterasjon 11 (v1.218.553): trykk på en avgangsbrikke på kartet viser raden den gjelder i kortet.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { finnRadEl, visRadEl, RAD_TOL_MS } from '../src/ui/radKart.js';
import { tavleRadHtml } from '../src/ui/tavleRad.js';
import { stoppEtikettHtml } from '../src/ui/mapIcons.js';

beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); });
const nå = Date.UTC(2026, 11, 16, 7, 0);
const rad = (kode, ms) => ({ ms, gåOm: 3, rekker: true, innstilt: false, herNavn: 'Bøler', d: { frontText: 'Stortinget', lines: [{ code: kode, mode: 'metro', colour: '#EC700C' }] }, call: { _fra: { name: 'Bøler' }, realtime: true } });
const side = () => { const d = document.createElement('div'); d.innerHTML = [rad('3', nå + 4 * 60000), rad('73', nå + 6 * 60000), rad('3', nå + 14 * 60000)].map((x, i) => tavleRadHtml(x, nå, i, () => [])).join(''); return d; };

describe('raden bærer linje og avgangstid', () => {
  it('data-linje og data-ms (ms fra radens egen avgang, ikke endret sted)', () => {
    const b = side().querySelectorAll('.at-rad');
    expect(b[0].dataset.linje).toBe('3'); expect(b[0].dataset.ms).toBe(String(nå + 4 * 60000));
    const e = document.createElement('div'); e.innerHTML = tavleRadHtml({ ...rad('3', nå + 4 * 60000), rekk: { stopp: { navn: 'Neste' }, ms: nå + 9 * 60000, gangMin: 2 } }, nå, 0, () => []);
    expect(e.querySelector('.at-rad').dataset.ms).toBe(String(nå + 4 * 60000));
  });
});
describe('brikken bærer det samme', () => {
  it('data-linje og data-ms på brikken når avgangen har ms', () => {
    const h = stoppEtikettHtml({ navn: 'Bøler', tilbud: [{ modus: 'metro', gangMin: 2 }], avg: [{ linje: '3', min: 4, ms: nå + 4 * 60000, rekker: 'rekker', gåOm: 2 }] });
    expect(h).toContain('data-linje="3"'); expect(h).toContain('data-ms="' + (nå + 4 * 60000) + '"');
  });
});
describe('finnRadEl', () => {
  it('samme linje og avgang (innen toleransen) — ikke samme linje på annet tidspunkt', () => {
    const d = side();
    expect(finnRadEl(d, { linje: '3', ms: nå + 14 * 60000 + 10000 }).dataset.i).toBe('2');
    expect(finnRadEl(d, { linje: '3', ms: nå + 4 * 60000 }).dataset.i).toBe('0');
    expect(finnRadEl(d, { linje: '73', ms: nå + 6 * 60000 }).dataset.i).toBe('1');
  });
  it('ingen treff gir null (ikke gjetting)', () => {
    const d = side();
    expect(finnRadEl(d, { linje: '3', ms: nå + 9 * 60000 })).toBeNull();
    expect(finnRadEl(d, { linje: '99', ms: nå + 4 * 60000 })).toBeNull();
    expect(finnRadEl(d, { linje: '3', ms: NaN })).toBeNull();
    expect(finnRadEl(null, { linje: '3', ms: nå })).toBeNull();
    expect(RAD_TOL_MS).toBe(30000);
  });
});
describe('visRadEl', () => {
  beforeEach(() => vi.useFakeTimers()); afterEach(() => vi.useRealTimers());
  it('uthever og scroller, og fjerner uthevingen av seg selv', () => {
    const el = side().querySelector('.at-rad'); el.scrollIntoView = vi.fn();
    visRadEl(el);
    expect(el.classList.contains('rad-markert')).toBe(true); expect(el.scrollIntoView).toHaveBeenCalled();
    vi.advanceTimersByTime(1600); expect(el.classList.contains('rad-markert')).toBe(false);
  });
});
describe('auto.js binder brikketrykk til raden', () => {
  const k = readFileSync('src/views/auto.js', 'utf8');
  it('_rkEtikett og nabostoppet bruker brikketrykket, og nabostopp pinnes bare utenfor brikkene', () => {
    expect(k).toMatch(/const _brikkeTrykk = e =>/);
    expect(k).toMatch(/\.on\('click', e => \{ if \(!_brikkeTrykk\(e\)\) pinStop\(s\.id\); \}\)/);
    expect(k).toMatch(/_rkEtikett = \(x, s\) => \{ const mk = L\.marker\([^]*mk\.on\('click', _brikkeTrykk\)/);
  });
});
