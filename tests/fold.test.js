// Folder som huskes (v1.218.413): «Skjul det meste, la bruker åpne elementene — og husk hva bruker har åpnet.»
// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { storage } from '../src/storage.js';
import { foldÅpen, settFold, glemFolder, foldAttr, anvendFold, bindFold, FOLD_KEY } from '../src/ui/fold.js';

beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); document.body.innerHTML = ''; });

describe('fold: standard lukket, valget huskes', () => {
  it('REPRODUKSJON: en åpnet fold overlever omlasting (ny lesing fra lagring)', () => {
    expect(foldÅpen('retning')).toBe(false);
    settFold('retning', true);
    expect(foldÅpen('retning')).toBe(true);      // leses fra storage, ikke fra en modulvariabel
    expect(JSON.parse(storage.get(FOLD_KEY))).toEqual({ retning: true });
  });
  it('brukerens valg vinner over standarden, begge veier', () => {
    expect(foldÅpen('x', true)).toBe(true);
    settFold('x', false);
    expect(foldÅpen('x', true)).toBe(false);
  });
  it('foldAttr gir data-fold og open etter minnet', () => {
    expect(foldAttr('a')).toBe(' data-fold="a"');
    settFold('a', true);
    expect(foldAttr('a')).toBe(' data-fold="a" open');
  });
  it('bindFold husker en fold når brukeren åpner den (toggle bobler ikke: capture)', () => {
    document.body.innerHTML = '<details data-fold="vaer"><summary>vær</summary>…</details><details><summary>uten navn</summary></details>';
    bindFold(document);
    const [d, u] = document.querySelectorAll('details');
    d.open = true; d.dispatchEvent(new Event('toggle'));
    u.open = true; u.dispatchEvent(new Event('toggle'));
    expect(JSON.parse(storage.get(FOLD_KEY))).toEqual({ vaer: true });   // bare navngitte folder
  });
  it('anvendFold setter open på statisk DOM', () => {
    settFold('vaer', true);
    document.body.innerHTML = '<details data-fold="vaer"></details><details data-fold="annet"></details>';
    anvendFold(document);
    const [a, b] = document.querySelectorAll('details');
    expect(a.open).toBe(true); expect(b.open).toBe(false);
  });
  it('«slett alt appen husker» glemmer folder, og nøkkelen er i ALL_KEYS', () => {
    settFold('a', true); glemFolder();
    expect(foldÅpen('a')).toBe(false);
    expect(readFileSync('src/storage.js', 'utf8')).toMatch(/'t\.folder'/);
    expect(readFileSync('src/views/settings.js', 'utf8')).toMatch(/glemFolder\(\);/);
  });
});

describe('Reisekort: filter og «hvor langt» er foldet', () => {
  it('auto.js legger hurtigvalgene i en fold med navn når kortformen er på, og viser valget i oppsummeringen', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s).toMatch(/export function filterFoldHtml\(/);
    expect(s).toMatch(/<details class="auto-filterfold' \+ klasse \+ '"' \+ foldAttr\(navn\)/);   // v1.218.573: én funksjon bygger begge foldene
    expect(s).toMatch(/navn: 'retning', ikon: '⇄'/);
    expect(s).toMatch(/const _fastHtml = _reisekort \? filterDelKortHtml\(/);   // v1.218.493: retningsvalget står FØR anbefalingskortet (det styrer det)
  });
});

describe('Underveis: været er foldet', () => {
  it('track.js legger været i en navngitt fold (oppsummering = temperatur), huskt via ui/fold.js', () => {
    const s = readFileSync('src/views/track.js', 'utf8');
    expect(s).toMatch(/<details class="t-wx-fold"' \+ foldAttr\('vaer'\)/);
    expect(s).toMatch(/import \{ foldAttr \} from '\.\.\/ui\/fold\.js';/);
  });
});
