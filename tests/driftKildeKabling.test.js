// Drift-målingen skal vite HVILKEN skjerm som flytter gangruta (v1.218.625).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';

const hendelser = [];
vi.mock('../src/api/driftmaling.js', () => ({ driftHendelse: (...a) => hendelser.push(a) }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn(), setDot: vi.fn() }));
vi.mock('../src/api/walkApproach.js', () => ({ approachRoute: vi.fn(() => Promise.resolve({ latlngs: [], src: 'x', metres: 1 })) }));

import { ensureApproach, resetApproach } from '../src/api/approach.js';

const FRA = { lat: 59.9, lon: 10.7 }, A = { lat: 59.9030, lon: 10.7 }, B = { lat: 59.9030, lon: 10.7040 };
beforeEach(() => { hendelser.length = 0; resetApproach(); });

describe('ensureApproach → driftHendelse: kilde og årsak', () => {
  it('A→B→A mellom to skjermer gir TILBAKE (ikke MÅL), og hver hendelse bærer sin kilde', () => {
    ensureApproach(FRA, A, 'auto'); ensureApproach(FRA, B, 'tavle'); ensureApproach(FRA, A, 'auto');
    expect(hendelser.map(h => [h[0], h[2], h[3]])).toEqual([['walkKey', 'FØRSTE', 'auto'], ['walkKey', 'MÅL', 'tavle'], ['walkKey', 'TILBAKE', 'auto']]);
  });
  it('uten kilde: «ukjent»; uendret nøkkel gir ingen hendelse', () => {
    ensureApproach(FRA, A); ensureApproach(FRA, A);
    expect(hendelser).toHaveLength(1); expect(hendelser[0][3]).toBe('ukjent');
  });
});
describe('hver skjerm sender sin kilde', () => {
  const les = f => readFileSync(f, 'utf8');
  it('auto, valgt reise og tavla', () => {
    expect(les('src/views/auto.js')).toMatch(/ensureApproach\(!_lås && hvorErDu\(\)\.gangGjelder \? userPos : null, _pl \? \{ lat: _pl\.lat, lon: _pl\.lon \} : _stop, 'auto'\)/);
    expect(les('src/views/selected.js')).toMatch(/: null, 'valgt',\n\s*\{ strupet:/);
    expect(les('src/views/board.js')).toMatch(/ensureApproach\(fromLL, stopLL, 'tavle'\)/);
  });
});
