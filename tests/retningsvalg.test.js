// RETNINGSVALG: én modell for chippene — alltid synlige, aldri stille, ukjent filtreres ikke bort, og Reise og Auto-tavle leser samme regler (v1.218.516).
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({}));
import { retningsvalg, filtrerRetning, AT_RETNINGER, tomForklaring, ukjentRetningTekst } from '../src/retningsvalg.js';
import { retningDom, hjemoverDom, flyDom } from '../src/reiseoppgaver.js';
import { nærmesteFlyplass, flyTekst } from '../src/api/flyplasser.js';
import { byggUtvalg } from '../src/views/reise/inngang.js';

const NÅ = Date.parse('2026-12-14T00:28:00+01:00');
const st = (id, name, lat, lon) => ({ id, name, lat, lon });
const OSLO = { MRUD: st('NSR:StopPlace:1', 'Mortensrud T', 59.8494, 10.8296), HEL: st('NSR:StopPlace:2', 'Hellerud', 59.9100, 10.8300), JBT: st('NSR:StopPlace:3', 'Jernbanetorget', 59.9110, 10.7500), HOLM: st('NSR:StopPlace:4', 'Holmlia', 59.8360, 10.7960), SKI: st('NSR:StopPlace:5', 'Ski', 59.7190, 10.8350) };
const BERGEN = { NEST: st('NSR:StopPlace:11', 'Nesttun', 60.318, 5.354), BYP: st('NSR:StopPlace:12', 'Byparken', 60.392, 5.324), LAG: st('NSR:StopPlace:13', 'Lagunen', 60.296, 5.327) };
const BYGD = { TRE: st('NSR:StopPlace:21', 'Tretten', 61.3, 10.3), OYER: st('NSR:StopPlace:22', 'Øyer', 61.26, 10.42), RIS: st('NSR:StopPlace:23', 'Ringebu', 61.52, 10.17) };
const kall = (stopp, min, kode, mode) => ({ quay: { id: 'Q' + stopp[0].id.slice(-2) }, serviceJourney: { line: { id: 'L:' + kode, publicCode: kode, transportMode: mode }, estimatedCalls: stopp.map((s, i) => ({ quay: { id: 'Q' + s.id.slice(-2), stopPlace: { id: s.id, name: s.name, latitude: s.lat, longitude: s.lon } }, expectedArrivalTime: new Date(NÅ + (min + i * 4) * 60000).toISOString() })) } });
const dir = (stopp, min, kode = '3', mode = 'metro') => { const c = kall(stopp, min, kode, mode); return { frontText: stopp[stopp.length - 1].name, lines: [{ id: 'L:' + kode, code: kode, mode }], call: c, calls: [{ ms: NÅ + min * 60000, call: c }] }; };
const uten = (kode = '3') => ({ lines: [{ id: 'L:' + kode, code: kode }], call: { quay: { id: 'x' }, serviceJourney: { line: { id: 'L:' + kode } } }, calls: [{ ms: NÅ + 6 * 60000, call: { quay: { id: 'x' }, serviceJourney: { line: { id: 'L:' + kode } } } }] });
const per = (her, dirs, hjemListe = []) => { const ktx = { her, fraNavn: her.name, gang: 8, nå: NÅ, hjemListe }; return [{ synlige: dirs, gruppe: d => retningDom(d, ktx), hjem: d => !!hjemoverDom(d, ktx).hjem }]; };
const id = r => r.chips.map(c => c.id + (c.tom ? ':tom' : ''));

describe('chip-tilstander (én regel)', () => {
  it('Oslo: T3 mot sentrum + busser bort → alle · mot · hjem(tom) · andre; mot har linje 3', () => {
    const r = retningsvalg({ per: per(OSLO.MRUD, [dir([OSLO.MRUD, OSLO.HEL, OSLO.JBT], 6), dir([OSLO.MRUD, OSLO.HOLM], 5, '73', 'bus'), dir([OSLO.MRUD, OSLO.SKI], 9, '71', 'bus')]) });
    expect(r.vis).toBe(true); expect(id(r)).toEqual(['alle', 'mot', 'hjem:tom', 'andre']); expect(r.chips.find(c => c.id === 'mot').linjer).toEqual(['3']); expect(r.chips.find(c => c.id === 'andre').linjer).toEqual(['73', '71']);
  });
  it('«mot sentrum» står ALLTID (dempet, med forklaring) også når ingenting går dit — og «hjemover» likeså', () => {
    const r = retningsvalg({ per: per(OSLO.MRUD, [dir([OSLO.MRUD, OSLO.HOLM], 5, '73', 'bus'), dir([OSLO.MRUD, OSLO.SKI], 9, '71', 'bus')]), hjemListe: [{ id: 'x', name: 'Hjem' }] });
    expect(id(r)).toEqual(['alle', 'mot:tom', 'hjem:tom', 'andre']); expect(r.chips.find(c => c.id === 'mot').forklaring).toBe(tomForklaring('mot')); expect(r.vis).toBe(true);   // hjem-stopp satt → raden står
  });
  it('ukjent retning (stoppliste mangler): filtreres ikke bort, står under mot sentrum OG andre, og telles med tekst', () => {
    const T3 = uten('3'), B = dir([OSLO.MRUD, OSLO.HOLM], 5, '73', 'bus'), p = per(OSLO.MRUD, [T3, B]);
    const r = retningsvalg({ per: p }); expect(r.vis).toBe(true); expect(r.ukjent).toBe(1); expect(r.ukjentTekst).toBe(ukjentRetningTekst(1)); expect(r.ukjentTekst).toMatch(/1 uten kjent retning/);
    expect(filtrerRetning([T3, B], 'mot', p[0].gruppe, p[0].hjem)).toEqual([T3]); expect(filtrerRetning([T3, B], 'andre', p[0].gruppe, p[0].hjem)).toEqual([T3, B]);
  });
  it('bygd uten sentrum (Tretten): ingenting går «mot sentrum» (ingen by) → mot er tom + forklart, raden skjules (valget skiller ingenting)', () => {
    const r = retningsvalg({ per: per(BYGD.TRE, [dir([BYGD.TRE, BYGD.OYER], 8, '20', 'bus'), dir([BYGD.TRE, BYGD.RIS], 12, '21', 'bus')]) });
    expect(id(r)).toEqual(['alle', 'mot:tom', 'hjem:tom', 'andre']); expect(r.vis).toBe(false);
  });
  it('Bergen (Nesttun): bybanen mot Byparken er mot sentrum; bussen til Lagunen er andre', () => {
    const r = retningsvalg({ per: per(BERGEN.NEST, [dir([BERGEN.NEST, BERGEN.BYP], 6, '1', 'tram'), dir([BERGEN.NEST, BERGEN.LAG], 9, '30', 'bus')]) });
    expect(r.chips.find(c => c.id === 'mot').linjer).toEqual(['1']); expect(r.chips.find(c => c.id === 'andre').linjer).toEqual(['30']); expect(r.vis).toBe(true);
  });
  it('målområder: id-ene kommer inn etter de faste og står bare med linjer', () => {
    const p = per(OSLO.MRUD, [dir([OSLO.MRUD, OSLO.HOLM], 5, '73', 'bus')]); p[0].område = d => 'omr:Holmlia';
    const r = retningsvalg({ per: p, omrIder: ['omr:Holmlia', 'omr:Tomt'] }); expect(r.knappValg).toEqual(['alle', 'mot', 'hjem', 'omr:Holmlia']);
  });
});

describe('paritet: Reise og Auto-tavle leser SAMME modell', () => {
  it('byggUtvalg (Reise) gir de samme chips som modellen for samme fikstur — inkludert ukjent og tom «mot»', () => {
    const dirs = [uten('3'), dir([OSLO.MRUD, OSLO.HOLM], 5, '73', 'bus'), dir([OSLO.MRUD, OSLO.SKI], 9, '71', 'bus')];
    const u = byggUtvalg({ stopp: [{ id: OSLO.MRUD.id, navn: OSLO.MRUD.name, lat: OSLO.MRUD.lat, lon: OSLO.MRUD.lon, gangMin: 8, raw: dirs }], nå: NÅ });
    // Mortensrud har Gardermoen innen radius: Reise sender «mot Gardermoen» med, så modellen i testen får samme flyplass (v1.218.557).
    const fp = nærmesteFlyplass(OSLO.MRUD), pr = per(OSLO.MRUD, dirs).map(p => ({ ...p, fly: d => flyDom(d, { her: OSLO.MRUD, fraNavn: OSLO.MRUD.name, gang: 8, nå: NÅ, flyplass: fp }) }));
    const m = retningsvalg({ per: pr, flyNavn: flyTekst(fp) });
    expect(u.knapper.map(k => k.id + (k.tom ? ':tom' : ''))).toEqual(id(m)); expect(u.vis).toBe(m.vis); expect(u.ukjent).toBe(m.ukjent);
    expect(u.knapper.find(k => k.id === 'mot').tom).toBe(false);   // den ukjente T3 gir «mot sentrum» innhold
  });
  it('Reise: ingenting mot sentrum → «mot» er tom med forklaring (var: knappen fantes ikke i listen)', () => {
    const dirs = [dir([OSLO.MRUD, OSLO.HOLM], 5, '73', 'bus'), dir([OSLO.MRUD, OSLO.SKI], 9, '71', 'bus')];
    const u = byggUtvalg({ stopp: [{ id: OSLO.MRUD.id, navn: OSLO.MRUD.name, lat: OSLO.MRUD.lat, lon: OSLO.MRUD.lon, gangMin: 8, raw: dirs }], nå: NÅ, hjemListe: [{ id: 'h', name: 'Hjem' }] });
    const mot = u.knapper.find(k => k.id === 'mot'); expect(mot).toBeTruthy(); expect(mot.tom).toBe(true); expect(mot.forklaring).toMatch(/ingen herfra går mot sentrum/);
  });
  it('ingen duplisert regel: auto.js og Reise bruker retningsvalg(), og eier verken harBegge-formelen eller knappValg-filteret selv', () => {
    const a = readFileSync('src/views/auto.js', 'utf8'), r = readFileSync('src/views/reise/inngang.js', 'utf8');
    for (const kilde of [a, r]) { expect(kilde).toMatch(/retningsvalg\(/); expect(kilde).not.toMatch(/linjerI\(k\)\.length > 0/); expect(kilde).not.toMatch(/const harBegge = per\.some/); }
    expect(AT_RETNINGER).toEqual(['alle', 'mot', 'hjem', 'jobb', 'fly', 'andre']);   // «fly» står bare når en flyplass er innen radius (v1.218.557)
  });
});
