// Reise bruker den delte «hvor er du i trafikken»-tilstanden: bekreftelse, hypotese (følg/avvis), GPS-baserte stopp foran og ro mot Entur. KONSTRUERTE data.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
vi.mock('../../src/ui/nav.js', () => ({ show: () => {}, oppdaterNav: () => {} }));
vi.mock('../../src/views/track.js', () => ({ buildTrackBar: () => {}, startTracking: () => {}, stopTracking: () => {} }));
vi.mock('../../src/views/board.js', () => ({ startBoard: () => {}, stopBoard: () => {} }));
vi.mock('../../src/views/selected.js', () => ({ renderSelected: () => {}, startSelRefresh: () => {}, stopSelRefresh: () => {} }));
const J = { join: vi.fn(), arr: vi.fn(), avg: vi.fn() };
vi.mock('../../src/journey.js', async orig => ({ ...(await orig()), joinJourney: (...a) => J.join(...a) }));
vi.mock('../../src/api/entur.js', async orig => ({ ...(await orig()), fetchArrBoard: (...a) => J.arr(...a), hentStoppAvganger: (...a) => J.avg(...a) }));
vi.mock('../../src/api/stops.js', async orig => ({ ...(await orig()), fetchStoppLinjer: vi.fn(async () => new Map()), fetchNearbyStops: vi.fn(async () => [{ id: 'NSR:StopPlace:1|bus', name: 'Bogerud', lat: 59.9, lon: 10.8, mode: 'bus', dist: 100 }]) }));
import { ombordBekreftelse, hypoteseNå, reiseForan, stoppForanGps, følgTur, avvisHypotese, _nullstillForan, _nullstillDiscover } from '../../src/views/reise/inngang.js';
import { bygg } from '../../src/views/reise/visningsmodell.js';
import { fyllHypotese } from '../../src/views/reise/topp.js';
import { SITUASJON as S } from '../../src/views/reise/situasjon.js';
import { monterReise } from '../../src/views/reise/index.js';
import * as T from '../../src/ombordTilstand.js';
import { state } from '../../src/state.js';

const T0 = Date.parse('2026-12-05T10:00:00Z'), MIN = 60000, iso = m => new Date(T0 + m * MIN).toISOString(), t = m => T0 + m * MIN;
const kall = (navn, id, m, lat = 59.9, lon = 10.8) => ({ quay: { stopPlace: { id, name: navn, latitude: lat, longitude: lon } }, aimedArrivalTime: iso(m), expectedArrivalTime: iso(m), aimedDepartureTime: iso(m), expectedDepartureTime: iso(m) });
const stops = () => [kall('A', 'S:A', -5), kall('B', 'S:B', 3, 59.91, 10.81), kall('C', 'S:C', 6, 59.92, 10.82), kall('D', 'S:D', 9, 59.93, 10.83), kall('E', 'S:E', 12, 59.94, 10.84)];
const call = (id = 'SJ:1', kode = '3') => ({ destinationDisplay: { frontText: 'Vestli' }, expectedDepartureTime: iso(2), serviceJourney: { id, line: { id: 'RUT:Line:' + kode, publicCode: kode, transportMode: 'metro', presentation: { colour: 'ec700c', textColour: 'ffffff' } }, estimatedCalls: stops() } });
const kand = (id = 'SJ:1', kode = '3') => ({ nøkkel: id, linje: kode, front: 'Vestli', call: call(id, kode) });
const leg = (o = {}) => ({ lineCode: '3', lineBg: '#ec700c', lineFg: '#fff', mode: 'metro', frontText: 'Vestli', fromStation: 'A', toStation: 'E', journeyId: 'SJ:1', depTime: { time: iso(-5) }, arrTime: { time: iso(12) }, stops: stops(), shape: null, ...o });
const jny = (l = leg()) => ({ legs: [l], arrival: { time: iso(12), clk: '10:12' }, dest: 'E' });
const snap = (o = {}) => ({ nå: t(0), dom: { kind: 'vet-ikke', grunn: 'x', kandidater: [] }, lås: null, påLinja: null, ...o });
const vent = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0)); };
// Klokka fryses til fikstursdagen: koden bruker Date.now() (følgTur, tick), og fiksturens tider ligger i fortiden etter fikstursdagen (rapportert: to tester feilet fra og med 2026-12-06).
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(T0); T._tilbakestill(); _nullstillForan(); _nullstillDiscover(); J.join = vi.fn(); J.arr = vi.fn(async () => ({ departures: [] })); J.avg = vi.fn(async () => ({ name: 'Bogerud', estimatedCalls: [] })); state.jny = null; state.sel = null; });
afterEach(() => { vi.useRealTimers(); });

describe('ombordBekreftelse og hypoteseNå (rene)', () => {
  it('bekreftelsen: låst tur → ombord; dom «ombord» med turen øverst → ombord; tvil med turen blant kandidatene → ombord-tvil; ellers null', () => {
    expect(ombordBekreftelse(snap({ lås: { nøkkel: 'SJ:1', kilde: 'sikker', k: kand() } }), 'SJ:1')).toBe('ombord');
    expect(ombordBekreftelse(snap({ dom: { kind: 'ombord', kandidater: [kand('SJ:1')] } }), 'SJ:1')).toBe('ombord'); expect(ombordBekreftelse(snap({ dom: { kind: 'ombord', kandidater: [kand('SJ:2')] } }), 'SJ:1')).toBeNull();
    expect(ombordBekreftelse(snap({ dom: { kind: 'ombord-tvil', kandidater: [kand('SJ:2'), kand('SJ:1')] } }), 'SJ:1')).toBe('ombord-tvil'); expect(ombordBekreftelse(snap(), 'SJ:1')).toBeNull(); expect(ombordBekreftelse(null, 'SJ:1')).toBeNull(); expect(ombordBekreftelse(snap(), null)).toBeNull();
  });
  it('hypotesen: ingen kandidater → null; låst tur → én kandidat; dom ombord → kandidatene; tvil → høyst 3; med linjemerke-data og neste stopp', () => {
    expect(hypoteseNå(t(0), snap())).toBeNull(); expect(hypoteseNå(t(0), null)).toBeNull();
    const l = hypoteseNå(t(0), snap({ lås: { nøkkel: 'SJ:1', kilde: 'sikker', k: kand() } })); expect(l.kind).toBe('ombord'); expect(l.kandidater).toHaveLength(1); expect(l.kandidater[0]).toMatchObject({ id: 'SJ:1', mot: 'Vestli', neste: 'B', linje: { code: '3', modus: 'metro' } });
    expect(hypoteseNå(t(0), snap({ lås: { nøkkel: 'SJ:1', kilde: 'gjettet', k: kand() } })).kind).toBe('ombord-tvil');
    const tv = hypoteseNå(t(0), snap({ dom: { kind: 'ombord-tvil', kandidater: [kand('SJ:1'), kand('SJ:2'), kand('SJ:3'), kand('SJ:4')] } })); expect(tv.kind).toBe('ombord-tvil'); expect(tv.kandidater.map(k => k.id)).toEqual(['SJ:1', 'SJ:2', 'SJ:3']);
  });
});

describe('stopp foran fra GPS (ikke rutetid)', () => {
  it('stoppForanGps starter ved stoppet GPS sier er neste, kuttes ved avstigning; ukjent id → tom', () => {
    expect(stoppForanGps(stops(), 'S:C', t(0)).map(s => s.navn)).toEqual(['C', 'D', 'E']); expect(stoppForanGps(stops(), 'S:C', t(0), 8, 'D').map(s => s.navn)).toEqual(['C', 'D']); expect(stoppForanGps(stops(), 'S:X', t(0))).toEqual([]); expect(stoppForanGps([], 'S:C', t(0))).toEqual([]);
  });
  it('låst på turen: GPS-neste (C) vinner over rutetidens neste (B); «ved» følger med; kilde «gps». Uten lås: rutetid', () => {
    const lås = { nøkkel: 'SJ:1', kilde: 'sikker', k: kand() }, påLinja = { neste: { id: 'S:C', name: 'C' }, ved: { id: 'S:B', name: 'B' } };
    const g = reiseForan(jny(), { fase: 'ombord', i: 0 }, t(0), snap({ lås, påLinja })); expect(g.kilde).toBe('gps'); expect(g.ved).toBe('B'); expect(g.stopp.map(s => s.navn)).toEqual(['C', 'D', 'E']);
    const r = reiseForan(jny(), { fase: 'ombord', i: 0 }, t(0), snap()); expect(r.kilde).toBe('rutetid'); expect(r.ved).toBeNull(); expect(r.stopp[0].navn).toBe('B');
  });
  it('etappen mangler stopp (gjenopprettet reise): turens egne kall fra låsen brukes; uten lås: «mangler»', () => {
    const lås = { nøkkel: 'SJ:1', kilde: 'sikker', k: kand() }, påLinja = { neste: { id: 'S:B', name: 'B' }, ved: null };
    const g = reiseForan(jny(leg({ stops: [] })), { fase: 'ombord', i: 0 }, t(0), snap({ lås, påLinja })); expect(g.stopp.map(s => s.navn)).toEqual(['B', 'C', 'D', 'E']);
    expect(reiseForan(jny(leg({ stops: [] })), { fase: 'ombord', i: 0 }, t(0), snap()).mangler).toBe(true);
  });
  it('etappestopp uten id (reise startet med joinJourney) kan ikke brukes: turens egne kall fra låsen leses i stedet', () => {
    const utenId = stops().map(c => ({ quay: { stopPlace: { name: c.quay.stopPlace.name, latitude: 59.9, longitude: 10.8 } }, expectedArrivalTime: c.expectedArrivalTime, aimedArrivalTime: c.aimedArrivalTime }));
    const lås = { nøkkel: 'SJ:1', kilde: 'sikker', k: kand() }, påLinja = { neste: { id: 'S:C', name: 'C' }, ved: null };
    expect(reiseForan(jny(leg({ stops: utenId })), { fase: 'ombord', i: 0 }, t(0), snap({ lås, påLinja })).stopp.map(s => s.navn)).toEqual(['C', 'D', 'E']);
    expect(reiseForan(jny(leg({ stops: utenId })), { fase: 'ombord', i: 0 }, t(0), snap()).mangler).toBe(true);   // uten lås: vi har ingen brukbare stopp, og sier det
  });
  it('etappen uten stopp og en lås for en ANNEN tur: turens kall brukes ikke (mangler)', () => {
    const lås = { nøkkel: 'SJ:2', kilde: 'sikker', k: kand('SJ:2') }; expect(reiseForan(jny(leg({ stops: [] })), { fase: 'ombord', i: 0 }, t(0), snap({ lås, påLinja: { neste: { id: 'S:B', name: 'B' } } })).mangler).toBe(true);
  });
  it('en GPS-dom om en ANNEN tur endrer ikke stoppene foran (bare turen du følger)', () => {
    const lås = { nøkkel: 'SJ:2', kilde: 'sikker', k: kand('SJ:2') }, påLinja = { neste: { id: 'S:D', name: 'D' }, ved: null };
    expect(reiseForan(jny(), { fase: 'ombord', i: 0 }, t(0), snap({ lås, påLinja })).kilde).toBe('rutetid');
  });
});

describe('følg og avvis', () => {
  it('følgTur starter reisen med turens meta til endestopp (joinJourney); ukjent tur gir false og ingen start', () => {
    T.registrerBeregner(() => snap({ lås: { nøkkel: 'SJ:1', kilde: 'sikker', k: kand() } })); T.beregn(t(0));
    expect(følgTur('SJ:1', t(0))).toBe(true); expect(J.join).toHaveBeenCalledTimes(1); const [meta, idx] = J.join.mock.calls[0]; expect(meta.journeyId).toBe('SJ:1'); expect(idx).toBe(meta.calls.length - 1); expect(meta.lineCode).toBe('3'); expect(J.join.mock.calls[0][2]).toEqual({ skjerm: 'v-reise' });   // blir i Reise
    J.join.mockClear(); expect(følgTur('SJ:99', t(0))).toBe(false); expect(J.join).not.toHaveBeenCalled();
  });
  it('avvisHypotese legger turene i den DELTE avvist-mengden (gjelder også Auto-reise) og regner på nytt', () => {
    const regn = vi.fn(nå => snap({ nå })); T.registrerBeregner(regn); avvisHypotese(['SJ:1', 'SJ:2', null], t(0)); expect([...T.AVVIST_OMBORD].sort()).toEqual(['SJ:1', 'SJ:2']); expect(regn).toHaveBeenCalledTimes(1);
    expect(fs.readFileSync('src/views/auto.js', 'utf8')).toMatch(/const _avvistOmbord = AVVIST_OMBORD;/);
  });
});

describe('modell og DOM: hypotesekortet', () => {
  const inn = o => ({ nå: t(0), posisjon: { kind: 'ok', usable: true, grå: false, acc: 10 }, discover: { status: 'ok', stopp: [] }, ...o });
  const hyp = (kind, ids) => ({ kind, kandidater: ids.map(id => ({ id, linje: { code: '3', bg: '#ec700c', fg: '#fff', mode: 'metro' }, mot: 'Vestli', neste: 'B' })) });
  it('modellen: bare i Finn; ved tvil «Du er på en av disse», ellers «Du ser ut til å være på»; nøkkelen følger hypotesen', () => {
    const m = bygg(inn({ ombordHypotese: hyp('ombord', ['SJ:1']) }), { situasjon: S.DISCOVER }); expect(m.hypotese).toMatchObject({ tvil: false, tittel: 'Du ser ut til å være på' }); expect(m.hypotese.kandidater[0]).toMatchObject({ id: 'SJ:1', mot: 'Vestli', neste: 'B' });
    const tv = bygg(inn({ ombordHypotese: hyp('ombord-tvil', ['SJ:1', 'SJ:2']) }), { situasjon: S.DISCOVER }); expect(tv.hypotese.tvil).toBe(true); expect(tv.hypotese.tittel).toBe('Du er på en av disse');
    expect(bygg(inn({ ombordHypotese: hyp('ombord', ['SJ:1']) }), { situasjon: S.SELECTED, bekreftelse: 'valgt' }).hypotese).toBeNull(); expect(bygg(inn({}), { situasjon: S.DISCOVER }).hypotese).toBeNull();
    expect(bygg(inn({}), { situasjon: S.DISCOVER }).nøkkel).not.toBe(m.nøkkel);
  });
  it('DOM: én «Følg reisen» pr. kandidat (ingen forhåndsvalgt), × avviser ALLE kandidatene, null skjuler kortet; felles kortstil og linjemerke', () => {
    const rot = document.createElement('section'), h = { onFølg: vi.fn(), onAvvis: vi.fn() }, m = bygg(inn({ ombordHypotese: hyp('ombord-tvil', ['SJ:1', 'SJ:2']) }), { situasjon: S.DISCOVER });
    fyllHypotese(document, rot, m.hypotese, h); expect(rot.hidden).toBe(false); expect(rot.querySelector('.rs-kort-boks .lm')).toBeTruthy(); const b = [...rot.querySelectorAll('[data-følg]')]; expect(b.map(x => x.dataset.følg)).toEqual(['SJ:1', 'SJ:2']); expect(b.every(x => x.textContent === 'Følg reisen')).toBe(true);
    expect(rot.textContent).toMatch(/neste stopp: B/); b[1].click(); expect(h.onFølg).toHaveBeenCalledWith('SJ:2', null); rot.querySelector('.rs-hypotese-x').click(); expect(h.onAvvis).toHaveBeenCalledWith(['SJ:1', 'SJ:2']);
    fyllHypotese(document, rot, null, h); expect(rot.hidden).toBe(true); expect(rot.textContent).toBe('');
  });
});

describe('Reise ende til ende med delt tilstand', () => {
  const mont = () => { document.body.innerHTML = '<div id="v-reise"></div>'; return monterReise({ nå: () => t(0), tving: true, lagKart: () => null }); };
  const sett = () => { state.homeLL = { lat: 59.9, lon: 10.8 }; state.posAt = t(0) - 2000; state.posAcc = 12; state.posAsked = true; state.gpsError = null; };
  it('GPS ser deg på en tur uten startet reise: kortet vises, Følg starter reisen, × fjerner kortet; og nærmeste stopp hentes ikke på nytt mens hypotesen står', async () => {
    sett(); T.registrerBeregner(nå => snap({ nå, ...(T.AVVIST_OMBORD.has('SJ:1') ? {} : { lås: { nøkkel: 'SJ:1', kilde: 'sikker', k: kand() } }) })); T.beregn(t(0));
    const r = mont(); r.start(); await vent(); const kort = () => document.querySelector('#rs-hypotese .rs-hypotese');
    expect(kort()).toBeTruthy(); expect(document.getElementById('rs-hypotese').hidden).toBe(false); const før = J.avg.mock.calls.length; state.homeLL = { lat: 59.92, lon: 10.8 }; r.tegn(true); r.tegn(true); await vent(); expect(J.avg.mock.calls.length).toBe(før);   // 2 km flytting: ingen ny henting mens hypotesen står
    document.querySelector('[data-følg=\'SJ:1\']').click(); await vent(); expect(J.join).toHaveBeenCalledTimes(1);
    document.querySelector('.rs-hypotese-x').click(); await vent(); expect(T.AVVIST_OMBORD.has('SJ:1')).toBe(true); expect(kort()).toBeNull(); expect(document.getElementById('rs-hypotese').hidden).toBe(true);
  });
  it('«Følg reisen» midt på turen: situasjonen følger den startede reisen (ONBOARD), ikke blir stående i Finn', async () => {
    sett(); const lås = { nøkkel: 'SJ:1', kilde: 'sikker', k: kand() }; T.registrerBeregner(nå => snap({ nå, lås, påLinja: { neste: { id: 'S:C', name: 'C' }, ved: null } })); T.beregn(t(0));
    J.join = vi.fn(() => { state.jny = { dest: 'E', from: 'A', arrival: { time: iso(12), clk: '10:12' }, legs: [leg()] }; });
    const r = mont(); r.start(); await vent(); expect(r.tilstand().situasjon).toBe('DISCOVER'); document.querySelector("[data-følg='SJ:1']").click(); await vent();
    expect(r.tilstand().situasjon).toBe('ONBOARD'); expect(document.getElementById('rs-hypotese').hidden).toBe(true);
  });
  it('uten hypotese henter Reise avganger som før', async () => {
    sett(); T.registrerBeregner(nå => snap({ nå })); T.beregn(t(0)); const r = mont(); r.start(); await vent(); expect(J.avg).toHaveBeenCalled(); expect(document.getElementById('rs-hypotese').hidden).toBe(true);
    const før = J.avg.mock.calls.length; state.homeLL = { lat: 59.92, lon: 10.8 }; r.tegn(true); await vent(); expect(J.avg.mock.calls.length).toBeGreaterThan(før);   // samme flytting henter på nytt uten hypotese
  });
  it('en startet reise: GPS-bekreftelse gir «bekreftet» i modellen (ombord), og stopp foran leser GPS', async () => {
    sett(); state.jny = { dest: 'E', from: 'A', arrival: { time: iso(12), clk: '10:12' }, legs: [leg()] };
    const lås = { nøkkel: 'SJ:1', kilde: 'sikker', k: kand() }; T.registrerBeregner(nå => snap({ nå, lås, påLinja: { neste: { id: 'S:C', name: 'C' }, ved: { id: 'S:B', name: 'B' } } })); T.beregn(t(0));
    const r = mont(); r.start(); await vent(); expect(r.tilstand().situasjon).toBe('ONBOARD'); expect(r.tilstand().modell.hode.status).toContain('bekreftet'); expect(document.querySelector('#rs-foran .rs-foran-kilde').textContent).toMatch(/Du er ved B \(fra GPS\)/); expect(document.querySelector('#rs-foran details strong').textContent).toBe('C');
  });
});

describe('stoppvalg i hypotesekortet (før «Følg reisen»)', () => {
  const inn = o => ({ nå: t(0), posisjon: { kind: 'ok', usable: true, grå: false, acc: 10 }, discover: { status: 'ok', stopp: [] }, ...o });
  const kandStopp = (id, valgt) => ({ id, linje: { code: '3', bg: '#ec700c', fg: '#fff', mode: 'metro' }, mot: 'Vestli', neste: 'B', stopp: [{ navn: 'B', ms: t(3), ofte: false }, { navn: 'C', ms: t(6), ofte: true }, { navn: 'D', ms: t(9), ofte: false }] });
  it('hypoteseNå gir stoppene foran på turen med ofte-flagg (turens egne kall, etter nå)', () => {
    const h = hypoteseNå(t(0), snap({ lås: { nøkkel: 'SJ:1', kilde: 'sikker', k: kand() } }));
    expect(h.kandidater[0].stopp.map(s => s.navn)).toEqual(['B', 'C', 'D', 'E']); expect(h.kandidater[0].stopp[0].ms).toBe(t(3)); expect(h.kandidater[0].stopp.every(s => typeof s.ofte === 'boolean')).toBe(true);
  });
  it('modellen bærer stopp og valgt mål; nøkkelen endres når valget endres', () => {
    const hy = { kind: 'ombord', kandidater: [kandStopp('SJ:1')] };
    const a = bygg(inn({ ombordHypotese: hy, hypoteseMål: {} }), { situasjon: S.DISCOVER }), b = bygg(inn({ ombordHypotese: hy, hypoteseMål: { 'SJ:1': 'D' } }), { situasjon: S.DISCOVER });
    expect(a.hypotese.kandidater[0].stopp.map(s => s.navn)).toEqual(['B', 'C', 'D']); expect(a.hypotese.kandidater[0].valgt).toBeNull(); expect(b.hypotese.kandidater[0].valgt).toBe('D'); expect(b.hypotese.kandidater[0].stopp.find(s => s.mål).navn).toBe('D');
    expect(a.nøkkel).not.toBe(b.nøkkel);
  });
  it('DOM: stoppvalg under kandidaten; trykk gir (kandidat, stopp); «Følg» sender valgt stopp videre', () => {
    const rot = document.createElement('section'), h = { onFølg: vi.fn(), onAvvis: vi.fn(), onHypoteseMål: vi.fn() };
    const hy = { kind: 'ombord', kandidater: [kandStopp('SJ:1')] };
    fyllHypotese(document, rot, bygg(inn({ ombordHypotese: hy, hypoteseMål: { 'SJ:1': 'D' } }), { situasjon: S.DISCOVER }).hypotese, h);
    expect(rot.querySelector('.rs-hypotese-mal summary').textContent).toBe('Går av: D'); expect(rot.querySelectorAll('.rs-ank-stopp').length).toBeGreaterThan(3);   // ofte-knappen + alle
    rot.querySelector('.rs-ank-stopp[data-ankomst="B"]').click(); expect(h.onHypoteseMål).toHaveBeenCalledWith('SJ:1', 'B');
    rot.querySelector('[data-følg]').click(); expect(h.onFølg).toHaveBeenCalledWith('SJ:1', 'D');
  });
  it('følgTur med valgt stopp starter reisen mot det (ikke vanemål/endestopp)', () => {
    T.registrerBeregner(() => snap({ lås: { nøkkel: 'SJ:1', kilde: 'sikker', k: kand() } })); T.beregn(t(0));
    expect(følgTur('SJ:1', t(0), 'C')).toBe(true); const [meta, idx] = J.join.mock.calls[0]; expect(meta.calls[idx].name).toBe('C');
  });
});
