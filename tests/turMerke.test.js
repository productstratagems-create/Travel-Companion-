// @vitest-environment jsdom
/**
 * DEL C OG D AV SITUASJONSFORSTÅELSEN (v1.218.453): «sannsynlig» eller «bekreftet» som felt på turen, og et merke som bruker det. Produkteierens valg: Rute og Auto-tavla får bare et MERKE
 * («du sitter på 3 mot Jernbanetorget») — ingen rader skjules, ingen navigasjon. Reisen brukeren selv har startet (`state.jny`) har sitt eget merke (ui/chip.js) og dekkes ikke dobbelt.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { turAv, hent, registrerBeregner, beregn, AVVIST_OMBORD, _tilbakestill } from '../src/ombordTilstand.js';
import { turMerkeHtml, oppdaterTurMerker, TUR_MERKE_IDER } from '../src/ui/turMerke.js';
import { state } from '../src/state.js';

const k = (nøkkel = 'SJ:1', linje = '3', front = 'Kolsås') => ({ nøkkel, linje, front, farge: 'EC700C' });
const snap = (o = {}) => ({ nå: 1, dom: { kind: 'vet-ikke', grunn: 'x', kandidater: [] }, lås: null, påLinja: null, ...o });

describe('turAv: sannsynlig, bekreftet eller ukjent', () => {
  it('lås: gjettet er sannsynlig; sikker, valgt og reise er bekreftet', () => {
    expect(turAv(snap({ lås: { k: k(), kilde: 'gjettet' } }))).toEqual({ nøkkel: 'SJ:1', linje: '3', front: 'Kolsås', bekreftelse: 'sannsynlig' });
    for (const kilde of ['sikker', 'valgt', 'reise']) expect(turAv(snap({ lås: { k: k(), kilde } })).bekreftelse).toBe('bekreftet');
  });
  it('ukjent lås-kilde er ukjent, ikke bekreftet (ukjent er ikke ja)', () => { expect(turAv(snap({ lås: { k: k(), kilde: 'noe-nytt' } })).bekreftelse).toBe('ukjent'); });
  it('uten lås: dom «ombord» med én kandidat er sannsynlig; tvil og «vet ikke» identifiserer ingen tur', () => {
    expect(turAv(snap({ dom: { kind: 'ombord', kandidater: [k('SJ:9', '76', 'Bogerud')] } }))).toMatchObject({ nøkkel: 'SJ:9', bekreftelse: 'sannsynlig' });
    expect(turAv(snap({ dom: { kind: 'ombord-tvil', kandidater: [k(), k('SJ:2')] } }))).toBeNull();
    expect(turAv(snap({ dom: { kind: 'ombord', kandidater: [k(), k('SJ:2')] } }))).toBeNull();   // to kandidater: appen velger ikke (selv om dommen skulle si «ombord»)
    expect(turAv(snap())).toBeNull(); expect(turAv(null)).toBeNull();
  });
  it('låsen går foran dommen', () => {
    expect(turAv(snap({ lås: { k: k('SJ:1'), kilde: 'sikker' }, dom: { kind: 'ombord', kandidater: [k('SJ:2')] } })).nøkkel).toBe('SJ:1');
  });
});

describe('turMerkeHtml', () => {
  it('bekreftet og sannsynlig har hver sin ordlyd; ingenting uten tur', () => {
    expect(turMerkeHtml({ nøkkel: 'a', linje: '3', front: 'Kolsås', bekreftelse: 'bekreftet' })).toContain('du sitter på 3 mot Kolsås');
    expect(turMerkeHtml({ nøkkel: 'a', linje: '3', front: 'Kolsås', bekreftelse: 'sannsynlig' })).toContain('ser ut som du er på 3 mot Kolsås');
    expect(turMerkeHtml(null)).toBe(''); expect(turMerkeHtml({ nøkkel: 'a', linje: '3', front: 'X', bekreftelse: 'ukjent' })).toBe('');
  });
  it('escaper tekst og har en «nei»-knapp', () => {
    const h = turMerkeHtml({ nøkkel: 'a"b', linje: '<3>', front: 'A&B', bekreftelse: 'bekreftet' });
    expect(h).not.toContain('<3>'); expect(h).toContain('A&amp;B'); expect(h).toContain('data-tur-nei');
  });
});

describe('oppdaterTurMerker tegner i elementene', () => {
  beforeEach(() => {
    _tilbakestill(); state.jny = null;
    document.body.innerHTML = TUR_MERKE_IDER.map(id => '<div id="' + id + '" hidden></div>').join('');
  });
  const medTur = kilde => { registrerBeregner(() => snap({ lås: { k: k(), kilde } })); beregn(Date.now()); };
  it('viser merket i alle elementene når du sitter på en tur og ingen reise er startet', () => {
    medTur('sikker'); oppdaterTurMerker();
    for (const id of TUR_MERKE_IDER) { const el = document.getElementById(id); expect(el.hidden).toBe(false); expect(el.textContent).toContain('du sitter på 3 mot Kolsås'); }
  });
  it('skjuler det når brukeren har startet en reise (reisen har sitt eget merke) og når turen er borte', () => {
    medTur('sikker'); state.jny = { legs: [] }; oppdaterTurMerker();
    for (const id of TUR_MERKE_IDER) expect(document.getElementById(id).hidden).toBe(true);
    state.jny = null; registrerBeregner(() => snap()); beregn(Date.now()); oppdaterTurMerker();
    for (const id of TUR_MERKE_IDER) expect(document.getElementById(id).hidden).toBe(true);
  });
  it('«nei» avviser turen i den delte tilstanden (samme som × i Auto-reise)', () => {
    medTur('gjettet'); oppdaterTurMerker();
    document.querySelector('#' + TUR_MERKE_IDER[0] + ' [data-tur-nei]').click();
    expect(AVVIST_OMBORD.has('SJ:1')).toBe(true);
  });
});

describe('koblingen', () => {
  const html = readFileSync('index.html', 'utf8'), css = readFileSync('src/style/settings.css', 'utf8');
  it('elementene finnes, og Reisekort-merket følger kortformen', () => {
    for (const id of ['board-tur', 'rk-tur']) expect(html).toContain('id="' + id + '"');
    expect(css).toMatch(/#v-auto:not\(\.reisekort\) #rk-tur\{display:none!important\}/);
  });
  it('scheduler og hvorErDu bruker feltet', () => {
    expect(readFileSync('src/scheduler.js', 'utf8')).toMatch(/oppdaterTurMerker\(\)/);
    expect(readFileSync('src/geo.js', 'utf8')).toMatch(/tur: turAv\(s\)/);
  });
});
