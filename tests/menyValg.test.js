// Menylinjen: alle skjermer er mulige valg, høyst fem; Underveis kommer av seg selv (v1.218.370).
import { describe, it, expect, beforeEach } from 'vitest';
import { storage } from '../src/storage.js';
import { state } from '../src/state.js';
import * as nav from '../src/ui/nav.js';

beforeEach(() => { storage.set('t.fasteStoppAvvist', '1'); for (const k of ['t.menyValg', 't.autoReiseIMeny', 't.autoTavleIMeny', 't.utfluktIMeny', 't.reiseIMeny']) storage.remove(k); state.jny = null; document.body.innerHTML = ''; });

describe('menyValg', () => {
  it('uten lagret valg: de gamle standardene (Rute, Auto-tavle, Utflukt) — ingen mister menyen sin', () => {
    expect(nav.menyValg()).toEqual(['v-autotavle', 'v-board', 'v-pakker']);   // v1.218.373: standard = Auto-tavle, Rute, Utflukt
  });
  it('de gamle på/av-valgene leses som utgangspunkt til noe er valgt', () => {
    storage.set('t.autoReiseIMeny', 'på'); storage.set('t.reiseIMeny', 'på'); storage.set('t.utfluktIMeny', 'av');
    expect(nav.menyValg()).toEqual(['v-autotavle', 'v-board', 'v-auto', 'v-reise']);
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
    expect(nav.menyValg()).toEqual(['v-autotavle', 'v-board', 'v-pakker', 'v-leisure', 'v-auto']); expect(nav.autoReiseIMeny()).toBe(true);
  });
  it('brukeren styrer rekkefølgen: flytt ett steg, lagres, og kanten flytter ikke', () => {
    expect(nav.flyttMenySkjerm('v-board', -1)).toBe(true); expect(nav.menyValg()).toEqual(['v-board', 'v-autotavle', 'v-pakker']);
    expect(nav.flyttMenySkjerm('v-board', -1)).toBe(false); expect(nav.flyttMenySkjerm('v-pakker', 1)).toBe(false); expect(nav.flyttMenySkjerm('v-reise', 1)).toBe(false);
    expect(nav.flyttMenySkjerm('v-autotavle', 1)).toBe(true); expect(nav.menyValg()).toEqual(['v-board', 'v-pakker', 'v-autotavle']);
    expect(JSON.parse(storage.get('t.menyValg'))).toEqual(['v-board', 'v-pakker', 'v-autotavle']);
  });
  it('menylinjens knapper står i brukerens rekkefølge; Underveis kommer sist, uvalgte skjult etter den', () => {
    nav.flyttMenySkjerm('v-pakker', -1); nav.flyttMenySkjerm('v-pakker', -1);   // utflukt først
    state.jny = { dest: 'X', legs: [] };
    document.body.innerHTML = '<nav id="app-nav"></nav>'; state.view = 'board'; nav.oppdaterNav();
    const synlige = [...document.querySelectorAll('#app-nav .app-nav-btn')].filter(b => !b.hidden).map(b => b.dataset.view);
    expect(synlige).toEqual(['v-pakker', 'v-autotavle', 'v-board', 'v-track']);
    expect(nav.menyRekkefølge().slice(0, 4)).toEqual(['v-pakker', 'v-autotavle', 'v-board', 'v-track']);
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

describe('Rute vises først når onboardingsspørsmålene er besvart (v1.218.373)', () => {
  const ren = () => { for (const k of ['t.fasteStoppAvvist', 't.profilSagt', 't.smartHist', 't.dep', 't.dest', 't.favs', 't.recentDests', 't.spurtDag', 't.posForklart', 't.linjeSvar', 't.menyValg']) storage.remove(k); };
  it('ny profil uten svar: Rute skjult (selv om den står i menyen), de andre står', () => {
    ren(); expect(nav.menyValg()).toContain('v-board'); expect(nav.onboardingBesvart()).toBe(false);
    expect(nav.navSynlig('v-board')).toBe(false); expect(nav.navSynlig('v-autotavle')).toBe(true); expect(nav.navSynlig('v-pakker')).toBe(true);
  });
  it('«ikke nå»/«ferdig» (avvist) gjør at Rute vises', () => { ren(); storage.set('t.fasteStoppAvvist', '1'); expect(nav.navSynlig('v-board')).toBe(true); });
  it('v1.218.382: også en profil som alt har reist, men ikke har svart, må svare (eller hoppe over) før Rute vises', () => { ren(); storage.set('t.smartHist', JSON.stringify([{ x: 1 }])); expect(nav.onboardingBesvart()).toBe(false); expect(nav.navSynlig('v-board')).toBe(false); storage.set('t.fasteStoppAvvist', '1'); expect(nav.navSynlig('v-board')).toBe(true); });
  it('menylinjen: Rute-knappen er skjult til svaret er gitt, og kommer ved oppdaterNav()', () => {
    ren(); document.body.innerHTML = '<nav id="app-nav"></nav>'; state.view = 'auto'; nav.oppdaterNav();
    const knapp = () => document.querySelector('#app-nav .app-nav-btn[data-view="v-board"]');
    expect(knapp().hidden).toBe(true); storage.set('t.fasteStoppAvvist', '1'); nav.oppdaterNav(); expect(knapp().hidden).toBe(false);
  });
  it('å besvare spørsmålet i Auto oppdaterer menyen (kobling i _spørsmålBesvart)', async () => {
    const fs = await import('node:fs'); expect(fs.readFileSync('src/views/auto.js', 'utf8')).toMatch(/function _spørsmålBesvart\(\) \{[^}]*oppdaterNav\(\)/);
  });
});

describe('«ikke nå» i installasjonshintet har knappestil (rapportert: manglet)', () => {
  it('.her-knapp og .her-stille er stilt også i #auto-profil, der hintet står', async () => {
    const fs = await import('node:fs'), css = fs.readFileSync('src/style/settings.css', 'utf8');
    expect(css).toMatch(/#auto-profil \.her-knapp\{[^}]*border:1px solid[^}]*border-radius:6px/); expect(css).toMatch(/#auto-profil \.her-stille\{/);
  });
});

describe('ingen meny i forklaringskortet før posisjonsspørsmålet (v1.218.374)', () => {
  it('navHidden: skjult for Auto mens state.posVenter, ellers ikke; menyen tegnes tilbake når kortet er besvart', () => {
    state.posVenter = true; expect(nav.navHidden('auto')).toBe(true); expect(nav.navHidden('board')).toBe(false);
    document.body.innerHTML = '<nav id="app-nav"></nav>'; state.view = 'auto'; nav.oppdaterNav(); expect(document.getElementById('app-nav').hidden).toBe(true); expect(document.body.classList.contains('app-nav-visible')).toBe(false);
    state.posVenter = false; nav.oppdaterNav(); expect(document.getElementById('app-nav').hidden).toBe(false); expect(document.body.classList.contains('app-nav-visible')).toBe(true);
  });
  it('koblingene: main.js og auto.js tegner menyen på nytt når posVenter settes/fjernes', async () => {
    const fs = await import('node:fs'), main = fs.readFileSync('src/main.js', 'utf8'), auto = fs.readFileSync('src/views/auto.js', 'utf8');
    expect(main).toMatch(/state\.posVenter = true; renderAuto\(\); oppdaterNav\(\)/); expect(main).toMatch(/state\.posVenter = false; state\.velkomst = false; oppdaterNav\(\)/); expect(auto).toMatch(/state\.posVenter = false;[^\n]*oppdaterNav\(\)/);
  });
});

describe('appens navn i toppen av forklaringskortet (v1.218.375)', () => {
  it('autoTittel: «reisefølge» mens posVenter, ellers modusens navn', async () => {
    const { autoTittel, APPNAVN } = await import('../src/views/auto.js');
    expect(APPNAVN).toBe('reisefølge'); expect(autoTittel(true, true)).toBe('reisefølge'); expect(autoTittel(false, true)).toBe('reisefølge'); expect(autoTittel(true, false)).toBe('auto-tavle'); expect(autoTittel(false, false)).toBe('auto-reise');
  });
});

// SIST i fila: opphevOnboarding er økt-tilstand i modulen og påvirker alle senere tester.
describe('fail-åpen (v1.218.382)', () => {
  it('kortet kom aldri (ingen stopp): opphevOnboarding slipper Rute i økta', () => { for (const k of ['t.fasteStoppAvvist', 't.profilSagt', 't.smartHist', 't.dep', 't.dest', 't.favs', 't.recentDests', 't.spurtDag', 't.posForklart', 't.linjeSvar', 't.menyValg']) storage.remove(k); expect(nav.navSynlig('v-board')).toBe(false); nav.opphevOnboarding(); expect(nav.navSynlig('v-board')).toBe(true); });
});
