import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { kaiKoderFraSvar, kaiKode, hentKaiKoder, _nullstillKaiKoder } from '../src/api/kaiKode.js';
import { tavleRadHtml } from '../src/ui/tavleRad.js';
const UTSIKTEN = { quays: { quayRefOrQuay: [{ id: 'NSR:Quay:12177', privateCode: { value: '2' } }, { id: 'NSR:Quay:12176', privateCode: { value: '1' } }] } };
describe('plattform fra registeret', () => {
  beforeEach(() => { _nullstillKaiKoder(); });
  it('privateCode blir kode; publicCode går foran; tomme hoppes over', () => {
    const m = kaiKoderFraSvar({ quays: { quayRefOrQuay: [...UTSIKTEN.quays.quayRefOrQuay, { id: 'Q3', publicCode: 'B', privateCode: { value: '9' } }, { id: 'Q4' }] } });
    expect([...m]).toEqual([['NSR:Quay:12177', '2'], ['NSR:Quay:12176', '1'], ['Q3', 'B']]);
  });
  it('enkelt quay (ikke liste) leses også', () => {
    expect(kaiKoderFraSvar({ quays: { quayRefOrQuay: { Quay: { id: 'Q', privateCode: { value: '3' } } } } }).get('Q')).toBe('3');
  });
  it('rad uten publicCode får plattform fra registeret etter henting', async () => {
    globalThis.fetch = async () => ({ ok: true, json: async () => UTSIKTEN });
    const x = { d: { lines: [{ code: '74', mode: 'bus' }] }, ms: Date.now() + 120000, call: { quay: { id: 'NSR:Quay:12176', publicCode: '', stopPlace: { id: 'NSR:StopPlace:6591' } } }, rekker: true, gåOm: 2 };
    expect(tavleRadHtml(x, Date.now(), 0)).not.toContain('at-spor"><small');
    await hentKaiKoder('NSR:StopPlace:6591');
    expect(kaiKode('NSR:Quay:12176')).toBe('1');
    expect(tavleRadHtml(x, Date.now(), 0)).toContain('<small>plattform</small>1');
  });
  it('feil gir ingen kode og ingen unntak (ukjent ≠ ingen)', async () => {
    globalThis.fetch = async () => ({ ok: false, status: 500 });
    await hentKaiKoder('NSR:StopPlace:1');
    expect(kaiKode('NSR:Quay:1')).toBeNull();
  });
  it('auto.js slår opp quays uten publicCode og tegner på nytt', () => {
    expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/hentKaiKoder\(id, \(\) => _renderBody && _renderBody\(\)\)/);
  });
});
