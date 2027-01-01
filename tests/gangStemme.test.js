// v1.218.833 — stemme, ankomst og svingliste i gåenavigasjonen.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { stemmeTekst, taleFor, norskStemme, si } from '../src/ui/stemme.js';
import { svingListe } from '../src/gangNavigasjon.js';

const LAT = 59.9, LON = 10.7, dLat = m => m / 111320, dLon = m => m / (111320 * Math.cos(LAT * Math.PI / 180));
const rute = [];
for (let k = 0; k <= 4; k++) rute.push([LAT + dLat(50 * k), LON]);
for (let k = 1; k <= 4; k++) rute.push([LAT + dLat(200), LON + dLon(50 * k)]);
for (let k = 1; k <= 4; k++) rute.push([LAT + dLat(200 + 50 * k), LON + dLon(200)]);
const mans = [{ type: 10, begin_shape_index: 4, street_names: ['Munkerudveien'] }, { type: 15, begin_shape_index: 8, street_names: ['Stiveien'] }];
const på = (n) => ({ lat: LAT + dLat(n), lon: LON });

describe('stemmeTekst', () => {
  it('sving med gatenavn, runding, skarp, venstre', () => {
    expect(stemmeTekst({ fase: 'sving', m: 28, pilGrader: 90, gate: 'Munkerudveien' })).toBe('Om 30 meter, ta til høyre inn på Munkerudveien');
    expect(stemmeTekst({ fase: 'sving', m: 118, pilGrader: -90, gate: '' })).toBe('Om 100 meter, ta til venstre');
    expect(stemmeTekst({ fase: 'sving', m: 160, pilGrader: -135, skarp: true, gate: '' })).toBe('Om 150 meter, ta skarpt til venstre');
    expect(stemmeTekst({ fase: 'sving', m: 8, pilGrader: 90, gate: 'X' })).toBe('Nå, ta til høyre inn på X');
  });
  it('framme, avvik, snu; ellers ingenting', () => {
    expect(stemmeTekst({ fase: 'framme' })).toBe('Du er framme'); expect(stemmeTekst({ fase: 'avvik' })).toBe('Finner ny vei');
    expect(stemmeTekst({ fase: 'gå', snu: true })).toBe('Snu deg'); expect(stemmeTekst({ fase: 'gå' })).toBeNull(); expect(stemmeTekst(null)).toBeNull();
  });
});
describe('taleFor', () => {
  const s = { fase: 'sving', id: 'm4', trinn: 'forvarsel', m: 100, pilGrader: 90, gate: '' };
  it('én gang per sving og trinn; ikke for «langt»', () => {
    expect(taleFor(s, null).nøkkel).toBe('m4:forvarsel'); expect(taleFor(s, 'm4:forvarsel')).toBeNull();
    expect(taleFor({ ...s, trinn: 'snart', m: 28 }, 'm4:forvarsel').nøkkel).toBe('m4:snart');
    expect(taleFor({ ...s, trinn: 'langt', m: 300 }, null)).toBeNull();
    expect(taleFor({ fase: 'framme' }, null).nøkkel).toBe('framme'); expect(taleFor({ fase: 'framme' }, 'framme')).toBeNull();
  });
});
describe('norskStemme og si', () => {
  const nb = { lang: 'nb-NO' }, en = { lang: 'en-US' };
  it('velger nb/no/nn, ellers null', () => {
    expect(norskStemme([en, nb])).toBe(nb); expect(norskStemme([{ lang: 'no' }])).toBeTruthy(); expect(norskStemme([{ lang: 'nn_NO' }])).toBeTruthy();
    expect(norskStemme([en, { lang: 'nbx' }])).toBeNull(); expect(norskStemme([])).toBeNull();
  });
  it('si: sier med norsk stemme, ellers false og uten å snakke', () => {
    const speak = vi.fn(), cancel = vi.fn(); class U { constructor(t) { this.text = t; } }
    expect(si('hei', { getVoices: () => [nb], speak, cancel }, U)).toBe(true); expect(speak).toHaveBeenCalledTimes(1); expect(speak.mock.calls[0][0].voice).toBe(nb);
    speak.mockClear(); expect(si('hei', { getVoices: () => [en], speak, cancel }, U)).toBe(false); expect(speak).not.toHaveBeenCalled();
    expect(si('hei', null, null)).toBe(false); expect(si('', { getVoices: () => [nb], speak, cancel }, U)).toBe(false);
  });
});
describe('svingListe', () => {
  it('resten av svingene med avstand, nærmeste først; passerte er borte', () => {
    const l = svingListe({ rute, manøvrer: mans, pos: på(100) });
    expect(l.map(x => x.side)).toEqual(['høyre', 'venstre']); expect(l[0].m).toBe(100); expect(l[1].m).toBeGreaterThan(l[0].m); expect(l[0].gate).toBe('Munkerudveien');
    expect(svingListe({ rute, manøvrer: mans, pos: { lat: LAT + dLat(200), lon: LON + dLon(100) } }).map(x => x.side)).toEqual(['venstre']);
    expect(svingListe({ rute, manøvrer: null, pos: på(0) })).toEqual([]); expect(svingListe({ rute, manøvrer: mans, pos: null })).toEqual([]);
  });
});
describe('kilde: selected.js', () => {
  const s = readFileSync('src/views/selected.js', 'utf8');
  it('stemme bak brukerens trykk, av som standard, stoppes ved slutt', () => {
    expect(s).toContain('_gangStemme = !_gangStemme;'); expect(s).toContain('if (_gangStemme) { const tale = taleFor(t, _gangSistSagt);');
    expect(s).toContain("speechSynthesis.cancel(); } catch { /* */ } }");
    expect(s).toContain("_gangFramTimer = setTimeout(() => { _gangFramTimer = null; if (_gangFør && _gangLukk.fn) _gangLukk.fn(); }, 10000);");
    expect(s).toContain('navigator.vibrate([100, 80, 100])');
    expect(s).toContain("(_gangListeÅpen ? ' open' : '')");
  });
});
