// AP3 (v1.218.617): observasjonsflaten er smal, skrivebeskyttet og bare koblet når en harness ber om det.
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { registrerObservator, observasjon, _nullstillObservatorer } from '../src/observasjon.js';

const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

describe('observasjon: registeret', () => {
  beforeEach(() => _nullstillObservatorer());
  it('samler alle kilder med tiden de ble lest', () => {
    registrerObservator('a', () => ({ x: 1 })); registrerObservator('b', nå => ({ nå }));
    const o = observasjon(1234);
    expect(o).toEqual({ nå: 1234, a: { x: 1 }, b: { nå: 1234 } });
  });
  it('gir en kopi: å endre svaret endrer ikke kilden', () => {
    const kilde = { rader: [{ ms: 1 }] };
    registrerObservator('t', () => kilde);
    const o = observasjon(1); o.t.rader[0].ms = 999; o.t.rader.push({ ms: 2 });
    expect(kilde).toEqual({ rader: [{ ms: 1 }] });
    expect(observasjon(1).t.rader).toEqual([{ ms: 1 }]);
  });
  it('en kilde som kaster stopper ikke de andre — feilen står i svaret, ikke stille', () => {
    registrerObservator('dårlig', () => { throw new Error('brast'); }); registrerObservator('god', () => 7);
    const o = observasjon(1);
    expect(o.god).toBe(7); expect(o.dårlig).toEqual({ feil: 'brast' });
  });
  it('en kilde som ikke lar seg serialisere gir en synlig feil, ikke et kast', () => {
    const syk = {}; syk.selv = syk; registrerObservator('s', () => syk);
    expect(observasjon(1).feil).toMatch(/ikke serialiserbar/);
  });
  it('en kilde kan byttes ut og fjernes', () => {
    registrerObservator('a', () => 1); registrerObservator('a', () => 2); expect(observasjon(1).a).toBe(2);
    registrerObservator('a', null); expect('a' in observasjon(1)).toBe(false);
  });
});

describe('observasjon: bindingen til appen', () => {
  it('window.__obs kobles bare når __probe er satt, og leser uten å regne', () => {
    const m = src('main.js');
    expect(m).toMatch(/if \(window\.__probe\) window\.__obs = observasjon;/);
  });
  it('tavla, anbefalingen og ombord-dommen er registrert, og tavla leser det skjermen alt bruker', () => {
    const a = src('views/auto.js');
    for (const n of ['tavle', 'anbefaling', 'ombord']) expect(a).toMatch(new RegExp("registrerObservator\\('" + n + "'"));
    expect(a).toMatch(/_obsDel = del;/);          // samme `del` som tegner radene
    expect(a).toMatch(/_obsForslag = forslag;/);  // samme forslag som regnskapet får
  });
  it('flaten regner ikke: ingen import av beregning/rangering i observasjon.js', () => {
    expect(src('observasjon.js')).not.toMatch(/^import /m);
  });
});
