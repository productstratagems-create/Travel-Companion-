import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { utenEgenTur } from '../src/ui/tavleRad.js';
import { turSjId } from '../src/ombordTilstand.js';

const rad = (sj, ms = 0) => ({ ms, call: { serviceJourney: { id: sj } } });
const kand = (nøkkel, sj) => ({ nøkkel, linje: '3', front: 'Stortinget', call: { serviceJourney: { id: sj } } });

describe('turen du sitter på er ikke en avgang (v1.218.574)', () => {
  it('utenEgenTur fjerner bare akkurat den turen, fra begge lister', () => {
    const del = { ikke: [rad('T3-0940'), rad('T3-0950')], rekker: [rad('T1-0945'), rad('T3-0940')], tomForLokale: true, sisteMs: 5 };
    const ut = utenEgenTur(del, 'T3-0940');
    expect(ut.ikke.map(x => x.call.serviceJourney.id)).toEqual(['T3-0950']);   // neste T3 blir stående
    expect(ut.rekker.map(x => x.call.serviceJourney.id)).toEqual(['T1-0945']);
    expect(ut.tomForLokale).toBe(true); expect(ut.sisteMs).toBe(5);
    expect(utenEgenTur(del, null)).toBe(del);
  });
  it('turSjId: låst tur eller én kandidat (sannsynlig/bekreftet); ellers null', () => {
    const k = kand('n1', 'T3-0940');
    expect(turSjId({ lås: { k, kilde: 'sikker' }, dom: null })).toBe('T3-0940');
    expect(turSjId({ lås: { k, kilde: 'gjettet' }, dom: null })).toBe('T3-0940');
    expect(turSjId({ lås: null, dom: { kind: 'ombord', kandidater: [k] } })).toBe('T3-0940');
    expect(turSjId({ lås: null, dom: { kind: 'ombord-tvil', kandidater: [k, kand('n2', 'B')] } })).toBeNull();   // tvil: ingen tur utpekt
    expect(turSjId({ lås: null, dom: { kind: 'vet-ikke', kandidater: [] } })).toBeNull();
    expect(turSjId({ lås: { k, kilde: 'merkelig' }, dom: null })).toBeNull();   // ukjent bekreftelse: ingen påstand
    expect(turSjId(null)).toBeNull();
  });
  it('Reisekort/Auto-tavle bruker det, men ikke når en reise er startet (egen flyt)', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s).toMatch(/const del = utenEgenTur\(tavleDel\([^\n]*state\.jny \? null : turSjId\(hentOmbord\(\)\)\)/);
  });
});
