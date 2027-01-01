/** v1.218.817 — Fokus-pillen dekket REIS-raden på Avgangsdetaljer (skjermbilde 13:02). Den står nå i toppraden, som på Reisekort. */
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
const store = {};
vi.mock('../src/storage.js', () => ({ storage: { get: k => (k in store ? store[k] : null), set: (k, v) => { store[k] = String(v); }, remove: k => { delete store[k]; } } }));
const { initFokus, plasserFokus, fokusVisning } = await import('../src/fokus.js');
const css = readFileSync('src/style/fokus.css', 'utf8');
const regel = sel => { const i = css.indexOf(sel); return i < 0 ? '' : css.slice(i, css.indexOf('}', i) + 1); };
const side = () => {
  document.documentElement.removeAttribute('data-fokus-har');
  document.body.innerHTML = '<div id="v-selected"><div class="screen-header"><button class="nav-back">←</button><span class="screen-label">avgangsdetaljer</span><button class="hdr-more-btn">⋮</button></div></div><div id="v-auto"></div>';
  initFokus(document);
};
beforeEach(() => { for (const k of Object.keys(store)) delete store[k]; side(); });

describe('Fokus-knappen på Avgangsdetaljer', () => {
  it('REPRODUKSJON: står i toppraden (ikke flytende på siden), i kortform', () => {
    fokusVisning('v-selected'); plasserFokus(document);
    const s = document.getElementById('fokus-stripe');
    expect(s.parentNode.classList.contains('screen-header')).toBe(true);
    expect(s.classList.contains('fokus-stripe-ark')).toBe(true);
  });
  it('legger seg foran ⋮, etter tittelen', () => {
    fokusVisning('v-selected');
    const h = document.querySelector('#v-selected .screen-header'), s = document.getElementById('fokus-stripe');
    expect(s.nextElementSibling.classList.contains('hdr-more-btn')).toBe(true);
    expect(h.children[1].classList.contains('screen-label')).toBe(true);
  });
  it('forlater du skjermen, går den tilbake til siden (flytende som før)', () => {
    fokusVisning('v-selected');
    fokusVisning('v-track');
    const s = document.getElementById('fokus-stripe');
    expect(s.parentNode).toBe(document.body); expect(s.classList.contains('fokus-stripe-ark')).toBe(false);
  });
  it('gjentatte kall flytter ikke knappen (stabil)', () => {
    fokusVisning('v-selected'); const s = document.getElementById('fokus-stripe');
    for (let i = 0; i < 4; i++) plasserFokus(document);
    expect(document.querySelectorAll('#fokus-stripe').length).toBe(1);
    expect(s.parentNode.classList.contains('screen-header')).toBe(true);
  });
  it('CSS: i toppraden flyter den ikke og legger seg mot ⋮', () => {
    const r = regel('.screen-header > .fokus-stripe-ark') || regel('.fokus-stripe-ark');
    expect(css).toMatch(/\.screen-header\s*>\s*\.fokus-stripe\.fokus-stripe-ark\s*\{[^}]*float:\s*none[^}]*margin-left:\s*auto/);
    expect(r).not.toBe('');
  });
});
