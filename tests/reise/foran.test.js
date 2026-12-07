// Reise underveis: stopp foran, overganger fra de nærmeste stoppene (cache + tak, aldri pr. sekund), turens bane, og visningen. Entur er stubbet; KONSTRUERTE data.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
vi.mock('../../src/ui/nav.js', () => ({ show: () => {}, oppdaterNav: () => {} }));
vi.mock('../../src/views/track.js', () => ({ buildTrackBar: () => {}, startTracking: () => {}, stopTracking: () => {} }));
vi.mock('../../src/views/board.js', () => ({ startBoard: () => {}, stopBoard: () => {} }));
vi.mock('../../src/views/selected.js', () => ({ renderSelected: () => {}, startSelRefresh: () => {}, stopSelRefresh: () => {} }));
const bord = { fetchArrBoard: vi.fn(), formKall: [] };
vi.mock('../../src/api/entur.js', async orig => ({ ...(await orig()), fetchArrBoard: (...a) => bord.fetchArrBoard(...a), journeyShapeCached: () => undefined, fetchJourneyShape: vi.fn(async () => null) }));
import { stopTilMål, velgAnkomst, stoppForan, reiseForan, legForm, FORAN_MAKS, OVERGANG_STOPP, OVERGANG_BUDSJETT, _nullstillForan, kartFakta } from '../../src/views/reise/inngang.js';
import { bygg } from '../../src/views/reise/visningsmodell.js';
import { fyllForan, fyllForløp } from '../../src/views/reise/reiseforlop.js';
import { SITUASJON as S } from '../../src/views/reise/situasjon.js';
import { state } from '../../src/state.js';

const T0 = Date.parse('2026-12-05T10:00:00Z'), MIN = 60000, iso = m => new Date(T0 + m * MIN).toISOString(), t = m => T0 + m * MIN;
const kall = (navn, id, m, lat = 59.9, lon = 10.8) => ({ quay: { stopPlace: { id, name: navn, latitude: lat, longitude: lon } }, aimedArrivalTime: iso(m), expectedArrivalTime: iso(m), aimedDepartureTime: iso(m), expectedDepartureTime: iso(m) });
const stops = () => [kall('A', 'S:A', -5), kall('B', 'S:B', 3, 59.91, 10.81), kall('C', 'S:C', 6, 59.92, 10.82), kall('D', 'S:D', 9, 59.93, 10.83), kall('E', 'S:E', 12, 59.94, 10.84), kall('F', 'S:F', 15, 59.95, 10.85), kall('G', 'S:G', 20, 59.96, 10.86)];
const leg = (o = {}) => ({ lineCode: '3', lineBg: '#ec700c', lineFg: '#fff', mode: 'metro', frontText: 'Vestli', fromStation: 'A', toStation: 'F', journeyId: 'SJ:1', depTime: { time: iso(-5) }, arrTime: { time: iso(15) }, stops: stops(), shape: null, ...o });
const jny = (l = leg()) => ({ legs: [l], arrival: { time: iso(15), clk: '10:15' }, dest: 'F' });
const ombord = { fase: 'ombord', i: 0 };
const brett = (...r) => ({ departures: r.map(([kode, dest, m, ekstra = {}]) => ({ ln: { publicCode: kode, id: 'RUT:Line:' + kode, transportMode: 'bus', presentation: { colour: 'e60000', textColour: 'ffffff' } }, journeyId: 'SJ:' + kode + m, dest, depTs: t(m), cancelled: false, quay: 'B', ...ekstra })) });
const vent = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0)); };
beforeEach(() => { _nullstillForan(); bord.fetchArrBoard = vi.fn(async () => brett(['58', 'Ryen', 8])); state.jny = null; });

describe('stoppForan (ren)', () => {
  it('bare stopp med rutetid etter nå, tidligst først, med ETA og koordinater', () => {
    const s = stoppForan(stops(), t(0)); expect(s.map(x => x.navn)).toEqual(['B', 'C', 'D', 'E', 'F', 'G']); expect(s[0]).toMatchObject({ id: 'S:B', etaMs: t(3), lat: 59.91, lon: 10.81 });
    expect(stoppForan(stops(), t(10)).map(x => x.navn)).toEqual(['E', 'F', 'G']); expect(stoppForan(stops(), t(30))).toEqual([]);
  });
  it('slutter ved avstigningsstoppet (ikke stopp etter at du går av), og høyst FORAN_MAKS', () => {
    expect(stoppForan(stops(), t(0), FORAN_MAKS, 'D').map(x => x.navn)).toEqual(['B', 'C', 'D']); expect(stoppForan(stops(), t(0), 2).map(x => x.navn)).toEqual(['B', 'C']); expect(stoppForan(stops(), t(0), 8, 'finnes-ikke')).toHaveLength(6);
    expect(FORAN_MAKS).toBe(8);
  });
  it('uten stopp: tom liste (ingen unntak)', () => { expect(stoppForan(null, t(0))).toEqual([]); expect(stoppForan([], t(0))).toEqual([]); });
});

describe('reiseForan: overganger fra de nærmeste stoppene', () => {
  it('bare om bord; ellers null. Uten stopp: «mangler» (vi gjetter ikke)', () => {
    expect(reiseForan(jny(), { fase: 'vent', i: 0 }, t(0))).toBeNull(); expect(reiseForan(jny(), { fase: 'bytte', i: 0, next: 1 }, t(0))).toBeNull(); expect(reiseForan(null, ombord, t(0))).toBeNull();
    expect(reiseForan(jny(leg({ stops: [] })), ombord, t(0))).toMatchObject({ stopp: [], mangler: true });
  });
  it('spør ett stopp om gangen (neste først), viser «venter/henter» mens svar mangler, og deretter overgangene uten egen linje', async () => {
    const r1 = reiseForan(jny(), ombord, t(0)); expect(bord.fetchArrBoard).toHaveBeenCalledTimes(1); expect(bord.fetchArrBoard.mock.calls[0][0]).toBe('S:B'); expect(r1.stopp[0].overganger.status).toBe('henter'); expect(r1.stopp[1].overganger.status).toBe('venter'); expect(r1.stopp[3].overganger).toBeNull();
    await vent(); const r2 = reiseForan(jny(), ombord, t(0)); expect(r2.stopp[0].overganger).toMatchObject({ status: 'ok', totalt: 1 }); expect(r2.stopp[0].overganger.rader[0]).toMatchObject({ mot: 'Ryen', spor: 'B', linje: { code: '58', modus: 'bus' } }); expect(bord.fetchArrBoard).toHaveBeenCalledTimes(2);   // nå spørres stopp nr. 2
    expect(bord.fetchArrBoard.mock.calls[1][0]).toBe('S:C');
  });
  it('linja du sitter på er ikke en overgang («bli sittende»), og det spørres fra ankomsten (ikke fra nå)', async () => {
    bord.fetchArrBoard = vi.fn(async () => brett(['3', 'Vestli', 8], ['58', 'Ryen', 9])); reiseForan(jny(), ombord, t(0)); await vent();
    const r = reiseForan(jny(), ombord, t(0)); expect(r.stopp[0].overganger.rader.map(x => x.linje.code)).toEqual(['58']); expect(bord.fetchArrBoard.mock.calls[0][2].fraMs).toBe(t(3) - 2 * MIN);
  });
  it('cache: samme stopp spørres bare én gang pr. tur (mange tikk, ett kall pr. stopp), og tak OVERGANG_STOPP stopp', async () => {
    for (let i = 0; i < 12; i++) { reiseForan(jny(), ombord, t(0) + i * 1000); await vent(); }
    expect(bord.fetchArrBoard).toHaveBeenCalledTimes(OVERGANG_STOPP); expect(bord.fetchArrBoard.mock.calls.map(c => c[0])).toEqual(['S:B', 'S:C', 'S:D']); expect(OVERGANG_STOPP).toBe(3);
  });
  it('nytt stopp inn i vinduet gir ett nytt kall; ny tur nullstiller cachen; budsjettet stopper løpende spørring', async () => {
    reiseForan(jny(), ombord, t(0)); await vent(); reiseForan(jny(), ombord, t(0)); await vent(); reiseForan(jny(), ombord, t(0)); await vent(); expect(bord.fetchArrBoard).toHaveBeenCalledTimes(3);
    reiseForan(jny(), ombord, t(4)); await vent(); expect(bord.fetchArrBoard.mock.calls.map(c => c[0])).toEqual(['S:B', 'S:C', 'S:D', 'S:E']);   // B passert, E kommer inn
    reiseForan(jny(leg({ journeyId: 'SJ:2' })), ombord, t(0)); await vent(); expect(bord.fetchArrBoard.mock.calls.at(-1)[0]).toBe('S:B'); expect(bord.fetchArrBoard).toHaveBeenCalledTimes(5);
    expect(OVERGANG_BUDSJETT).toBe(8);
  });
  it('budsjett: høyst OVERGANG_BUDSJETT kall pr. tur selv om turen passerer mange stopp; «framme» (nær målet) teller også som om bord', async () => {
    const mange = Array.from({ length: 16 }, (_, i) => kall('S' + i, 'S:' + i, i * 3 + 1)), l = leg({ stops: mange, toStation: 'S15' });
    for (let i = 0; i < 16; i++) { reiseForan(jny(l), ombord, t(i * 3)); await vent(); reiseForan(jny(l), ombord, t(i * 3)); await vent(); reiseForan(jny(l), ombord, t(i * 3)); await vent(); }
    expect(bord.fetchArrBoard).toHaveBeenCalledTimes(OVERGANG_BUDSJETT); expect(reiseForan(jny(), { fase: 'framme', i: 0 }, t(0))).not.toBeNull();
  });
  it('en feil er «feil», ikke «ingen overganger»; og går ikke i løkke', async () => {
    bord.fetchArrBoard = vi.fn(async () => { throw new Error('nett'); }); reiseForan(jny(), ombord, t(0)); await vent(); const r = reiseForan(jny(), ombord, t(0)); expect(r.stopp[0].overganger.status).toBe('feil'); await vent(); expect(bord.fetchArrBoard.mock.calls.filter(c => c[0] === 'S:B')).toHaveLength(1);
  });
});

describe('turens bane (legForm) og kartet', () => {
  it('ekte form (shape) først; ellers rette streker mellom stoppene fra avgang til avstigning; uten grunnlag: null', () => {
    const rett = legForm(leg()); expect(rett.length).toBe(6); expect(rett[0]).toEqual([59.9, 10.8]); expect(rett.at(-1)).toEqual([59.95, 10.85]);   // A…F, ikke G etter avstigning
    expect(legForm(leg({ stops: [] }))).toBeNull(); expect(legForm(null)).toBeNull(); expect(legForm(leg({ stops: [kall('A', 'S:A', 0)] }))).toBeNull();
  });
  it('kartfakta underveis: formler fra banen, og stopp foran som markører med ETA-etikett (ikke stoppene nær deg); utenfor om bord som før', () => {
    state.homeLL = { lat: 59.9, lon: 10.8 }; state.posAt = t(0); state.posAcc = 10; state.jny = jny(leg({ depTime: { time: iso(-5) }, arrTime: { time: iso(15) } }));
    const f = kartFakta(t(0), { kart: { fokus: 'reise' } }); expect(f.formler).toHaveLength(1); expect(f.formler[0].length).toBe(6);
    expect(f.stopp.map(s => s.navn)).toEqual(['B', 'C', 'D', 'E', 'F', 'G']); expect(f.stopp.filter(s => s.mål).map(s => s.navn)).toEqual(['F']); expect(f.stopp.every(s => s.foran === true)).toBe(true);   // ikke kuttet ved målet (så målet kan flyttes), målet er merket expect(f.stopp[0].avg).toEqual([{ linje: 'B', min: 3 }]);
    state.jny = jny(leg({ depTime: { time: iso(30) }, arrTime: { time: iso(60) } })); expect(kartFakta(t(0), { kart: { fokus: 'reise' } }).stopp.every(s => !s.foran)).toBe(true);
  });
});

describe('modell og DOM: «Stopp foran»', () => {
  const inn = (f) => ({ nå: t(0), posisjon: { kind: 'ok', usable: true, grå: false, acc: 10 }, jny: jny(), fase: ombord, foran: f });
  it('modellen har foran bare om bord og ved nærmer-seg-målet, med ETA og overganger i ren tekst; nøkkelen følger innholdet', () => {
    const f = { mangler: false, stopp: [{ id: 'S:B', navn: 'B', etaMs: t(3), overganger: { status: 'ok', totalt: 2, rader: [{ linje: { code: '58' }, mot: 'Ryen', depMs: t(8), mins: 5, spor: 'B', relevant: false }] } }] };
    const m = bygg(inn(f), { situasjon: S.ONBOARD, bekreftelse: 'rutetid' }); expect(m.foran.stopp[0]).toMatchObject({ navn: 'B', kl: '10:03', minTil: 3 }); expect(m.foran.stopp[0].overganger.rader[0]).toMatchObject({ mot: 'Ryen', kl: '10:08', mins: 5 });
    expect(bygg(inn(f), { situasjon: S.APPROACHING, bekreftelse: 'rutetid' }).foran).toBeNull(); expect(bygg(inn(null), { situasjon: S.ONBOARD, bekreftelse: 'rutetid' }).foran).toBeNull();
    const f2 = { ...f, stopp: [{ ...f.stopp[0], overganger: { status: 'henter', rader: [], totalt: 0 } }] }; expect(bygg(inn(f2), { situasjon: S.ONBOARD, bekreftelse: 'rutetid' }).nøkkel).not.toBe(bygg(inn(f), { situasjon: S.ONBOARD, bekreftelse: 'rutetid' }).nøkkel);
  });
  it('DOM: første stopp åpent, tre ulike sider av «vet ikke», overganger med linjemerke og tid; åpen/lukket-valget eies av kalleren', () => {
    const rot = document.createElement('section'), fm = (o) => ({ mangler: false, stopp: [{ id: 'S:B', navn: 'B', kl: '10:03', om: 'om 3 min', overganger: o }, { id: 'S:C', navn: 'C', kl: '10:06', om: 'om 6 min', overganger: null }] });
    const rad = { linje: { code: '58', bg: '#e60000', fg: '#fff', mode: 'bus' }, mot: 'Ryen', kl: '10:08', mins: 5, spor: 'B', relevant: false };
    fyllForan(document, rot, fm({ status: 'ok', totalt: 1, rader: [rad] }), {}); const d = rot.querySelectorAll('details'); expect(d[0].open).toBe(true); expect(d[1].open).toBe(false); expect(rot.querySelector('.rs-ov-rad .lm')).toBeTruthy(); expect(rot.querySelector('.rs-ov-tid').textContent).toBe('10:08 · 5 min etter ankomst · spor B'); expect(d[0].querySelector('.rs-foran-ant').textContent).toBe('1 overgang');
    expect(d[1].textContent).toMatch(/hentes for de nærmeste/);
    fyllForan(document, rot, fm({ status: 'henter', rader: [], totalt: 0 }), {}); expect(rot.textContent).toMatch(/Henter overgangsmuligheter/);
    fyllForan(document, rot, fm({ status: 'feil', rader: [], totalt: 0 }), {}); expect(rot.textContent).toMatch(/Fikk ikke hentet/);
    fyllForan(document, rot, fm({ status: 'ok', rader: [], totalt: 0 }), {}); expect(rot.textContent).toMatch(/Ingen overganger innen 30 min/);
    const valg = new Map(); fyllForan(document, rot, fm({ status: 'ok', totalt: 1, rader: [rad] }), { åpen: (id, i) => (valg.has(id) ? valg.get(id) : i === 0), onToggle: (id, åpen) => valg.set(id, åpen) }); const dd = rot.querySelectorAll('details'); dd[1].open = true; dd[1].dispatchEvent(new Event('toggle')); expect(valg.get('S:C')).toBe(true);
    fyllForan(document, rot, fm({ status: 'ok', totalt: 1, rader: [rad] }), { åpen: (id, i) => (valg.has(id) ? valg.get(id) : i === 0), onToggle: () => {} }); expect(rot.querySelectorAll('details')[1].open).toBe(true);   // valget overlever ombygging
    fyllForan(document, rot, { mangler: true, stopp: [] }, {}); expect(rot.textContent).toMatch(/ikke stoppene foran/); fyllForan(document, rot, null, {}); expect(rot.hidden).toBe(true);
  });
  it('kildetekst: stoppmarkør-klikk og arkitektur (ingen state-skriving, entur bare via adapteren)', () => {
    const k = fs.readFileSync('src/views/reise/kart.js', 'utf8'); expect(k).toMatch(/p\.foran && opt\.onForan/);
    for (const f of ['index.js', 'kart.js', 'reiseforlop.js', 'topp.js', 'visningsmodell.js']) expect(fs.readFileSync('src/views/reise/' + f, 'utf8')).not.toMatch(/fetchArrBoard|journey\.js/);
  });
});

describe('velg avstigningsstopp', () => {
  it('stoppene foran kuttes ikke ved gjeldende mål (så målet kan flyttes lenger fram), og målet er merket', () => {
    const r = reiseForan(jny(), ombord, t(0));
    expect(r.stopp.map(s => s.navn)).toEqual(['B', 'C', 'D', 'E', 'F', 'G']);
    expect(r.stopp.filter(s => s.mål).map(s => s.navn)).toEqual(['F']);
  });
  it('DOM: «Gå av her» på hvert stopp unntatt målet, som sier «går av her»; trykk gir stoppets navn', () => {
    const rot = document.createElement('section'), valgt = [];
    const f = { mangler: false, stopp: [{ id: 'S:B', navn: 'B', kl: '10:03', om: 'om 3 min', mål: false, overganger: null }, { id: 'S:C', navn: 'C', kl: '10:06', om: 'om 6 min', mål: true, overganger: null }] };
    fyllForan(document, rot, f, { onAvstigning: n => valgt.push(n) });
    const knapper = rot.querySelectorAll('.rs-foran-gaav'); expect(knapper).toHaveLength(1); knapper[0].click();
    expect(valgt).toEqual(['B']); expect(rot.querySelector('.rs-foran-mål').textContent).toBe('går av her');
  });
  it('modellen bærer målet videre', () => {
    const f = reiseForan(jny(), ombord, t(0)), inn = { nå: t(0), posisjon: { kind: 'ok', usable: true, grå: false, acc: 10 }, jny: jny(), fase: ombord, foran: f };
    expect(bygg(inn, { situasjon: S.ONBOARD, bekreftelse: 'rutetid' }).foran.stopp.find(s => s.mål).navn).toBe('F');
  });
  it('«ofte brukt å gå av»: stopp med ofte-flagg får egne knapper først (som Autos «ofte brukt»), målet ikke', () => {
    const rot = document.createElement('section'), valgt = [];
    const f = { mangler: false, stopp: [{ id: 'S:B', navn: 'B', kl: '10:03', mål: false, ofte: true, overganger: null }, { id: 'S:C', navn: 'C', kl: '10:06', mål: true, ofte: true, overganger: null }] };
    fyllForan(document, rot, f, { onAvstigning: n => valgt.push(n) });
    const k = rot.querySelectorAll('.rs-foran-ofte-knapp'); expect(k).toHaveLength(1); expect(k[0].textContent).toMatch(/B.*framme 10:03/); k[0].click(); expect(valgt).toEqual(['B']);
  });
});

describe('velg ankomststopp før start (som Autos «alle stopp»)', () => {
  const v = () => ({ tilNavn: 'G', ankomstMs: t(20), stopp: [{ navn: 'A', ms: t(0) }, { navn: 'B', ms: t(3) }, { navn: 'C', ms: t(6) }] });
  it('velgAnkomst flytter mål og ankomsttid; påstigningsstoppet og ukjent stopp gir uendret', () => {
    expect(velgAnkomst(v(), 'B')).toMatchObject({ tilNavn: 'B', ankomstMs: t(3) });
    expect(velgAnkomst(v(), 'A').tilNavn).toBe('G'); expect(velgAnkomst(v(), 'Z').tilNavn).toBe('G'); expect(velgAnkomst(null, 'B')).toBeNull();
  });
  it('DOM: alle stopp etter påstigning som knapper med «framme», valgt merket, trykk gir navnet; «ofte brukt» først', () => {
    const rot = document.createElement('section'), valgt = [];
    const fl = { type: 'etapper', rader: [], ankomst: '10:06', stopp: [{ navn: 'A', kl: '10:00', fra: true }, { navn: 'B', kl: '10:03', ofte: true }, { navn: 'C', kl: '10:06', mål: true }] };
    fyllForløp(document, rot, fl, 'middels', { onAnkomst: n => valgt.push(n) });
    const alle = [...rot.querySelectorAll('.rs-ank-stopp')]; expect(alle.map(b => b.dataset.ankomst)).toEqual(['B', 'B', 'C']);
    expect(rot.querySelector('.rs-ank-stopp--valgt').dataset.ankomst).toBe('C'); expect(alle[2].textContent).toMatch(/framme 10:06/); alle[2].click(); alle[0].click(); expect(valgt).toEqual(['C', 'B']);
  });
});

describe('stopp igjen teller til avstigningsstoppet, ikke endestopp', () => {
  it('stopTilMål kutter etappens stopp ved toStation (rapportert: «21 stopp igjen» da målet var 4 stopp unna)', () => {
    expect(stopTilMål(leg()).map(c => c.quay.stopPlace.name)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(stopTilMål(leg({ toStation: 'ukjent' })).length).toBe(7); expect(stopTilMål(null)).toEqual([]);
  });
});
