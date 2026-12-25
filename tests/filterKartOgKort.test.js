import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const s = readFileSync('src/views/auto.js', 'utf8');
const fn = (navn) => { const i = s.indexOf('function ' + navn); return s.slice(i, s.indexOf('\n}\n', i) + 3); };

describe('Filter og knapper: samme retninger i bunnkort og kart (v1.218.698)', () => {
  it('én definisjon: transportmiddel-filter, linjefilter, så hurtigvalg', () => {
    const f = fn('_synligeRetninger');
    expect(f).toContain('filtrerRetninger(alleDirs, _skjulteModi())');
    expect(f).toContain('utenSkjulteLinjerRetninger(');
    expect(f).toContain('_skjulteLinjer()');
    expect(f).toContain('groupDirections(_atEkstra, nå)');
    expect(fn('_kortRetninger')).toContain('_iRetning(_synligeRetninger(nå), nå).filter(_passerRekkeDir)');
  });
  it('bunnkortet leser definisjonen (synlige)', () => {
    expect(s).toContain('const synlige = _synligeRetninger(nå, alleDirs);');
  });
  it('kartet leser den: symboler, bein og plattformlinjer', () => {
    expect(s).toContain('dirs: _kortRetninger(), tavleStopp: _stop');
    expect(s).toContain('edderkoppBein(_kortRetninger(), _tavle().name');
    expect(s).toContain('plattformLinjer(_kortRetninger().map(d => d.call)');
  });
  it('kartet bruker ikke lenger ufiltrerte retninger til det det tegner', () => {
    const r = s.slice(s.indexOf('function _renderMap'), s.indexOf('function _renderMap') + 30000);
    expect(r).not.toContain('_iRetning(_dirs)');
  });
  it('kartnøkkelen tegner på nytt når linjefilter, utvidelse eller hurtigvalg endres', () => {
    expect(s).toContain("'|l' + [..._skjulteLinjer()].join() + '|x' + _atEkstra.length + '|rv'");
    expect(s).toContain("+ '|r' + (_autoTavle ? _atRetning : '-')");
    expect(s).toContain("'|s' + [..._skjulteModi()].join()");
  });
});
