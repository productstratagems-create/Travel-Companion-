// v1.218.827 — følg meg, vekkelås og at navigasjonen slutter når du forlater avgangen.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { holdVåken } from '../src/ui/vekkelås.js';

const tikk = () => new Promise(r => setTimeout(r, 0));
describe('holdVåken', () => {
  it('ber om skjermlås og slipper den', async () => {
    const release = vi.fn(), request = vi.fn(() => Promise.resolve({ release }));
    const slipp = holdVåken({ wakeLock: { request } });
    await tikk(); await tikk();
    expect(request).toHaveBeenCalledWith('screen');
    slipp(); expect(release).toHaveBeenCalledTimes(1);
    slipp(); expect(release).toHaveBeenCalledTimes(1);   // ingen dobbel slipp
  });
  it('sluppet før låsen kom: den slippes straks den kommer', async () => {
    const release = vi.fn(); let gi;
    const slipp = holdVåken({ wakeLock: { request: () => new Promise(r => { gi = () => r({ release }); }) } });
    await tikk(); slipp(); gi(); await tikk(); await tikk();
    expect(release).toHaveBeenCalledTimes(1);
  });
  it('uten støtte eller avslått: ingenting kastes', async () => {
    expect(() => holdVåken({})()).not.toThrow(); expect(() => holdVåken(null)()).not.toThrow();
    const slipp = holdVåken({ wakeLock: { request: () => Promise.reject(new Error('nei')) } });
    await tikk(); await tikk(); expect(() => slipp()).not.toThrow();
  });
});
describe('kilde: selected.js', () => {
  const s = readFileSync('src/views/selected.js', 'utf8');
  it('følg meg: panInside (ro), zoom bare ved fartstrinn, dra eier kartet, knapp for å følge igjen', () => {
    expect(s).toContain('if (h.iFart) _gangIBildet(_gangVist(h), !_gangGlid);');   // v1.218.848: glir mellom målingene
    expect(s).toContain('_selMap.panInside(L.latLng(pos.lat, pos.lon), { paddingTopLeft: [pad, pad + _gangStripeBunn()], paddingBottomRight: [pad, pad + _gangBunn()], animate });');
    expect(s).toContain('if (endret && _selMap.getZoom() !== f.zoom && h.iFart && !_drei.på) _selMap.setZoom(f.zoom);');
    expect(s).toContain("_selMap.on('dragstart', _gangSlippFølg);");
    expect(s).toContain("leggTilVerktøy(_selMap, 'følg'");
    expect(s).toMatch(/_gangFølgTrinn\(now\); return; \}/);
  });
  it('vekkelåsen tas ved start og slippes ved slutt, også når du forlater avgangen', () => {
    expect(s).toContain('_gangSluppLås = holdVåken();');
    expect(s).toContain('if (_gangSluppLås) { _gangSluppLås(); _gangSluppLås = null; }');
    expect(s).toMatch(/export function stopSelRefresh\(\) \{\n  _lukkUnderKort\(\);[^\n]*\n  _gangAvslutt\(\);/);
    expect(s).toMatch(/export function destroySelMap\(\) \{[^]*?_gangAvslutt\(\);/);
  });
});
