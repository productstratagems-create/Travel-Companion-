// REISEKORT (v1.218.396): Auto-tavle med fullskjerms kart bak og et bunnkort som trekkes trinnløst.
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const store = {};
vi.mock('../src/storage.js', () => ({ storage: { get: k => (k in store ? store[k] : null), set: (k, v) => { store[k] = String(v); }, remove: k => { delete store[k]; } } }));
const { klemKortHøyde, høydeVedDrag, aktiverReisekort, reisekortAktivt, reisekortBunn, RK_MIN_PX, RK_HØYDE_KEY, RK_MAKS_ANDEL } = await import('../src/ui/reisekort.js');
const { NAV_ITEMS, MENY_SKJERMER, NAV_UNDER_INNSTILLINGER } = await import('../src/ui/nav.js');

describe('trinnløs høyde (rene regler)', () => {
  it('klemmes mellom laveste og høyeste, uten trinn', () => {
    expect(klemKortHøyde(10, 800)).toBe(RK_MIN_PX);
    expect(klemKortHøyde(5000, 800)).toBe(Math.round(800 * RK_MAKS_ANDEL));
    expect(klemKortHøyde(333, 800)).toBe(333);              // hvilken som helst høyde i mellom, ikke 3 trinn
    expect(klemKortHøyde(NaN, 800)).toBe(400);              // ingen lagret: halve vinduet
  });
  it('høyden følger fingeren 1:1: opp gjør høyere, ned lavere', () => {
    expect(høydeVedDrag(400, 500, 450, 800)).toBe(450);
    expect(høydeVedDrag(400, 500, 560, 800)).toBe(340);
    expect(høydeVedDrag(400, 500, 501, 800)).toBe(399);     // 1 px er 1 px
  });
});

const lagSide = () => {
  document.body.innerHTML = '<div id="app-nav"></div><div id="v-auto"><div id="auto-ombord"></div><div id="auto-topp"><div class="auto-tittel"></div><div id="auto-map-wrap"><div id="auto-map"></div></div><div id="auto-where"></div></div><div id="auto-her"></div><div id="auto-body"></div></div>';
};
const rekkefølge = () => [...document.getElementById('v-auto').querySelectorAll(':scope > *, #auto-topp > *')].map(e => e.id || e.className);

describe('Reisekort-formen', () => {
  beforeEach(() => { lagSide(); for (const k in store) delete store[k]; if (reisekortAktivt()) aktiverReisekort(false); });
  it('kartet ut av toppen, resten inn i kortet, med id og noder bevart', () => {
    const body = document.getElementById('auto-body'), kart = document.getElementById('auto-map-wrap');
    aktiverReisekort(true);
    expect(document.getElementById('rk-ark')).toBeTruthy();
    expect(document.getElementById('v-auto').classList.contains('reisekort')).toBe(true);
    expect(kart.parentNode.id).toBe('v-auto');                          // kartet er ikke i kortet
    expect(document.getElementById('rk-innhold').contains(body)).toBe(true);
    expect(document.getElementById('auto-body')).toBe(body);            // samme node: auto.js sine lyttere og id-er virker
  });
  it('slått av: hvert element tilbake der det var', () => {
    const før = rekkefølge();
    aktiverReisekort(true); aktiverReisekort(false);
    expect(rekkefølge()).toEqual(før);
    expect(document.getElementById('rk-ark')).toBeNull();
    expect(document.getElementById('v-auto').classList.contains('reisekort')).toBe(false);
    aktiverReisekort(false); aktiverReisekort(true); aktiverReisekort(true);   // gjentatte kall er trygge
    expect(document.querySelectorAll('#rk-ark').length).toBe(1);
  });
  it('dra i håndtaket: høyden følger fingeren hele veien, lagres ved slipp', () => {
    aktiverReisekort(true);
    const h = document.getElementById('rk-handle'), ark = document.getElementById('rk-ark');
    const start = reisekortBunn();
    const ev = (t, y) => h.dispatchEvent(new MouseEvent(t === 'down' ? 'pointerdown' : t === 'up' ? 'pointerup' : 'pointermove', { clientY: y, bubbles: true }));
    ev('down', 500);
    const sett = [];
    for (const y of [490, 470, 430, 421]) { ev('move', y); sett.push(reisekortBunn() - start); }
    expect(sett).toEqual([10, 30, 70, 79]);                              // trinnløst: hvert pikselsteg teller
    ev('up', 421);
    expect(store[RK_HØYDE_KEY]).toBe(String(reisekortBunn()));
    expect(ark.style.getPropertyValue('--rk-h')).toBe(reisekortBunn() + 'px');
  });
  it('tastatur: piltaster endrer høyden, Home/End hopper til ytterkantene', () => {
    aktiverReisekort(true);
    const h = document.getElementById('rk-handle'), v0 = reisekortBunn();
    h.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(reisekortBunn()).toBeGreaterThan(v0);
    h.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(reisekortBunn()).toBe(RK_MIN_PX);
  });
  it('huskes fra forrige gang', () => {
    store[RK_HØYDE_KEY] = '333'; aktiverReisekort(true);
    expect(reisekortBunn()).toBe(333);
  });
});

describe('Reisekort i menyen og i koden', () => {
  it('er en skjerm på lik linje med de andre: i menylinjen, i valgene og under innstillinger', () => {
    expect(NAV_ITEMS.some(i => i.view === 'v-reisekort' && i.label === 'reisekort')).toBe(true);
    expect(MENY_SKJERMER).toContain('v-reisekort');
    expect(NAV_UNDER_INNSTILLINGER.some(i => i.view === 'v-reisekort')).toBe(true);
  });
  it('en modus av Auto-tavle: navTo, tittel, kart som ikke kan skjules, innramming over kortet', () => {
    const n = readFileSync('src/ui/nav.js', 'utf8'), a = readFileSync('src/views/auto.js', 'utf8');
    expect(n).toMatch(/id === 'v-reisekort'\) \{\s*const bytte = id === 'v-bytte', kort = id === 'v-reisekort';/);
    expect(n).toMatch(/window\._settReisekort\(kort\)/);
    expect(n).toMatch(/window\._erReisekort && window\._erReisekort\(\) && iMeny\('v-reisekort'\)\) return 'v-reisekort'/);
    expect(a).toMatch(/_reisekort && autoTavle \? 'reisekort'/);
    expect(a).toMatch(/const kartSkjult = \(\) => _kartSkjultRå\(\) && !_reisekort;/);
    expect(a).toMatch(/L\.point\(2 \* FIT_PAD, 2 \* FIT_PAD \+ _rkB\)/);
    expect(a).toMatch(/panBy\(\[0, Math\.round\(_rkB \/ 2\)\]/);
  });
});
