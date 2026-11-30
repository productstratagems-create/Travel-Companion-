/* «Beste opplevelse» er fjernet fra skjermen (v1.218.350): vi har ingen vurderingskilde, så kortet sier grunnlaget, aldri dommen. */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { opplevelseGrunnlag, utenMat, miksTekst, scoreOpplevelse, OMTALT_MIN_SPRÅK } from '../src/opplevelserScore.js';

const tur = (betydning, navn = 'Rute') => ({ navn, rute: { type: 'Fotrute', betydning }, kat: [], hoved: ['friluftsliv'], kilder: [{ kilde: 'turrute' }], luft: 300 });
const mat = (navn = 'Sushi Søstre', smilefjes = null) => ({ navn, hoved: ['mat'], under: ['restaurant'], kat: [], kilder: [{ kilde: 'smilefjes' }], smilefjes, luft: 200 });
const kirke = { navn: 'Kirke', under: ['kirke'], hoved: ['kultur'], kat: [], kilder: [{ kilde: 'osm' }], luft: 100 };
const sterkMiljo = { navn: 'Marka', kat: [{ sterk: true }], hoved: ['friluftsliv'], kilder: [{ kilde: 'miljodir', kat: [{ sterk: true }] }], luft: 400 };
const omtalt = { navn: 'Slott', kat: [{ sterk: true }], hoved: ['kultur'], sitelinks: 31, kilder: [{ kilde: 'wikidata' }, { kilde: 'osm' }], luft: 300 };
const vanlig = { navn: 'Noe', kat: [], hoved: [], kilder: [{ kilde: 'osm' }], luft: 300 };

describe('opplevelseGrunnlag: hva som faktisk ligger bak, aldri «beste»', () => {
  it('nasjonal og regional turrute med kilde', () => {
    expect(opplevelseGrunnlag(tur('1'))).toEqual({ etikett: 'nasjonal turrute', fakta: ['Kartverkets turrutebase'] });
    expect(opplevelseGrunnlag(tur('2')).etikett).toBe('regional turrute');
  });
  it('utfartsområde bare med Miljødirektoratet som kilde', () => {
    expect(opplevelseGrunnlag(sterkMiljo)).toEqual({ etikett: 'utfartsområde', fakta: ['Miljødirektoratet'] });
  });
  it('omtalt sted bare fra og med OMTALT_MIN_SPRÅK språk, med tallet og kilden', () => {
    expect(opplevelseGrunnlag(omtalt)).toEqual({ etikett: 'omtalt sted', fakta: ['Wikipedia på 31 språk'] });
    expect(OMTALT_MIN_SPRÅK).toBe(7);                              // = wikiScore ≥ 60, pinnet som tall (en grense som leses fra seg selv testes ikke)
    expect(opplevelseGrunnlag({ ...omtalt, sitelinks: 6 }).etikett).toBe('sted ved stoppet');
    expect(opplevelseGrunnlag({ ...omtalt, sitelinks: 7 }).etikett).toBe('omtalt sted');
  });
  it('spisested: smilefjes sies som hygienetilsyn, ikke som kvalitet', () => {
    const g = opplevelseGrunnlag(mat('X', { ord: 'glad', dato: '2025-01-02' }));
    expect(g.etikett).toBe('spisested');
    expect(g.fakta.join(' ')).toMatch(/hygienetilsyn, ikke en vurdering av maten/);
    expect(opplevelseGrunnlag(mat()).fakta).toEqual([]);          // uten smilefjes: ingen påstand
  });
  it('kirke og ellers «sted ved stoppet»', () => {
    expect(opplevelseGrunnlag(kirke).etikett).toBe('kirke eller kulturminne');
    expect(opplevelseGrunnlag(vanlig)).toEqual({ etikett: 'sted ved stoppet', fakta: [] });
  });
  it('ingen etikett eller fakta inneholder «best» i noen kombinasjon', () => {
    for (const o of [tur('1'), tur('2'), sterkMiljo, omtalt, mat(), kirke, vanlig, { ...omtalt, sitelinks: 500 }]) {
      const g = opplevelseGrunnlag(o); expect((g.etikett + ' ' + g.fakta.join(' ')).toLowerCase()).not.toContain('best');
    }
  });
  it('forklaringslinja bruker samme definisjon (ett navn, ikke to)', () => {
    for (const o of [tur('1'), sterkMiljo, omtalt, mat(), kirke, vanlig])
      expect(scoreOpplevelse(o).forklaring.startsWith(opplevelseGrunnlag(o).etikett)).toBe(true);
  });
});

describe('utenMat: et spisested står aldri først når noe annet finnes', () => {
  it('filtrerer bort mat når det finnes noe annet', () => { expect(utenMat([mat(), tur('2'), mat('B')]).map(o => o.navn)).toEqual(['Rute']); });
  it('er det bare mat, står mat (kortet blir ikke tomt)', () => { expect(utenMat([mat(), mat('B')])).toHaveLength(2); });
  it('tom/null er trygt', () => { expect(utenMat([])).toEqual([]); expect(utenMat(null)).toEqual([]); });
});

describe('miksTekst: oversikt i stedet for kåring', () => {
  it('teller per type, størst først, med riktig entall/flertall', () => {
    expect(miksTekst([mat(), mat('B'), mat('C'), mat('D'), tur('2'), tur('2', 'R2'), kirke])).toBe('7 steder: 4 spisesteder, 2 turruter, 1 kirke eller kulturminne');
    expect(miksTekst([mat()])).toBe('1 sted: 1 spisested');
  });
  it('maks tre grupper, «m.fl.» når det er flere', () => {
    expect(miksTekst([tur('1'), sterkMiljo, kirke, vanlig, mat()])).toMatch(/ m\.fl\.$/);
  });
  it('tom gir tom', () => { expect(miksTekst([])).toBe(''); expect(miksTekst(null)).toBe(''); });
});

describe('visningen bruker det', () => {
  const src = fs.readFileSync('src/views/ettBytteVisning.js', 'utf8');
  it('overskriften er grunnlaget, ikke «beste opplevelse»; kandidatene er uten mat; miks står på kortet', () => {
    expect(src).not.toMatch(/'beste opplevelse i|>beste opplevelse/);
    expect(src).toMatch(/function kandidaterFor\(r\) \{ return utenMat\(alleFor\(r\)\); \}/);
    expect(src).toMatch(/velgVisning\(utenMat\(alle\), 1,/);
    expect(src).toMatch(/eb-forh-miks/);
  });
});
