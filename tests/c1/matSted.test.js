// Spisestedet gjennom motoren og turmodellen: profil og kontakt følger stedet, og turmodellen gir arket bare det vi vet.
import { describe, it, expect } from 'vitest';
import { byggPakker } from '../../src/pakker/pakke.js';
import { tilSøkemodell, validerSøkemodell } from '../../src/pakker/resultatmodell.js';
import { visPakke } from '../../src/pakker/visningsmodell.js';
import { turFra } from '../../src/pakker/turmodell.js';
import { scenario, START } from '../pakker/hjelp.js';
import { kilderMed } from './scenarier.js';

const stoppN = n => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: 3000 + 500 * i }));
const UBEGR = { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9, maksParPerRetning: 3, målGjennomførbarePerRetning: 100 };
const sted = (o = {}) => ({ name: 'Asian Corner', lat: START.lat + 0.001, lon: START.lon + 0.001, dist: 80, osmId: 'n/9', rawHours: 'Mo-Su 08:00-22:00', ...o });
async function bygg(s) { const sc = scenario({ utvalg: UBEGR }), k = kilderMed(stoppN(4), { stederVed: { A: [s], P1: [], P2: [] } }), m = tilSøkemodell(await byggPakker(sc, k), { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' }); expect(validerSøkemodell(m).feil).toEqual([]); const p = m.pakker.find(x => x.måltid); expect(p).toBeTruthy(); return { p, t: turFra(p, visPakke(p)) }; }
const ledd = t => t.tidslinje.find(e => e.type === 'mat');

describe('profil gjennom motoren', () => {
  it('kjøkken, type og egenskaper følger stedet til modellen; «no» og falske verdier utelates', async () => {
    const { p } = await bygg(sted({ type: 'restaurant', cuisine: 'asian', wheelchair: 'yes', toilets: true, outdoor: true, takeaway: true }));
    expect(p.måltid.profil).toEqual({ type: 'restaurant', kjøkken: 'asian', rullestol: true, toalett: true, uteservering: true, takeaway: true });
    const { p: q } = await bygg(sted({ wheelchair: 'no', toilets: null, outdoor: false, takeaway: null, cuisine: '  ', type: '' })); expect('profil' in q.måltid).toBe(false);
    const { p: r } = await bygg(sted({ wheelchair: 'limited' })); expect(r.måltid.profil).toEqual({ rullestol: true });
  });
});
describe('turmodellens spisestedark-data (tidslinje[mat].sted)', () => {
  it('fullt sted: navn, kjøkken på norsk, gange fra forrige sted, åpning, egenskaper som tekst, adresse og lenker', async () => {
    const { t } = await bygg(sted({ type: 'restaurant', cuisine: 'asian', wheelchair: 'yes', outdoor: true, takeaway: true, website: 'https://asiancorner.no', phone: '+47 55 12 34 56', address: 'Fjellveien 2' }));
    const s = ledd(t).sted; expect(s).toMatchObject({ navn: 'Asian Corner', type: 'asiatisk', adresse: 'Fjellveien 2', egenskaper: ['Rullestolvennlig', 'Uteservering', 'Take-away'] }); expect(s.gåMin).toBeGreaterThan(0); expect(s.oppholdMin).toBeGreaterThan(0);
    expect(s.åpning.status).toBe('åpen'); expect(s.lenker.map(l => l.type)).toEqual(['nettside', 'kart', 'telefon']);
  });
  it('bare navn: ingen type, ingen egenskaper, ingen adresse — men åpningstid og kartlenke', async () => {
    const { t } = await bygg(sted({})); const s = ledd(t).sted; expect('type' in s).toBe(false); expect(s.egenskaper).toEqual([]); expect('adresse' in s).toBe(false); expect(s.lenker.map(l => l.type)).toEqual(['kart']); expect(s.åpning.status).toBe('åpen');
  });
  it('ukjent åpningstid med tolkbar-ikke tekst: råteksten følger arket', async () => {
    const { t } = await bygg(sted({ rawHours: 'Mo-Fr sunrise-sunset; PH off' })); expect(ledd(t).sted.åpning).toMatchObject({ status: 'ukjent', rå: 'Mo-Fr sunrise-sunset; PH off' });
  });
  it('kategori brukes som type når kjøkken mangler', async () => { const { t } = await bygg(sted({ type: 'kafé' })); expect(ledd(t).sted.type).toBe('kafé'); });
  it('lunsjlinjen får kjøkken inn («Lunsj på X (asiatisk, ca. 60 min) …»); uten kjøkken er linjen uendret; bare mat-leddet har `sted`', async () => {
    const a = (await bygg(sted({ cuisine: 'asian' }))).t, b = (await bygg(sted({}))).t;
    expect(ledd(a).tekst).toMatch(/^Lunsj på Asian Corner \(asiatisk, ca\. \d+ min\)/); expect(ledd(b).tekst).toMatch(/^Lunsj på Asian Corner \(ca\. \d+ min\)/);
    expect(a.tidslinje.filter(e => e.sted).map(e => e.type)).toEqual(['mat']);
  });
});
