/** v1.218.770: Fokus med «alle» retninger — ett kort per retning, chip nederst til høyre. FIKTIVE avganger. */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { anbefalingerPerRetning, fokusRetningerHtml, FOKUS_RETNING_MAKS } from '../src/ui/fokusRetninger.js';
import { fokusHandlingHtml } from '../src/ui/fokusHandling.js';
import { velgAnbefalt } from '../src/anbefaling.js';
const NÅ = Date.UTC(2026, 11, 29, 20, 0);
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); }); afterEach(() => vi.useRealTimers());
const rad = (id, min, kode, front) => ({ retningMerkeId: id, ms: NÅ + min * 60000, rekker: true, gåOm: min - 2, d: { frontText: front, lines: [{ code: kode, mode: 'bus' }] }, call: {} });
const TEKST = { hjem: 'hjemover', mot: 'mot sentrum', andre: 'andre retninger', fly: 'mot flyplassen', jobb: 'jobbover' };
const velg = rs => { const a = velgAnbefalt(rs, 'første-du-rekker'); return a && a.rad ? a : null; };
const kjør = (rekker, rekkefølge = ['hjem', 'mot', 'andre'], maks) => anbefalingerPerRetning({ rekker, rekkefølge, velg, tekstFor: id => TEKST[id] || id, maks });
describe('ett kort per retning', () => {
  it('REPRODUKSJON: dagens boks gir ÉN avgang og ingen chip; nå får hver retning sin egen, i knappenes rekkefølge', () => {
    const R = [rad('mot', 4, '71', 'Bjørndal'), rad('hjem', 6, '75', 'Ski'), rad('hjem', 9, '73', 'Holmlia'), rad('mot', 12, '71', 'Bjørndal')];
    const x = kjør(R);
    expect(x.kort.map(k => k.id)).toEqual(['hjem', 'mot']);                       // knappenes rekkefølge, ikke tid
    expect(x.kort[0].a.rad.d.lines[0].code).toBe('75'); expect(x.kort[1].a.rad.d.lines[0].code).toBe('71');   // hver sin første du rekker
    const h = x.kort.map(k => fokusHandlingHtml({ a: k.a, nå: NÅ, retningMerke: { tekst: k.tekst, id: k.id } }));
    expect(h[0]).toContain('hjemover'); expect(h[1]).toContain('mot sentrum'); expect(h[0]).toContain('data-retning-valg="hjem"');
    expect(fokusHandlingHtml({ a: x.kort[0].a, nå: NÅ })).not.toContain('rad-retning');    // uten parameter: som før (én valgt retning)
  });
  it('retning uten avgang du rekker: sies, ikke stillhet', () => {
    const x = kjør([rad('mot', 4, '71', 'X')], ['hjem', 'mot', 'andre']);
    expect(x.kort.map(k => k.id)).toEqual(['mot']); expect(x.tomme.map(t => t.id)).toEqual(['hjem', 'andre']);
    expect(fokusRetningerHtml(x, k => '<i>' + k.id + '</i>')).toContain('Ingen du rekker: hjemover · andre retninger');
  });
  it('tak på 3, resten foldet — ingenting kastes', () => {
    const ider = ['hjem', 'jobb', 'fly', 'mot', 'andre'], R = ider.map((id, i) => rad(id, 5 + i, String(70 + i), 'X'));
    const x = kjør(R, ider); expect(FOKUS_RETNING_MAKS).toBe(3); expect(x.kort.length).toBe(3); expect(x.flere.map(k => k.id)).toEqual(['mot', 'andre']);
    const h = fokusRetningerHtml(x, k => '<i>' + k.id + '</i>'); expect(h).toContain('2 retninger til'); expect(h).toContain('<details'); expect(h.match(/<i>/g).length).toBe(5);
  });
  it('ukjent retning filtreres aldri bort: kort uten chip, sist', () => {
    const x = kjør([rad('', 3, '20', 'Y'), rad('mot', 8, '71', 'X')]);
    expect(x.kort.map(k => k.id)).toEqual(['mot', '']); expect(x.kort[1].tekst).toBe('');
    expect(fokusHandlingHtml({ a: x.kort[1].a, nå: NÅ, retningMerke: x.kort[1].tekst ? { tekst: x.kort[1].tekst, id: '' } : null })).not.toContain('rad-retning');
  });
  it('id utenfor knappene tas med (område) — før ukjent', () => {
    const x = kjør([rad('omr-lillestrøm', 5, '1', 'L'), rad('', 3, '2', 'U')], ['mot']);
    expect(x.kort.map(k => k.id)).toEqual(['omr-lillestrøm', '']);
  });
});
describe('koblingen i auto.js', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('bare med «alle» (_visMerke) gir kortene per retning; fase/avstigning bare på det globale kortet', () => {
    expect(s).toContain("if (!_visMerke) return ett(anb, _gangFokus, null, true);");
    expect(s).toContain("return ett(k.a, g, k.tekst ? { tekst: k.tekst, id: k.id } : null, k.a.rad === anb.rad);");
    expect(s).toContain("const _margInn = anb ? _margFor(anb.rad, anbGang) : null;");
  });
});
