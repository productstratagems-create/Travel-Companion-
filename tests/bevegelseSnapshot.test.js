// @vitest-environment jsdom
/**
 * DEL B AV SITUASJONSFORSTÅELSEN (v1.218.454): bevegelse og modus som DATA i det felles snapshotet (`hvorErDu().bevegelse`). Ingen skjerm leser det ennå — tersklene i bevegelse/ferdsel er hypoteser
 * kalibrert mot simulering, og ett ekte turopptak er for lite til å kalibrere dem (docs/brukertilstand.md §30). Alle tilstander kan være ukjente; ukjent er aldri «står stille» og aldri «går».
 * Fiksturen er KONSTRUERT (seedet støy, ingen ekte koordinater).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import * as K from '../src/kontekst.js';
import { hvorErDu } from '../src/geo.js';
import { state } from '../src/state.js';
import { posState } from '../src/position.js';
import { støyspor } from './fixtures/posisjon/bevegelse.js';

const NÅ = 1_800_000_000_000, T = NÅ + 1500;       // T: etter kontekstens 1 s-buffer, som i appen
let siste = null;
const mat = (x, n = 40, seed = 3) => { const f = støyspor({ x, sigma: 3, n, seed }); f.forEach((p, i) => { siste = { ...p, at: NÅ - (f.length - 1 - i) * 1000 }; K.mat(siste); }); state.homeLL = { lat: siste.lat, lon: siste.lon }; state.posAt = siste.at; state.posAcc = 5; };
beforeEach(() => {
  K._tilbakestill(); siste = null; state.homeLL = null; state.walkFromLL = null; state.posAt = null;
  K.settLeser(nå => ({ posTilstand: siste ? posState({ asked: true, homeLL: { lat: siste.lat, lon: siste.lon }, posAt: siste.at, acc: siste.acc, now: nå }) : null, fartMS: null }));
});

describe('hvorErDu().bevegelse', () => {
  it('uten spor: alt ukjent, med grunn — aldri null, og aldri «står stille»', () => {
    const b = hvorErDu(T).bevegelse;
    expect(b).toMatchObject({ tilstand: 'unknown', modus: 'unknown' }); expect(typeof b.grunn).toBe('string'); expect(b.sikkerhet).toBe(0);
  });
  it('gange (1,4 m/s): i bevegelse og modus «walking»', () => {
    mat(t => 1.4 * t);
    expect(hvorErDu(T).bevegelse).toMatchObject({ tilstand: 'moving', modus: 'walking', modusKilde: 'sensor' });
  });
  it('kjøring (12 m/s): i bevegelse og modus «vehicle»', () => {
    mat(t => 12 * t);
    expect(hvorErDu(T).bevegelse).toMatchObject({ tilstand: 'moving', modus: 'vehicle', modusKilde: 'sensor' });
    expect(hvorErDu(T).bevegelse.sikkerhet).toBeGreaterThan(0);
  });
  it('står stille: «stationary», og modus er ukjent (ikke «walking»)', () => {
    mat(() => 0);
    expect(hvorErDu(T).bevegelse).toMatchObject({ tilstand: 'stationary', modus: 'unknown' });
  });
  it('om bord ifølge den delte dommen: modus «vehicle» fra ekstern kilde, selv uten fart', () => {
    mat(() => 0); K.meld({ ombord: { kind: 'ombord' } });
    expect(hvorErDu(T + 1500).bevegelse).toMatchObject({ modus: 'vehicle', modusKilde: 'ekstern' });
  });
  it('utløpt posisjon (over 60 s): alt ukjent igjen', () => {
    mat(t => 1.4 * t);
    expect(hvorErDu(T + 120_000).bevegelse).toMatchObject({ tilstand: 'unknown', modus: 'unknown' });
  });
  it('svaret er en kopi: å endre det rører ikke konteksten', () => {
    mat(t => 1.4 * t); const b = hvorErDu(T).bevegelse; b.modus = 'vehicle';
    expect(hvorErDu(T).bevegelse.modus).toBe('walking');
  });
});

describe('ingen skjerm leser det ennå (kalibrering først)', () => {
  it('hvorErDu().bevegelse brukes bare i geo.js og tester', () => {
    for (const f of ['src/views/auto.js', 'src/views/board.js', 'src/views/track.js', 'src/views/selected.js', 'src/views/reise/inngang.js', 'src/ui/turMerke.js']) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/\.bevegelse\b/);
    }
  });
});
