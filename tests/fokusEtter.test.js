/** Fokusvisning: fra avstigning til framme, fem faser, og kortene skjules i «vis alt» (v1.218.648–649). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fokusEtterHtml, etterFase, FRAMME_M, VED_M, GIKK_MS } from '../src/ui/fokusEtter.js';
import { AT_STOP_M } from '../src/api/approach.js';

const NÅ = Date.parse('2026-12-22T11:20:00+01:00');
const E = (o = {}) => ({ stopp: { name: 'Jernbanetorget' }, gangMin: 3, bytte: { kode: '81', front: 'Ullevål', ms: NÅ + 12 * 60000, spor: '4', pos: { lat: 1, lon: 1 } }, slutt: false, mål: null, målPos: null, ...o });
const SLUTT = (o = {}) => E({ bytte: null, slutt: true, mål: 'Torget', gangMin: 5, målPos: { lat: 2, lon: 2 }, ...o });
const P = (avstM, igjenMin, grå = false) => ({ avstM, igjenMin, grå });

describe('én definisjon av fasene', () => {
  it('bytte → ved (innen stoppradius) → gikk (først etter sanntidsmargin)', () => {
    expect(etterFase({ etter: E(), nå: NÅ, pos: P(500, 6) })).toBe('bytte');
    expect(etterFase({ etter: E(), nå: NÅ, pos: P(VED_M, 1) })).toBe('ved');
    expect(etterFase({ etter: E(), nå: NÅ, pos: P(VED_M + 1, 1) })).toBe('bytte');
    const ms = E().bytte.ms;
    expect(etterFase({ etter: E(), nå: ms + GIKK_MS, pos: P(5, 0) })).toBe('ved');
    expect(etterFase({ etter: E(), nå: ms + GIKK_MS + 1, pos: P(5, 0) })).toBe('gikk');
  });
  it('siste strekk → framme innen FRAMME_M; aldri framme uten pålitelig posisjon', () => {
    expect(etterFase({ etter: SLUTT(), nå: NÅ, pos: P(200, 3) })).toBe('strekk');
    expect(etterFase({ etter: SLUTT(), nå: NÅ, pos: P(FRAMME_M, 0) })).toBe('framme');
    expect(etterFase({ etter: SLUTT(), nå: NÅ, pos: P(FRAMME_M + 1, 0) })).toBe('strekk');
    expect(etterFase({ etter: SLUTT(), nå: NÅ, pos: P(5, 0, true) })).toBe('strekk');
    expect(etterFase({ etter: SLUTT(), nå: NÅ, pos: null })).toBe('strekk');
    expect(etterFase({ etter: E(), nå: NÅ, pos: P(5, 0, true) })).toBe('bytte');
  });
  it('ingenting å si → null; VED_M følger stoppradiusen', () => {
    expect(etterFase({ etter: null, nå: NÅ })).toBeNull();
    expect(etterFase({ etter: SLUTT({ mål: null }), nå: NÅ })).toBeNull();
    expect(VED_M).toBe(AT_STOP_M);
  });
});

describe('kortet i hver fase', () => {
  it('bytte: linje, retning, når, spor og gange, hver én gang', () => {
    const h = fokusEtterHtml({ etter: E(), nå: NÅ, pos: P(600, 9) });
    expect(h).toContain('Du gikk av ved <b>Jernbanetorget</b>'); expect(h).toContain('<b>81</b>'); expect(h).toContain('mot Ullevål');
    expect(h).toContain('om 12 min'); expect(h).toContain('spor 4'); expect(h).toContain('9 min å gå');
    expect(h.split('Jernbanetorget').length - 1).toBe(1); expect(h).toContain('data-etter="bytte"'); expect(h).not.toContain('fh-stram');
  });
  it('«gå nå» (stram ramme) når tiden til avgang er brukt opp av gangen', () => {
    const h = fokusEtterHtml({ etter: E({ bytte: { ...E().bytte, ms: NÅ + 5 * 60000 } }), nå: NÅ, pos: P(400, 6) });
    expect(h).toContain('<b>gå nå</b>'); expect(h).toContain('fh-tall fh-stram'); expect(h).toContain('til 81 mot Ullevål');
    expect(fokusEtterHtml({ etter: E(), nå: NÅ, pos: P(400, 6) })).not.toContain('gå nå');
    const grense = ms => fokusEtterHtml({ etter: E({ bytte: { ...E().bytte, ms: NÅ + ms * 60000 } }), nå: NÅ, pos: P(400, 6) });
    expect(grense(6)).toContain('gå nå'); expect(grense(7)).not.toContain('gå nå');
  });
  it('ved stoppet: «du er ved stoppet», ikke gangtid; gikk: «bussen gikk», ingen «om N min»', () => {
    const v = fokusEtterHtml({ etter: E(), nå: NÅ, pos: P(30, 0) });
    expect(v).toContain('du er ved stoppet · går'); expect(v).not.toContain('å gå'); expect(v).not.toContain('gå nå');
    const g = fokusEtterHtml({ etter: E({ bytte: { ...E().bytte, ms: NÅ - 5 * 60000 } }), nå: NÅ, pos: P(30, 0) });
    expect(g).toContain('bussen gikk'); expect(g).not.toContain('om '); expect(g).toContain('data-etter="gikk"');
  });
  it('siste strekk: N min igjen fra posisjonen; uten posisjon opprinnelig gangtid', () => {
    expect(fokusEtterHtml({ etter: SLUTT(), nå: NÅ, pos: P(250, 3) })).toContain('<b>3</b><small>min igjen</small>');
    const u = fokusEtterHtml({ etter: SLUTT(), nå: NÅ, pos: null });
    expect(u).toContain('<b>5</b><small>min gange</small>'); expect(u).toContain('til Torget');
    expect(fokusEtterHtml({ etter: SLUTT(), nå: NÅ, pos: P(250, 3, true) })).toContain('min gange');
  });
  it('framme: «Du er framme» med målet', () => {
    const h = fokusEtterHtml({ etter: SLUTT(), nå: NÅ, pos: P(10, 0) });
    expect(h).toContain('Du er framme'); expect(h).toContain('<b>Torget</b>'); expect(h).not.toContain('min igjen'); expect(h).toContain('data-etter="framme"');
  });
  it('tier når appen ikke vet noe; ukjent spor/tid utelates', () => {
    expect(fokusEtterHtml({ etter: null, nå: NÅ })).toBe('');
    expect(fokusEtterHtml({ etter: E({ bytte: null, slutt: false }), nå: NÅ })).toBe('');
    const h = fokusEtterHtml({ etter: E({ bytte: { kode: '81', front: '', ms: null, spor: null, pos: null }, gangMin: null }), nå: NÅ, pos: null });
    expect(h).not.toContain('går '); expect(h).not.toContain('spor'); expect(h).not.toContain('å gå');
  });
});

describe('koblingen i auto.js og «vis alt»', () => {
  const auto = readFileSync('src/views/auto.js', 'utf8'), css = readFileSync('src/style/fokus.css', 'utf8');
  it('kortet kommer bare ved avstigning ved anbefalt stopp, avløses av andre kort, og framme slipper det', () => {
    expect(auto).toMatch(/stopKey\(e\.stopp\.name \|\| ''\) === stopKey\(_etterAv\.lært\.name \|\| ''\)/);
    expect(auto).toMatch(/_etterAv \|\| _lås \|\| _ombFokusKort\) return ''/);
    expect(auto).toMatch(/nå < _etterAv\.tid \+ AV_VENT_MS\) return ''/);
    expect(auto).toMatch(/const mål = e\.bytte \? e\.bytte\.pos : e\.målPos/);
    expect(auto).toMatch(/nå > _etterAv\.frammeTid \+ FRAMME_VIS_MS\) \{ _etterAv = null; return ''; \}/);
  });
  it('«vis alt» skjuler alle tre kortene', () => {
    for (const k of ['.fokus-handling', '.fokus-ombord', '.fokus-etter']) expect(css).toContain('html[data-fokus-alt="v-auto"] #v-auto ' + k);
    expect(css).toMatch(/#v-auto \.fokus-etter\{display:none\}/);
  });
});
