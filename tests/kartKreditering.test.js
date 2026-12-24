/** Kartkreditering som ⓘ (v1.218.674). */
// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import L from 'leaflet';
import { kompaktKreditering, KREDIT_ÅPEN_MS } from '../src/ui/map.js';

const lag = () => { const el = document.createElement('div'); document.body.appendChild(el); el.style.cssText = 'width:300px;height:300px'; const map = L.map(el, { attributionControl: true }); map.attributionControl.setPrefix(''); map.attributionControl.addAttribution('© <a href="https://openstreetmap.org/copyright">OSM</a>'); map.attributionControl.addAttribution('© <a href="https://stadiamaps.com">Stadia Maps</a>'); return map; };
afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });
describe('kompaktKreditering', () => {
  it('lukket som standard; trykk åpner (lenkene i DOM), nytt trykk lukker', () => {
    const c = kompaktKreditering(lag());
    expect(c.classList.contains('attr-kompakt')).toBe(true); expect(c.classList.contains('attr-åpen')).toBe(false); expect(c.getAttribute('aria-expanded')).toBe('false');
    c.click(); expect(c.classList.contains('attr-åpen')).toBe(true); expect(c.getAttribute('aria-expanded')).toBe('true');
    expect(c.querySelectorAll('a').length).toBe(2); expect(c.textContent).toContain('Stadia Maps');
    c.click(); expect(c.classList.contains('attr-åpen')).toBe(false);
  });
  it('trykk på en lenke når den er åpen lukker ikke før navigering', () => {
    const c = kompaktKreditering(lag()); c.click();
    c.querySelector('a').addEventListener('click', e => e.preventDefault()); c.querySelector('a').click();
    expect(c.classList.contains('attr-åpen')).toBe(true);
  });
  it('lukker seg selv etter KREDIT_ÅPEN_MS, og lag som kommer til senere er med', () => {
    vi.useFakeTimers(); const m = lag(); const c = kompaktKreditering(m); c.click();
    m.attributionControl.addAttribution('turruter © Kartverket'); expect(c.textContent).toContain('Kartverket');
    vi.advanceTimersByTime(KREDIT_ÅPEN_MS - 1); expect(c.classList.contains('attr-åpen')).toBe(true);
    vi.advanceTimersByTime(2); expect(c.classList.contains('attr-åpen')).toBe(false);
  });
  it('idempotent, og tåler kart uten kontroll', () => {
    const m = lag(); const a = kompaktKreditering(m); expect(kompaktKreditering(m)).toBe(a); a.click(); expect(a.classList.contains('attr-åpen')).toBe(true);   // dobbel binding ville åpnet og lukket i samme trykk
    expect(kompaktKreditering(null)).toBe(null);
  });
  it('kilde: alle kart får den (createMap), CSS skjuler innholdet lukket', () => {
    expect(readFileSync('src/ui/map.js', 'utf8')).toContain("map.attributionControl.setPrefix('');\n  kompaktKreditering(map);");
    const css = readFileSync('src/style/base.css', 'utf8');
    expect(css).toContain('.leaflet-control-attribution.attr-kompakt:not(.attr-åpen)>*{display:none!important}'); expect(css).toContain('content:"ⓘ"');
  });
});
