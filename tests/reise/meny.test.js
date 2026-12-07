// Reise (v-reise) som valgfritt menypunkt: standard AV, bryter i innstillinger, persistens, andre menypunkt urørt, nøkkel følger profilen.
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import * as nav from '../../src/ui/nav.js';
import { storage } from '../../src/storage.js';
import { state } from '../../src/state.js';
import { beforeEach as _svart } from 'vitest'; import { storage as _lager } from '../../src/storage.js'; _svart(() => _lager.set('t.fasteStoppAvvist', '1'));   // onboardingen er besvart (Rute vises først da, v1.218.373)

beforeEach(() => { storage.remove('t.reiseIMeny'); storage.remove('t.menyValg'); document.body.innerHTML = ''; });
describe('Reise i menylinjen', () => {
  it('standard er AV: menypunktet finnes i NAV_ITEMS (sist) men er skjult, og ingen andre standardvalg er endret', () => {
    expect(nav.REISE_STANDARD).toBe(false); expect(nav.reiseIMeny()).toBe(false); expect(nav.NAV_ITEMS.find(i => i.view === 'v-reise')).toMatchObject({ view: 'v-reise', label: 'reise' }); expect(nav.navSynlig('v-reise')).toBe(false);
    expect(nav.AUTOREISE_STANDARD).toBe(false); expect(nav.AUTOTAVLE_STANDARD).toBe(true); expect(nav.UTFLUKT_STANDARD).toBe(true);
    for (const v of ['v-board', 'v-auto', 'v-autotavle', 'v-pakker']) expect(nav.NAV_ITEMS.some(i => i.view === v)).toBe(true);
  });
  it('på/av lagres uttrykkelig og styrer synligheten; de andre menypunktene påvirkes ikke', () => {
    const før = ['v-board', 'v-auto', 'v-track', 'v-autotavle', 'v-pakker'].map(v => nav.navSynlig(v));
    nav.settReiseIMeny(true); expect(JSON.parse(storage.get('t.menyValg'))).toContain('v-reise'); expect(nav.reiseIMeny()).toBe(true); expect(nav.navSynlig('v-reise')).toBe(true);
    expect(['v-board', 'v-auto', 'v-track', 'v-autotavle', 'v-pakker'].map(v => nav.navSynlig(v))).toEqual(før);
    nav.settReiseIMeny(false); expect(JSON.parse(storage.get('t.menyValg'))).not.toContain('v-reise'); expect(nav.navSynlig('v-reise')).toBe(false);
  });
  it('valget overlever omstart (les fra lagring i en ny modulinstans)', async () => {
    nav.settReiseIMeny(true); const { vi } = await import('vitest'); vi.resetModules(); const ny = await import('../../src/ui/nav.js'); expect(ny.reiseIMeny()).toBe(true);
  });
  it('innstillinger har bryteren «Reise – ny samlet reisevisning» (av som standard) som endrer valget; Reise er alltid nåbar under innstillinger', () => {
    const el = document.createElement('div'); document.body.append(el); nav.tegnSkjermerIInnstillinger(el);
    const boks = el.querySelector('#pref-reise-meny'); expect(boks).toBeTruthy(); expect(boks.checked).toBe(false); expect(boks.closest('label').textContent).toMatch(/Reise.*ny samlet reisevisning/);
    boks.checked = true; boks.dispatchEvent(new Event('change')); expect(nav.reiseIMeny()).toBe(true);
    expect([...el.querySelectorAll('button[data-view]')].map(b => b.dataset.view)).toContain('v-reise');
  });
  it('v-reise er nåbar (ingen krav som v-track/v-selected), står i index.html og show()-listen, og nøkkelen følger profilen', () => {
    expect(fs.readFileSync('index.html', 'utf8')).toMatch(/<div id="v-reise"/); expect(fs.readFileSync('src/ui/nav.js', 'utf8')).toMatch(/'v-pakker', 'v-reise', 'v-auto'\]\.forEach/);
    const s = fs.readFileSync('src/storage.js', 'utf8'), blokk = s.slice(s.indexOf('const ALL_KEYS'), s.indexOf('];', s.indexOf('const ALL_KEYS'))); expect(blokk).toContain("'t.reiseIMeny'");
  });
  it('seks synlige menypunkt gir menylinjen en «tett»-klasse (smalere avstand); fem eller færre gjør ikke', () => {
    document.body.innerHTML = '<nav id="app-nav"></nav>'; nav.settAutoReiseIMeny(true); nav.settAutoTavleIMeny(true); nav.settUtfluktIMeny(true); nav.settReiseIMeny(true);
    const synlig = () => [...document.getElementById('app-nav').querySelectorAll('.app-nav-btn')].filter(b => !b.hidden).length, n = () => document.getElementById('app-nav');
    state.jny = { legs: [] };   // en reise i gang: «underveis» står også i menyen
    nav.oppdaterNav(); expect(synlig()).toBe(6); expect(n().classList.contains('app-nav--tett')).toBe(true);   // board, auto-reise, underveis, auto-tavle, utflukt, reise
    nav.settReiseIMeny(false); nav.oppdaterNav(); expect(synlig()).toBe(5); expect(n().classList.contains('app-nav--tett')).toBe(false); state.jny = null; nav.oppdaterNav(); expect(n().classList.contains('app-nav--tett')).toBe(false);
    nav.settAutoReiseIMeny(false); nav.settAutoTavleIMeny(true); nav.settUtfluktIMeny(true);
  });
});
