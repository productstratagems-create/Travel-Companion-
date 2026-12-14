// «Foreslå hjemover fra vanene» (v1.218.519): et tilbud ut fra bekreftede reiser — aldri en antagelse.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({}));
import { foreslåHjem, HJEM_MIN_BEVIS, HJEM_FORSPRANG } from '../src/hjemforslag.js';
import { visHjemForslag, lesAvvist, AVVIST_KEY } from '../src/views/hjemForslagArk.js';
import { hjemStopp } from '../src/hjemover.js';
import { storage } from '../src/storage.js';

const e = (o) => ({ fromName: 'X', toName: 'Y', fromStopId: null, toStopId: null, count: 1, bucket: 9, isWeekend: false, ...o });
const KVELD = (id, navn, n, b = 9) => e({ toStopId: id, toName: navn, count: n, bucket: b }), MORGEN = (id, navn, n, b = 3, helg = false) => e({ fromStopId: id, fromName: navn, count: n, bucket: b, isWeekend: helg });
beforeEach(() => { localStorage.clear(); document.body.innerHTML = ''; });

describe('foreslåHjem (ren)', () => {
  it('kveldsankomster og hverdagsmorgener til samme stopp teller sammen; med forklaring i klartekst', () => {
    const f = foreslåHjem({ hist: [KVELD('NSR:1', 'Mortensrud T', 3), MORGEN('NSR:1', 'Mortensrud T', 2)] });
    expect(f).toHaveLength(1); expect(f[0]).toMatchObject({ id: 'NSR:1', name: 'Mortensrud T', bevis: 5, kveld: 3, morgen: 2 }); expect(f[0].grunn).toBe('Du har endt reisen her 3 ganger på kvelden og startet herfra 2 ganger en hverdagsmorgen.');
  });
  it('for lite bevis (< 4) gir ingen forslag; helgemorgener og dagtid teller ikke; uten stopp-id ingen forslag', () => {
    expect(foreslåHjem({ hist: [KVELD('A', 'A', HJEM_MIN_BEVIS - 1)] })).toEqual([]);
    expect(foreslåHjem({ hist: [MORGEN('A', 'A', 9, 3, true)] })).toEqual([]);               // helg
    expect(foreslåHjem({ hist: [KVELD('A', 'A', 9, 4)] })).toEqual([]);                      // 08–10 er ikke kveld
    expect(foreslåHjem({ hist: [e({ toName: 'Hjemme', count: 9, bucket: 9 })] })).toEqual([]);   // ingen stopp-id: kan ikke lagres
  });
  it('tydelig vinner (≥ 1,5×) gir ett forslag; uklart gir to å velge mellom; avviste stopp foreslås ikke igjen', () => {
    expect(foreslåHjem({ hist: [KVELD('A', 'Hjem A', 8), KVELD('B', 'Jobb B', 4)] }).map(x => x.id)).toEqual(['A']);
    expect(foreslåHjem({ hist: [KVELD('A', 'A', 6), KVELD('B', 'B', 5)] }).map(x => x.id)).toEqual(['A', 'B']);
    expect(foreslåHjem({ hist: [KVELD('A', 'A', 8), KVELD('B', 'B', 4)], avvist: ['A'] }).map(x => x.id)).toEqual(['B']);
    expect(HJEM_FORSPRANG).toBe(1.5);
  });
  it('skadet historikk velter ikke', () => { expect(foreslåHjem({ hist: [null, {}, { bucket: 'x' }, undefined] })).toEqual([]); expect(foreslåHjem({ hist: null })).toEqual([]); });
});

describe('arket «Er … hjemme?»', () => {
  const hist = [KVELD('NSR:StopPlace:58228', 'Mortensrud T', 6)];
  it('ja lagrer stoppet som hjem og kaller ja; arket lukkes', () => {
    const ja = vi.fn(); expect(visHjemForslag({ doc: document, hist, ja })).toBe(true);
    expect(document.querySelector('.hold-tittel').textContent).toBe('Er Mortensrud T hjemme?'); expect(document.querySelector('.hold-tekst').textContent).toMatch(/Appen gjetter ikke/);
    document.querySelector('[data-valg="ja:NSR:StopPlace:58228"]').click(); expect(hjemStopp().map(s => s.id)).toEqual(['NSR:StopPlace:58228']); expect(ja).toHaveBeenCalled(); expect(document.querySelector('.hold-ark')).toBe(null);
  });
  it('nei huskes (spørres ikke igjen), kaller nei (innstillinger), og lagrer ikke hjem', () => {
    const nei = vi.fn(); visHjemForslag({ doc: document, hist, nei }); document.querySelector('[data-valg=nei]').click();
    expect(nei).toHaveBeenCalled(); expect(hjemStopp()).toEqual([]); expect(lesAvvist()).toEqual(['NSR:StopPlace:58228']); expect(visHjemForslag({ doc: document, hist })).toBe(false);
  });
  it('Avbryt lagrer ingenting og kaller ingenting; uten forslag vises ikke noe ark (false → kalleren sender til innstillinger)', () => {
    const ja = vi.fn(), nei = vi.fn(); visHjemForslag({ doc: document, hist, ja, nei }); document.querySelector('.hold-avbryt').click();
    expect(ja).not.toHaveBeenCalled(); expect(nei).not.toHaveBeenCalled(); expect(hjemStopp()).toEqual([]); expect(lesAvvist()).toEqual([]);
    expect(visHjemForslag({ doc: document, hist: [] })).toBe(false); expect(document.querySelector('.hold-ark')).toBe(null); expect(AVVIST_KEY).toBe('t.hjemForslagAvvist');
  });
  it('to uklare kandidater: knapp per stopp', () => {
    visHjemForslag({ doc: document, hist: [KVELD('A', 'Stopp A', 6), KVELD('B', 'Stopp B', 5)] }); expect([...document.querySelectorAll('.hold-valg')].map(b => b.dataset.valg)).toEqual(['ja:A', 'ja:B', 'nei', 'avbryt']);
  });
});

describe('koblingen', () => {
  it('Reisekort og Reise spør før de sender deg til innstillingene', () => {
    const a = readFileSync('src/views/auto.js', 'utf8'), r = readFileSync('src/views/reise/index.js', 'utf8');
    expect(a).toMatch(/visHjemForslag\(\{ ja: /); expect(a).toMatch(/nei: tilHjemoverInnstilling/); expect(r).toMatch(/visHjemForslag\(\{ doc, ja: /);
  });
});
