// Menylinjen: alle skjermer er mulige valg, høyst fem; Underveis kommer av seg selv (v1.218.370).
import { describe, it, expect, beforeEach } from 'vitest';
import { storage } from '../src/storage.js';
import { state } from '../src/state.js';
import * as nav from '../src/ui/nav.js';

beforeEach(() => { for (const k of ['t.menyValg', 't.autoReiseIMeny', 't.autoTavleIMeny', 't.utfluktIMeny', 't.reiseIMeny']) storage.remove(k); state.jny = null; document.body.innerHTML = ''; });

describe('menyValg', () => {
  it('uten lagret valg: de gamle standardene (Rute, Auto-tavle, Utflukt) — ingen mister menyen sin', () => {
    expect(nav.menyValg()).toEqual(['v-board', 'v-autotavle', 'v-pakker']);
  });
  it('de gamle på/av-valgene leses som utgangspunkt til noe er valgt', () => {
    storage.set('t.autoReiseIMeny', 'på'); storage.set('t.reiseIMeny', 'på'); storage.set('t.utfluktIMeny', 'av');
    expect(nav.menyValg()).toEqual(['v-board', 'v-auto', 'v-autotavle', 'v-reise']);
  });
  it('alle skjermer kan velges — også Rute, lagret, utforsk og ett bytte unna', () => {
    for (const v of nav.MENY_SKJERMER) expect(nav.NAV_ITEMS.some(i => i.view === v), v).toBe(true);
    expect(nav.settMenySkjerm('v-saved', true)).toBe(true); expect(nav.navSynlig('v-saved')).toBe(true);
    expect(nav.settMenySkjerm('v-board', false)).toBe(true); expect(nav.navSynlig('v-board')).toBe(false);
  });
  it('høyst fem: den sjette avvises og ingenting endres', () => {
    expect(nav.menyValg().length).toBe(3);
    expect(nav.settMenySkjerm('v-saved', true)).toBe(true); expect(nav.settMenySkjerm('v-leisure', true)).toBe(true);
    expect(nav.menyValg().length).toBe(nav.MENY_MAKS);
    expect(nav.settMenySkjerm('v-bytte', true)).toBe(false); expect(nav.menyValg().length).toBe(5); expect(nav.navSynlig('v-bytte')).toBe(false);
  });
  it('minst én skjerm står igjen; ukjente skjermer avvises', () => {
    for (const v of ['v-board', 'v-autotavle']) nav.settMenySkjerm(v, false);
    expect(nav.menyValg()).toEqual(['v-pakker']); expect(nav.settMenySkjerm('v-pakker', false)).toBe(false); expect(nav.menyValg()).toEqual(['v-pakker']);
    expect(nav.settMenySkjerm('v-finnes-ikke', true)).toBe(false);
  });
  it('Underveis kommer av seg selv med reise, og teller ikke blant de fem', () => {
    for (const v of ['v-saved', 'v-leisure']) nav.settMenySkjerm(v, true);   // fem valgt
    expect(nav.navSynlig('v-track')).toBe(false);
    state.jny = { dest: 'X', legs: [] }; expect(nav.navSynlig('v-track')).toBe(true); expect(nav.menyValg().length).toBe(5);
    expect(nav.menyValg()).not.toContain('v-track');
  });
  it('en ny skjerm kommer sist, de andre beholder plassen; gamle setter-funksjoner skriver til samme liste', () => {
    nav.settMenySkjerm('v-leisure', true); nav.settReiseIMeny(false); nav.settAutoReiseIMeny(true);
    expect(nav.menyValg()).toEqual(['v-board', 'v-autotavle', 'v-pakker', 'v-leisure', 'v-auto']); expect(nav.autoReiseIMeny()).toBe(true);
  });
  it('brukeren styrer rekkefølgen: flytt ett steg, lagres, og kanten flytter ikke', () => {
    expect(nav.flyttMenySkjerm('v-autotavle', -1)).toBe(true); expect(nav.menyValg()).toEqual(['v-autotavle', 'v-board', 'v-pakker']);
    expect(nav.flyttMenySkjerm('v-autotavle', -1)).toBe(false); expect(nav.flyttMenySkjerm('v-pakker', 1)).toBe(false); expect(nav.flyttMenySkjerm('v-reise', 1)).toBe(false);
    expect(nav.flyttMenySkjerm('v-board', 1)).toBe(true); expect(nav.menyValg()).toEqual(['v-autotavle', 'v-pakker', 'v-board']);
    expect(JSON.parse(storage.get('t.menyValg'))).toEqual(['v-autotavle', 'v-pakker', 'v-board']);
  });
  it('menylinjens knapper står i brukerens rekkefølge; Underveis kommer sist, uvalgte skjult etter den', () => {
    nav.flyttMenySkjerm('v-pakker', -1); nav.flyttMenySkjerm('v-pakker', -1);   // utflukt først
    state.jny = { dest: 'X', legs: [] };
    document.body.innerHTML = '<nav id="app-nav"></nav>'; state.view = 'board'; nav.oppdaterNav();
    const synlige = [...document.querySelectorAll('#app-nav .app-nav-btn')].filter(b => !b.hidden).map(b => b.dataset.view);
    expect(synlige).toEqual(['v-pakker', 'v-board', 'v-autotavle', 'v-track']);
    expect(nav.menyRekkefølge().slice(0, 4)).toEqual(['v-pakker', 'v-board', 'v-autotavle', 'v-track']);
  });
  it('innstillinger: alle åtte som avkrysning, teller «Valgt N av 5», uvalgte sperres ved fem, den siste kan ikke fjernes', () => {
    const el = document.createElement('div'); document.body.append(el); nav.tegnSkjermerIInnstillinger(el);
    const bokser = () => [...el.querySelectorAll('input[data-view]')];
    expect(bokser().map(b => b.dataset.view)).toEqual([...nav.MENY_SKJERMER]);
    const flytt = () => [...el.querySelectorAll('button[data-flytt]')];
    expect(flytt().length).toBe(6);   // ◀ ▶ for hver av de tre valgte; første ◀ og siste ▶ er sperret
    expect(flytt()[0].disabled).toBe(true); expect(flytt().at(-1).disabled).toBe(true);
    el.querySelector('button[data-flytt="v-autotavle"][data-dir="-1"]').click(); expect(nav.menyValg()[0]).toBe('v-autotavle'); expect(el.querySelector('.pref-rekke-rad').textContent).toContain('Auto-tavle'); expect(el.querySelector('#pref-meny-teller').textContent).toMatch(/Valgt 3 av 5/);
    for (const v of ['v-saved', 'v-leisure']) { const b = el.querySelector(`input[data-view="${v}"]`); b.checked = true; b.dispatchEvent(new Event('change')); }
    expect(nav.menyValg().length).toBe(5); expect(bokser().filter(b => !b.checked).every(b => b.disabled)).toBe(true); expect(el.querySelector('#pref-meny-teller').textContent).toMatch(/Valgt 5 av 5/);
    expect(el.querySelector('#pref-meny-teller').textContent).toMatch(/Underveis kommer i tillegg/);
  });
});
