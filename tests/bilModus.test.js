/** Bil-modus, etappe 1 (v1.218.652): sensor alene er aldri bil; brukeren bekrefter. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { bilTilstand, bilTilbudHtml, bilKortHtml, BIL_TTL_MS, BIL_STILLE_MS, NEI_TTL_MS, BIL_KEY_JA } from '../src/bilModus.js';

const NÅ = 1_800_000_000_000;
const T = (o = {}) => bilTilstand({ iFart: true, kollektiv: false, svar: null, sistFart: NÅ, nå: NÅ, ...o });
describe('tilstanden', () => {
  it('fart uten svar: tilbud, aldri bil av seg selv', () => { expect(T()).toBe('tilbud'); });
  it('uten fart og uten svar: ingenting', () => { expect(T({ iFart: false })).toBe('ingen'); });
  it('kollektivtur låst: aldri tilbud eller bil, selv med «ja» og fart', () => {
    expect(T({ kollektiv: true })).toBe('ingen'); expect(T({ kollektiv: true, svar: { mode: 'bil', tid: NÅ - 1000 } })).toBe('ingen');
  });
  it('bekreftet bil: bil mens du er i fart; fortsatt bil ved kort stopp (lyskryss)', () => {
    const svar = { mode: 'bil', tid: NÅ - 60_000 };
    expect(T({ svar })).toBe('bil');
    expect(T({ svar, iFart: false, sistFart: NÅ - BIL_STILLE_MS + 1 })).toBe('bil');
    expect(T({ svar, iFart: false, sistFart: NÅ - BIL_STILLE_MS })).toBe('ingen');
  });
  it('bekreftet bil utløper etter BIL_TTL_MS', () => {
    expect(T({ svar: { mode: 'bil', tid: NÅ - BIL_TTL_MS + 1 } })).toBe('bil');
    expect(T({ svar: { mode: 'bil', tid: NÅ - BIL_TTL_MS } })).toBe('tilbud');
  });
  it('«nei»: ingen spørsmål før NEI_TTL_MS er gått', () => {
    expect(T({ svar: { mode: 'nei', tid: NÅ - NEI_TTL_MS + 1 } })).toBe('ingen');
    expect(T({ svar: { mode: 'nei', tid: NÅ - NEI_TTL_MS } })).toBe('tilbud');
  });
});
describe('kompakt visning (v1.218.655)', () => {
  const css = readFileSync('src/style/settings.css', 'utf8'), auto = readFileSync('src/views/auto.js', 'utf8');
  it('gangtid, stoppoverskrift og vis-alt skjules mens du kjører, via klasse på visningen', () => {
    for (const sel of ['#auto-where', '#auto-her', '#auto-neste', '#auto-fast', '.fokus-stripe']) expect(css).toMatch(new RegExp('#v-auto\\.bil-modus ' + sel.replace('.', '\\.') + '[,{]'));
    expect(css).toMatch(/#v-auto\.bil-modus \.fokus-stripe\{display:none!important\}/);
    expect(auto).toMatch(/va\.classList\.toggle\('bil-modus', _bilT === 'bil'\)/);
  });
  it('chips i tre kolonner (to rader) som ikke kan skyve ut av skjermen', () => { expect(css).toMatch(/\.bil-chips\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/); });
});
describe('kortene og koblingen', () => {
  const auto = readFileSync('src/views/auto.js', 'utf8');
  it('tilbudet har to store valg; bilkortet sier hva som er satt på pause og lar deg gå ut', () => {
    expect(bilTilbudHtml()).toContain('data-bil="ja"'); expect(bilTilbudHtml()).toContain('data-bil="nei"');
    const k = bilKortHtml(); expect(k).toContain('Du kjører'); expect(k).toContain('data-bil="nei"'); expect(k).toContain('bil-kompakt'); expect(k).not.toContain('satt på pause');
  });
  it('auto.js: bil holder tavla tilbake (ikke slettet), tilbud står over tavla, kollektiv og egen reise utelukker bil, «ja» telles lokalt', () => {
    expect(auto).toMatch(/kollektiv: !!_lås \|\| _ombordBekreftet \|\| !!state\.jny/);
    expect(auto).toMatch(/const _bodyHtml = _bilT === 'bil' \? _bilHtml : _bilHtml \+ \(/);
    expect(auto).toMatch(/if \(ja\) \{ try \{ storage\.set\(BIL_KEY_JA/);
    expect(BIL_KEY_JA).toBe('t.bilJa'); expect(readFileSync('src/storage.js', 'utf8')).toContain("'t.bilJa'");
  });
});
