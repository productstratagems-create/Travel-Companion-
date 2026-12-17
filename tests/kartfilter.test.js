import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'fs';
import { reiseSkjult, utenSkjulteReiser, filterOppsummering, filterAktivt, skrivFilter, nullstillFilter, lesSkjulteModi, lesSkjulteLinjer, SKJULT_NØKKEL } from '../src/kartfilter.js';
import { filterDelHtml, filterTekstFor, filterPillerHtml, filterFoldHtml } from '../src/views/auto.js';
import { byttRader, søkRader } from '../src/views/reise/inngang.js';

beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); });
const leg = (mode, kode, id) => ({ mode, serviceJourney: { line: { id, publicCode: kode, presentation: {} } } });
const tp = (...legs) => ({ legs: [{ mode: 'foot' }, ...legs] });
const dir = (mode, code, id) => ({ lines: [{ mode, code, id, colour: 'E60000' }], frontText: 'X', calls: [] });

describe('globalt filter: rene regler', () => {
  it('en reise er skjult når noen kollektivetappe er et skjult transportmiddel eller en skjult linje', () => {
    expect(reiseSkjult(tp(leg('bus', '71', 'RUT:Line:71'), leg('metro', '3', 'RUT:Line:3')), new Set(['metro']), new Set())).toBe(true);
    expect(reiseSkjult(tp(leg('bus', '71', 'RUT:Line:71')), new Set(), new Set(['RUT:Line:71']))).toBe(true);
    expect(reiseSkjult(tp(leg('bus', '71', 'RUT:Line:71')), new Set(['metro']), new Set(['RUT:Line:3']))).toBe(false);
    expect(reiseSkjult(tp(leg('bus', '71', null)), new Set(), new Set(['kode:71']))).toBe(true);   // uten linje-id: nummeret
    expect(reiseSkjult({ legs: [{ mode: 'foot' }] }, new Set(['bus']), new Set())).toBe(false);   // gange er aldri skjult
  });
  it('oppsummering og lagring', () => {
    expect(filterOppsummering(new Set(), new Set())).toBe('');
    expect(filterOppsummering(new Set(['tram']), new Set(['RUT:Line:71']), k => (k === 'RUT:Line:71' ? '71' : null))).toBe('uten trikk · linje 71 skjult');
    skrivFilter(new Set(['tram']), new Set(['x']));
    expect([...lesSkjulteModi()]).toEqual(['tram']); expect(filterAktivt()).toBe(true);
    nullstillFilter(); expect(filterAktivt()).toBe(false); expect(lesSkjulteLinjer().size).toBe(0);
    expect(SKJULT_NØKKEL).toBe('t.autoKartSkjult');   // brukerens gamle valg overlever
  });
});

describe('filteret bor i kortet', () => {
  const dirs = [dir('metro', '3', 'RUT:Line:3'), dir('bus', '71', 'RUT:Line:71'), dir('bus', '81', 'RUT:Line:81')];
  it('foldens filterdel bygges av retningene (ikke kartet), med piller og linjer', () => {
    const h = filterDelHtml(dirs);
    expect(h).toContain('data-fmodus="metro"'); expect(h).toContain('data-fmodus="bus"'); expect(h).toContain('data-flinje="RUT:Line:71"');
    expect(h).not.toContain('data-fvis-alle');
  });
  it('aktivt filter: «vis alle» står og oppsummeringen sier hva som er skjult', () => {
    skrivFilter(new Set(['metro']), new Set(['RUT:Line:81']));
    expect(filterDelHtml(dirs)).toContain('data-fvis-alle');
    expect(filterTekstFor(dirs)).toBe('uten t-bane · linje 81 skjult');
  });
  it('summary-linja viser oppsummeringen på egen linje, bare når filteret er aktivt', () => {
    expect(filterFoldHtml('x', 'mot Oslo sentrum', 'uten trikk')).toContain('<span class="auto-filterfold-filter">uten trikk</span>');
    expect(filterFoldHtml('x', 'mot Oslo sentrum', '')).not.toContain('auto-filterfold-filter');
  });
  it('under to valg er det ingenting å velge: ingen filterdel', () => { expect(filterDelHtml([dir('bus', '71', 'a')])).toBe(''); });
  it('lag-panelet på kartet er borte; kartet leser fortsatt filteret', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s).not.toContain('leggTilLag(_aMap');
    expect(s).toMatch(/bein = utenSkjulteLinjerBein\(filtrerBein\(bein, _skjulteModi\(\)\), _skjulteLinjer\(\)\)/);
    expect(s).toMatch(/, filterTekstFor\(alleDirs\)\)/);   // oppsummeringen står i summary-linja
    expect(s).toMatch(/filterFoldHtml\(retningKnapper[^\n]*filterDelHtml\(alleDirs\)/);
  });
});

describe('filteret er globalt: reiseforslag', () => {
  const NOW = Date.now(), iso = ms => new Date(ms).toISOString();
  const rad = (mode, kode, id) => ({ legs: [{ mode: 'foot', expectedStartTime: iso(NOW + 60000), expectedEndTime: iso(NOW + 120000), duration: 60 },
    { mode, expectedStartTime: iso(NOW + 600000), expectedEndTime: iso(NOW + 1500000), aimedStartTime: iso(NOW + 600000), aimedEndTime: iso(NOW + 1500000), duration: 900, serviceJourney: { id: 's' + kode, line: { id, publicCode: kode, presentation: {} } }, fromPlace: { name: 'A' }, toPlace: { name: 'B' } },
    { mode: 'bus', expectedStartTime: iso(NOW + 1600000), expectedEndTime: iso(NOW + 2400000), aimedStartTime: iso(NOW + 1600000), aimedEndTime: iso(NOW + 2400000), duration: 800, serviceJourney: { id: 'b' + kode, line: { id: 'RUT:Line:9', publicCode: '9', presentation: {} } }, fromPlace: { name: 'B' }, toPlace: { name: 'C' } }],
    startTime: iso(NOW + 60000), endTime: iso(NOW + 2400000), duration: 2340 });
  it('Reise: bytte- og søkerader hopper over reiser med skjult transportmiddel/linje', () => {
    const tps = [rad('metro', '3', 'RUT:Line:3'), rad('tram', '12', 'RUT:Line:12')];
    const alle = søkRader(tps, NOW, null).length;
    skrivFilter(new Set(['metro']), new Set());
    expect(søkRader(tps, NOW, null).length).toBe(alle - 1);
    expect(utenSkjulteReiser(tps)).toHaveLength(1);
    skrivFilter(new Set(), new Set(['RUT:Line:9']));   // linja i siste etappe
    expect(søkRader(tps, NOW, null)).toHaveLength(0); expect(byttRader(tps, NOW, {})).toHaveLength(0);
  });
  it('Auto-tavle: kombi- og flyplassrader filtreres på samme funksjon', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s.match(/reiseRader\(utenSkjulteReiser\(kv\.tps\), nå, null\)/g).length).toBe(2);
    expect(s).toContain('senesteReiser(utenSkjulteReiser(post.tps), fristMs, nå)');
  });
});

describe('åpen fold: knappene klippes ikke (v1.218.572)', () => {
  const css = readFileSync('src/style/settings.css', 'utf8');
  it('åpen fold i den faste toppen har tak av kortets høyde, og rullbar-fade', () => {
    expect(css).toMatch(/#auto-fast \.at-ikke\[open\]\{max-height:min\(60dvh,calc\(var\(--rk-h,60dvh\) - 8rem\),28rem\);/);
    expect(css).toMatch(/details\.rullbar\[open\]\{[^}]*mask-image/);
  });
  it('linjenummer i oppsummeringen også for linjer som ikke finnes her', () => {
    expect(filterOppsummering(new Set(['water', 'bus']), new Set(['RUT:Line:30', 'RUT:Line:150']))).toBe('uten båt, buss · linjene 30, 150 skjult');
  });
  it('ordlyden sier «filteret», ikke «kartets filter», og filterdelen har ingen egen tittel-linje', () => {
    for (const f of ['src/views/auto.js', 'src/views/reise/inngang.js', 'src/views/reise/visningsmodell.js']) expect(readFileSync(f, 'utf8')).not.toMatch(/skjult (i|av) kartets filter/);
    expect(filterDelHtml([dir('metro', '3', 'a'), dir('bus', '71', 'b')])).not.toContain('auto-filter-tittel');
  });
  it('merkRullbar setter klassen bare når innholdet er høyere enn folden', async () => {
    const { merkRullbar } = await import('../src/views/auto.js');
    const f = document.createElement('details'); Object.defineProperty(f, 'scrollHeight', { value: 300, configurable: true }); Object.defineProperty(f, 'clientHeight', { value: 200, configurable: true });
    merkRullbar(f); expect(f.classList.contains('rullbar')).toBe(true);
    Object.defineProperty(f, 'scrollHeight', { value: 200, configurable: true }); merkRullbar(f); expect(f.classList.contains('rullbar')).toBe(false);
  });
});
