// Reise: reiser med bytte som rader (v1.218.488, steg 2). Samme regler som Reisekort (kombiRader, slakk 10 min, høyst 3).
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({})); vi.mock('../../src/ui/mapCompass.js', () => ({ addCompass: () => {} })); vi.mock('../../src/ui/log.js', () => ({ logMsg: () => {}, setDot: () => {} }));
import { byttRader, byttemål } from '../../src/views/reise/inngang.js';
import { byttTekster } from '../../src/views/reise/visningsmodell.js';
import { fyllAlternativer } from '../../src/views/reise/alternativer.js';

const NÅ = Date.parse('2026-12-12T16:00:00+01:00');
const leg = (mode, kode, fra, til, s, e) => ({ mode, expectedStartTime: new Date(NÅ + s * 60000).toISOString(), expectedEndTime: new Date(NÅ + e * 60000).toISOString(), fromPlace: { name: fra, latitude: 59.9, longitude: 10.8 }, toPlace: { name: til }, serviceJourney: { line: { publicCode: kode, presentation: { colour: 'E60000', textColour: 'FFFFFF' } } } });
const tp = (...legs) => ({ legs });
// 73 til Bogerud, så T3 hjem: framme 16:40 (bytte 1). Direkte beste framme 16:42.
const medBytte = tp(leg('foot', null, 'Her', 'Haukeno', 3, 7), leg('bus', '73', 'Haukeno', 'Bogerud', 5, 20), leg('metro', '3', 'Bogerud', 'Mortensrud', 24, 40));

describe('byttRader', () => {
  it('en bytte-reise som slår beste direkte blir en rad med linjer, bytte, gå om og framme', () => {
    const r = byttRader([medBytte], NÅ, { besteAnk: NÅ + 42 * 60000, retning: 'hjem' });
    expect(r.length).toBe(1); expect(r[0].linjer.map(l => l.kode)).toEqual(['73', '3']); expect(r[0].bytter).toBe(1); expect(r[0].fakta.join()).toMatch(/2 min raskere|omtrent like/);
    expect(r[0].id).toBe('bytte:0'); expect(r[0].ankMs).toBe(NÅ + 40 * 60000);
  });
  it('senere enn beste direkte (innen slakken): «N min senere»; for sent: ingen rad', () => {
    expect(byttRader([medBytte], NÅ, { besteAnk: NÅ + 30 * 60000 })[0].fakta).toContain('10 min senere');
    expect(byttRader([medBytte], NÅ, { besteAnk: NÅ + 20 * 60000 })).toEqual([]);
  });
  it('«alle»: raden sier «til <vanemål>»', () => { expect(byttRader([medBytte], NÅ, { besteAnk: null, mål: { name: 'Majorstuen' }, retning: 'alle' })[0].fakta).toContain('til Majorstuen'); });
  it('direkte reiser og reiser som alt er gått, kommer ikke med', () => {
    expect(byttRader([tp(leg('bus', '73', 'A', 'B', 5, 20))], NÅ, {})).toEqual([]);
    expect(byttRader([tp(leg('bus', '73', 'A', 'B', -30, -20), leg('metro', '3', 'B', 'C', -18, -5))], NÅ, {})).toEqual([]);
  });
});
describe('byttemål', () => {
  it('ukjente valg (områder) søker ikke; mot = sentrum (navn «sentrum»)', () => { expect(byttemål('omr:x', { lat: 59.9, lon: 10.8 })).toBe(null); expect(byttemål('mot', { lat: 59.9, lon: 10.8 })?.name).toBe('sentrum'); });
});
describe('visning', () => {
  const rader = byttRader([medBytte], NÅ, { besteAnk: NÅ + 42 * 60000, retning: 'hjem' });
  it('tekster: «1 bytte», gå om, framme', () => { const t = byttTekster(rader, NÅ)[0]; expect(t.tekst).toBe('1 bytte · Bogerud'); expect(t.gåOm).toMatch(/^gå om \d+ min$/); expect(t.framme).toMatch(/^\d\d[:.]\d\d$/); });
  it('DOM: egen seksjon «Reiser med bytte», trykk kaller onBytte med id; «henter» og «feil» sies', () => {
    const rot = document.createElement('div'); const onBytte = vi.fn();
    const alt = { tittel: 'Avganger', rader: [], ikkeRekker: [], tom: 'ingen', bytter: byttTekster(rader, NÅ), byttStatus: null };
    fyllAlternativer(document, rot, alt, 'liten', { onBytte, onVelg: vi.fn() });
    expect(rot.textContent).toContain('Reiser med bytte'); const b = rot.querySelector('[data-bytte]'); expect(b.textContent).toMatch(/1 bytte/); b.click(); expect(onBytte).toHaveBeenCalledWith('bytte:0');
    const r2 = document.createElement('div'); fyllAlternativer(document, r2, { ...alt, bytter: [], byttStatus: 'henter' }, 'liten', {}); expect(r2.textContent).toContain('Ser etter reiser med bytte');
    const r3 = document.createElement('div'); fyllAlternativer(document, r3, { ...alt, bytter: [], byttStatus: 'feil' }, 'liten', {}); expect(r3.textContent).toContain('Fant ikke reiser med bytte');
  });
  it('koblingen: Reise henter bytter etter avgangene og trykk åpner hele reisen (kombiKall)', () => {
    const i = readFileSync('src/views/reise/index.js', 'utf8'); expect(i).toMatch(/oppdaterDiscover\(t\)\.then\(\(\) => oppdaterBytter\(t\)\)/); expect(i).toMatch(/kombiKall\(\{ tp: r\.tp \}\)/); expect(i).toMatch(/_byttetilstand\(\)\.rader/);
  });
});
