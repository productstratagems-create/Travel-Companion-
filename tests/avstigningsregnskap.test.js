/** Avstigningsregnskapet (v1.218.637): målinstrument som logger hvor du sannsynligvis gikk av, uten koordinater og uten å påvirke noe. */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { stoppMedTid, vurderAvstigning, leggTilAv, ryddAv, sammendragAv, AV_VENT_MS, AV_MAKS_POSTER, AV_LAGRING_DAGER } from '../src/avstigningsregnskap.js';

const NÅ = Date.parse('2026-12-01T08:00:00Z');
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); });
afterEach(() => vi.useRealTimers());

const O = { lat: 59.85, lon: 10.83 };
const llOf = (x, y) => ({ lat: O.lat + y / 110540, lon: O.lon + x / (111320 * Math.cos(O.lat * Math.PI / 180)) });
const call = (id, y, min) => ({ quay: { stopPlace: { id, name: id, latitude: llOf(0, y).lat, longitude: llOf(0, y).lon } }, expectedArrivalTime: new Date(NÅ + min * 60000).toISOString() });
const tur = (id = 'SJ1') => ({ nøkkel: 'n-' + id, linje: '74', call: { serviceJourney: { id, estimatedCalls: [call('S0', 0, 0), call('S1', 600, 2), call('S2', 1200, 4)] } } });
/** Rett fra S0 til S2 (8 m/s, fiks hvert 20. s), så gange østover 130 s (1,3 m/s). Slipp = tid for siste kjørefiks. */
function spor() {
  const f = []; let t = NÅ, y = 0; f.push({ ...llOf(0, y), at: t, acc: 10 });
  while (y < 1200) { y = Math.min(1200, y + 160); t += 20000; f.push({ ...llOf(0, y), at: t, acc: 10 }); }
  const slipp = t;
  for (let s = 20; s <= 160; s += 20) { t += 20000; f.push({ ...llOf(1.3 * s, 1200), at: t, acc: 10 }); }
  return { f, slipp };
}

describe('stoppMedTid', () => {
  it('turens stopp med navn, posisjon og anløpstid', () => {
    const s = stoppMedTid(tur());
    expect(s.map(x => x.name)).toEqual(['S0', 'S1', 'S2']);
    expect(s[2].tid).toBe(NÅ + 4 * 60000);
  });
  it('mangler turen kall: tom liste', () => { expect(stoppMedTid({})).toEqual([]); expect(stoppMedTid(null)).toEqual([]); });
});

describe('vurderAvstigning', () => {
  it('for tidlig: ingen post (sporet har ennå ingen gange-hale)', () => {
    const { f, slipp } = spor();
    expect(vurderAvstigning({ k: tur(), hendelse: 'sluppet:avstigning', spor: f, slippTid: slipp, nå: slipp + AV_VENT_MS - 1 })).toBeNull();
  });
  it('lang nok etter: observert avstigning ved S2, uten koordinater', () => {
    const { f, slipp } = spor();
    const p = vurderAvstigning({ k: tur(), hendelse: 'sluppet:avstigning', spor: f, slippTid: slipp, nå: slipp + AV_VENT_MS });
    expect(p).toMatchObject({ turId: 'SJ1', linje: '74', hendelse: 'sluppet:avstigning', kategori: 'observert', stopp: { id: 'S2', name: 'S2' } });
    expect(p.signaler).toEqual(expect.arrayContaining(['fartsovergang', 'stopp-nær']));
    expect(JSON.stringify(p)).not.toMatch(/"lat"|"lon"|latitude|longitude|spor/);
  });
  it('en senere tur etter slippet leses ikke (fikser etter vinduet kastes)', () => {
    const { f, slipp } = spor();
    let t = f[f.length - 1].at;
    for (let i = 0; i < 20; i++) { t += 20000; f.push({ ...llOf(200, 1200 + 160 * (i + 1)), at: t, acc: 10 }); }   // kjører nordover igjen (en ny tur) etter vinduet
    for (let i = 1; i <= 8; i++) { t += 20000; f.push({ ...llOf(200 + 26 * i, 4400), at: t, acc: 10 }); }   // og går av igjen langt unna (ingen stopp der)
    const p = vurderAvstigning({ k: tur(), hendelse: 'sluppet:avstigning', spor: f, slippTid: slipp, nå: slipp + 10 * 60000 });
    expect(p).toMatchObject({ kategori: 'observert', stopp: { id: 'S2' } });
  });
  it('enig med den eksisterende metoden når stoppet er det samme; uenig når ikke; null uten', () => {
    const { f, slipp } = spor();
    const g = lært => vurderAvstigning({ k: tur(), hendelse: 'sluppet:avstigning', spor: f, slippTid: slipp, nå: slipp + AV_VENT_MS, lært }).enigMedLåsen;
    expect(g({ id: 'S2', name: 'S2' })).toBe(true);
    expect(g({ id: 'S1', name: 'S1' })).toBe(false);
    expect(g(null)).toBeNull();
  });
  it('ingen spor (tunnel/T-bane): «ukjent» med grunn, ikke en feil', () => {
    const { slipp } = spor();
    expect(vurderAvstigning({ k: tur(), hendelse: 'sluppet:stille', spor: [], slippTid: slipp, nå: slipp + AV_VENT_MS })).toMatchObject({ kategori: 'ukjent', grunn: 'for-få-fikser', stopp: null, enigMedLåsen: null });
  });
  it('tur uten id: ingen post', () => {
    const { f, slipp } = spor();
    expect(vurderAvstigning({ k: { call: {} }, hendelse: 'x', spor: f, slippTid: slipp, nå: slipp + AV_VENT_MS })).toBeNull();
  });
});

describe('logg', () => {
  const post = (id, tid = NÅ) => ({ id, turId: id, tid, kategori: 'observert', enigMedLåsen: true });
  it('samme id oppdateres, ikke dupliseres; taket holder', () => {
    let l = leggTilAv([], post('a')); l = leggTilAv(l, { ...post('a'), kategori: 'ukjent' });
    expect(l).toHaveLength(1); expect(l[0].kategori).toBe('ukjent');
    for (let i = 0; i < AV_MAKS_POSTER + 10; i++) l = leggTilAv(l, post('x' + i));
    expect(l).toHaveLength(AV_MAKS_POSTER);
  });
  it('rydder poster eldre enn lagringstiden', () => {
    const gammel = post('g', NÅ - (AV_LAGRING_DAGER + 1) * 86_400_000);
    expect(ryddAv([gammel, post('n')], NÅ).map(p => p.id)).toEqual(['n']);
  });
  it('sammendrag: observert, ukjent og enighet der begge har svart', () => {
    const l = [post('a'), { ...post('b'), enigMedLåsen: false }, { ...post('c'), kategori: 'ukjent', enigMedLåsen: null }];
    expect(sammendragAv(l, NÅ)).toMatchObject({ antall: 3, observert: 2, ukjent: 1, sammenlignet: 2, enige: 1 });
  });
});

describe('kobling og personvern', () => {
  const auto = readFileSync('src/views/auto.js', 'utf8');
  it('auto.js leser og lagrer under en egen nøkkel, registrert som lokal data og slettbar', () => {
    expect(auto).toContain("'t.avstigningsregnskap'");
    expect(readFileSync('src/storage.js', 'utf8')).toContain("'t.avstigningsregnskap'");
    expect(readFileSync('src/views/settings.js', 'utf8')).toContain("storage.remove('t.avstigningsregnskap')");
  });
  it('slippet av turlåsen starter en venting, og vurderingen kjøres når ventetiden er over', () => {
    expect(auto).toMatch(/_avstVent = \{ k: _lås\.k, hendelse: r\.hendelse, tid: nå \};/);
    expect(auto).toMatch(/vurderAvstigning\(\{ k: v\.k, hendelse: v\.hendelse, spor, slippTid: v\.tid, nå, lært/);
  });
  it('vurderingen kjøres fra begynnelsen av turlås-funksjonen (hver tegning)', () => {
    expect(auto).toMatch(/function _påLinjaMedLåsRå\(nå\) \{\n  _avstigningTikk\(nå\);/);
  });
  it('modulen er ren: ingen views, lagring eller klokke', () => {
    const k = readFileSync('src/avstigningsregnskap.js', 'utf8');
    expect([...k.matchAll(/from\s+'([^']+)'/g)].map(m => m[1])).toEqual(['./avstigningsUtfall.js']);
    expect(k).not.toMatch(/Date\.now\(\)|storage|document|window/);
  });
});

describe('anbefalt avstigning i posten (v1.218.644)', () => {
  const k = { call: { serviceJourney: { id: 'SJ9', estimatedCalls: [] } }, linje: '3' };
  const stoppK = { call: { serviceJourney: { id: 'SJ9', estimatedCalls: [call('A', 0, 0), call('B', 1000, 4), call('C', 2000, 8)] } }, linje: '3' };
  // sporet: kjører forbi A, B og stopper/går ved C (se øvrige fikstur-hjelpere i denne filen)
  const spor = () => {
    const f = []; let t = NÅ - 200_000;
    for (let y = -200; y <= 2000; y += 100) { f.push({ ...llOf(0, y), at: t, acc: 10 }); t += 7000; }
    for (let i = 0; i < 6; i++) { f.push({ ...llOf(30 + i * 20, 2010), at: t, acc: 10 }); t += 20_000; }
    return f;
  };
  const inn = (anbefalt) => ({ k: stoppK, hendelse: 'sluppet:avstigning', spor: spor(), slippTid: NÅ - 200_000 + 33 * 7000, nå: NÅ + 600_000, lært: null, anbefalt });
  it('uten anbefaling: anbefalt og utfall er null (aldri en gjetning)', () => {
    const p = vurderAvstigning(inn(undefined));
    expect(p.anbefalt).toBeNull(); expect(p.utfall).toBeNull();
  });
  it('anbefalt stopp er stoppet du gikk av ved: fulgt; et annet stopp: annet; anbefalingen er lagret med navn/id', () => {
    const o = vurderAvstigning(inn(undefined));
    if (o.kategori !== 'observert') return;   // fiksturen må gi et observert stopp for at dette skal bety noe
    const fulgt = vurderAvstigning(inn({ id: o.stopp.id, name: o.stopp.name }));
    expect(fulgt.utfall).toBe('fulgt-sannsynlig'); expect(fulgt.anbefalt).toEqual({ id: o.stopp.id, name: o.stopp.name });
    const annet = vurderAvstigning(inn({ id: 'ANNET', name: 'Et annet stopp' }));
    expect(annet.utfall).toBe('annet-sannsynlig');
  });
  it('observert stopp må finnes i fiksturen (ellers beviser testene over ingenting)', () => {
    expect(vurderAvstigning(inn(undefined)).kategori).toBe('observert');
  });
  it('ukjent avstigning med anbefaling: utfall ukjent, anbefalingen står likevel', () => {
    const p = vurderAvstigning({ ...inn({ id: 'X', name: 'X' }), spor: [] });
    expect(p.utfall).toBe('ukjent'); expect(p.anbefalt).toEqual({ id: 'X', name: 'X' });
  });
  it('ingen koordinater i posten', () => {
    expect(JSON.stringify(vurderAvstigning(inn({ id: 'X', name: 'X' })))).not.toMatch(/"lat"|"lon"/);
  });
  it('sammendragAv teller fulgt, annet, ukjent og uten anbefaling', () => {
    const l = [{ tid: NÅ, utfall: 'fulgt-sannsynlig' }, { tid: NÅ, utfall: 'fulgt-sannsynlig' }, { tid: NÅ, utfall: 'annet-sannsynlig' }, { tid: NÅ, utfall: 'ukjent' }, { tid: NÅ, utfall: null }, { tid: NÅ }];
    const s = sammendragAv(l, NÅ);
    expect(s).toMatchObject({ fulgt: 2, annet: 1, ukjentMedAnbefaling: 1, utenAnbefaling: 2 });
  });
});
