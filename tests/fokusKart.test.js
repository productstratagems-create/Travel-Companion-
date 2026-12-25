import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fokusKartAktiv, fokusBein, fokusSkjulHoved } from '../src/ui/fokusKart.js';

const A = { stoppId: 'S2', ms: 60000 * 100 };
const ok = { fokus: true, reisekort: true, ombord: false, bil: false, anbefalt: A };

describe('Kartet i Fokus: bare det anbefalte (v1.218.695)', () => {
  it('aktivt bare med Fokus + Reisekort + anbefaling, og ikke om bord eller i bil', () => {
    expect(fokusKartAktiv(ok)).toBe(true);
    expect(fokusKartAktiv({ ...ok, fokus: false })).toBe(false);
    expect(fokusKartAktiv({ ...ok, reisekort: false })).toBe(false);
    expect(fokusKartAktiv({ ...ok, ombord: true })).toBe(false);
    expect(fokusKartAktiv({ ...ok, bil: true })).toBe(false);
    expect(fokusKartAktiv({ ...ok, anbefalt: null })).toBe(false);
    expect(fokusKartAktiv({ ...ok, anbefalt: {} })).toBe(false);
    expect(fokusKartAktiv()).toBe(false);
  });
  it('beina: bare den anbefalte avgangens minutt, fra ankerstoppet', () => {
    const b = [{ id: 1, ms: A.ms + 5000 }, { id: 2, ms: A.ms + 600000 }];
    expect(fokusBein(b, { ...A, stoppId: 'S1' }, 'S1').map(x => x.id)).toEqual([1]);
  });
  it('går anbefalingen fra et ANNET stopp enn ankeret: ingen bein (de er ankerets, ikke kortets)', () => {
    expect(fokusBein([{ id: 1, ms: A.ms }], A, 'S1')).toEqual([]);
  });
  it('ingen passende bein: tomt, ikke «alle» (relevant per kortet går foran aldri tomt)', () => {
    const b = [{ id: 2, ms: A.ms + 600000 }];
    expect(fokusBein(b, { ...A, stoppId: 'S1' }, 'S1')).toEqual([]);
    expect(fokusBein(b, { stoppId: 'S1' }, 'S1')).toEqual([]);
    expect(fokusBein(null, A, 'S1')).toEqual([]);
  });
  it('hovedstoppet skjules bare når anbefalingen går fra et annet stopp', () => {
    expect(fokusSkjulHoved(true, A, { id: 'S1' })).toBe(true);
    expect(fokusSkjulHoved(true, A, { id: 'S2' })).toBe(false);
    expect(fokusSkjulHoved(false, A, { id: 'S1' })).toBe(false);
    expect(fokusSkjulHoved(true, null, { id: 'S1' })).toBe(false);
  });
  it('auto.js bruker dem: andre stopp, bein og nøkkel følger Fokus', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s).toContain("fokusKartAktiv({ fokus: fokusPå()");
    expect(s).toContain('const _andre = _fkAkt ? [] : others;');
    expect(s).toContain('_andre.forEach(s => {\n    if (s.lat == null) return;');
    expect(s).toContain('if (_fkAkt) bein = fokusBein(bein, _anbKart, _stop && _stop.id);');
    expect(s).toContain("+ '|fk' + (_fkAkt ?");
    expect(s).toContain('if (_skjulHoved) {');
    expect(s).toContain('[userPos, _skjulHoved ? _altStopp() : _stop, ..._andre]');   // rammen: deg + kortets stopp, ikke ankeret som er skjult
  });
});
