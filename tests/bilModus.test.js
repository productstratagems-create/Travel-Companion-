/** Bil-modus, etappe 1 (v1.218.652): sensor alene er aldri bil; brukeren bekrefter. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { storage } from '../src/storage.js';
import { bilTilstand, bilTilbudHtml, bilKortHtml, BIL_TTL_MS, NEI_TTL_MS, BIL_KEY_JA, bilTving, settBilTving, initBilTving } from '../src/bilModus.js';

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
    expect(T({ svar, iFart: false, sistFart: NÅ - 600_000 })).toBe('bil');   // v1.218.787: å stå stille avslutter ikke (bensinstasjon, lading)
  });
  it('bekreftet bil utløper etter BIL_TTL_MS', () => {
    expect(T({ svar: { mode: 'bil', tid: NÅ - BIL_TTL_MS + 1 }, sistFart: null })).toBe('bil');
    expect(T({ svar: { mode: 'bil', tid: NÅ - BIL_TTL_MS }, sistFart: null })).toBe('tilbud');
  });
  it('«nei»: ingen spørsmål før NEI_TTL_MS er gått', () => {
    expect(T({ svar: { mode: 'nei', tid: NÅ - NEI_TTL_MS + 1 } })).toBe('ingen');
    expect(T({ svar: { mode: 'nei', tid: NÅ - NEI_TTL_MS } })).toBe('tilbud');
  });
});
describe('tving bil-modus (v1.218.657)', () => {
  const base = { iFart: false, kollektiv: false, svar: null, sistFart: null, nå: 1e9 };
  it('tving gir bil uten fart, uten svar og etter lang stillhet', () => {
    expect(bilTilstand({ ...base, tving: true })).toBe('bil');
    expect(bilTilstand({ ...base, tving: true, sistFart: base.nå - 3600_000 })).toBe('bil');
    expect(bilTilstand({ ...base, tving: true, svar: { mode: 'nei', tid: base.nå - 1000 } })).toBe('bil');
  });
  it('bekreftet kollektivtur vinner over tvang; uten tvang uendret', () => {
    expect(bilTilstand({ ...base, tving: true, kollektiv: true })).toBe('ingen');
    expect(bilTilstand({ ...base })).toBe('ingen'); expect(bilTilstand({ ...base, iFart: true })).toBe('tilbud');
  });
  it('innstillingen lagres og leses; av fjerner nøkkelen', () => {
    settBilTving(true, null); expect(bilTving()).toBe(true); expect(storage.get('t.bilTving')).toBe('1');
    settBilTving(false, null); expect(bilTving()).toBe(false); expect(storage.get('t.bilTving')).toBeNull();
  });
  it('seksjonen i Innstillinger har Auto og Alltid på, og knappene styrer innstillingen', () => {
    document.body.innerHTML = '<div id="pref-bil"><button class="pref-btn" data-val="auto"></button><button class="pref-btn" data-val="på"></button></div>';
    initBilTving(document); const [a, p] = document.querySelectorAll('#pref-bil .pref-btn');
    expect(a.classList.contains('active')).toBe(true); p.click(); expect(bilTving()).toBe(true); expect(p.classList.contains('active')).toBe(true);
    a.click(); expect(bilTving()).toBe(false); expect(a.classList.contains('active')).toBe(true);
    const html = readFileSync('index.html', 'utf8'); expect(html).toMatch(/id="pref-bil"[\s\S]*data-val="auto"[\s\S]*data-val="på"/);
  });
  it('koblingen: auto.js sender tving, «ikke likevel» slår den av, main.js starter innstillingen, nøkkelen er registrert', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toContain('nå, tving: bilTving() };');   // regningen bor i _bilNå (v1.218.788) expect(a).toContain("if (!ja && bilTving()) settBilTving(false);"); expect(a).toContain('window._bilTvingEndret = () => { try { const b = document.getElementById(\'auto-body\'); if (b) b._sistHtml = null; _renderBody(); }');   // innstillingen tegner visningen på nytt
    expect(readFileSync('src/bilModus.js', 'utf8')).toContain('window._bilTvingEndret()');
    expect(readFileSync('src/main.js', 'utf8')).toContain('initBilTving(document);'); expect(readFileSync('src/storage.js', 'utf8')).toContain("'t.bilTving'");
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
    expect(auto).toMatch(/kollektivGjelder\(\{ bilFast: fast, lås: !!lås, ombord: !!ombord, jny: !!state\.jny \}\)/);   // én definisjon (v1.218.788)
    expect(auto).toMatch(/const _bodyHtml = _bilT === 'bil' \? _bilHtml : _bilHtml \+ \(/);
    expect(auto).toMatch(/if \(ja\) \{ try \{ storage\.set\(BIL_KEY_JA/);
    expect(BIL_KEY_JA).toBe('t.bilJa'); expect(readFileSync('src/storage.js', 'utf8')).toContain("'t.bilJa'");
  });
});
