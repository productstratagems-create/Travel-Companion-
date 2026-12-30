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
  it('anbefalt-kort MED margin-rad: chippen står øverst til høyre (tittellinja), ikke i summary eller raden (v1.218.776, aldri to steder)', () => {
    const h = anbefalingKortHtml({ a, i: 0, margin: { tone: 'stram', tekst: 'Stram margin', min: 0 }, nå: NÅ });
    expect((h.match(/class="rad-retning[ "]/g) || []).length).toBe(1);
    expect(h.indexOf('rad-retning')).toBeGreaterThan(h.indexOf('class="anb-topp"'));
    expect(h.indexOf('rad-retning')).toBeLessThan(h.indexOf('</div>', h.indexOf('class="anb-topp"')));
    expect(h.slice(h.indexOf('<summary>'), h.indexOf('</summary>'))).not.toContain('rad-retning');
  });
  it('anbefalt-kort UTEN margin-rad: også på tittellinja, og bare der', () => {
    const b = { rad: rad({ retningMerke: 'Trondheim' }), grunn: 'første-du-rekker', alternativer: [] };
    const h = anbefalingKortHtml({ a: b, i: 0, margin: { tone: 'ok', tekst: 'ok', min: 5 }, nå: NÅ });
    expect(h).not.toContain('<summary>'); expect((h.match(/class="rad-retning[ "]/g) || []).length).toBe(1);
    expect(h.indexOf('rad-retning')).toBeLessThan(h.indexOf('<button'));
  });
  it('listerader og Fokus-kort: chippen er øverst (CSS-binding)', () => {
    const c = readFileSync('src/style/settings.css', 'utf8'), f = readFileSync('src/style/fokus.css', 'utf8');
    expect(c).toContain('.at-rad > .rad-retning{position:absolute;top:');
    expect(f).toContain('.fh-topp{'); expect(f).not.toContain('.fh-chip');
    const k = readFileSync('src/ui/fokusHandling.js', 'utf8');
    expect(k.indexOf('fh-topp')).toBeLessThan(k.indexOf('<div class="fh-linje'));
  });
});

describe('bare med «alle» og bare i kortformen (auto.js er eneste sted)', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('merket settes bare når _atRetning er «alle»', () => {
    expect(s).toMatch(/const _ikkeSammeReise = _reisekort && harBegge && _atRetning === 'alle';\n  const _visMerke = _ikkeSammeReise;/);   // v1.218.773: flyttet opp, samme definisjon
    expect(s).toMatch(/x\.retningMerke = id \? _retningTekst\(id\) : '';/);
  });
});

describe('chippen er en lenke som virker som retningsknappen (v1.218.747)', () => {
  const H = o => tavleRadHtml(rad({ retningMerke: 'mot Nyjordet', ...o }), NÅ, 0);
  it('med id: role=button, tabindex, data-retning-valg og beskrivende aria-label; ikke en nøstet <button>', () => {
    const h = H({ retningMerkeId: 'nyjordet' });
    expect(h).toContain('class="rad-retning rad-retning-lenke" role="button" tabindex="0" data-retning-valg="nyjordet" aria-label="Vis bare mot Nyjordet"');
    expect(h.match(/<button/g).length).toBe(1);   // bare raden selv
  });
  it('uten id: ren tekst som før', () => {
    const h = H({}); expect(h).toContain('class="rad-retning">mot Nyjordet<'); expect(h).not.toContain('data-retning-valg');
  });
  it('anbefalt-kortets summary-chip er også lenke; id og tekst escapes', () => {
    const a = { rad: rad({ retningMerke: 'mot "A"', retningMerkeId: 'a"b' }), grunn: 'første-du-rekker', alternativer: [] };
    const h = anbefalingKortHtml({ a, i: 0, margin: { tone: 'stram', tekst: 'Stram margin', min: 0 }, nå: NÅ });
    expect(h).toContain('class="rad-retning rad-retning-lenke" role="button" tabindex="0" data-retning-valg="a&quot;b"'); expect(h).not.toContain('a"b"');
  });
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('én felles _velgRetning for knapper og chipper; chipen stopper raden; id bare når knappen finnes', () => {
    expect(s).toMatch(/function _velgRetning\(id\)/);
    expect((s.match(/_velgRetning\(/g) || []).length).toBeGreaterThanOrEqual(3);
    expect(s).toMatch(/x\.retningMerkeId = id && knappValg\.includes\(id\) \? id : ''/);
    expect(s).toMatch(/\[data-retning-valg\][\s\S]{0,400}stopPropagation\(\)[\s\S]{0,80}preventDefault\(\)|\[data-retning-valg\][\s\S]{0,400}preventDefault\(\)[\s\S]{0,80}stopPropagation\(\)/);
    expect(s).toMatch(/e\.key === 'Enter' \|\| e\.key === ' '/);
  });
});

describe('chippen har ingen understrek (v1.218.748)', () => {
  it('.rad-retning-lenke har ikke text-decoration:underline', () => {
    const css = readFileSync('src/style/settings.css', 'utf8'), m = css.match(/\.rad-retning-lenke\{[^}]*\}/);
    expect(m).toBeTruthy(); expect(m[0]).not.toMatch(/underline/);
  });
});

describe('chippen har ingen aksentfarget kant (v1.218.749)', () => {
  it('.rad-retning-lenke setter ikke border-color', () => {
    const m = readFileSync('src/style/settings.css', 'utf8').match(/\.rad-retning-lenke\{[^}]*\}/);
    expect(m).toBeTruthy(); expect(m[0]).not.toMatch(/border-color/);
  });
});
