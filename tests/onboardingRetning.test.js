/** Onboarding side 3: «Hvor skal du nå?» (v1.218.650). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { visRetningsside, førsteRad, radTekst, retningsKort, retningssideHtml, RETNING_SETT_KEY } from '../src/onboardingRetning.js';

const NÅ = Date.parse('2026-12-22T12:10:00+01:00'), M = m => new Date(NÅ + m * 60000).toISOString();
const tp = (gåMin, ankMin, kode = '3', front = 'Kolsås', fra = 'Mortensrud', mode = 'metro') => ({ expectedEndTime: M(ankMin), legs: [
  { mode: 'foot', expectedStartTime: M(gåMin - 5), expectedEndTime: M(gåMin) },
  { mode, expectedStartTime: M(gåMin), expectedEndTime: M(ankMin), serviceJourney: { line: { publicCode: kode } }, fromPlace: { name: fra }, fromEstimatedCall: { destinationDisplay: { frontText: front } } }] });

describe('når siden vises', () => {
  const ok = { gps: true, besvart: true, sett: false, side2Vist: true };
  it('bare med GPS, besvart side 2, ikke sett, og side 2 vist i økta', () => {
    expect(visRetningsside(ok)).toBe(true);
    for (const k of ['gps', 'besvart', 'side2Vist']) expect(visRetningsside({ ...ok, [k]: false })).toBe(false);
    expect(visRetningsside({ ...ok, sett: true })).toBe(false);
  });
});
describe('kortene', () => {
  it('reisen som er tidligst framme blant de du rekker; passerte hoppes over', () => {
    const r = førsteRad([tp(-30, 5, '9'), tp(10, 40, '5'), tp(8, 30, '3')], NÅ);
    expect(r.kode).toBe('3'); expect(r.front).toBe('Kolsås'); expect(r.fra).toBe('Mortensrud');
    expect(førsteRad([tp(-30, 5)], NÅ)).toBeNull(); expect(førsteRad('henter', NÅ)).toBeNull(); expect(førsteRad([{ legs: [{ mode: 'foot' }] }], NÅ)).toBeNull();
  });
  it('rad i tavlas språk: linje, retning, fra, går, framme', () => {
    const t = radTekst(førsteRad([tp(8, 30)], NÅ));
    expect(t).toMatch(/^3 mot Kolsås fra Mortensrud · går \d\d:\d\d · framme \d\d:\d\d$/);
    expect(radTekst(null)).toBe('');
  });
  it('bare retninger med svar: ingen tomme kort', () => {
    expect(retningsKort({ nå: NÅ })).toEqual([]);
    expect(retningsKort({ mot: [tp(8, 30)], nå: NÅ }).map(k => k.id)).toEqual(['mot']);
    const h = { kode: '81', går: NÅ + 5 * 60000, fraNavn: 'Stenbråten', framme: NÅ + 30 * 60000 };
    const k = retningsKort({ mot: [tp(8, 30)], hjem: h, nå: NÅ });
    expect(k.map(x => x.id)).toEqual(['mot', 'hjem']); expect(k[1].rad).toMatch(/^linje 81 fra Stenbråten · går \d\d:\d\d · framme/);
    expect(retningsKort({ hjem: { ...h, går: NÅ - 5 * 60000 }, nå: NÅ })).toEqual([]);
    expect(retningsKort({ hjem: { ...h, kode: '' }, nå: NÅ })).toEqual([]);
  });
  it('siden: ett kort per retning, «vis alt» alltid, tekst escapes', () => {
    const h = retningssideHtml([{ id: 'mot', tittel: 'Mot <sentrum>', rad: 'a & b' }]);
    expect(h).toContain('Hvor skal du <span>nå?</span>'); expect(h).toContain('data-ret-valg="mot"'); expect(h).toContain('data-ret-valg="alle"');
    expect(h).toContain('Mot &lt;sentrum&gt;'); expect(h).toContain('a &amp; b');
  });
});
describe('ekte form fra Entur (v1.218.651)', () => {
  it('linjekoden står under serviceJourney.line; leg.line er bare reserve', () => {
    expect(førsteRad([tp(8, 30, 'L1')], NÅ).kode).toBe('L1');
    const reserve = tp(8, 30); delete reserve.legs[1].serviceJourney; reserve.legs[1].line = { publicCode: '81' };
    expect(førsteRad([reserve], NÅ).kode).toBe('81');
    expect(radTekst(førsteRad([tp(8, 30, 'L1', 'Blystadlia', 'Skedsmovollen')], NÅ))).toMatch(/^L1 mot Blystadlia fra Skedsmovollen/);
  });
  it('fiksturformen følger spørringen', () => { expect(readFileSync('src/api/queries.js', 'utf8')).toContain('serviceJourney{id line{id publicCode'); });
  it('tittelen får stor forbokstav', () => { expect(retningsKort({ mot: [tp(8, 30)], motTittel: 'mot Lillestrøm/Oslo sentrum', nå: NÅ })[0].tittel).toBe('Mot Lillestrøm/Oslo sentrum'); });
});

describe('koblingen', () => {
  const auto = readFileSync('src/views/auto.js', 'utf8');
  it('nøkkelen følger profilen (slettes med «slett alt»)', () => { expect(RETNING_SETT_KEY).toBe('t.onbRetningSett'); expect(readFileSync('src/storage.js', 'utf8')).toContain("'t.onbRetningSett'"); });
  it('side 2 åpner for side 3; siden kommer etter faste stopp; tom side tilbys ikke; trykk lagrer chipvalget', () => {
    expect(auto).toMatch(/function _settOnbSide\(på\) \{\n  if \(på && _fasteVist\) _onb2Vist = true;/);
    expect(auto).toMatch(/_fasteVist = false;[^\n]*\n  if \(_tegnRetningSide\(el, nå\)\) return;/);
    expect(auto).toMatch(/if \(!kort\.length\) \{ ferdig\(\); _settOnbSide\(false\); return false; \}/);
    expect(auto).toMatch(/_atRetning = v; if \(v !== 'alle'\) _lagreRetning\(v\);/);
    expect(auto).toMatch(/hvorErDu\(\)\.gps && !hvorErDu\(\)\.valgt/);
    expect(auto).toMatch(/nå - _retVentFra < ONB_VENT_MS/);
  });
});
