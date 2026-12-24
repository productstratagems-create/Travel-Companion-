/** Opplevelser ved målet (v1.218.678). */
import { describe, it, expect } from 'vitest';
import { målStopp, opplevelserForPanel, OPP_TEKST, OPP_MAKS } from '../src/opplevelserVedMål.js';

const s = (id, name, lat = 59.9, lon = 10.7) => ({ id, name, lat, lon });
const o = (navn, luft, under = ['museum']) => ({ navn, luft, under, hoved: ['kultur'], kat: [] });
const ok = { turrute: 'ok', miljodir: 'ok', wikidata: 'ok' };
describe('målStopp', () => {
  const stopper = [s('A', 'Aker'), s('B', 'Bro'), s('C', 'Kolsås')];
  it('valgt id vinner, deretter navn, ellers siste stopp', () => {
    expect(målStopp(stopper, { toStopId: 'B' }).navn).toBe('Bro');
    expect(målStopp(stopper, { toName: 'Aker' }).id).toBe('A');
    expect(målStopp(stopper, {}).navn).toBe('Kolsås');
  });
  it('valgt mål som ikke finnes i lista gir null (gjetter ikke siste stopp)', () => {
    expect(målStopp(stopper, { toStopId: 'X' })).toBe(null); expect(målStopp(stopper, { toName: 'Ukjent' })).toBe(null);
  });
  it('uten koordinat finnes ikke målet; uten id brukes koordinatene som nøkkel (v1.218.680: live-kall bærer ikke id)', () => {
    expect(målStopp([{ id: 'A', name: 'x' }], {})).toBe(null); expect(målStopp([], {})).toBe(null); expect(målStopp(null, {})).toBe(null);
    expect(målStopp([{ name: 'Kolsås', lat: 59.9123, lon: 10.5001 }], {})).toMatchObject({ id: '59.9123,10.5001', navn: 'Kolsås' });
  });
});
describe('opplevelserForPanel', () => {
  it('sortert på avstand, topp fem, med hva og avstand', () => {
    const liste = [o('F', 900), o('B', 200), o('A', 80), o('E', 700), o('D', 600), o('C', 300)];
    const r = opplevelserForPanel({ liste, status: ok });
    expect(r.status).toBe('rader'); expect(r.rader.map(x => x.navn)).toEqual(['A', 'B', 'C', 'D', 'E']); expect(r.rader.length).toBe(OPP_MAKS);
    expect(r.rader[0].avstand).toBe('ved stoppet'); expect(r.rader[1].avstand).toBe('ca. 200 m'); expect(r.rader[0].hva).toBe('museum'); expect(r.delvis).toBe(false);
  });
  it('tom liste er «tom»; alle kilder feilet eller intet svar er «feil» — to ulike setninger', () => {
    expect(opplevelserForPanel({ liste: [], status: ok }).status).toBe('tom');
    expect(opplevelserForPanel({ liste: [], status: { turrute: 'feil', miljodir: 'feil', wikidata: 'feil' } }).status).toBe('feil');
    expect(opplevelserForPanel(null).status).toBe('feil'); expect(opplevelserForPanel({}).status).toBe('feil');
    expect(OPP_TEKST.tom('Kolsås')).not.toBe(OPP_TEKST.feil);
  });
  it('én kilde feilet: rader vises, men det sies at lista kan være ufullstendig; tom + delvis feil er fortsatt «tom» med delvis', () => {
    const r = opplevelserForPanel({ liste: [o('A', 50)], status: { ...ok, wikidata: 'feil' } });
    expect(r.status).toBe('rader'); expect(r.delvis).toBe(true);
    expect(opplevelserForPanel({ liste: [], status: { ...ok, turrute: 'feil' } })).toMatchObject({ status: 'tom', delvis: true });
  });
  it('mangler avstand sorteres sist, uten å kræsje', () => {
    const r = opplevelserForPanel({ liste: [{ navn: 'U', under: [], kat: [] }, o('A', 10)], status: ok });
    expect(r.rader[0].navn).toBe('A');
  });
});
