/** v1.218.770: Fokus med «alle» retninger — ett kort per retning, chip nederst til høyre. FIKTIVE avganger. */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { anbefalingerPerRetning, fokusRetningerHtml, ingenTekst } from '../src/ui/fokusRetninger.js';
import { avgangMs } from '../src/ui/tavleRad.js';
import { fokusHandlingHtml } from '../src/ui/fokusHandling.js';
import { velgAnbefalt } from '../src/anbefaling.js';
const NÅ = Date.UTC(2026, 11, 29, 20, 0);
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); }); afterEach(() => vi.useRealTimers());
const rad = (id, min, kode, front) => ({ retningMerkeId: id, ms: NÅ + min * 60000, rekker: true, gåOm: min - 2, d: { frontText: front, lines: [{ code: kode, mode: 'bus' }] }, call: {} });
const TEKST = { hjem: 'hjemover', mot: 'mot sentrum', andre: 'andre retninger', fly: 'mot flyplassen', jobb: 'jobbover' };
const velg = rs => { const a = velgAnbefalt(rs, 'første-du-rekker'); return a && a.rad ? a : null; };
const kjør = (rekker, rekkefølge = ['hjem', 'mot', 'andre']) => anbefalingerPerRetning({ rekker, rekkefølge, velg, tekstFor: id => TEKST[id] || id });
describe('ett kort per retning', () => {
  it('REPRODUKSJON: dagens boks gir ÉN avgang og ingen chip; nå får hver retning sin egen, i knappenes rekkefølge', () => {
    const R = [rad('mot', 4, '71', 'Bjørndal'), rad('hjem', 6, '75', 'Ski'), rad('hjem', 9, '73', 'Holmlia'), rad('mot', 12, '71', 'Bjørndal')];
    const x = kjør(R);
    expect(x.kort.map(k => k.id)).toEqual(['mot', 'hjem']);                       // v1.218.778: tid først (4 min før 6 min), ikke knappenes rekkefølge
    expect(x.kort[1].a.rad.d.lines[0].code).toBe('75'); expect(x.kort[0].a.rad.d.lines[0].code).toBe('71');   // hver sin første du rekker
    const h = x.kort.map(k => fokusHandlingHtml({ a: k.a, nå: NÅ, retningMerke: { tekst: k.tekst, id: k.id } }));
    expect(h[1]).toContain('hjemover'); expect(h[0]).toContain('mot sentrum'); expect(h[1]).toContain('data-retning-valg="hjem"');
    expect(h[0].indexOf('rad-retning')).toBeGreaterThan(-1); expect(h[0].indexOf('rad-retning')).toBeLessThan(h[0].indexOf('fh-linje'));   // øverst (v1.218.776)
    expect(h[0].indexOf('fh-topp')).toBeGreaterThan(-1);
    expect(fokusHandlingHtml({ a: x.kort[0].a, nå: NÅ })).not.toContain('rad-retning');    // uten parameter: som før (én valgt retning)
  });
  it('retning uten avgang du rekker: sies, ikke stillhet', () => {
    const x = kjør([rad('mot', 4, '71', 'X')], ['hjem', 'mot', 'andre']);
    expect(x.kort.map(k => k.id)).toEqual(['mot']); expect(x.tomme.map(t => t.id)).toEqual(['hjem', 'andre']);
    const h = fokusRetningerHtml(x, k => '<i>' + k.id + '</i>'); expect(h).toContain('Hjemover: ingen avganger herfra nå'); expect(h).toContain('Andre retninger: ingen avganger herfra nå'); expect(h.match(/fokus-ingen/g).length).toBe(2); expect(h).not.toContain('Ingen du rekker:');
  });
  it('INGEN tak (v1.218.771): fem retninger gir fem kort, ingen fold', () => {
    const ider = ['hjem', 'jobb', 'fly', 'mot', 'andre'], R = ider.map((id, i) => rad(id, 5 + i, String(70 + i), 'X'));
    const x = kjør(R, ider); expect(x.kort.map(k => k.id)).toEqual(ider); expect(x.flere).toBeUndefined();
    const h = fokusRetningerHtml(x, k => '<i>' + k.id + '</i>'); expect(h.match(/<i>/g).length).toBe(5); expect(h).not.toContain('<details'); expect(h).not.toContain('retninger til');
  });
  it('ukjent retning filtreres aldri bort: kort uten chip (v1.218.778: står der tiden sier)', () => {
    const x = kjør([rad('', 3, '20', 'Y'), rad('mot', 8, '71', 'X')]);
    expect(x.kort.map(k => k.id)).toEqual(['', 'mot']); expect(x.kort[0].tekst).toBe('');
    expect(fokusHandlingHtml({ a: x.kort[0].a, nå: NÅ, retningMerke: x.kort[0].tekst ? { tekst: x.kort[0].tekst, id: '' } : null })).not.toContain('rad-retning');
  });
  it('id utenfor knappene tas med (område), og sorteres som de andre', () => {
    const x = kjør([rad('omr-lillestrøm', 5, '1', 'L'), rad('', 3, '2', 'U')], ['mot']);
    expect(x.kort.map(k => k.id)).toEqual(['', 'omr-lillestrøm']);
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
describe('«ingen du rekker» sier hvorfor (v1.218.775)', () => {
  const ikke = (id, min, gåOm, ekstra = {}) => ({ retningMerkeId: id, ms: NÅ + min * 60000, gåOm, ...ekstra });
  const k2 = (ikkeL, rek = [], rf = ['mot', 'fly', 'hjem']) => anbefalingerPerRetning({ rekker: rek, rekkefølge: rf, velg, tekstFor: id => TEKST[id] || id, ikke: ikkeL, forklarIngen: id => (id === 'hjem' ? 'ingen herfra når hjem-stoppene dine nå' : '') });
  it('REPRODUKSJON (skjermbildet): modusen «ett bytte unna» er ikke en retning, og hver retning får sin egen grunn', () => {
    const x = k2([ikke('mot', 5, -3)], [], ['mot', 'fly', 'ETT_BYTTE']);
    expect(x.tomme.map(t => t.id)).toEqual(['mot', 'fly', 'ETT_BYTTE']);   // modusen filtreres i auto.js (kildebinding under); modulen tar det den får
    expect(x.tomme[0].grunn).toBe('forSent'); expect(x.tomme[0].forSentMin).toBe(3); expect(x.tomme[1].grunn).toBe('ingen');
  });
  it('tekstene: for sent (med/uten minutter), ingenting går, egen forklaring; tidligste avgang vinner; innstilt teller ikke', () => {
    const x = k2([ikke('mot', 9, -1), ikke('mot', 5, -3), ikke('fly', 4, 2, { innstilt: true }), ikke('hjem', 6, undefined)]);
    const t = x.tomme; const klokke = ms => new Date(ms).toTimeString().slice(0, 5);
    expect(ingenTekst(t[0])).toMatch(/^Mot sentrum: neste går \d\d[:.]\d\d — du rekker den ikke \(3 min for sent\)$/);
    expect(ingenTekst(t[1])).toBe('Mot flyplassen: ingen avganger herfra nå');   // bare en innstilt: ingenting går
    expect(ingenTekst(t[2])).toMatch(/^Hjemover: neste går \d\d[:.]\d\d — du rekker den ikke$/);   // ukjent gåOm: ingen påstått tall
    expect(klokke(NÅ)).toBeTruthy();
  });
  it('egen forklaring brukes når ingenting går', () => {
    const x = k2([], [], ['hjem']); expect(ingenTekst(x.tomme[0])).toBe('Hjemover: ingen herfra når hjem-stoppene dine nå');
  });
  it('retning med kort står ikke i lista; «vis alt» skjuler linjene; modusen filtreres i auto.js', () => {
    const x = k2([ikke('mot', 5, -3)], [rad('mot', 20, '71', 'X')]); expect(x.tomme.map(t => t.id)).toEqual(['fly', 'hjem']);
    expect(readFileSync('src/style/fokus.css', 'utf8')).toContain('html[data-fokus-alt="v-auto"] #v-auto .fokus-ingen,');
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toContain('rekkefølge: knappValg.filter(k => k !== ETT_BYTTE_VALG'); expect(a).toContain('ikke: del.ikke');
  });
});
describe('kortene sorteres på minutter til avgang (v1.218.778)', () => {
  it('REPRODUKSJON (skjermbildet): 14, 23 og 21 min i knappenes rekkefølge → stigende 14, 21, 23', () => {
    const x = kjør([rad('hjem', 14, '73', 'Mortensrud'), rad('jobb', 23, '3', 'Kolsås'), rad('mot', 21, '72', 'Seterbråten')], ['hjem', 'jobb', 'mot']);
    expect(x.kort.map(k => k.id)).toEqual(['hjem', 'mot', 'jobb']);
  });
  it('like minutter: knappenes rekkefølge vinner (stabil), og tegnet to ganger gir samme rekkefølge', () => {
    const R = [rad('hjem', 10, '73', 'A'), rad('mot', 10, '71', 'B'), rad('andre', 10, '75', 'C')];
    expect(kjør(R).kort.map(k => k.id)).toEqual(['hjem', 'mot', 'andre']); expect(kjør(R).kort.map(k => k.id)).toEqual(['hjem', 'mot', 'andre']);
  });
  it('retning uten kort påvirker ikke; kartet og kortene leser samme liste (kildebinding)', () => {
    expect(kjør([rad('andre', 9, '75', 'C'), rad('hjem', 3, '73', 'A')]).kort.map(k => k.id)).toEqual(['hjem', 'andre']);
    expect(readFileSync('src/ui/fokusRetninger.js', 'utf8')).toContain('alle.sort((p, q) => tid(p) - tid(q))');
  });
});

describe('rekkefølgen følger tiden kortet VISER, og gult tall sier hvorfor (v1.218.781)', () => {
  const med = (r, rekk) => ({ ...r, rekk });
  const k2 = rs => anbefalingerPerRetning({ rekker: rs, rekkefølge: ['jobb', 'mot'], velg, tekstFor: id => TEKST[id], nå: NÅ });
  it('REPRODUKSJON (skjermbildet): 74 har tidlig rad.ms, men rekkes ved Øgården 10:56 — 76 (10:55) skal stå først', () => {
    const r74 = med(rad('jobb', 12, '74', 'Jernbanetorget'), { stopp: { id: 'NSR:Ø', navn: 'Øgården' }, ms: NÅ + 15 * 60000, gangMin: 15 });
    const r76 = rad('mot', 14, '76', 'Helsfyr');
    expect(k2([r74, r76]).kort.map(k => k.id)).toEqual(['mot', 'jobb']);       // før: rad.ms 12 < 14 → jobb først
  });
  it('uten endret avgangssted: som før; avgangMs er samme verdi som kortets tall', () => {
    expect(k2([rad('jobb', 9, '74', 'A'), rad('mot', 5, '76', 'B')]).kort.map(k => k.id)).toEqual(['mot', 'jobb']);
    const r74 = med(rad('jobb', 12, '74', 'X'), { stopp: { id: 'S', navn: 'Øgården' }, ms: NÅ + 15 * 60000, gangMin: 15 });
    expect(avgangMs(r74, NÅ)).toBe(NÅ + 15 * 60000); expect(avgangMs(rad('mot', 14, '76', 'B'), NÅ)).toBe(NÅ + 14 * 60000);
    expect(fokusHandlingHtml({ a: { rad: r74 }, nå: NÅ })).toContain('<b>15</b>');   // hero = samme tid
  });
  it('stram margin: gult tall OG forklaringen; ok margin: verken eller', () => {
    const a = { rad: rad('mot', 15, '74', 'X') };
    const stram = fokusHandlingHtml({ a, gang: { mins: 15, målt: true }, margin: { tone: 'stram', tekst: 'Stramt: gå nå.', min: null }, nå: NÅ });
    expect(stram).toContain('fh-stram'); expect(stram).toContain('<div class="fh-margin" data-el="margin">Stramt: gå nå.</div>');
    const ok = fokusHandlingHtml({ a, gang: { mins: 5, målt: true }, margin: { tone: 'ok', tekst: 'ok', min: 5 }, nå: NÅ });
    expect(ok).not.toContain('fh-stram'); expect(ok).not.toContain('fh-margin');
  });
  it('kildebinding: auto.js sender nå; kortet bruker avgangMs', () => {
    expect(readFileSync('src/views/auto.js', 'utf8')).toContain('nå: Date.now(), velg:');
    expect(readFileSync('src/ui/fokusHandling.js', 'utf8')).toContain('ms: avgangMs(x0, nå)');
  });
});
