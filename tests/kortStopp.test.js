import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { kortetsStopp, ankerSkjult, hodeEkstra } from '../src/ui/kortStopp.js';
const s = readFileSync('src/views/auto.js', 'utf8');

describe('kortetsStopp: stoppene bunnkortet navngir (v1.218.697)', () => {
  it('samme stopp overalt: ett stopp', () => {
    const k = kortetsStopp({ ankerId: 'A', hodeId: 'A', anbefaltId: 'A' });
    expect([...k.ids]).toEqual(['A']);
    expect(hodeEkstra(k, 'A')).toBe(null);
  });
  it('hode = anker, anbefalt et annet: begge', () => {
    const k = kortetsStopp({ ankerId: 'A', hodeId: 'A', anbefaltId: 'B' });
    expect([...k.ids].sort()).toEqual(['A', 'B']);
    expect(hodeEkstra(k, 'A')).toBe(null);
  });
  it('hode ≠ anker ≠ anbefalt: hode og anbefalt (ikke ankeret) — hode trenger egen markør', () => {
    const k = kortetsStopp({ ankerId: 'A', hodeId: 'H', anbefaltId: 'B' });
    expect([...k.ids].sort()).toEqual(['B', 'H']);
    expect(hodeEkstra(k, 'A')).toBe('H');
    expect(ankerSkjult(true, k, 'A')).toBe(true);
  });
  it('overskriften navngir anbefalt stopp: ingen ekstra markør', () => {
    expect(hodeEkstra(kortetsStopp({ ankerId: 'A', hodeId: 'B', anbefaltId: 'B' }), 'A')).toBe(null);
  });
  it('uten hode faller kortet tilbake på ankeret; uten anbefaling bare hode', () => {
    expect([...kortetsStopp({ ankerId: 'A' }).ids]).toEqual(['A']);
    expect(kortetsStopp({ ankerId: 'A', hodeId: 'H' }).anbefaltId).toBe(null);
  });
  it('ankeret skjules bare når kartet er filtrert og kortet ikke navngir det', () => {
    const k = kortetsStopp({ ankerId: 'A', hodeId: 'A', anbefaltId: 'B' });
    expect(ankerSkjult(true, k, 'A')).toBe(false);
    expect(ankerSkjult(false, kortetsStopp({ ankerId: 'A', hodeId: 'H' }), 'A')).toBe(false);
  });
  it('auto.js: kartet leser kortetsStopp, tegner hode-markør og den anbefalte linja', () => {
    expect(s).toContain("import { kortetsStopp, ankerSkjult, hodeEkstra } from '../ui/kortStopp.js';");
    expect(s).toContain('const _ks = kortetsStopp({ ankerId: _stop && _stop.id, hodeId: _hodeStoppId, anbefaltId: _anbKart && _anbKart.stoppId });');
    expect(s).toContain('const _skjulHoved = ankerSkjult(_fkAkt, _ks, _stop && _stop.id);');
    expect(s).toContain('const _hodeE = _fkAkt || _reisekort ? hodeEkstra(_ks, _stop && _stop.id) : null;');
    expect(s).toContain('const _anbLinje =');
    expect(s).toContain("+ '|al' + (_anbLinje ?");
    expect(s).toContain("+ '|ks' + [..._ks.ids].join(',')");
    expect(s).toContain('_anbKall = _roAnbV ? _roAnbV.call : null;');
  });
  it('hode-markøren leser gangtiden fra samme funksjon som overskriften (walkMinsTo)', () => {
    const i = s.indexOf('if (_hodeE) {'), blokk = s.slice(i, i + 900);
    expect(blokk).toContain('const w = walkMinsTo(h);');
    expect(s).toContain('const wH = hodeStopp === _stop ? w : walkMinsTo(hodeStopp);');
  });
  it('den anbefalte linja tegnes ikke når en reise er valgt, ved åpen retning, om bord eller i bil (da eier de kartet)', () => {
    const i = s.indexOf('const _anbLinje ='), blokk = s.slice(i, i + 400);
    for (const k of ['!_open', '!_gåHitVis', '!_ombKart', '!_bilModus', '!kortLinje']) expect(blokk).toContain(k);
  });
  it('Reisekort tegner ikke grå prikker for stopp kortet ikke lister', () => {
    expect(s).not.toContain("fillColor: '#64748b', fillOpacity: .85 })");
  });
});
