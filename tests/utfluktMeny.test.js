// Utflukt i menylinjen (valg i innstillinger, standard på); ett bytte unna fortsatt tilgjengelig under innstillinger; nøklene følger profilen.
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import * as nav from '../src/ui/nav.js';
import { storage } from '../src/storage.js';
import { beforeEach as _svart } from 'vitest'; import { storage as _lager } from '../src/storage.js'; _svart(() => _lager.set('t.fasteStoppAvvist', '1'));   // onboardingen er besvart (Rute vises først da, v1.218.373)

beforeEach(() => { storage.remove('t.utfluktIMeny'); storage.remove('t.menyValg'); storage.set('t.autoTavleIMeny', 'på'); document.body.innerHTML = ''; });
describe('Utflukt i menylinjen', () => {
  it('Utflukt står i menylinjen (🥾) etter Auto-tavle; standard er på', () => {
    const v = nav.NAV_ITEMS.map(i => i.view); expect(v.indexOf('v-pakker')).toBe(v.indexOf('v-autotavle') + 1); expect(nav.NAV_ITEMS.find(i => i.view === 'v-pakker')).toMatchObject({ icon: '🥾', label: 'utflukt' });   // Reise (eksperiment) står sist, etter Utflukt
    expect(nav.UTFLUKT_STANDARD).toBe(true); expect(nav.utfluktIMeny()).toBe(true); expect(nav.navSynlig('v-pakker')).toBe(true);
  });
  it('valget huskes uttrykkelig og styrer synligheten; auto-tavle-valget påvirker det ikke', () => {
    nav.settUtfluktIMeny(false); expect(JSON.parse(storage.get('t.menyValg'))).not.toContain('v-pakker'); expect(nav.utfluktIMeny()).toBe(false);   // v1.218.370: valget bor i listen t.menyValg expect(nav.navSynlig('v-pakker')).toBe(false);
    nav.settAutoTavleIMeny(false); nav.settUtfluktIMeny(true); expect(JSON.parse(storage.get('t.menyValg'))).toContain('v-pakker'); expect(nav.navSynlig('v-pakker')).toBe(true); nav.settAutoTavleIMeny(true);
  });
  it('innstillinger har avkrysning «Utflukt» som endrer valget og tegner menyen på nytt; ett bytte unna og utflukt står i listen under innstillinger', () => {
    const el = document.createElement('div'); document.body.append(el); nav.tegnSkjermerIInnstillinger(el);
    const boks = el.querySelector('#pref-utflukt-meny'); expect(boks).toBeTruthy(); expect(boks.checked).toBe(true); expect(boks.closest('label').textContent).toContain('Utflukt');
    boks.checked = false; boks.dispatchEvent(new Event('change')); expect(nav.utfluktIMeny()).toBe(false);
    const knapper = [...el.querySelectorAll('button[data-view]')].map(b => b.dataset.view); expect(knapper).toContain('v-bytte'); expect(knapper).toContain('v-pakker');
  });
  it('nøklene følger profilen (ALL_KEYS)', () => {
    const src = fs.readFileSync('src/storage.js', 'utf8'), blokk = src.slice(src.indexOf('const ALL_KEYS'), src.indexOf('];', src.indexOf('const ALL_KEYS')));
    for (const k of ['t.utfluktIMeny', 't.menyValg', 'utflukt_lagret', 't.utfluktKartstil']) expect(blokk).toContain(`'${k}'`);
  });
});
