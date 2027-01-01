// v1.218.825 — ◎ i Avgangsdetaljer: gangen → stoppet → hele reisen (ikke ut til hele reisen og tilbake til gangen).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { nesteFokus, nesteAvgangFokus, avgangFokusNeste, avgangSyklus } from '../src/ui/kartFokus.js';

describe('syklusen', () => {
  it('REPRODUKSJON: dagens generelle syklus tok første trykk fra gangen ut til hele reisen', () => {
    expect(nesteFokus('utsnitt')).toBe('oversikt');
    expect(nesteAvgangFokus('utsnitt', true)).toBe('spor');   // nå: stoppet
  });
  it('gangen gjelder: gangen → stoppet → hele reisen → gangen', () => {
    expect(nesteAvgangFokus('utsnitt', true)).toBe('spor');
    expect(nesteAvgangFokus('spor', true)).toBe('oversikt');
    expect(nesteAvgangFokus('oversikt', true)).toBe('utsnitt');
  });
  it('gangen gjelder ikke: stoppet ↔ hele reisen, aldri gangen', () => {
    expect(avgangSyklus(false)).toEqual(['spor', 'oversikt']);
    expect(nesteAvgangFokus('oversikt', false)).toBe('spor');
    expect(nesteAvgangFokus('spor', false)).toBe('oversikt');
  });
  it('knappen sier hva neste trykk gir', () => {
    expect(avgangFokusNeste('utsnitt', true)).toBe('stoppet');
    expect(avgangFokusNeste('spor', true)).toBe('hele reisen');
    expect(avgangFokusNeste('oversikt', true)).toBe('gangen til stoppet');
    expect(avgangFokusNeste('oversikt', false)).toBe('stoppet');
    expect(avgangFokusNeste('spor', false)).toBe('hele reisen');
  });
});
describe('kilde', () => {
  const s = readFileSync('src/views/selected.js', 'utf8');
  it('handleren bruker Avgangsdetaljenes syklus, og gangen rammes som startutsnittet', () => {
    expect(s).toContain('_selFokus = nesteAvgangFokus(_selFokus, _selGangGjelder);');
    expect(s).toMatch(/if \(_selFokus === 'utsnitt'\) \{[^\n]*\n\s*const f = startUtsnitt\(hvorErDu\(\)\.ll, harPåstigning \? påstigning : null, approachPoints\(\)\);\n\s*if \(f\) ramme\(_selMap, f, STEG_TAK\['gå'\]/);
  });
  it('«gangen gjelder» settes der kartet bygges, av samme regel som 🚶', () => {
    expect(s).toContain('_selGangGjelder = !!(gå && !avgått && harPåstigning && hvorErDu().ll);');
  });
});
