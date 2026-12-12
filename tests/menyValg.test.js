// Menylinjen: alle skjermer er mulige valg, høyst fem; Underveis kommer av seg selv (v1.218.370).
import { describe, it, expect, beforeEach } from 'vitest';
import { storage } from '../src/storage.js';
import { state } from '../src/state.js';
import * as nav from '../src/ui/nav.js';

beforeEach(() => { storage.set('t.fasteStoppAvvist', '1'); for (const k of ['t.menyValg', 't.autoReiseIMeny', 't.autoTavleIMeny', 't.utfluktIMeny', 't.reiseIMeny']) storage.remove(k); storage.set('t.autoTavleIMeny', 'på'); /* en profil med gamle på/av-valg arver den gamle standarden (v1.218.405: ny profil uten valg får Auto-rute + Reisekort) */ state.jny = null; document.body.innerHTML = ''; });

describe('menyValg', () => {
  it('uten lagret valg, men med gamle på/av-valg: den gamle standarden (Auto-tavle, Rute, Utflukt) — ingen mister menyen sin', () => {
    expect(nav.menyValg()).toEqual(['v-autotavle', 'v-board', 'v-pakker']);   // v1.218.373
  });
  it('NY STANDARD (v1.218.479, bestilt med skjermbilde): en profil uten lagret valg og uten gamle på/av-valg får Hjem, Velg rute, Auto-rute og Reisekort, i den rekkefølgen', () => {
    for (const k of ['t.menyValg', 't.autoReiseIMeny', 't.autoTavleIMeny', 't.utfluktIMeny', 't.reiseIMeny']) storage.remove(k);
    expect(nav.menyValg()).toEqual(['v-hjem', 'v-settings', 'v-autorute', 'v-reisekort']); expect([...nav.MENY_STANDARD]).toEqual(['v-hjem', 'v-settings', 'v-autorute', 'v-reisekort']);
    storage.set('t.menyValg', JSON.stringify(['v-board'])); expect(nav.menyValg()).toEqual(['v-board']);   // lagret valg vinner
  });
  it('de gamle på/av-valgene leses som utgangspunkt til noe er valgt', () => {
    storage.set('t.autoReiseIMeny', 'på'); storage.set('t.reiseIMeny', 'på'); storage.set('t.utfluktIMeny', 'av');
    expect(nav.menyValg()).toEqual(['v-autotavle', 'v-board', 'v-auto']);   // v1.218.383: høyst tre; de to første i standardrekkefølgen + Auto-reise
  });
  it('alle skjermer kan velges — også Rute, lagret, utforsk og ett bytte unna', () => {
    for (const v of nav.MENY_SKJERMER) expect(nav.NAV_ITEMS.some(i => i.view === v), v).toBe(true);
    expect(nav.settMenySkjerm('v-pakker', false)).toBe(true); expect(nav.settMenySkjerm('v-saved', true)).toBe(true); expect(nav.navSynlig('v-saved')).toBe(true);
    expect(nav.settMenySkjerm('v-board', false)).toBe(true); expect(nav.navSynlig('v-board')).toBe(false);
  });
  it('høyst fem (v1.218.476, bestilt; var tre): den sjette avvises og ingenting endres; fjern en, så kan en annen velges', () => {
    expect(nav.MENY_MAKS).toBe(5); expect(nav.menyValg().length).toBe(3);   // den gamle på/av-standarden gir fortsatt tre
    expect(nav.settMenySkjerm('v-saved', true)).toBe(true); expect(nav.settMenySkjerm('v-leisure', true)).toBe(true); expect(nav.menyValg().length).toBe(5);
    expect(nav.settMenySkjerm('v-settings', true)).toBe(false); expect(nav.menyValg().length).toBe(5); expect(nav.navSynlig('v-settings')).toBe(false);
    expect(nav.settMenySkjerm('v-pakker', false)).toBe(true); expect(nav.settMenySkjerm('v-settings', true)).toBe(true); expect(nav.menyValg().length).toBe(5); expect(nav.navSynlig('v-settings')).toBe(true);
  });
  it('«Velg rute» (v-settings) er et menyvalg: finnes som menyknapp, kan velges, og lyser når den er åpen', () => {
    expect(nav.MENY_SKJERMER).toContain('v-settings'); expect(nav.NAV_ITEMS.find(i => i.view === 'v-settings')).toMatchObject({ label: 'velg rute' });
    expect(nav.navActive('settings')).toBe('v-settings');
  });
  it('en lagret liste med fem leses uendret; en med seks kuttes til de fem første, i brukerens rekkefølge', () => {
    storage.set('t.menyValg', JSON.stringify(['v-reise', 'v-board', 'v-pakker', 'v-saved', 'v-leisure']));
    expect(nav.menyValg()).toEqual(['v-reise', 'v-board', 'v-pakker', 'v-saved', 'v-leisure']);
    storage.set('t.menyValg', JSON.stringify(['v-reise', 'v-board', 'v-pakker', 'v-saved', 'v-leisure', 'v-hjem']));
    expect(nav.menyValg()).toEqual(['v-reise', 'v-board', 'v-pakker', 'v-saved', 'v-leisure']);
  });
  it('minst én skjerm står igjen; ukjente skjermer avvises', () => {
    for (const v of ['v-board', 'v-autotavle']) nav.settMenySkjerm(v, false);
    expect(nav.menyValg()).toEqual(['v-pakker']); expect(nav.settMenySkjerm('v-pakker', false)).toBe(false); expect(nav.menyValg()).toEqual(['v-pakker']);
    expect(nav.settMenySkjerm('v-finnes-ikke', true)).toBe(false);
  });
  it('Underveis kommer av seg selv med reise, og teller ikke blant de valgfrie', () => {
    expect(nav.navSynlig('v-track')).toBe(false);
    state.jny = { dest: 'X', legs: [] }; expect(nav.navSynlig('v-track')).toBe(true); expect(nav.menyValg().length).toBe(3);
    expect(nav.menyValg()).not.toContain('v-track');
  });
  it('en ny skjerm kommer sist, de andre beholder plassen; gamle setter-funksjoner skriver til samme liste', () => {
    nav.settMenySkjerm('v-pakker', false); nav.settMenySkjerm('v-leisure', true);
    expect(nav.menyValg()).toEqual(['v-autotavle', 'v-board', 'v-leisure']);
    nav.settReiseIMeny(true); expect(nav.reiseIMeny()).toBe(true);   // plass til fem: Reise legges til sist
    expect(nav.menyValg()).toEqual(['v-autotavle', 'v-board', 'v-leisure', 'v-reise']);
    nav.settMenySkjerm('v-leisure', false); nav.settReiseIMeny(true); expect(nav.reiseIMeny()).toBe(true);
    expect(nav.menyRekkefølge().slice(0, 4)).toEqual(['v-autotavle', 'v-board', 'v-reise', 'v-track']);
  });
  it('innstillinger: alle som avkrysning, teller «Valgt N av 5», uvalgte sperres ved fem, den siste kan ikke fjernes', () => {
    const el = document.createElement('div'); document.body.append(el); nav.tegnSkjermerIInnstillinger(el);
    const bokser = () => [...el.querySelectorAll('input[data-view]')];
    expect(bokser().map(b => b.dataset.view)).toEqual([...nav.MENY_SKJERMER]);
    const flytt = () => [...el.querySelectorAll('button[data-flytt]')];
    expect(flytt().length).toBe(6);   // ◀ ▶ for hver av de tre valgte; første ◀ og siste ▶ er sperret
    expect(flytt()[0].disabled).toBe(true); expect(flytt().at(-1).disabled).toBe(true);
    el.querySelector('button[data-flytt="v-autotavle"][data-dir="-1"]').click(); expect(nav.menyValg()[0]).toBe('v-autotavle'); expect(el.querySelector('.pref-rekke-rad').textContent).toContain('Auto-tavle'); expect(el.querySelector('#pref-meny-teller').textContent).toMatch(/Valgt 3 av 5/);
    expect(bokser().filter(b => !b.checked).every(b => !b.disabled)).toBe(true);   // tre av fem valgt: ingen er sperret
    ['v-saved', 'v-leisure'].forEach(v => { const x = el.querySelector('input[data-view="' + v + '"]'); x.checked = true; x.dispatchEvent(new Event('change')); });
    expect(nav.menyValg().length).toBe(5); expect(bokser().filter(b => !b.checked).every(b => b.disabled)).toBe(true);   // fem valgt: de andre sperres
    ['v-saved', 'v-leisure'].forEach(v => { const x = el.querySelector('input[data-view="' + v + '"]'); x.checked = false; x.dispatchEvent(new Event('change')); });
    const pakker = el.querySelector('input[data-view="v-pakker"]'); pakker.checked = false; pakker.dispatchEvent(new Event('change'));
    expect(nav.menyValg().length).toBe(2); expect(bokser().filter(b => !b.checked).every(b => !b.disabled)).toBe(true); expect(el.querySelector('#pref-meny-teller').textContent).toMatch(/Valgt 2 av 5/);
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

describe('to faste knapper i menylinjen (v1.218.383): Innstillinger og oppdater, plassert etter håndinnstillingen', () => {
  const bygg = () => { document.body.innerHTML = '<nav id="app-nav"></nav>'; state.view = 'board'; nav.oppdaterNav(); const k = [...document.querySelectorAll('#app-nav .app-nav-btn')]; return k; };
  it('høyrehendt: Innstillinger helt til venstre, oppdater helt til høyre', async () => {
    storage.set('t.hånd', 'høyre'); const k = bygg();
    expect(k[0].dataset.fast).toBe('innst'); expect(k.at(-1).dataset.fast).toBe('oppdater');
  });
  it('venstrehendt: omvendt (oppdater helt til venstre, Innstillinger helt til høyre), og byttet tegnes på nytt ved innstillingsendring', async () => {
    storage.set('t.hånd', 'venstre'); const k = bygg();
    expect(k[0].dataset.fast).toBe('oppdater'); expect(k.at(-1).dataset.fast).toBe('innst');
    storage.set('t.hånd', 'høyre'); nav.oppdaterNav(); const k2 = [...document.querySelectorAll('#app-nav .app-nav-btn')]; expect(k2[0].dataset.fast).toBe('innst');
  });
  it('Innstillinger-knappen åpner «mer»-menyen (data-more); skjermenes egne ⋮ og ↻ skjules der menylinjen står (CSS)', async () => {
    storage.set('t.hånd', 'høyre'); const k = bygg(); expect(k[0].hasAttribute('data-more')).toBe(true); expect(k[0].getAttribute('aria-label')).toMatch(/Innstillinger/);
    const fs = await import('node:fs'), css = fs.readFileSync('src/style/components.css', 'utf8');
    expect(css).toMatch(/body\.app-nav-visible \[data-more\]:not\(\.app-nav-fast\),body\.app-nav-visible \.board-refresh-btn\{display:none!important\}/);
  });
  it('oppdater kjører skjermens egen oppdatering uten sidelast: Auto → #auto-refresh, Rute → _refreshBoard, Reise → _startReise', async () => {
    storage.set('t.hånd', 'høyre'); const k = bygg(), knapp = k.at(-1);
    let a = 0, b = 0, r = 0;
    document.body.insertAdjacentHTML('beforeend', '<button id="auto-refresh"></button>'); document.getElementById('auto-refresh').addEventListener('click', () => { a++; });
    window._refreshBoard = () => { b++; }; window._startReise = () => { r++; };
    state.view = 'auto'; knapp.click(); state.view = 'board'; knapp.click(); state.view = 'reise'; knapp.click();
    expect([a, b, r]).toEqual([1, 1, 1]);
  });
});

describe('oppstart følger menyen (v1.218.405)', () => {
  const sett = l => storage.set('t.menyValg', JSON.stringify(l));
  it('autoStartModus: Reisekort i menyen → Reisekort (startskjermen, v1.218.406); ellers Auto-reise → vanlig; ellers Auto-tavle → tavle; ellers Auto-kort; ellers vanlig', () => {
    sett(['v-auto', 'v-reisekort']); expect(nav.autoStartModus()).toBe('reisekort');        // også foran Auto-reise
    sett(['v-autotavle', 'v-reisekort']); expect(nav.autoStartModus()).toBe('reisekort');   // og foran Auto-tavle
    sett(['v-auto', 'v-board']); expect(nav.autoStartModus()).toBe('auto');
    sett(['v-autotavle', 'v-board']); expect(nav.autoStartModus()).toBe('tavle');
    sett(['v-autorute', 'v-reisekort']); expect(nav.autoStartModus()).toBe('reisekort');   // den nye standarden: ny bruker lander på Reisekort
    sett(['v-autokort', 'v-board']); expect(nav.autoStartModus()).toBe('autokort');
    sett(['v-board', 'v-pakker']); expect(nav.autoStartModus()).toBe('auto');
  });
  it('show(v-auto) åpner i menyens modus bare i ren standard-tilstand, og overstyrer aldri et eksplisitt valg', async () => {
    const kall = [];
    window._settAutoTavle = v => kall.push('tavle:' + v); window._erAutoTavle = () => false;
    window._settReisekort = v => kall.push('kort:' + v); window._erAutoKort = () => false;
    document.body.innerHTML = '<div id="v-auto"></div>';
    sett(['v-autorute', 'v-reisekort']); nav.show('v-auto');
    expect(kall).toEqual(['tavle:true', 'kort:true']);                       // Reisekort = tavle + kortform
    kall.length = 0; window._erAutoKort = () => true; nav.show('v-auto');
    expect(kall).toEqual([]);                                                 // Auto-kort er valgt: røres ikke
    kall.length = 0; window._erAutoKort = () => false; window._erAutoTavle = () => true; nav.show('v-auto');
    expect(kall).toEqual([]);                                                 // tavle er valgt: røres ikke
    delete window._settAutoTavle; delete window._erAutoTavle; delete window._settReisekort; delete window._erAutoKort;
  });
});

describe('mange menypunkt (v1.218.476): ingenting klippes på smale telefoner', () => {
  it('CSS: ved syv eller flere synlige punkt deler knappene bredden likt, med mindre avstand/etikett og smalere faste knapper; klassene settes av tellingen', async () => {
    const fs = await import('node:fs'); const css = fs.readFileSync('src/style/components.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).toMatch(/\.app-nav\.app-nav--trang\{[^}]*gap: \.1rem/); expect(css).toMatch(/\.app-nav--trang \.app-nav-btn\{[^}]*flex: 1 1 0[^}]*min-width: 0/); expect(css).toMatch(/\.app-nav--trang \.app-nav-fast\{[^}]*flex: 0 0 44px/);
    const k = fs.readFileSync('src/ui/nav.js', 'utf8'); expect(k).toMatch(/app-nav--tett', synlige > 5/); expect(k).toMatch(/app-nav--trang', synlige > 6/);
  });
  it('fem valgfrie + Underveis + de to faste = åtte knapper blir «trang» (>6) og «tett» (>5)', () => {
    storage.set('t.menyValg', JSON.stringify(['v-reisekort', 'v-autorute', 'v-hjem', 'v-settings', 'v-saved'])); state.jny = { dest: 'X', legs: [] };
    document.body.innerHTML = '<nav id="app-nav" class="app-nav"></nav>'; nav.oppdaterNav();
    const el = document.getElementById('app-nav'); expect([...el.querySelectorAll('.app-nav-btn')].filter(b => !b.hidden).length).toBe(8); expect(el.classList.contains('app-nav--tett')).toBe(true); expect(el.classList.contains('app-nav--trang')).toBe(true);
  });
});
