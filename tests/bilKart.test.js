// v1.218.786: bekreftet bil → kartet er rolig (deg + valgfrie nåler), aldri holdeplass-/gangstikart. Én definisjon: bil-tilstanden, ikke «har treff».
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { kartVisning, fokusKartAktiv } from '../src/ui/fokusKart.js';

describe('kartVisning', () => {
  it('bil uten nåler: rolig (REPRO: i dag ble kartet vanlig holdeplasskart her)', () => expect(kartVisning({ bil: true, bilKart: null })).toBe('bil-rolig'));
  it('bil med nåler: nålene', () => expect(kartVisning({ bil: true, bilKart: { nåler: [1] } })).toBe('bil-nåler'));
  it('ikke bil: vanlig, også om en gammel bilKart henger igjen', () => {
    expect(kartVisning({ bil: false, bilKart: null })).toBe('vanlig');
    expect(kartVisning({ bil: false, bilKart: { nåler: [1] } })).toBe('vanlig');
  });
  it('Fokus-kartet er av i bil-modus', () => expect(fokusKartAktiv({ fokus: true, reisekort: true, ombord: false, bil: true, anbefalt: { stoppId: 'x' } })).toBe(false));
});

describe('kildebinding i auto.js', () => {
  const s0 = () => readFileSync('src/views/auto.js', 'utf8'), s = s0();
  it('flagget settes fra bil-tilstanden i begge grener og bestemmer kartet', () => {
    expect(s).toMatch(/let _bilModus = false/);
    expect(s).toMatch(/_bilModus = _bilT === 'bil'/);
    expect(s).toMatch(/kartVisning\(\{ bil: _bilModus, bilKart: _bilKart \}\)/);
    expect(s).toMatch(/bil: _bilModus, anbefalt: _anbKart/);
  });
  it('rolig bilkart returnerer før holdeplass- og gangstikoden', () => {
    const i = s.indexOf("if (_bilVis === 'bil-rolig') {"), j = s.indexOf('KARTET OMBORD: trasé');
    expect(i).toBeGreaterThan(0); expect(i).toBeLessThan(j);
    expect(s.slice(i, s.indexOf('  if (_bilKart) {', i))).toContain('return;');   // akkurat den rolige grenen
  });
  it('rolig kart følger deg, men bare til du har rørt kartet; prikken tegnes', () => {
    const i = s0().indexOf("if (_bilVis === 'bil-rolig') {"), blokk = s0().slice(i, s0().indexOf('return;', i));
    expect(blokk).toMatch(/if \(userPos && !_aUserMoved\) _rammer\(\(\) => _aMap\.setView\(\[c\.lat, c\.lon\]/); expect(blokk).toContain('userDot(_aLayer, userPos');   // sentrert på glidd prikk (v1.218.789)
    expect(blokk).not.toMatch(/drawWalk|drawRoute|drawStopLine|sikreGang/);
  });
  it('gangsti hentes ikke for anbefalte stopp mens du kjører', () => {
    expect(s).toMatch(/!_bilModus && e\.as && !e\.as\.målt/); expect(s).toMatch(/if \(!as\.målt && !_bilModus\) sikreGang/);
  });
});
