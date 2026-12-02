// Score for steder: +1 per lagring (hver gang), stabil stedsnøkkel, sum for turen, og at «Anbefalt» legger de mest lagrede øverst (etter status).
import { describe, it, expect } from 'vitest';
import { stedNøkkel, lagreScore, turScore, SCORE_TAK } from '../src/pakker/stedScore.js';
import { STED_SCORE } from '../src/pakker/stedScoreFrø.js';
import { sorter, SORTERINGER, STATUS } from '../src/pakker/turmodell.js';

const minne = (start = {}) => { let d = start; return { les: () => d, skriv: x => { d = x; }, ses: () => d }; };

describe('stedNøkkel', () => {
  it('qid hvis den finnes; ellers navn (små bokstaver) + posisjon med 4 desimaler; ellers null', () => {
    expect(stedNøkkel({ qid: 'Q123', navn: 'X', lat: 1, lon: 2 })).toBe('q:Q123');
    expect(stedNøkkel({ navn: ' Hundatjørna ', koordinat: { lat: 60.123456, lon: 5.987654 } })).toBe('hundatjørna|60.1235,5.9877'); expect(stedNøkkel({ navn: 'Hundatjørna', lat: 60.123456, lon: 5.987654 })).toBe('hundatjørna|60.1235,5.9877');
    for (const x of [null, undefined, {}, { navn: '' , lat: 1, lon: 2 }, { navn: 'X' }, { navn: 'X', lat: NaN, lon: 1 }]) expect(stedNøkkel(x)).toBeNull();
  });
});
describe('lagreScore: +1 hver gang', () => {
  it('hver lagring gir +1 pr. sted; samme sted igjen gir +1 til; ugyldige nøkler ignoreres', () => {
    const m = minne(); lagreScore(m, ['a', 'b']); expect(m.ses()).toEqual({ a: 1, b: 1 }); lagreScore(m, ['a']); expect(m.ses().a).toBe(2); expect(m.ses().b).toBe(1);
    lagreScore(m, [null, undefined, '', 'a']); expect(m.ses().a).toBe(3); expect(Object.keys(m.ses())).toEqual(['b', 'a']);
  });
  it('tak: de eldste nøklene faller bort, de nyeste (sist lagret) beholdes med tellerne sine', () => {
    const m = minne(); for (let i = 0; i < SCORE_TAK + 5; i++) lagreScore(m, ['s' + i]); expect(Object.keys(m.ses())).toHaveLength(SCORE_TAK); expect(m.ses().s0).toBeUndefined(); expect(m.ses()['s' + (SCORE_TAK + 4)]).toBe(1);
  });
  it('ødelagte lagrede data (ikke et objekt, negative/ikke-tall) starter på nytt uten å kaste', () => {
    for (const d of [null, 'x', [], { a: -3 }, { a: 'x' }]) { const m = minne(d); lagreScore(m, ['a']); expect(m.ses().a).toBe(1); }
  });
});
describe('turScore', () => {
  it('summerer lokal teller og score fra koden over turens steder', () => {
    expect(turScore(['a', 'b'], { a: 2, b: 1 }, { a: { score: 5 } })).toBe(8); expect(turScore(['a'], {}, {})).toBe(0); expect(turScore([], { a: 9 }, {})).toBe(0); expect(turScore(undefined, { a: 9 }, {})).toBe(0);
    expect(turScore(['a'], { a: -4 }, { a: { score: 'x' } })).toBe(0);
  });
  it('score-filen i koden er gyldig: nøkler som tekst, heltall ≥ 0 (starter tom: ingen oppdiktede tall)', () => {
    expect(Object.isFrozen(STED_SCORE)).toBe(true); for (const [k, v] of Object.entries(STED_SCORE)) { expect(k).toMatch(/\S/); expect(Number.isInteger(v.score) && v.score >= 0).toBe(true); expect(typeof v.navn).toBe('string'); }
  });
});
describe('«Anbefalt»: status først, så mest lagret, så kortest tid', () => {
  const t = (id, status, score, varighetMin) => ({ id, status, score, varighetMin, reiseMin: varighetMin, antallOpplevelser: 1 });
  it('rekkefølgen', () => {
    const l = [t('lang-lav', STATUS.GJENNOMFØRBAR, 0, 100), t('kort-høy', STATUS.GJENNOMFØRBAR, 3, 200), t('usikker-høyest', STATUS.USIKKER, 9, 50), t('kort-lav', STATUS.GJENNOMFØRBAR, 0, 60), t('kort-høy2', STATUS.GJENNOMFØRBAR, 3, 150)];
    expect(sorter(l, 'anbefalt').map(x => x.id)).toEqual(['kort-høy2', 'kort-høy', 'kort-lav', 'lang-lav', 'usikker-høyest']);
  });
  it('uten score (eller undefined) som før; andre sorteringer ignorerer score; forklaringen sier regelen', () => {
    const l = [t('a', STATUS.GJENNOMFØRBAR, undefined, 100), t('b', STATUS.GJENNOMFØRBAR, undefined, 60)]; expect(sorter(l, 'anbefalt').map(x => x.id)).toEqual(['b', 'a']);
    const m = [t('a', STATUS.GJENNOMFØRBAR, 9, 100), t('b', STATUS.GJENNOMFØRBAR, 0, 60)]; expect(sorter(m, 'kortest').map(x => x.id)).toEqual(['b', 'a']);
    expect(SORTERINGER.find(s => s.id === 'anbefalt').forklaring).toMatch(/mest lagrede/);
  });
});
