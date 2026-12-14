// Hjem i DOM: rekkefølge, chips, trykk-handlinger. Lagring leses fra ekte moduler med konstruerte data; handlinger stubbes.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { monterHjem } from '../../src/views/hjem/index.js';
import { storage } from '../../src/storage.js';

const NÅ = Date.parse('2026-12-12T09:00:00Z');
beforeEach(() => { document.body.innerHTML = '<div id="v-hjem"></div>'; storage.remove('t.favs'); storage.remove('t.smartHist'); storage.remove('t.plan'); });
const hist = (fra, til, n, ago, o = {}) => ({ key: til.toLowerCase() + '|4|wd', fromName: fra, toName: til, count: n, lastUsed: NÅ - ago, bucket: 4, isWeekend: false, ...o });
const sett = (h, plan = []) => { storage.set('t.smartHist', JSON.stringify(h)); storage.set('t.plan', JSON.stringify(plan)); };
const etapp = (reise, dep, mode, fra, til, line) => ({ id: 'l' + dep, reise, depIso: new Date(NÅ + dep * 60000).toISOString(), arrIso: new Date(NÅ + (dep + 20) * 60000).toISOString(), mode, line, from: { name: fra }, to: { name: til } });

describe('Hjem i DOM', () => {
  it('rekkefølge: topp (profil + chips) → Mest brukt → Dine reiser → Nylige; tomme rader skjules', () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ);
    sett([hist('Ryen', 'Jernbanetorget', 9, 1000), hist('Bogerud', 'Majorstuen', 3, 5000)], [etapp('r1', 60, 'metro', 'Bogerud', 'Helsfyr', '3'), etapp('r1', 90, 'bus', 'Helsfyr', 'Lofsrud', '74')]);
    const h = monterHjem({ tving: true }); h.start();
    expect([...document.querySelectorAll('#hj-rot > *')].map(x => x.className.split(' ')[0])).toEqual(['hj-merke', 'hj-topp', 'hj-hint', 'hj-rad', 'hj-rad', 'hj-rad']); expect([...document.querySelectorAll('.hj-rad')].map(x => x.getAttribute('aria-label'))).toEqual(['Mest brukt', 'Dine reiser', 'Nylige']);
    expect([...document.querySelectorAll('.hj-chip')].map(x => x.textContent)).toEqual(['Alle', 'T-bane', 'Buss', 'Trikk', 'Tog', 'Båt']); expect(document.querySelector('.hj-chip--på').textContent).toBe('Alle');
    expect(document.querySelectorAll('.hj-mest .hj-flis').length).toBe(2); expect(document.querySelector('.hj-reiser .hj-kort-tittel').textContent).toBe('Bogerud → Lofsrud');
    sett([], []); h.start(); expect(document.querySelectorAll('.hj-rad').length).toBe(0); expect(document.querySelector('.hj-tom')).toBeTruthy();
    vi.useRealTimers();
  });
  it('en modus-chip filtrerer, og en ærlig merknad sier hvor mange strekninger uten kjent modus som er skjult', () => {
    sett([hist('Ryen', 'Jernbanetorget', 9, 1000), hist('Bogerud', 'Majorstuen', 3, 5000, { modus: 'bus' })]);
    const h = monterHjem({ tving: true }); h.start(); document.querySelector('[data-modus=bus]').click();
    expect([...document.querySelectorAll('.hj-mest .hj-flis strong')].map(x => x.textContent)).toEqual(['Bogerud → Majorstuen']); expect(document.querySelector('.hj-merknad').textContent).toMatch(/1 strekning uten kjent transportmiddel/);
    document.querySelector('[data-modus=alle]').click(); expect(document.querySelectorAll('.hj-mest .hj-flis').length).toBe(2); expect(document.querySelector('.hj-merknad')).toBeNull();
  });
  it('trykk: strekning åpnes via handlingen (dir fra historikken), profil åpner innstillinger, reiseplan-kort åpner reiseplanen', () => {
    sett([hist('Ryen', 'Jernbanetorget', 9, 1000)], [etapp('r1', 60, 'metro', 'Bogerud', 'Helsfyr', '3')]);
    const bruk = vi.fn(), innst = vi.fn(), reise = vi.fn(); const h = monterHjem({ tving: true, handlinger: { bruk, innstillinger: innst, reise, visAlt: vi.fn() } }); h.start();
    document.querySelector('.hj-mest .hj-flis').click(); expect(bruk).toHaveBeenCalledTimes(1); expect(bruk.mock.calls[0][0]).toMatchObject({ from: 'Ryen', to: 'Jernbanetorget' });
    document.querySelector('#hj-profil').click(); expect(innst).toHaveBeenCalled(); document.querySelector('.hj-reiser .hj-kort').click(); expect(reise).toHaveBeenCalledWith('r1');
    document.querySelector('.hj-nylige .hj-kort').click(); expect(bruk).toHaveBeenCalledTimes(2);
  });
  it('ingen personopplysninger i profilknappen (generisk ikon, ikke navn eller e-post)', () => { monterHjem({ tving: true }).start(); expect(document.querySelector('#hj-profil').textContent).toBe('👤'); });
});

import { landingChoice } from '../../src/firstRun.js';
import { START_SKJERMER, saveStartSkjerm, startSkjermLagret, startSkjermPref } from '../../src/geo.js';
describe('Hjem som startskjerm (valgfri; standard uendret)', () => {
  it('«hjem» er et gyldig startskjerm-valg som lagres; landing «hjem»; standard er fortsatt Reisekort', () => {
    storage.remove('t.startSkjerm'); expect(startSkjermPref()).toBe('reisekort'); expect(START_SKJERMER).toContain('hjem');
    saveStartSkjerm('hjem'); expect(startSkjermLagret()).toBe('hjem'); expect(landingChoice({ startSkjerm: 'hjem' })).toBe('hjem'); expect(landingChoice({ startSkjerm: 'hjem', hasJourney: true })).toBe('journey');
    storage.remove('t.startSkjerm');
  });
});

describe('Enturs ikoner i alle seksjoner', () => {
  it('chips: Entur-brikke for hvert transportmiddel og klynge for «Alle»', () => {
    sett([hist('Ryen', 'Jernbanetorget', 9, 1000)]); monterHjem({ tving: true }).start();
    expect([...document.querySelectorAll('.hj-chip')].map(c => c.querySelector('.mi-brikke') ? c.querySelector('.mi-brikke').dataset.modus : (c.querySelector('.mi-klynge') ? 'klynge' : 'ingen'))).toEqual(['klynge', 'metro', 'bus', 'tram', 'rail', 'water']);
  });
  it('fliser og kort: kjede av brikker for kjente modi (i rekkefølge); klynge når modus er ukjent; lagret merkes med ★ og beholder ikonet', () => {
    sett([hist('Ryen', 'Jernbanetorget', 9, 1000, { modi: ['metro', 'bus'] }), hist('Bogerud', 'Majorstuen', 3, 5000)]);
    storage.set('t.favs', JSON.stringify([{ id: 'f1', type: 'route', from: 'Ryen', to: 'Jernbanetorget', uses: 3 }]));
    monterHjem({ tving: true }).start();
    const f = [...document.querySelectorAll('.hj-mest .hj-flis')]; const ryen = f.find(x => /Jernbanetorget/.test(x.textContent)), bog = f.find(x => /Majorstuen/.test(x.textContent));
    expect([...ryen.querySelectorAll('.mi-brikke')].map(b => b.dataset.modus)).toEqual(['metro', 'bus']); expect(ryen.querySelector('.hj-stjerne')).toBeTruthy(); expect(bog.querySelector('.mi-klynge')).toBeTruthy(); expect(bog.querySelector('.mi-brikke')).toBeNull();
    expect(document.querySelector('.hj-nylige .hj-kort-bilde .mi-brikke, .hj-nylige .hj-kort-bilde .mi-klynge')).toBeTruthy();
    storage.remove('t.favs');
  });
  it('reiseplan-kort: kjede av etappenes modi og linjemerker under', () => {
    sett([], [etapp('r1', 60, 'metro', 'Bogerud', 'Helsfyr', '3'), etapp('r1', 90, 'bus', 'Helsfyr', 'Lofsrud', '74')]); monterHjem({ tving: true }).start();
    const bilde = document.querySelector('.hj-reiser .hj-kort-bilde'); expect([...bilde.querySelectorAll('.mi-brikke')].map(b => b.dataset.modus)).toEqual(['metro', 'bus']); expect(bilde.querySelectorAll('.line-badge').length).toBe(2);
  });
  it('én etappe med bytte: begge transportmidler, begge linjemerker og «1 bytte · Bogerud» står på kortet (ikke «1 etappe»)', () => {
    sett([], [{ ...etapp('r1', 60, 'metro', 'Mortensrud', 'Jernbanetorget', '3'), kjede: [{ line: '3', mode: 'metro', til: 'Bogerud' }, { line: '79', mode: 'bus', til: 'Jernbanetorget' }] }]); monterHjem({ tving: true }).start();
    const k = document.querySelector('.hj-reiser .hj-kort'); expect([...k.querySelectorAll('.mi-brikke')].map(b => b.dataset.modus)).toEqual(['metro', 'bus']); expect(k.querySelectorAll('.line-badge').length).toBe(2);
    expect(k.querySelector('.hj-kort-under').textContent).toMatch(/1 bytte · Bogerud/); expect(k.textContent).not.toMatch(/1 etappe/);
  });
  it('merknaden om skjulte strekninger har klynge-ikonet', () => {
    sett([hist('Ryen', 'Jernbanetorget', 9, 1000)]); monterHjem({ tving: true }).start(); document.querySelector('[data-modus=bus]').click(); expect(document.querySelector('.hj-merknad .mi-klynge')).toBeTruthy();
  });
});

import fs from 'node:fs';
describe('formspråk: Reisefølges eget uttrykk (ikke en fremmed grønnfarge)', () => {
  const css = fs.readFileSync('src/style/hjem.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  it('Bebas Neue-overskrifter og aksentfarget valgt chip (ingen hardkodet grønn), avrundet firkant i stedet for pille, mono-etikett øverst', () => {
    expect(css).toMatch(/\.hj-h\{[^}]*font-family:"Bebas Neue"/); expect(css).toMatch(/\.hj-chip--på\{[^}]*background:var\(--accent\)/); expect(css).not.toMatch(/var\(--ok\)/); expect(css).not.toMatch(/border-radius:999px/);
    expect(css).toMatch(/\.hj-chip\{[^}]*border-radius:8px/); expect(css).toMatch(/\.hj-merke\{[^}]*letter-spacing:\.14em/);
  });
  it('fliser og kort har aksentstripe i kortkanten (som tavleraden): fargen er første kjente transportmiddels, ellers appens aksent', () => {
    expect(css).toMatch(/\.hj-flis\{[^}]*border-left:3px solid var\(--stripe,var\(--accent\)\)/); expect(css).toMatch(/\.hj-kort-bilde\{[^}]*border-top:4px solid var\(--stripe,var\(--accent\)\)/);
    sett([hist('Ryen', 'Jernbanetorget', 9, 1000, { modi: ['metro', 'bus'] }), hist('Bogerud', 'Majorstuen', 3, 5000)]); monterHjem({ tving: true }).start();
    const f = [...document.querySelectorAll('.hj-mest .hj-flis')]; expect(f.find(x => /Jernbanetorget/.test(x.textContent)).getAttribute('style')).toContain('#bf5826'); expect(f.find(x => /Majorstuen/.test(x.textContent)).getAttribute('style')).toContain('var(--accent)');
  });
  it('merket «Reisefølge» står øverst (samme etikett som onboardingen)', () => { sett([hist('Ryen', 'Jernbanetorget', 9, 1000)]); monterHjem({ tving: true }).start(); expect(document.querySelector('#hj-rot > .hj-merke').textContent).toBe('Reisefølge'); });
});

describe('robusthet (rapportert: Hjem sto tom etter oppdatering)', () => {
  it('REPRODUKSJON: appen åpnet på Hjem (startskjerm) tegnet aldri innholdet — main.js kaller show() uten å starte Hjem', () => {
    const m = fs.readFileSync('src/main.js', 'utf8'); expect(m).toMatch(/landing === 'hjem'\) \{\s*show\('v-hjem'\);\s*if \(window\._startHjem\) window\._startHjem\(\);/);
  });
  it('skadde oppføringer i lagrede lister (null, ugyldig dato) velter ikke skjermen; gyldige vises', () => {
    storage.set('t.smartHist', JSON.stringify([null, { fromName: 'A' }, hist('Ryen', 'Jernbanetorget', 9, 1000)]));
    storage.set('t.favs', JSON.stringify([null, { id: 'f', type: 'timed' }]));
    storage.set('t.plan', JSON.stringify([null, { id: 'x', depIso: 'tull', from: { name: 'A' }, to: { name: 'B' } }, etapp('r1', 60, 'metro', 'Bogerud', 'Helsfyr', '3')]));
    expect(() => monterHjem({ tving: true }).start()).not.toThrow(); expect(document.querySelectorAll('.hj-mest .hj-flis').length).toBe(1); expect(document.querySelectorAll('.hj-reiser .hj-kort').length).toBe(1);
  });
  it('en uventet feil gir en synlig melding med «Prøv igjen», aldri en tom skjerm', () => {
    const h = monterHjem({ tving: true, nå: () => { throw new Error('bom'); } }); vi.spyOn(console, 'error').mockImplementation(() => {}); h.start();
    expect(document.querySelector('#hj-rot .hj-tom[role=alert]').textContent).toMatch(/kunne ikke tegnes/); expect(document.querySelector('#hj-pånytt')).toBeTruthy();
  });
});
