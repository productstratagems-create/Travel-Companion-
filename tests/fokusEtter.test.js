/** Fokusvisning: kortet etter avstigning, og kortene skjules i «vis alt» (v1.218.648). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fokusEtterHtml } from '../src/ui/fokusEtter.js';

const NÅ = Date.parse('2026-12-22T11:20:00+01:00');
const E = (o = {}) => ({ stopp: { name: 'Jernbanetorget' }, gangMin: 3, bytte: { kode: '81', front: 'Ullevål', ms: NÅ + 12 * 60000, spor: '4' }, slutt: false, mål: null, ...o });
describe('kortet etter avstigning', () => {
  it('bytte: linje, retning, når, spor og gange, hver én gang', () => {
    const h = fokusEtterHtml({ etter: E(), nå: NÅ });
    expect(h).toContain('Du gikk av ved <b>Jernbanetorget</b>');
    expect(h).toContain('<b>81</b>'); expect(h).toContain('mot Ullevål'); expect(h).toContain('om 12 min'); expect(h).toContain('spor 4'); expect(h).toContain('3 min gange');
    expect(h.split('Jernbanetorget').length - 1).toBe(1);
  });
  it('siste strekk: gange til målet', () => {
    const h = fokusEtterHtml({ etter: E({ bytte: null, slutt: true, mål: 'Torget', gangMin: 5 }), nå: NÅ });
    expect(h).toContain('<b>5</b><small>min gange</small>'); expect(h).toContain('til Torget');
  });
  it('bussen gikk allerede: ingen «om N min»; ukjent spor/tid utelates', () => {
    const h = fokusEtterHtml({ etter: E({ bytte: { kode: '81', front: '', ms: NÅ - 60000, spor: null } }), nå: NÅ });
    expect(h).not.toContain('om '); expect(h).not.toContain('spor');
    expect(fokusEtterHtml({ etter: E({ bytte: { kode: '81', front: '', ms: null, spor: null }, gangMin: null }), nå: NÅ })).not.toContain('går ');
  });
  it('tier når appen ikke vet noe', () => {
    expect(fokusEtterHtml({ etter: null, nå: NÅ })).toBe('');
    expect(fokusEtterHtml({ etter: E({ bytte: null, slutt: true, mål: null }), nå: NÅ })).toBe('');
    expect(fokusEtterHtml({ etter: E({ bytte: null, slutt: false }), nå: NÅ })).toBe('');
  });
});
describe('koblingen i auto.js og «vis alt»', () => {
  const auto = readFileSync('src/views/auto.js', 'utf8'), css = readFileSync('src/style/fokus.css', 'utf8');
  it('kortet kommer bare når sporet viser avstigning ved anbefalt stopp, og avløses av andre kort', () => {
    expect(auto).toMatch(/stopKey\(e\.stopp\.name \|\| ''\) === stopKey\(_etterAv\.lært\.name \|\| ''\)/);
    expect(auto).toMatch(/_etterAv \|\| _lås \|\| _ombFokusKort\) return ''/);
    expect(auto).toMatch(/_ombFokusKort \|\| _etterKort \|\|/);
    expect(auto).toMatch(/nå < _etterAv\.tid \+ AV_VENT_MS\) return ''/);
  });
  it('«vis alt» skjuler alle tre kortene', () => {
    for (const k of ['.fokus-handling', '.fokus-ombord', '.fokus-etter']) expect(css).toContain('html[data-fokus-alt="v-auto"] #v-auto ' + k);
    expect(css).toMatch(/#v-auto \.fokus-etter\{display:none\}/);
  });
});
