// Åpningstid-lenker gjennom motoren og turmodellen: kontakt følger lunsjstedet, og lenker finnes bare når åpningstiden er ukjent.
import { describe, it, expect } from 'vitest';
import { byggPakker } from '../../src/pakker/pakke.js';
import { tilSøkemodell, validerSøkemodell } from '../../src/pakker/resultatmodell.js';
import { visPakke } from '../../src/pakker/visningsmodell.js';
import { turFra } from '../../src/pakker/turmodell.js';
import { scenario, START, museum, turrute } from '../pakker/hjelp.js';
import { kilderMed } from './scenarier.js';

const stoppN = n => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: 3000 + 500 * i }));
const UBEGR = { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9, maksParPerRetning: 3, målGjennomførbarePerRetning: 100 };
const sted = (o = {}) => ({ name: 'Pizzabakeren Ulsrud', lat: START.lat + 0.001, lon: START.lon + 0.001, dist: 80, osmId: 'n/77', ...o });
async function bygg(lunsjsted, o = {}) {
  const k = kilderMed(stoppN(4), { stederVed: { A: [lunsjsted], P1: [], P2: [] }, ...o }), sc = scenario({ utvalg: UBEGR }), m = tilSøkemodell(await byggPakker(sc, k), { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' });
  expect(validerSøkemodell(m).feil).toEqual([]); const p = m.pakker.find(x => x.måltid); expect(p).toBeTruthy(); return { p, v: visPakke(p), t: turFra(p, visPakke(p)) };
}
const mat = t => t.sjekkliste.find(r => r.nøkkel === 'mat'), matLedd = t => t.tidslinje.find(e => e.type === 'mat');

describe('lunsjsted med ukjent åpningstid (MANGLER)', () => {
  it('kontakt følger stedet til modellen; sjekkliste og tidslinje får nettside, kart og telefon; ingen råtekst', async () => {
    const { p, t } = await bygg(sted({ rawHours: null, website: 'https://pizzabakeren.no/ulsrud', phone: '+47 22 12 34 56', address: 'Ulsrudveien 1' }));
    expect(p.måltid.kontakt).toEqual({ nettside: 'https://pizzabakeren.no/ulsrud', telefon: '+47 22 12 34 56', adresse: 'Ulsrudveien 1' });
    for (const l of [mat(t).lenker, matLedd(t).lenker]) { expect(l.map(x => x.type)).toEqual(['nettside', 'kart', 'telefon']); expect(new URL(l[1].href).searchParams.get('query')).toMatch(/^Pizzabakeren Ulsrud 5\d\.\d+,1\d\.\d+$/); }
    expect(mat(t).rå ?? null).toBeNull(); expect(mat(t).status).toBe('ikke-bekreftet');
  });
  it('uten nettside/telefon: bare kart; feltet kontakt er fraværende (aldri null/tomt)', async () => {
    const { p, t } = await bygg(sted({ rawHours: null })); expect('kontakt' in p.måltid).toBe(false); expect(mat(t).lenker.map(x => x.type)).toEqual(['kart']);
  });
  it('tomme/blanke felt fra kilden regnes ikke som kontakt', async () => {
    const { p } = await bygg(sted({ rawHours: null, website: '  ', phone: '', address: null })); expect('kontakt' in p.måltid).toBe(false);
  });
});
describe('lunsjsted med åpningstid vi ikke kan tolke (FORMAT): råteksten vises ordrett', () => {
  it('rå står på sjekkliste og tidslinje sammen med lenkene', async () => {
    const { t } = await bygg(sted({ rawHours: 'Mo-Fr sunrise-sunset; PH off' })); expect(mat(t).rå).toBe('Mo-Fr sunrise-sunset; PH off'); expect(matLedd(t).rå).toBe('Mo-Fr sunrise-sunset; PH off'); expect(mat(t).lenker.length).toBeGreaterThan(0);
  });
});
describe('åpningstid kjent: ingen lenker', () => {
  it('åpent hele måltidet gir ingen lenker og ingen råtekst', async () => {
    const { t } = await bygg(sted({ rawHours: 'Mo-Su 08:00-22:00', website: 'https://x.no' })); expect(mat(t).status).toBe('kontrollert'); expect(mat(t).lenker).toBeUndefined(); expect(matLedd(t).lenker).toBeUndefined(); expect(mat(t).rå).toBeUndefined();
  });
});
describe('opplevelse med ukjent åpningstid', () => {
  it('innendørs opplevelse uten åpningstid får kartlenke; utendørs (åpningstid ikke relevant) får ingen — i ALLE pakker', async () => {
    const sc = scenario({ utvalg: UBEGR }), k = kilderMed(stoppN(4), { stederVed: { A: [sted({ rawHours: 'Mo-Su 08:00-22:00' })], P1: [], P2: [] }, opplevelser: st => ({ status: 'ok', liste: [/[02]$/.test(st.id) ? museum('Byhistorisk museum ' + st.id.slice(-2), st) : turrute('Sti ' + st.id.slice(-2), st)] }) });
    const m = tilSøkemodell(await byggPakker(sc, k), { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' }), alle = m.pakker.flatMap(p => turFra(p, visPakke(p)).tidslinje.filter(e => e.opplevelse).map(e => e.opplevelse));
    const ukjent = alle.filter(x => x.åpning && x.åpning.status === 'ukjent'), andre = alle.filter(x => !(x.åpning && x.åpning.status === 'ukjent'));
    expect(ukjent.length).toBeGreaterThan(0); expect(andre.length).toBeGreaterThan(0);
    for (const x of ukjent) { expect(x.lenker.map(l => l.type)).toEqual(['kart']); expect(new URL(x.lenker[0].href).searchParams.get('query')).toContain(x.navn); }
    for (const x of andre) expect(x.lenker).toBeUndefined();
  });
});
