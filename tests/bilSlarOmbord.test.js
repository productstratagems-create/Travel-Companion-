// v1.218.788: «siste brukerutsagn gjelder» — bekreftet bil slår appens ombord-tolkning (bil langs en busslinje er ikke buss).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { bilTilstand, kollektivGjelder } from '../src/bilModus.js';

const NÅ = 1_800_000_000_000;
const svar = { mode: 'bil', tid: NÅ - 60_000, sist: NÅ - 1000 };

describe('kollektivGjelder: én definisjon', () => {
  it('bekreftet bil + lås/ombord: ikke kollektiv (REPRO: i dag vant låsen og kjøremodus falt)', () => {
    expect(kollektivGjelder({ bilFast: true, lås: true, ombord: false, jny: false })).toBe(false);
    expect(kollektivGjelder({ bilFast: true, lås: false, ombord: true, jny: false })).toBe(false);
  });
  it('din egen reise («Reis») slår bil: nyere beskjed', () => expect(kollektivGjelder({ bilFast: true, lås: false, ombord: false, jny: true })).toBe(true));
  it('uten bekreftet bil som før', () => {
    expect(kollektivGjelder({ bilFast: false, lås: true, ombord: false, jny: false })).toBe(true);
    expect(kollektivGjelder({ bilFast: false, lås: false, ombord: true, jny: false })).toBe(true);
    expect(kollektivGjelder({ bilFast: false, lås: false, ombord: false, jny: false })).toBe(false);
  });
  it('gir bil i bilTilstand selv om appen har en lås', () => {
    const kollektiv = kollektivGjelder({ bilFast: true, lås: true, ombord: true, jny: false });
    expect(bilTilstand({ iFart: true, kollektiv, svar, sistFart: NÅ, nå: NÅ })).toBe('bil');
  });
});

describe('kildebinding i auto.js', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  const i = s.indexOf('function _påLinjaMedLåsRå'), j = s.indexOf('const dom = _ombordDom(nå);', i);
  const vakt = s.slice(i, j);
  it('vakten står før ombord-dommen og slipper låsen, melder vet-ikke og hopper over resten', () => {
    expect(i).toBeGreaterThan(0); expect(j).toBeGreaterThan(i);
    expect(vakt).toMatch(/if \(_bilNå\(nå\) === 'bil'\)/);
    expect(vakt).toContain('_lås = null'); expect(vakt).toContain('lagreLås(null, nå)');
    expect(vakt).toContain("kind: 'vet-ikke'"); expect(vakt).toContain("brukerKontekst.meld({ ombord: { kind: 'vet-ikke' } })");
    expect(vakt).toContain('return medVedOgNeste(null, nå, null)');
  });
  it('bilFast avledes av bil-tilstanden uten appens ombord-antakelse (bare din egen reise teller mot)', () => {
    expect(s).toContain("const fast = bilTilstand({ ...delt, kollektiv: !!state.jny }) === 'bil';"); expect(s).toContain('_bilFast = fast;');
  });
  it('_renderBody bruker kollektivGjelder; «Ja» slipper låsen; sporingen er ett sted', () => {
    expect(s).toMatch(/kollektivGjelder\(\{ bilFast: fast, lås: !!lås, ombord: !!ombord, jny: !!state\.jny \}\)/); expect(s).toMatch(/_bilNå\(nå, \{ lås: _lås, ombord: _ombordBekreftet \}\)/);
    expect(s).toMatch(/if \(ja\) \{ _lås = null; lagreLås\(null, Date\.now\(\)\); _låsLagret = ''; \}/);
    expect((s.match(/bilGangTikk\(_bilGang/g) || []).length).toBe(1);
  });
});
