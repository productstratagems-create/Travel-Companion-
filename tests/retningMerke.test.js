// v1.218.740 — Retnings-chip på hvert kort når «alle» er valgt: én id per avgang, den mest personlige, bundet til filtrerRetning.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { retningMerke, filtrerRetning } from '../src/retningsvalg.js';
import { tavleRadHtml } from '../src/ui/tavleRad.js';
import { anbefalingKortHtml } from '../src/ui/anbefalingKort.js';

const p = (o = {}) => ({ gruppe: () => null, hjem: () => false, jobb: () => false, fly: () => null, område: () => null, ...o });
const d = { lines: [{ code: '70' }] };

describe('retningMerke: én id, den mest personlige', () => {
  it('uten noe særskilt: «andre»; mot sentrum: «mot»; område: områdets id', () => {
    expect(retningMerke(d, p())).toBe('andre');
    expect(retningMerke(d, p({ gruppe: () => 'mot' }))).toBe('mot');
    expect(retningMerke(d, p({ område: () => 'trondheim' }))).toBe('trondheim');
  });
  it('prioritet: hjem › jobb › fly › mot › område › andre', () => {
    const alt = { gruppe: () => 'mot', hjem: () => true, jobb: () => true, fly: () => 'mot', område: () => 'x' };
    expect(retningMerke(d, p(alt))).toBe('hjem');
    expect(retningMerke(d, p({ ...alt, hjem: () => false }))).toBe('jobb');
    expect(retningMerke(d, p({ ...alt, hjem: () => false, jobb: () => false }))).toBe('fly');
    expect(retningMerke(d, p({ ...alt, hjem: () => false, jobb: () => false, fly: () => null }))).toBe('mot');
    expect(retningMerke(d, p({ ...alt, hjem: () => false, jobb: () => false, fly: () => null, gruppe: () => null }))).toBe('x');
  });
  it('ukjent retning gir ingen chip (vi vet ikke), men personlig dom står selv om gruppen er ukjent', () => {
    expect(retningMerke(d, p({ gruppe: () => 'ukjent' }))).toBeNull();
    expect(retningMerke(d, p({ gruppe: () => 'ukjent', hjem: () => true }))).toBe('hjem');
    expect(retningMerke(d, p({ fly: () => 'ukjent' }))).toBe('andre');   // flyplass-dommen «ukjent» er ikke «mot»
    expect(retningMerke(null, p())).toBeNull();
  });
  it('bundet til filtrerRetning: avgangen slippes gjennom av chippens egen retning (hele dekningsområdet: uten sentrum → andre/område)', () => {
    const dirs = [d];
    for (const pp of [p(), p({ gruppe: () => 'mot' }), p({ hjem: () => true }), p({ jobb: () => true }), p({ fly: () => 'mot' }), p({ område: () => 'trondheim' })]) {
      const id = retningMerke(d, pp);
      expect(filtrerRetning(dirs, id, pp.gruppe, pp.hjem, pp.område, pp.fly, pp.jobb)).toContain(d);
    }
  });
});

const rad = (o = {}) => ({ d: { lines: [{ code: '70', mode: 'bus' }], frontText: 'Stjørdal' }, ms: Date.parse('2026-12-28T09:22:00Z'), rekker: true, gåOm: 5, call: { realtime: true }, ...o });
const NÅ = Date.parse('2026-12-28T09:10:00Z');

describe('visningen: ett sted, små, bare med tekst', () => {
  it('raden bærer chippen når x.retningMerke er satt, ellers ikke', () => {
    expect(tavleRadHtml(rad({ retningMerke: 'mot sentrum' }), NÅ, 0)).toContain('class="rad-retning">mot sentrum<');
    expect(tavleRadHtml(rad(), NÅ, 0)).not.toContain('rad-retning');
    expect(tavleRadHtml(rad({ retningMerke: '' }), NÅ, 0)).not.toContain('rad-retning');
  });
  const a = { rad: rad({ retningMerke: 'Trondheim' }), grunn: 'tidligst-framme', alternativer: [] };
  it('anbefalt-kort MED margin-rad: chippen står i summary, ikke i raden (aldri to steder)', () => {
    const h = anbefalingKortHtml({ a, i: 0, margin: { tone: 'stram', tekst: 'Stram margin', min: 0 }, nå: NÅ });
    expect((h.match(/class="rad-retning[ "]/g) || []).length).toBe(1);
    expect(h.indexOf('rad-retning')).toBeGreaterThan(h.indexOf('<summary>'));
    expect(h.indexOf('rad-retning')).toBeLessThan(h.indexOf('</summary>'));
  });
  it('anbefalt-kort UTEN margin-rad: chippen står i raden', () => {
    const b = { rad: rad({ retningMerke: 'Trondheim' }), grunn: 'første-du-rekker', alternativer: [] };
    const h = anbefalingKortHtml({ a: b, i: 0, margin: { tone: 'ok', tekst: 'ok', min: 5 }, nå: NÅ });
    expect(h).not.toContain('<summary>'); expect((h.match(/class="rad-retning[ "]/g) || []).length).toBe(1);
  });
});

describe('bare med «alle» og bare i kortformen (auto.js er eneste sted)', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('merket settes bare når _atRetning er «alle»', () => {
    expect(s).toMatch(/const _visMerke = _reisekort && harBegge && _atRetning === 'alle';/);
    expect(s).toMatch(/x\.retningMerke = id \? _retningTekst\(id\) : '';/);
  });
});
