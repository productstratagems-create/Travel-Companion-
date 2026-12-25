/** Skisse A (v1.218.692): navnet alene; «6 ▾» og ✦ er chips på faktalinja. */
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { stopHeadHtml } from '../src/views/auto.js';
const stopp = { id: 'a', name: 'Hommelvik stasjon', lat: 63.4, lon: 10.8, distM: 600 };
const dom = h => { const d = document.createElement('div'); d.innerHTML = h; return d; };
describe('stopHeadHtml', () => {
  it('navneknappen har bare navnet; chipsene ligger i .auto-stop-under, i .auto-chips', () => {
    const d = dom(stopHeadHtml(stopp, 6, false, { opp: true }));
    const nav = d.querySelector('#auto-stop-toggle'); expect(nav.textContent.trim()).toBe('Hommelvik stasjon'); expect(nav.querySelector('.auto-stop-more,.auto-opp')).toBe(null);
    const ch = d.querySelector('.auto-stop-under > .auto-chips'); expect(ch).not.toBe(null);
    expect(ch.querySelector('.auto-stop-more').textContent.trim()).toBe('6 ▾'); expect(ch.querySelector('.auto-opp')).not.toBe(null); expect(d.querySelector('.auto-stop-rad')).toBe(null);
  });
  it('«6 ▾»-chipen bærer toggle-data og aria; åpen gir ▴ uten tall', () => {
    const k = dom(stopHeadHtml(stopp, 6, false, {})).querySelector('.auto-stop-more'); expect(k.dataset.stopToggle).toBe('1'); expect(k.getAttribute('aria-expanded')).toBe('false'); expect(k.getAttribute('aria-controls')).toBe('auto-alts');
    const o = dom(stopHeadHtml(stopp, 6, true, {})).querySelector('.auto-stop-more'); expect(o.getAttribute('aria-expanded')).toBe('true'); expect(o.textContent.trim()).toBe('▴');
  });
  it('count 0: ingen «6 ▾»; uten koordinater eller uten opp: ingen ✦; ingen chips gir ingen chip-container', () => {
    expect(stopHeadHtml(stopp, 0, false, {})).not.toContain('auto-stop-more'); expect(stopHeadHtml({ ...stopp, lat: undefined }, 6, false, { opp: true })).not.toContain('auto-opp'); expect(stopHeadHtml(stopp, 6, false, {})).not.toContain('auto-opp');
    expect(stopHeadHtml(stopp, 0, false, {})).not.toContain('auto-chips');
  });
  it('aria-label på chipen sier antallet; under-raden er søsken til navnet også uten liste', () => {
    expect(dom(stopHeadHtml(stopp, 6, false, { opp: true })).querySelector('.auto-stop-more').getAttribute('aria-label')).toContain('6 holdeplasser');
    const d = dom(stopHeadHtml(stopp, 0, false, { opp: true })); expect(d.querySelector('.auto-stop .auto-stop-under')).toBe(null); expect(d.querySelector('.auto-stop-under')).not.toBe(null);
  });
  it('chip-raden finnes også uten fakta (kompakt/om bord)', () => { expect(stopHeadHtml(stopp, 6, false, { kompakt: true })).toContain('auto-chips'); });
});
describe('kilde', () => { it('begge toggles bindes til samme veksling', () => { const s = readFileSync('src/views/auto.js', 'utf8'); expect(s).toContain("el.querySelectorAll('[data-stop-toggle]').forEach(toggle => toggle.addEventListener('click'"); }); });
