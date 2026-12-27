// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { radStederTekst } from '../src/ui/vedMålet.js';
import { tavleRadHtml } from '../src/ui/tavleRad.js';
import { radAnkomst } from '../src/ui/stoppVelger.js';
const ank = { navn: 'Støren', ms: Date.now() + 600000, id: 'NSR:S', lat: 63.03, lon: 10.28 };
const v = { status: 'ok', steder: [{ gruppe: 'kultur', name: 'a' }, { gruppe: 'kultur', name: 'b' }, { gruppe: 'mat', name: 'c' }] };
describe('Ved målet: trinn 1 (avgangsraden) og 3 (Underveis) (v1.218.719)', () => {
  it('radStederTekst: bare fra cache, «☕ 2 · 🍽 1»; tom uten svar, feil, grupper eller koordinater', () => {
    const cache = vi.fn(() => v);
    expect(radStederTekst(ank, ['kultur', 'mat'], cache)).toBe('🍽 1 · 🎭 2'); expect(cache).toHaveBeenCalledTimes(1);
    expect(radStederTekst(ank, ['kultur'], () => null)).toBe(''); expect(radStederTekst(ank, ['kultur'], () => ({ status: 'feil', steder: v.steder }))).toBe('');
    expect(radStederTekst(ank, [], cache)).toBe(''); expect(radStederTekst({ ...ank, lat: null }, ['kultur'], cache)).toBe(''); expect(radStederTekst(null, ['kultur'], cache)).toBe('');
  });
  it('radAnkomst bærer id og koordinater', () => {
    const k = (id, name, lat, min) => ({ quay: { id: 'Q' + id, stopPlace: { id, name, latitude: lat, longitude: 10.3 } }, aimedArrivalTime: new Date(Date.now() + min * 60000).toISOString() });
    const r = radAnkomst({ serviceJourney: { estimatedCalls: [k('A', 'Fra', 63, 1), k('B', 'Støren', 63.03, 10)] } }, { id: 'A', name: 'Fra' }, [{ name: 'Støren', count: 3 }], Date.now());
    expect(r).toMatchObject({ navn: 'Støren', id: 'B', lat: 63.03, lon: 10.3 });
  });
  it('kilde: raden viser halvlinja bare med ank; auto.js henter aldri for den; Underveis-rader åpner arket', () => {
    const r = readFileSync('src/ui/tavleRad.js', 'utf8'), a = readFileSync('src/views/auto.js', 'utf8'), t = readFileSync('src/views/track.js', 'utf8');
    expect(r).toMatch(/at-ank">til[\s\S]{0,120}x\.stederTekst/);
    expect(a).toMatch(/x\.stederTekst = radStederTekst\(x\.ank, gjeldendeGrupper\(\), \(st, v\) => stederCache\(st, v, nå\)\)/);
    expect(t).toMatch(/data-ved-sted=/); expect(t).toMatch(/åpneStedArk\(document, \{ \.\.\.pl, gruppe: gruppeAv\(pl\.amenity\) \}/);
  });
});
