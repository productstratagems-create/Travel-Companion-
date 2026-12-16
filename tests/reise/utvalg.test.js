// Reise steg 1: utvalget fra Auto-tavle og Auto-reise (retningsknapper, kartfilter, sortering, «dit du pleier nå») og delte valg. Rene funksjoner med innsendt lagring, pluss delt nøkkel mot ekte storage.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { byggUtvalg, byggPleier, lesRetning, lagreRetning, lesSortering, lagreSortering, lesKartfilter, stabilGang, _nullstillGang, GANG_SLAKK_MIN, GANG_FLYTT_M } from '../../src/views/reise/inngang.js';
import { groupDirections, DEST_BLOCK } from '../../src/views/auto.js';
import { storage } from '../../src/storage.js';

const T0 = Date.parse('2026-12-04T14:30:00Z'), MIN = 60000, iso = m => new Date(T0 + m * MIN).toISOString();
const sp = (navn, id, lat, lon, m) => ({ quay: { stopPlace: { id, name: navn, latitude: lat, longitude: lon } }, aimedDepartureTime: iso(m), expectedDepartureTime: iso(m), aimedArrivalTime: iso(m), expectedArrivalTime: iso(m) });
const MORT = { navn: 'Mortensrud', lat: 59.8493, lon: 10.8297 };
// retning mot sentrum (Jernbanetorget) og bort fra sentrum (Skullerud)
const MOT = [['Ryen', 'NSR:StopPlace:R', 59.8991, 10.8001], ['Helsfyr', 'NSR:StopPlace:H', 59.9114, 10.7987], ['Majorstuen', 'NSR:StopPlace:M', 59.9298, 10.7137]];
const BORT = [['Skullerud', 'NSR:StopPlace:S', 59.8363, 10.8399], ['Bogerud', 'NSR:StopPlace:B', 59.8200, 10.8500]];
const avg = (m, kode, mode, mot, via, id = 'RUT:Line:' + kode, farge = 'ec700c') => ({ expectedDepartureTime: iso(m), aimedDepartureTime: iso(m), destinationDisplay: { frontText: mot }, quay: { publicCode: '1' }, realtime: true,
  serviceJourney: { id: 'SJ:' + kode + m, line: { publicCode: kode, id, transportMode: mode, presentation: { colour: farge, textColour: 'ffffff' } }, estimatedCalls: [sp('Mortensrud', 'NSR:StopPlace:MO', MORT.lat, MORT.lon, m), ...via.map(([n, i, la, lo], k) => sp(n, i, la, lo, m + 4 * (k + 1)))] } });
const rader = (...kall) => groupDirections(kall, T0);
const metro3 = avg(8, '3', 'metro', 'Majorstuen', MOT), metro3b = avg(18, '3', 'metro', 'Majorstuen', MOT), buss77 = avg(11, '77', 'bus', 'Skullerud', BORT, 'RUT:Line:77', 'e60000');
const stopp = (raw, o = {}) => [{ id: 'NSR:StopPlace:MO', ...MORT, gangMin: 3, raw, ...o }];
const bygg = (raw, o = {}) => byggUtvalg({ stopp: stopp(raw), retning: 'alle', desc: false, skjulteModi: new Set(), skjulteLinjer: new Set(), hjemListe: [], nå: T0, ...o });
beforeEach(() => { for (const k of ['t.autoTavleRetning', 't.autoSort', 't.autoKartSkjult', 't.autoKartSkjulteLinjer', 't.freqArr', 't.smartHist']) storage.remove(k); });

describe('retningsknapper (som i Auto-tavle)', () => {
  it('står når noe går mot sentrum og noe annet gjør det ikke: alle · mot sentrum · hjemover · andre, med LINJENE bak (ikke antall)', () => {
    const u = bygg(rader(metro3, metro3b, buss77)); expect(u.vis).toBe(true); expect(u.knapper.map(k => k.id)).toEqual(['alle', 'mot', 'hjem', 'fly', 'andre']);   // fiksturen står i Oslo: Gardermoen er innen radius (v1.218.557)
    expect(u.knapper.find(k => k.id === 'mot')).toMatchObject({ tekst: 'mot sentrum', linjer: '3' }); expect(u.knapper.find(k => k.id === 'andre').linjer).toBe('77'); expect(u.knapper.find(k => k.id === 'alle').linjer).toBe('');
  });
  it('en knapp uten linjer herfra står ikke («andre» uten andre retninger), men «alle» og «hjemover» står alltid', () => {
    const u = bygg(rader(metro3), { hjemListe: [{ id: 'NSR:StopPlace:H', name: 'Helsfyr' }] }); expect(u.vis).toBe(true); expect(u.knapper.map(k => k.id)).toEqual(['alle', 'mot', 'hjem', 'fly']);   // «fly» står dempet når en flyplass er innen radius
  });
  it('står ikke når alt går samme vei (valget betyr ikke noe) og aktiv er da «alle», selv om en annen retning er lagret', () => {
    const u = bygg(rader(metro3, metro3b), { retning: 'andre' }); expect(u.vis).toBe(false); expect(u.aktiv).toBe('alle'); expect(u.valgte.size).toBe(rader(metro3, metro3b).length);
  });
  it('står alltid med hjemover-stopp (du har sagt hva hjemover er), også når alt går samme vei', () => { expect(bygg(rader(metro3), { hjemListe: [{ id: 'NSR:StopPlace:H', name: 'Helsfyr' }] }).vis).toBe(true); });
  it('hjemover: radene som når et hjemover-stopp; uten hjemover-stopp: «hjemMangler» (veiledning, ikke tom liste uten forklaring)', () => {
    const r = rader(metro3, buss77), u = bygg(r, { retning: 'hjem', hjemListe: [{ id: 'NSR:StopPlace:H', name: 'Helsfyr' }] }); expect(u.aktiv).toBe('hjem'); expect([...u.valgte].map(d => d.lines[0].code)).toEqual(['3']); expect(u.hjemMangler).toBe(false);
    const u2 = bygg(r, { retning: 'hjem', hjemListe: [] }); expect(u2.aktiv).toBe('hjem'); expect(u2.hjemMangler).toBe(true); expect(u2.valgte.size).toBe(0);   // knappen står alltid; uten stopp får brukeren en veiledning, ikke en tom liste uten forklaring
  });
  it('valg filtrerer radene: «mot» gir bare mot sentrum, «andre» bare resten, «alle» alt', () => {
    const r = rader(metro3, buss77); expect([...bygg(r, { retning: 'mot' }).valgte].map(d => d.lines[0].code)).toEqual(['3']); expect([...bygg(r, { retning: 'andre' }).valgte].map(d => d.lines[0].code)).toEqual(['77']); expect(bygg(r, { retning: 'alle' }).valgte.size).toBe(2);
  });
  it('ukjent/ugyldig valg (f.eks. områdevalg fra Auto-tavle) blir «alle»', () => { for (const v of ['omr:x', 'zzz', undefined, null]) expect(bygg(rader(metro3, buss77), { retning: v }).aktiv).toBe('alle'); });
  it('linjene bak en knapp er høyst fire, resten som «+N»', () => {
    const mange = [1, 2, 3, 4, 5, 6].map(k => avg(5 + k, 'L' + k, 'bus', 'X' + k, MOT, 'RUT:Line:L' + k)); const u = bygg(rader(...mange, buss77)); expect(u.knapper.find(k => k.id === 'mot').linjer).toBe('L1 L2 L3 L4 +2');
  });
});

describe('kartets filter gjelder lista og sier det', () => {
  it('skjulte transportmidler og linjer: radene fjernes og merknaden nevner dem, modus først', () => {
    const r = rader(metro3, buss77); const u = bygg(r, { skjulteModi: new Set(['bus']) }); expect([...u.valgte].map(d => d.lines[0].code)).toEqual(['3']); expect(u.merknad).toBe('skjult i kartets filter: Buss');
    const u2 = bygg(r, { skjulteLinjer: new Set(['RUT:Line:3']) }); expect(u2.merknad).toBe('skjult i kartets filter: linje 3'); const u3 = bygg(r, { skjulteModi: new Set(['bus']), skjulteLinjer: new Set(['RUT:Line:3']) }); expect(u3.merknad).toBe('alt herfra er skjult i kartets filter');
  });
  it('uten skjulte filtre og uten rader: ingen merknad', () => { expect(bygg(rader(metro3, buss77)).merknad).toBeNull(); expect(bygg([]).merknad).toBeNull(); });
});

describe('sortering «T-bane først ⇅» (delt med Auto)', () => {
  it('type først, så tid; retningen snur gruppene; knappen sier hva som kommer først og står bare når den betyr noe', () => {
    const r = rader(metro3, buss77); const a = bygg(r, { desc: false }), d = bygg(r, { desc: true });
    expect(a.rekkefølge.map(x => x.lines[0].code)).toEqual(['3', '77']); expect(d.rekkefølge.map(x => x.lines[0].code)).toEqual(['77', '3']); expect(a.sortering.meningsfull).toBe(true); expect(a.sortering.tekst).toMatch(/^T-bane først ⇅$/);
    const en = bygg(rader(metro3)); expect(en.sortering.meningsfull).toBe(false);
  });
});

describe('«dit du pleier nå» (vaner)', () => {
  const synlige = () => rader(metro3, metro3b, buss77), freq = n => [{ name: 'Helsfyr', stopId: 'NSR:StopPlace:H', count: n }];
  it('målkort fra vaner: mål, framme-tid, grunn, linje, spor, gå-om og «andre veier»; tomt uten vaner', () => {
    const k = byggPleier({ stopp: stopp([])[0], synlige: synlige(), freq: freq(4), hist: [], trail: [], nå: T0 }); expect(k).toHaveLength(1); expect(k[0]).toMatchObject({ navn: 'Helsfyr', mot: 'Majorstuen', spor: '1' }); expect(k[0].linje.code).toBe('3'); expect(k[0].framme).toBe(T0 + 16 * MIN); expect(k[0].flere).toBe(0);
    expect(k[0].grunn).toBe('ofte valgt herfra'); expect(k[0].gåOm).toBe(8 - 3); expect(Number.isFinite(k[0].framme)).toBe(true); expect(k[0].reisetid).toMatch(/min/);
    expect(byggPleier({ stopp: stopp([])[0], synlige: synlige(), freq: [], hist: [], trail: [], nå: T0 })).toEqual([]); expect(byggPleier({ stopp: stopp([])[0], synlige: [], freq: freq(4), hist: [], trail: [], nå: T0 })).toEqual([]);
  });
  it('høyst så mange kort som Auto-reise viser (DEST_BLOCK), uansett hvor mange vanesteder turene når', () => {
    const lin = [1, 2, 3, 4, 5].map(k => avg(5 + k, 'V' + k, 'bus', 'X' + k, [['Sted' + k, 'NSR:StopPlace:V' + k, 59.9 + k / 100, 10.8]], 'e60000')), fr = lin.map((_, i) => ({ name: 'Sted' + (i + 1), stopId: 'NSR:StopPlace:V' + (i + 1), count: 3 }));
    expect(byggPleier({ stopp: stopp([])[0], synlige: rader(...lin), freq: fr, hist: [], trail: [], nå: T0 })).toHaveLength(DEST_BLOCK);
  });
  it('lite brukt sted: «valgt før»; kortet viser bare steder du har brukt (ikke alle stopp på turen)', () => {
    const k = byggPleier({ stopp: stopp([])[0], synlige: synlige(), freq: freq(1), hist: [], trail: [], nå: T0 }); expect(k.map(x => x.navn)).toEqual(['Helsfyr']); expect(k[0].grunn).toBe('valgt før');
  });
});

describe('delte valg med Auto-tavle (t.autoTavleRetning, t.autoSort)', () => {
  it('lesing skriver aldri; ugyldig lagret verdi og områdevalg leses som «alle»; skriving bare for gyldige verdier', () => {
    const set = vi.spyOn(storage, 'set'); expect(lesRetning()).toBe('alle'); expect(lesSortering()).toBe(false); lesKartfilter(); expect(set).not.toHaveBeenCalled();
    storage.set('t.autoTavleRetning', 'omr:Vestli'); set.mockClear(); expect(lesRetning()).toBe('alle'); expect(set).not.toHaveBeenCalled(); expect(storage.get('t.autoTavleRetning')).toBe('omr:Vestli');   // Auto-tavlas områdevalg røres ikke
    expect(lagreRetning('zzz')).toBe(false); expect(storage.get('t.autoTavleRetning')).toBe('omr:Vestli'); expect(lagreRetning('mot')).toBe(true); expect(storage.get('t.autoTavleRetning')).toBe('mot'); expect(lesRetning()).toBe('mot'); set.mockRestore();
  });
  it('sortering lagres i samme nøkkel som Auto (type / type-desc)', () => { lagreSortering(true); expect(storage.get('t.autoSort')).toBe('type-desc'); expect(lesSortering()).toBe(true); lagreSortering(false); expect(storage.get('t.autoSort')).toBe('type'); });
  it('kartfilteret leses fra Autos nøkler (modus og linjer), ødelagt JSON gir tomt filter', () => {
    storage.set('t.autoKartSkjult', JSON.stringify(['bus'])); storage.set('t.autoKartSkjulteLinjer', JSON.stringify(['RUT:Line:3'])); const f = lesKartfilter(); expect([...f.modi]).toEqual(['bus']); expect([...f.linjer]).toEqual(['RUT:Line:3']);
    storage.set('t.autoKartSkjult', '{ikke json'); expect(lesKartfilter().modi.size).toBe(0);
  });
});

describe('stabilGang: GPS-støy skal ikke få gangtiden til å hoppe', () => {
  const g = (mins, src = 'beregnet') => ({ mins, src, dist: mins * 80 }), her = (dlat = 0) => ({ lat: 59.85 + dlat, lon: 10.83 });
  beforeEach(() => _nullstillGang());
  it('første verdi står; en endring på ett minutt uten at du har flyttet deg mye holdes tilbake', () => { expect(stabilGang('a', g(4), her()).mins).toBe(4); expect(stabilGang('a', g(5), her(0.0002)).mins).toBe(4); expect(stabilGang('a', g(3), her(0.0001)).mins).toBe(4); });
  it('oppdateres ved ≥ slakken i minutter, eller ved flytting ≥ terskelen i meter, eller når kilden skifter (anslag → målt gangrute)', () => {
    expect(GANG_SLAKK_MIN).toBe(2); expect(GANG_FLYTT_M).toBe(40); stabilGang('a', g(4), her()); expect(stabilGang('a', g(6), her()).mins).toBe(6); stabilGang('b', g(4), her()); expect(stabilGang('b', g(5), her(0.0006)).mins).toBe(5);   // ≈ 67 m
    stabilGang('c', g(4), her()); expect(stabilGang('c', g(4, 'gangrute'), her()).src).toBe('gangrute');
  });
  it('ukjent gangtid (null) gir null og glemmer forrige; nøklene er uavhengige', () => { stabilGang('a', g(4), her()); expect(stabilGang('a', null, her())).toBeNull(); expect(stabilGang('a', g(9), her()).mins).toBe(9); stabilGang('x', g(1), her()); expect(stabilGang('y', g(7), her()).mins).toBe(7); });
});
