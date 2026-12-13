// «Sjekk reisen frem i tid» (v1.218.496): krav fra originalen, vurdering av bytte-marginer, og reiseflyt-dokumentet.
// Fiksturen er skjermbildet: T3 06:48→07:01, T2 07:03→07:05, buss 69 07:09→07:13 (marginer 2 og 4 min).
import { describe, it, expect, beforeEach } from 'vitest';
import { søkeTidspunkt, reiseKrav, grenser, vurderReiser, kjedeSøk, vurderKjede, reiseflytTekst, GULV_BYTTE_MIN, MAKS_VENT_MIN, SLAKK_REISETID_MIN } from '../src/reiseSjekk.js';
import { clk } from '../src/ui/fmt.js';
import { planReiseFraTrip, reiser, loadPlan, clearPlan } from '../src/api/plan.js';

const D = (hm, dag = '2026-12-14') => Date.parse(`${dag}T${hm}:00+01:00`);
const iso = ms => new Date(ms).toISOString();
const sted = (navn, id) => ({ id, name: navn, lat: 59.9, lon: 10.8 });
const orig = [
  { id: 'a', reise: 'r1', line: '3', lineId: 'RUT:Line:3', mode: 'metro', from: sted('Mortensrud', 'NSR:StopPlace:1'), to: sted('Hellerud', 'NSR:StopPlace:2'), depIso: iso(D('06:48', '2026-12-12')), arrIso: iso(D('07:01', '2026-12-12')) },
  { id: 'b', reise: 'r1', line: '2', lineId: 'RUT:Line:2', mode: 'metro', from: sted('Hellerud', 'NSR:StopPlace:2'), to: sted('Tveita T', 'NSR:StopPlace:3'), depIso: iso(D('07:03', '2026-12-12')), arrIso: iso(D('07:05', '2026-12-12')) },
  { id: 'c', reise: 'r1', line: '69', lineId: 'RUT:Line:69', mode: 'bus', from: sted('Tveita T', 'NSR:StopPlace:3'), to: sted('Dr. Dedichens vei', 'NSR:StopPlace:4'), depIso: iso(D('07:09', '2026-12-12')), arrIso: iso(D('07:13', '2026-12-12')) },
];
const ben = (mode, kode, fra, til, s, e) => ({ mode, expectedStartTime: iso(D(s)), expectedEndTime: iso(D(e)), fromPlace: { name: fra, latitude: 59.9, longitude: 10.8, quay: { stopPlace: { id: 'X' } } }, toPlace: { name: til }, serviceJourney: { id: 'SJ' + kode + s, line: { publicCode: kode, id: 'RUT:Line:' + kode, presentation: { colour: 'EC700C', textColour: 'FFFFFF' } } } });
const trip = (...b) => ({ legs: b });
const bra = trip(ben('metro', '3', 'Mortensrud', 'Hellerud', '06:48', '07:01'), ben('metro', '2', 'Hellerud', 'Tveita T', '07:03', '07:05'), ben('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:09', '07:13'));
const knapp = trip(ben('metro', '3', 'Mortensrud', 'Hellerud', '06:48', '07:01'), ben('metro', '2', 'Hellerud', 'Tveita T', '07:02', '07:04'), ben('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:09', '07:13'));
const langVent = trip(ben('metro', '3', 'Mortensrud', 'Hellerud', '06:48', '07:01'), ben('metro', '2', 'Hellerud', 'Tveita T', '07:03', '07:05'), ben('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:30', '07:34'));
const sen = trip(ben('metro', '3', 'Mortensrud', 'Hellerud', '06:48', '07:01'), ben('metro', '2', 'Hellerud', 'Tveita T', '07:03', '07:05'), ben('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:09', '07:50'));

describe('reiseKrav og grenser (av originalen)', () => {
  const k = reiseKrav(orig);
  it('linjer, bytter, marginer og reisetid fra skjermbildet', () => {
    expect(k.linjer.map(l => l.kode)).toEqual(['3', '2', '69']); expect(k.bytter).toBe(2); expect(k.marginer).toEqual([2, 4]); expect(k.minMargin).toBe(2); expect(k.reisetidMin).toBe(25);
    expect(k.fra.name).toBe('Mortensrud'); expect(k.til.name).toBe('Dr. Dedichens vei'); expect(k.linjeIder).toEqual(['RUT:Line:3', 'RUT:Line:2', 'RUT:Line:69']);
  });
  it('grenser: bytte ≥ originalens minste (aldri under 2), ventetid ≤ 15, reisetid ≤ original + 15', () => {
    expect(grenser(k)).toEqual({ minBytteMin: 2, maksVentMin: MAKS_VENT_MIN, maksReisetidMin: 25 + SLAKK_REISETID_MIN }); expect(GULV_BYTTE_MIN).toBe(2);
    expect(grenser({ ...k, minMargin: 0 }).minBytteMin).toBe(2); expect(grenser({ ...k, minMargin: 7 }).minBytteMin).toBe(7);
  });
});

describe('vurderReiser', () => {
  const k = reiseKrav(orig), g = grenser(k);
  it('(a) marginer 2 og 4 → «går», marginene vises', () => { const v = vurderReiser([bra], k, g); expect(v.status).toBe('går'); expect(v.beste.marginer).toEqual([2, 4]); expect(v.beste.reisetidMin).toBe(25); expect(v.beste.sammeLinjer).toBe(true); });
  it('(b) margin 1 min → ikke rimelig, med årsak og sted', () => { const v = vurderReiser([knapp], k, g); expect(v.status).toBe('ikke-rimelig'); expect(v.nærmeste.feil.join(' ')).toMatch(/Hellerud.*1 min.*knappere enn 2 min/); });
  it('(c) 25 min ventetid → forkastet', () => { const v = vurderReiser([langVent], k, g); expect(v.status).toBe('ikke-rimelig'); expect(v.nærmeste.feil.join(' ')).toMatch(/ventetid/); });
  it('(d) ankomst for sen → forkastet', () => { const v = vurderReiser([sen], k, g); expect(v.status).toBe('ikke-rimelig'); expect(v.nærmeste.feil.join(' ')).toMatch(/reisetid.*lengre enn akseptabelt/); });
  it('(e) tomt svar → ingen reise; (f) feil/null → kunne ikke sjekke (ikke «nei»)', () => { expect(vurderReiser([], k, g).status).toBe('ingen-reise'); expect(vurderReiser('feil', k, g).status).toBe('kunne-ikke'); expect(vurderReiser(null, k, g).status).toBe('kunne-ikke'); });
  it('flere: gyldige først (samme linjer foran andre), høyst 2 alternativer; nærmeste miss velges på færrest feil', () => {
    const v = vurderReiser([knapp, bra, langVent], k, g); expect(v.status).toBe('går'); expect(v.beste.tp).toBe(bra);
    expect(vurderReiser([knapp, sen], k, g).nærmeste.tp).toBe(knapp);
  });
  it('samme antall etapper men annen linje merkes (annen rute) og teller om marginene holder', () => {
    const annen = trip(ben('metro', '3', 'Mortensrud', 'Hellerud', '06:48', '07:01'), ben('bus', '79', 'Hellerud', 'Tveita T', '07:03', '07:05'), ben('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:09', '07:13'));
    const v = vurderReiser([annen], k, g); expect(v.status).toBe('går'); expect(v.beste.sammeLinjer).toBe(false);
  });
  it('REGRESJON (brukerens funn): et svar med bare én etappe (buss 69) er aldri «går» — det er en annen reise', () => {
    const bareBuss = trip(ben('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:09', '07:13'));
    const v = vurderReiser([bareBuss], k, g); expect(v.status).toBe('annen-rute'); expect(v.annen.etapper.length).toBe(1); expect(v.beste).toBeUndefined();
    expect(vurderReiser([bareBuss, bra], k, g).status).toBe('går'); expect(vurderReiser([bareBuss, bra], k, g).beste.tp).toBe(bra);
    expect(vurderReiser([bareBuss, knapp], k, g).status).toBe('ikke-rimelig');
  });
});

// KJEDESØK: hver etappe spørres for seg, mellom ETAPPENS egne steder, og kjedes med bytte-margin.
const bl = (mode, kode, fra, til, s, e) => ben(mode, kode, fra, til, s, e);
const T3 = [bl('metro', '3', 'Mortensrud', 'Hellerud', '06:48', '07:01'), bl('metro', '3', 'Mortensrud', 'Hellerud', '06:58', '07:11')];
const T2 = [bl('metro', '2', 'Hellerud', 'Tveita T', '07:03', '07:05'), bl('metro', '2', 'Hellerud', 'Tveita T', '07:13', '07:15')];
const B69 = [bl('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:09', '07:13'), bl('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:19', '07:23')];
const lag = tabell => { const kall = []; const f = async (i, atMs) => { kall.push([i, atMs]); return tabell[i].filter(l => Date.parse(l.expectedStartTime) >= atMs); }; f.kall = kall; return f; };
describe('kjedeSøk (etappe for etappe)', () => {
  const k = reiseKrav(orig), g = grenser(k), t0 = D('06:40');
  it('kjeden har ALLE tre etapper, med bytte-margin 2 og 4 → «går» (T2 søkes fra 07:01+2, buss fra 07:05+2)', async () => {
    const f = lag([T3, T2, B69]); const r = await kjedeSøk(f, k, g, t0);
    expect(r.kjeder[0].legs.map(l => l.serviceJourney.line.publicCode)).toEqual(['3', '2', '69']);
    expect(f.kall[1][1]).toBe(D('07:03')); expect(f.kall[2][1]).toBe(D('07:07'));   // atMs = forrige ankomst + minBytte, ikke bare forrige ankomst
    const v = vurderKjede(r, k, g); expect(v.status).toBe('går'); expect(v.beste.etapper.length).toBe(3); expect(v.beste.marginer).toEqual([2, 4]);
    expect(f.kall.length).toBeLessThanOrEqual(9);
  });
  it('en dag der T2 bare går 07:11: kjeden får lang ventetid → «ikke rimelig» med navngitt bytte', async () => {
    const f = lag([[T3[0]], [bl('metro', '2', 'Hellerud', 'Tveita T', '07:20', '07:22')], [bl('bus', '69', 'Tveita T', 'Dr. Dedichens vei', '07:30', '07:34')]]); const v = vurderKjede(await kjedeSøk(f, k, g, t0), k, g);
    expect(v.status).toBe('ikke-rimelig'); expect(v.nærmeste.feil.join(' ')).toMatch(/Hellerud.*19 min ventetid/);
  });
  it('en etappe uten avgang → brudd på den etappen (ikke «går», ikke «ingen reise»)', async () => {
    const f = lag([T3, [], B69]); const v = vurderKjede(await kjedeSøk(f, k, g, t0), k, g);
    expect(v.status).toBe('brudd'); expect(v.brudd[0].etappe).toBe(1); expect(v.brudd[0].ok.length).toBe(1);
  });
  it('ingen avgang på første etappe → ingen reise; feil i et kall → kunne ikke sjekke (ukjent ≠ nei)', async () => {
    expect(vurderKjede(await kjedeSøk(lag([[], T2, B69]), k, g, t0), k, g).status).toBe('ingen-reise');
    const f = async () => { throw new Error('nett'); }; expect(vurderKjede(await kjedeSøk(f, k, g, t0), k, g).status).toBe('kunne-ikke');
  });
  it('flere startavganger gir alternativer, men høyst 3 starter og 9 kall', async () => {
    const mange = [0, 1, 2, 3, 4].map(i => bl('metro', '3', 'Mortensrud', 'Hellerud', '06:' + (48 + i * 2), '07:0' + (1 + i)));
    const f = lag([mange, T2.concat([bl('metro', '2', 'Hellerud', 'Tveita T', '07:08', '07:10')]), B69]); const r = await kjedeSøk(f, k, g, t0);
    expect(r.kjeder.length).toBeLessThanOrEqual(3); expect(f.kall.length).toBeLessThanOrEqual(9);
  });
  it('en etappe av FEIL linje (hvitliste ignorert) brukes ikke i kjeden', async () => {
    const f = lag([T3, [bl('metro', '1', 'Hellerud', 'Tveita T', '07:03', '07:05')], B69]); expect(vurderKjede(await kjedeSøk(f, k, g, t0), k, g).status).toBe('brudd');
  });
});

describe('reiseflytTekst (dokumentet)', () => {
  it('har tittel/dato, hver etappe med tider, marginene, regler, sjekket-tidspunkt og forbehold', () => {
    const k = reiseKrav(orig), g = grenser(k), v = vurderReiser([bra], k, g);
    const t = reiseflytTekst({ krav: k, grenser: g, valgt: v.beste, sjekketMs: D('21:00', '2026-12-12'), dagMs: D('06:48') });
    for (const s of ['Mortensrud', 'Dr. Dedichens vei', 'T3', 'Hellerud', 'Tveita T', clk(D('06:48')), clk(D('07:13')), 'Bytte 1', '2 min', '4 min', 'minst 2 min', 'høyst 15 min', 'etter rutetid', 'Sanntid']) expect(t, s).toContain(s);
    expect(t.split('\n').filter(l => /^\d\./.test(l)).length).toBe(3);
  });
});

describe('lagre den funne reisen som planlagt reise', () => {
  beforeEach(() => { localStorage.clear(); clearPlan(); });
  it('etappene legges i planen som én ny reise med riktige tider, og kan hentes med reiser()', () => {
    const id = planReiseFraTrip(bra); const r = reiser(loadPlan()); expect(r.length).toBe(1); expect(r[0].id).toBe(id); expect(r[0].legs.map(l => l.line)).toEqual(['3', '2', '69']);
    expect(Date.parse(r[0].legs[0].depIso)).toBe(D('06:48')); expect(r[0].legs[2].to.name).toBe('Dr. Dedichens vei');
    expect(planReiseFraTrip(bra)).toBe(null);   // samme turer er alt i planen: ikke dobbelt
  });
});

describe('søkeTidspunkt: samme klokkeslett, valgt dag, alltid frem i tid', () => {
  const avreise = new Date(2026, 11, 12, 6, 48).getTime();   // lørdag 12.12. 06:48 (lokal tid)
  const lørdagKveld = new Date(2026, 11, 12, 21, 0).getTime(), fredag = new Date(2026, 11, 11, 10, 0).getTime();
  const dag = ms => new Date(ms).getDay(), kl = ms => new Date(ms).getHours() * 60 + new Date(ms).getMinutes();
  it('neste hverdag fra lørdag kveld = mandag 06:48; i morgen = søndag; lør/søn = første etter nå; alltid > nå', () => {
    const a = søkeTidspunkt('neste', lørdagKveld, avreise), b = søkeTidspunkt('imorgen', lørdagKveld, avreise), c = søkeTidspunkt('lør', lørdagKveld, avreise), d = søkeTidspunkt('søn', lørdagKveld, avreise);
    expect(dag(a)).toBe(1); expect(dag(b)).toBe(0); expect(dag(c)).toBe(6); expect(dag(d)).toBe(0); for (const x of [a, b, c, d]) { expect(kl(x)).toBe(6 * 60 + 48); expect(x).toBeGreaterThan(lørdagKveld); }
    expect([1, 2, 3, 4, 5]).toContain(dag(søkeTidspunkt('neste', fredag, avreise)));   // alltid en hverdag
  });
  it('egen dato og tid brukes som den er', () => { const ms = new Date(2026, 11, 20, 8, 15).getTime(); expect(søkeTidspunkt({ ms }, lørdagKveld, avreise)).toBe(ms); });
});
