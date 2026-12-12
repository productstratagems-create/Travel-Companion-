// Reise steg 3 (v1.218.489): bytte-reiser i «anbefalt», og søkefeltet søker med bytte.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({})); vi.mock('../../src/ui/mapCompass.js', () => ({ addCompass: () => {} })); vi.mock('../../src/ui/log.js', () => ({ logMsg: () => {}, setDot: () => {} }));
const trinn = { geo: [], trip: [] };
vi.mock('../../src/api/entur.js', async orig => ({ ...(await orig()), geocodeDest: (q) => { trinn.geo.push(q); if (trinn.geoFn) return trinn.geoFn(q); return Promise.resolve(trinn.sted === undefined ? [{ label: 'Jernbanetorget', id: 'NSR:StopPlace:59872', lat: 59.91, lon: 10.75 }] : trinn.sted); }, fetchTripFraPos: (...a) => { trinn.trip.push(a); return Promise.resolve(trinn.tps || []); } }));
import { state } from '../../src/state.js';
import { anbefaltRad, byttSlårDirekte, byttTekster, byttKort, bygg } from '../../src/views/reise/visningsmodell.js';
import { søkRader, oppdaterSøkReiser, søkReiseFakta, _nullstillSøkReiser, _søkTilstand } from '../../src/views/reise/inngang.js';
import { fyllAlternativer } from '../../src/views/reise/alternativer.js';

const NÅ = Date.parse('2026-12-12T16:00:00+01:00'), MIN = 60000;
const direkte = (id, minTil, ankMin) => ({ id, nesteMs: NÅ + minTil * MIN, gangMin: 2, avgangFra: 'Stoppet', linje: { code: '73', modus: 'bus' }, mot: 'Mortensrud T', rekker: 'rekker', call: null, _ank: ankMin });
const byttB = (gåOm, ankMin, id = 'bytte:0') => ({ id, linjer: [{ kode: '81' }, { kode: '3' }], bytter: 1, via: 'Bogerud', gåOm, avgangMs: NÅ + (gåOm + 2) * MIN, ankMs: NÅ + ankMin * MIN, fakta: [] });
// direkte rader får ank via radAnkomst(call,…): mock ved å la `call` være null og sette ank manuelt — derfor bygges kandidatene her gjennom vanlige: se anbefaltRad (ank = radAnkomst). Vi tester med vanlige=[] og bytter alene + direkte uten ank.

describe('anbefalt med bytte-reiser (samme kriterium, terskel 3 min)', () => {
  const alleOpt = { god: true, pref: null, kriterium: 'tidligst-framme', vanlige: [], nå: NÅ };
  it('ingen direkte avgang du rekker: bytte-reisen er anbefalt', () => {
    const a = anbefaltRad([], { ...alleOpt, bytter: [byttB(5, 40)] }); expect(a.rad).toBe(null); expect(a.bytte.id).toBe('bytte:0');
  });
  it('direkte uten kjent ankomst: direkte beholdes (ukjent ≠ tregere)', () => {
    const a = anbefaltRad([direkte('d1', 8)], { ...alleOpt, bytter: [byttB(5, 40)] }); expect(a.bytte).toBe(null); expect(a.rad.id).toBe('d1');
  });
  it('bytte du ikke rekker (gåOm < 0) får aldri være anbefalt', () => { expect(anbefaltRad([], { ...alleOpt, bytter: [byttB(-2, 30)] }).bytte).toBe(null); });
  it('foretrukket modus du rekker slår bytte; andre kriterier flytter ikke bytte foran direkte', () => {
    expect(anbefaltRad([direkte('d1', 8)], { ...alleOpt, pref: 'bus', bytter: [byttB(5, 20)] }).bytte).toBe(null);
    expect(anbefaltRad([direkte('d1', 8)], { ...alleOpt, kriterium: 'første-du-rekker', bytter: [byttB(5, 20)] }).bytte).toBe(null);
    expect(anbefaltRad([direkte('d1', 8)], { ...alleOpt, kriterium: 'mest-margin', bytter: [byttB(5, 20)] }).bytte).toBe(null);
  });
});

describe('terskelen: bytte må slå beste direkte med minst 3 min', () => {
  it('byttSlårDirekte: 3 min før = ja, 2 min før = nei, senere = nei', () => {
    const d = NÅ + 40 * MIN; expect(byttSlårDirekte(d, d - 3 * MIN)).toBe(true); expect(byttSlårDirekte(d, d - 2 * MIN)).toBe(false); expect(byttSlårDirekte(d, d + MIN)).toBe(false);
  });
});

describe('toppkort og rader', () => {
  it('byttKort: kjede, «1 bytte · sted», gå om, framme; «Velg denne» peker på reisen', () => {
    const k = byttKort({ ...byttB(5, 40), fakta: ['6 min raskere'] }, NÅ);
    expect(k.tittel).toBe('81 › 3 · 1 bytte · Bogerud'); expect(k.under).toMatch(/Gå om 5 min · framme \d\d:\d\d · 6 min raskere\./); expect(k.knapper[0]).toMatchObject({ id: 'velg', rad: 'bytte:0' }); expect(k.grunn).toMatch(/Tidligst framme, selv med 1 bytte/);
  });
  it('byttTekster merker anbefalt, og lista viser ★ og setter den først', () => {
    const t = byttTekster([byttB(9, 50, 'bytte:1'), byttB(5, 40, 'bytte:0')], NÅ, 'bytte:0'); expect(t.find(x => x.id === 'bytte:0').anbefalt).toBe(true);
    const rot = document.createElement('div'); fyllAlternativer(document, rot, { tittel: 'A', rader: [], ikkeRekker: [], tom: '', bytter: t, byttStatus: null }, 'liten', {});
    const knapper = [...rot.querySelectorAll('[data-bytte]')].map(b => b.dataset.bytte); expect(knapper[0]).toBe('bytte:0'); expect(rot.querySelector('.rs-anbefalt--stjerne')).toBeTruthy();
  });
  it('bygg(): ingen direkte avgang + bytte-reise gir bytte-kort i toppen (neste)', () => {
    const inn = { nå: NÅ, posisjon: { usable: true, grå: false, kind: 'gps' }, optimaliser: 'tidligst-framme', vanlige: [], buf: 0, discover: { status: 'ok', stopp: [], rader: [], bytter: [byttB(5, 40)], hentet: NÅ, påNett: true, foretrukket: null } };
    const m = bygg(inn, { situasjon: 'DISCOVER' }); expect(m.neste.tittel).toContain('81 › 3'); expect(m.neste.knapper[0].rad).toBe('bytte:0');
  });
});

describe('søkefeltet søker med bytte', () => {
  beforeEach(() => { _nullstillSøkReiser(); trinn.geo = []; trinn.trip = []; trinn.tps = []; delete trinn.sted; });
  const leg = (mode, kode, s, e) => ({ mode, expectedStartTime: new Date(NÅ + s * MIN).toISOString(), expectedEndTime: new Date(NÅ + e * MIN).toISOString(), fromPlace: { name: 'A' }, toPlace: { name: 'B' }, serviceJourney: { line: { publicCode: kode } } });
  it('søkRader: alle alternativer (også direkte), tidligst framme først, høyst 4, «til <sted>»', () => {
    const tps = [5, 4, 3, 2, 1].map(i => ({ legs: [leg('bus', String(70 + i), i * 3, 30 + i)] }));
    const r = søkRader(tps, NÅ, { name: 'Jernbanetorget' }); expect(r.length).toBe(4); expect(r[0].linjer[0].kode).toBe('71'); expect(r[0].fakta).toContain('til Jernbanetorget'); expect(r[0].id).toBe('søk:0');
  });
  it('for kort søk (< 3 tegn) slår ikke opp', async () => { await oppdaterSøkReiser('Ja', NÅ); expect(trinn.geo).toEqual([]); });
  it('uten posisjon: ingen oppslag (vi vet ikke hvor du reiser fra)', async () => { await oppdaterSøkReiser('Jernbanetorget', NÅ); expect(trinn.trip).toEqual([]); });
  it('med posisjon: oppslag → reisesøk til stedet (stopp-id), rader «til Jernbanetorget»; siste spørring vinner', async () => {
    state.homeLL = { lat: 59.9, lon: 10.8 }; state.posAt = Date.now() - 2000; state.posAcc = 12; state.gpsError = null;
    trinn.tps = [{ legs: [leg('bus', '73', 3, 30)] }];
    await oppdaterSøkReiser('Jernbanetorget', NÅ);
    expect(trinn.geo).toEqual(['Jernbanetorget']); expect(trinn.trip[0][1]).toBe('NSR:StopPlace:59872'); expect(søkReiseFakta('Jernbanetorget', NÅ).rader[0].fakta).toContain('til Jernbanetorget');
    _nullstillSøkReiser(); trinn.geo = [];
    let slipp; trinn.geoFn = q => (q === 'Majorstuen' ? new Promise(r => { slipp = () => r([{ label: 'Majorstuen', id: null, lat: 59.93, lon: 10.71 }]); }) : Promise.resolve([{ label: 'Nationaltheatret', id: 'N', lat: 59.9, lon: 10.73 }]));
    const gammel = oppdaterSøkReiser('Majorstuen', NÅ); await oppdaterSøkReiser('Nationaltheatret', NÅ); slipp(); await gammel;
    expect(_søkTilstand().q).toBe('Nationaltheatret'); expect(_søkTilstand().mål.name).toBe('Nationaltheatret');   // det trege svaret for «Majorstuen» overskrev ikke
    delete trinn.geoFn;
  });
  it('søkReiseFakta er tomt for en annen tekst enn den som er slått opp (gamle svar vises ikke)', () => { const S = _søkTilstand(); S.q = 'Jernbanetorget'; S.tps = []; expect(søkReiseFakta('Majorstuen', NÅ).rader).toEqual([]); expect(søkReiseFakta('Jernbanetorget', NÅ).status).toBe(null); });
  it('DOM: «Reiser til <sted>» med rader, og statusmeldinger; teksten om Auto-reise er borte', () => {
    const rot = document.createElement('div'), r = søkRader([{ legs: [leg('bus', '73', 3, 30), leg('metro', '3', 33, 50)] }], NÅ, { name: 'Jernbanetorget' });
    fyllAlternativer(document, rot, { tittel: 'A', rader: [], ikkeRekker: [], tom: '', søkReiser: byttTekster(r, NÅ), søkSted: 'Jernbanetorget', søkStatus: null }, 'liten', { onBytte: vi.fn() }, { søkbar: true, søk: 'Jernbane', søkTreff: 0 });
    expect(rot.textContent).toContain('Reiser til Jernbanetorget'); expect(rot.querySelector('[data-bytte="søk:0"]')).toBeTruthy(); expect(rot.textContent).not.toMatch(/åpne Auto-reise/);
    const r2 = document.createElement('div'); fyllAlternativer(document, r2, { tittel: 'A', rader: [], ikkeRekker: [], tom: '', søkReiser: [], søkSted: null, søkStatus: 'ingen-sted' }, 'liten', {}, { søkbar: true, søk: 'xyzxyz', søkTreff: 0 }); expect(r2.textContent).toContain('Fant ikke stedet');
  });
  it('koblingen: onSøk slår opp og tegner på nytt bare om teksten fortsatt er gjeldende', () => {
    const i = readFileSync('src/views/reise/index.js', 'utf8'); expect(i).toMatch(/oppdaterSøkReiser\(q, nå\(\)\)\.then\(\(\) => \{ if \(L\.søk === q\) tegn\(true\); \}/); expect(i).toMatch(/\^\(bytte\|søk\):/);
  });
});
