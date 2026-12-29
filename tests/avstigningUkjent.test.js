/** v1.218.752: avstigningen sier hva den ikke vet (jobbover/hjemover). Stillhet leses som «alt er i orden». */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { avstigningTilstand, LETER_FORSINKELSE_MS } from '../src/avstigningUkjent.js';
import { anbefalingKortHtml } from '../src/ui/anbefalingKort.js';
import { fokusHandlingHtml } from '../src/ui/fokusHandling.js';

const OK = { retning: 'jobb', harForetrukket: true, søkFinnes: true, v: { status: 'foretrukket', anbefalt: { name: 'X', framme: 1 } }, kjent: false, ventetMs: 0 };
const t = o => avstigningTilstand({ ...OK, ...o });
describe('avstigningTilstand', () => {
  it('kjent avstigning: ingen linje', () => { expect(t({ kjent: true })).toBeNull(); });
  it('bare jobb og hjem: aldri mot sentrum, alle, mot', () => { for (const r of ['alle', 'mot', 'sentrum', '']) expect(t({ retning: r, harForetrukket: false })).toBeNull(); });
  it('ingen foretrukket sted', () => {
    expect(t({ harForetrukket: false })).toMatchObject({ tilstand: 'ingen-sted', tekst: 'Velg hvor du går av mot jobb' });
    expect(t({ retning: 'hjem', harForetrukket: false })).toMatchObject({ tilstand: 'ingen-sted', tekst: 'Velg hvor du går av hjemover' });
  });
  it('søket pågår: først etter forsinkelsen, så rolig', () => {
    expect(t({ søkFinnes: false, v: null, ventetMs: LETER_FORSINKELSE_MS - 1 })).toBeNull();
    expect(t({ søkFinnes: false, v: null, ventetMs: LETER_FORSINKELSE_MS })).toMatchObject({ tilstand: 'leter', tekst: 'Leter etter hvor du går av …' });
  });
  it('fant ingen reise', () => {
    expect(t({ v: { status: 'ingen-data', anbefalt: null } })).toMatchObject({ tilstand: 'ingen-reise', tekst: 'Fant ingen reise til jobb herfra' });
    expect(t({ retning: 'hjem', v: { status: 'foretrukket-uten-reise', anbefalt: {} } })).toMatchObject({ tekst: 'Fant ingen reise hjem herfra' });
  });
  it('annen tur enn den anbefalte', () => {
    expect(t({})).toMatchObject({ tilstand: 'annen-tur', tekst: 'Vet ikke hvor denne går av mot jobb' });
    expect(t({ retning: 'hjem' })).toMatchObject({ tekst: 'Vet ikke hvor denne går av hjemover' });
  });
});
describe('tegnes på kortet og i fokusboksen', () => {
  const nå = Date.parse('2026-11-22T21:00:00+01:00');
  const rad = { d: { frontText: 'Kolsås', lines: [{ code: '3', mode: 'metro' }] }, ms: nå + 9 * 60000, call: {}, rekker: true, herNavn: 'Mortensrud', gang: 2, gåOm: 7 };
  const a = { rad, alternativer: [], grunn: 'første-du-rekker' };
  it('kortet', () => {
    const h = anbefalingKortHtml({ a, i: 0, margin: null, nå, avUkjent: 'Velg hvor du går av mot jobb' });
    expect(h).toContain('class="anb-av-ukjent"'); expect(h).toContain('Velg hvor du går av mot jobb');
    expect(anbefalingKortHtml({ a, i: 0, margin: null, nå })).not.toContain('anb-av-ukjent');
  });
  it('fokusboksen', () => {
    const h = fokusHandlingHtml({ a, nå, fase: '', avUkjent: 'Leter etter hvor du går av …' });
    expect(h).toContain('fh-av-ukjent'); expect(h).toContain('Leter etter hvor du går av');
  });
  it('kilden: auto.js bruker modulen og sender den videre', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s).toMatch(/avstigningTilstand\(/); expect(s.match(/avUkjent: _avUkjent/g).length).toBe(1); expect(s).toContain("avUkjent: første ? _avUkjent : ''");   // v1.218.770: fokuskortene via `ett(...)`, bare første kort; expect(s).toMatch(/meld, avUkjent: _avUkjent \}\)/);
  });
});

/* v1.218.753: REPRODUKSJON. v1.218.752 kalte foretrukket(_atRetning) for alle retninger; foretrukket('alle') kaster, og lista ble aldri tegnet («Henter avganger …»). */
import { foretrukket } from '../src/reisekontekst.js';
describe('foretrukket kastes ikke for retningene som ikke er en kontekst', () => {
  it('fella: foretrukket("alle") kaster', () => { expect(() => foretrukket('alle')).toThrow(/ukjent reisekontekst/); });
  it('auto.js kaller foretrukket(_atRetning) bare bak jobb/hjem-vakta', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s).toMatch(/const _avKontekst = _atRetning === 'jobb' \|\| _atRetning === 'hjem';/);
    const linjer = s.split('\n').filter(l => /foretrukket\(_atRetning\)/.test(l));
    expect(linjer.length).toBeGreaterThan(0);
    for (const l of linjer) expect(l, l).toMatch(/_avKontekst &&/);
  });
});
