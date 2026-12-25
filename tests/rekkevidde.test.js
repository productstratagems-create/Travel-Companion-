/* HVOR LANGT (v1.218.308): lokalt · regionalt · nasjonalt utenpå kategoriene. */
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { rekkeviddeFor, regionAv, tellRekkevidde } from '../src/rekkevidde.js';
import { ettBytteHtml, _nullstillEttBytte, settRekkevidde, ettBytteRekkevidde } from '../src/views/ettBytteVisning.js';
import { harRekkevidde, rekkeviddeRadHtml, endestopp } from '../src/views/auto.js';
import { metresBetween } from '../src/haversine.js';
import { SCENARIOER, lastOpptak, avspiller } from './fixtures/entur/avspilling.js';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sted = (lat, lon, kommune, fylke) => ({ lat, lon, kommune, fylke });
const MORTENSRUD = sted(59.8494, 10.8296, 'Oslo', 'Oslo');

describe('rekkeviddeFor — kommune og fylke', () => {
  it('Oslo: Lillestrøm og Eidsvoll regionalt, Drammen og Moss regionalt (under 120 km), Lillehammer nasjonalt', () => {
    expect(rekkeviddeFor(MORTENSRUD, sted(59.7195, 10.8355, 'Nordre Follo', 'Akershus')).r).toBe('lokalt'); // Ski, 14 km: nabokommune
    expect(rekkeviddeFor(MORTENSRUD, sted(60.33, 11.26, 'Eidsvoll', 'Akershus')).r).toBe('regionalt');
    expect(rekkeviddeFor(MORTENSRUD, sted(59.744, 10.204, 'Drammen', 'Buskerud')).r).toBe('regionalt');
    expect(rekkeviddeFor(MORTENSRUD, sted(59.434, 10.658, 'Moss', 'Østfold')).r).toBe('regionalt');
    expect(rekkeviddeFor(MORTENSRUD, sted(59.9550, 11.0490, 'Lillestrøm', 'Akershus')).r).toBe('regionalt');
    expect(rekkeviddeFor(MORTENSRUD, sted(61.1150, 10.4660, 'Lillehammer', 'Innlandet')).r).toBe('nasjonalt');
    expect(regionAv('Vestland')).toBe('vestland');
  });
  it('samme kommune er lokalt; nabokommune under 15 km i samme region er lokalt', () => {
    expect(rekkeviddeFor(MORTENSRUD, sted(59.95, 10.75, 'Oslo', 'Oslo')).r).toBe('lokalt');
    expect(rekkeviddeFor(MORTENSRUD, sted(59.835, 10.90, 'Nordre Follo', 'Akershus')).r).toBe('lokalt'); // ca. 4 km
  });
  it('utenfor Oslo: fylket er regionen (Bergen → Voss regionalt, Bergen → Oslo nasjonalt)', () => {
    const bergen = sted(60.39, 5.32, 'Bergen', 'Vestland');
    expect(rekkeviddeFor(bergen, sted(60.63, 6.42, 'Voss', 'Vestland')).r).toBe('regionalt');
    expect(rekkeviddeFor(bergen, sted(59.91, 10.75, 'Oslo', 'Oslo')).r).toBe('nasjonalt');
    // Samme fylke langt unna er regionalt: Tromsø → Harstad (Troms, ca. 170 km).
    expect(rekkeviddeFor(sted(69.65, 18.96, 'Tromsø', 'Troms'), sted(68.80, 16.54, 'Harstad', 'Troms')).r).toBe('regionalt');
    const tretten = sted(61.32, 10.30, 'Øyer', 'Innlandet');
    expect(['lokalt', 'regionalt']).toContain(rekkeviddeFor(tretten, sted(61.115, 10.466, 'Lillehammer', 'Innlandet')).r);
  });
  it('uten kommune: anslått etter luftlinje, og det sies; uten posisjon: ukjent', () => {
    expect(rekkeviddeFor(MORTENSRUD, sted(61.115, 10.466, null, null))).toEqual({ r: 'nasjonalt', anslått: true });
    expect(rekkeviddeFor(MORTENSRUD, { lat: NaN, lon: NaN }).r).toBe('ukjent');
    expect(tellRekkevidde([{ r: 'lokalt', anslått: false }, { r: 'nasjonalt', anslått: true }, { r: 'ukjent', anslått: false }]))
      .toEqual({ lokalt: 1, regionalt: 0, nasjonalt: 1, ukjent: 1, anslått: 1 });
  });
});

describe('raden «hvor langt» på Auto-tavla', () => {
  it('bare for kategoriene som oppdager muligheter, ikke for reiseoppgavene', () => {
    expect(harRekkevidde('alle')).toBe(true);
    expect(harRekkevidde('bytte')).toBe(false);   // «ett bytte unna» rangerer fra nær til langt i stedet (v1.218.320)
    expect(harRekkevidde('omr:NØ')).toBe(true);
    expect(harRekkevidde('mot')).toBe(false);
    expect(harRekkevidde('hjem')).toBe(false);
  });
  it('knapp per rekkevidde med tallet; tom er dempet; anslått sies', () => {
    const h = rekkeviddeRadHtml('regionalt', { lokalt: 18, regionalt: 9, nasjonalt: 0, ukjent: 0, anslått: 3 });
    expect(h).toContain('data-rekkevidde="regionalt" aria-pressed="true"');
    expect(h).toMatch(/nært<small class="omr-linjer">18/);
    expect(h).toMatch(/at-tom" data-rekkevidde="nasjonalt"/);
    expect(h).toContain('3 anslått etter avstand');
    expect(rekkeviddeRadHtml(null, null)).toBe('');
  });
  it('endestoppet er siste kall på turen', () => {
    const call = { serviceJourney: { estimatedCalls: [{ quay: { stopPlace: { id: 'A', latitude: 1, longitude: 2 } } }, { quay: { stopPlace: { id: 'B', latitude: 3, longitude: 4 } } }] } };
    expect(endestopp(call)).toEqual({ id: 'B', lat: 3, lon: 4 });
    expect(endestopp({})).toBeNull();
  });
});

describe('ett bytte med rekkevidde (opptakene)', () => {
  beforeEach(() => _nullstillEttBytte());
  for (const n of SCENARIOER.filter(n => /_dag$/.test(n))) {
    it(n + ': tellingen summerer til alle stedene; et valg viser bare steder i den rekkevidden', async () => {
      const O = lastOpptak(n), pos = O.scenario.posisjon, nå = Date.parse(O.scenario.tid), hent = avspiller(O).hent;
      ettBytteHtml(pos, { esc, hent, nå, hentKommuner: null, rerender: () => {} });
      await new Promise(r => setTimeout(r, 80));
      const t = ettBytteRekkevidde();
      if (!t) return; // opptaket har ingen bytter
      const alle = t.lokalt + t.regionalt + t.nasjonalt + t.ukjent;
      expect(alle).toBeGreaterThan(0);
      expect(t.anslått).toBe(alle - t.ukjent); // uten kommunedata: alt er anslått, og det sies
      settRekkevidde('nasjonalt');
      const html = ettBytteHtml(pos, { esc, hent, nå, hentKommuner: null, rerender: () => {} });
      if (!t.nasjonalt) expect(html).toMatch(/ingen steder i denne rekkevidden/);
      else expect(html).toMatch(/eb-rad/);
    });
  }
  it('Mortensrud med kommuner: alt er avgjort av kommune og fylke (ingen anslått); bare steder over 120 km er nasjonale', async () => {
    const O = lastOpptak('mortensrud_dag'), pos = O.scenario.posisjon, nå = Date.parse(O.scenario.tid), hent = avspiller(O).hent;
    // Alt i «Akershus» (fylket er feil for utlandet med vilje): da kan bare avstanden gjøre et sted nasjonalt.
    const hentKommuner = async ider => ({ kommuneAv: new Map(ider.map(id => [id, 'Et sted'])), fylkeAv: new Map(ider.map(id => [id, 'Akershus'])), hjemme: 'Oslo', hjemFylke: 'Oslo' });
    ettBytteHtml(pos, { esc, hent, nå, hentKommuner, rerender: () => {} });
    await new Promise(r => setTimeout(r, 250));
    const t = ettBytteRekkevidde();
    expect(t.anslått).toBe(0);
    expect(t.lokalt).toBeGreaterThan(0); expect(t.regionalt).toBeGreaterThan(0);
    settRekkevidde('nasjonalt');
    const html = ettBytteHtml(pos, { esc, hent, nå, hentKommuner, rerender: () => {} });
    const km = [...html.matchAll(/ · (\d+) km/g)].map(m => Number(m[1]));
    expect(km.length).toBeGreaterThan(0);
    expect(Math.min(...km)).toBeGreaterThanOrEqual(120); // «helt til … · N km» på hvert kort
  });
});

describe('auto.js: raden står under kategoriene, og filteret går på endestoppet', () => {
  const src = readFileSync('src/views/auto.js', 'utf8');
  it('kilden', () => {
    expect(src).toContain("(harRekkevidde(_atRetning) ? rekkeviddeRadHtml(_rekkevidde, rekkeTall) : '')");
    expect(src).toMatch(/const med = x => passerRekkevidde\(x\.rekkevidde, _rekkevidde\); del\.ikke = del\.ikke\.filter\(med\); del\.rekker = del\.rekker\.filter\(med\);/);
  });
});

describe('kommuner med samme navn i ulike fylker (v1.218.443)', () => {
  // Våler finnes i Østfold (3019) og Innlandet (3420): samme navn, ikke samme kommune.
  const VALER_ØSTFOLD = { lat: 59.5, lon: 10.8, kommune: 'Våler', fylke: 'Østfold', kommuneNr: '3019', fylkeNr: '31' };
  const VALER_INNLANDET = { lat: 60.68, lon: 11.84, kommune: 'Våler', fylke: 'Innlandet', kommuneNr: '3420', fylkeNr: '34' };
  it('REPRODUKSJON: samme navn i to fylker er ikke «lokalt»', () => {
    expect(rekkeviddeFor(VALER_ØSTFOLD, VALER_INNLANDET).r).not.toBe('lokalt');
    expect(rekkeviddeFor(VALER_ØSTFOLD, VALER_INNLANDET).r).toBe('nasjonalt');   // 143 km og et annet fylke
  });
  it('nummer avgjør når de finnes: samme kommunenummer er lokalt, ulikt er ikke', () => {
    const a = { lat: 59.9, lon: 10.7, kommune: 'Oslo', fylke: 'Oslo', kommuneNr: '0301', fylkeNr: '03' };
    expect(rekkeviddeFor(a, { ...a, lat: 59.95 }).r).toBe('lokalt');
    expect(rekkeviddeFor({ ...a, kommuneNr: '0301' }, { lat: 60.3, lon: 10.7, kommune: 'Oslo', fylke: 'Oslo', kommuneNr: '9999', fylkeNr: '03' }).r).toBe('regionalt');
  });
  it('uten nummer: samme navn og samme fylke er lokalt som før', () => {
    expect(rekkeviddeFor({ lat: 59.9, lon: 10.7, kommune: 'Oslo', fylke: 'Oslo' }, { lat: 59.95, lon: 10.8, kommune: 'Oslo', fylke: 'Oslo' }).r).toBe('lokalt');
  });
});

import { nummerAv, hentStedsinfo, hentHerInfo } from '../src/api/kommuner.js';
import { vi } from 'vitest';
describe('kommunenummer fra geokoderen (v1.218.443)', () => {
  it('nummerAv leser sifrene bakerst i gid, ellers null', () => {
    expect(nummerAv('whosonfirst:locality:KVE:TopographicPlace:0301')).toBe('0301');
    expect(nummerAv('whosonfirst:county:KVE:TopographicPlace:50')).toBe('50');
    expect(nummerAv(null)).toBeNull(); expect(nummerAv('uten-tall')).toBeNull();
  });
  it('hentStedsinfo og hentHerInfo gir nummer fra opptakets egne felter', async () => {
    const f = lastOpptak('tretten_dag').opptak.geokoder.svar.features[0];
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ features: [f] }) })));
    const s = await hentStedsinfo([f.properties.id]);
    expect(s.kommuneNrAv.get(f.properties.id)).toBe('3440'); expect(s.fylkeNrAv.get(f.properties.id)).toBe('34'); expect(s.kommuneAv.get(f.properties.id)).toBe('Øyer');
    const h = await hentHerInfo({ lat: 61.3, lon: 10.3 });
    expect(h).toMatchObject({ kommune: 'Øyer', fylke: 'Innlandet', kommuneNr: '3440', fylkeNr: '34' });
    vi.unstubAllGlobals();
  });
});

import { stedMerke } from '../src/rekkevidde.js';
describe('stedMerke: kommune/fylke som merke på raden (v1.218.445)', () => {
  const dom = r => ({ r, anslått: false });
  it('lokalt og ukjent gir ingenting (støy i nærområdet)', () => {
    expect(stedMerke(dom('lokalt'), { kommune: 'Oslo' }, 'Holmlia')).toBe(''); expect(stedMerke(dom('ukjent'), {}, 'X')).toBe(''); expect(stedMerke(null, {}, 'X')).toBe('');
  });
  it('anslått (kommunen er ikke kjent) gir ingenting — vi påstår ikke et navn vi ikke har', () => {
    expect(stedMerke({ r: 'regionalt', anslått: true }, { kommune: 'Drammen' }, 'Skien')).toBe('');
  });
  it('regionalt: kommunen + ordet; navnet utelates når fronten alt sier det', () => {
    expect(stedMerke(dom('regionalt'), { kommune: 'Drammen', fylke: 'Buskerud' }, 'Kongsberg')).toBe('Drammen · regionalt');
    expect(stedMerke(dom('regionalt'), { kommune: 'Drammen', fylke: 'Buskerud' }, 'Drammen stasjon')).toBe('regionalt');
  });
  it('nasjonalt: kommune og fylke; bare fylket når fronten sier kommunen', () => {
    expect(stedMerke(dom('nasjonalt'), { kommune: 'Bergen', fylke: 'Vestland' }, 'Voss')).toBe('Bergen, Vestland · nasjonalt');
    expect(stedMerke(dom('nasjonalt'), { kommune: 'Bergen', fylke: 'Vestland' }, 'Bergen')).toBe('Vestland · nasjonalt');
  });
  it('mangler kommune: bare ordet', () => { expect(stedMerke(dom('regionalt'), {}, 'X')).toBe('regionalt'); });
});

import { tavleRadHtml } from '../src/ui/tavleRad.js';
describe('merket på raden tegnes (v1.218.445)', () => {
  const rad = extra => ({ d: { frontText: 'Kongsberg', lines: [{ id: 'RUT:Line:1', code: '1' }] }, ms: Date.now() + 600000, rekker: true, call: {}, ...extra });
  it('«Drammen · regionalt» står under fronten, og ingenting uten merke', () => {
    expect(tavleRadHtml(rad({ stedMerke: 'Drammen · regionalt' }), Date.now(), 0)).toMatch(/<span class="at-front">Kongsberg<\/span><span class="at-sted">Drammen · regionalt<\/span>/);
    expect(tavleRadHtml(rad({}), Date.now(), 0)).not.toContain('at-sted');
  });
  it('Auto-tavla setter merket fra den delte radRekkevidde (én definisjon med Reise)', () => { expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/Object\.assign\(x, radRekkevidde\(x\.call, here, x\.d && x\.d\.frontText\)\)/); expect(readFileSync('src/views/reise/inngang.js', 'utf8')).toMatch(/radRekkevidde\(/); });
});

import { områdeValg, iOmrådeValg } from '../src/rekkevidde.js';
describe('områdevalg under «hvor langt» (v1.218.447)', () => {
  const rad = (r, sted, anslått = false) => ({ rekkevidde: { r, anslått }, sted });
  const R = [
    rad('regionalt', { kommune: 'Drammen', kommuneNr: '3005', fylke: 'Buskerud', fylkeNr: '33' }), rad('regionalt', { kommune: 'Drammen', kommuneNr: '3005', fylke: 'Buskerud', fylkeNr: '33' }),
    rad('regionalt', { kommune: 'Moss', kommuneNr: '3002', fylke: 'Østfold', fylkeNr: '31' }), rad('regionalt', { kommune: 'Lillestrøm', kommuneNr: '3205', fylke: 'Akershus', fylkeNr: '32' }),
    rad('nasjonalt', { kommune: 'Bergen', kommuneNr: '4601', fylke: 'Vestland', fylkeNr: '46' }), rad('nasjonalt', { kommune: 'Stavanger', kommuneNr: '1103', fylke: 'Rogaland', fylkeNr: '11' }),
    rad('nasjonalt', { kommune: 'Trondheim', kommuneNr: '5001', fylke: 'Trøndelag', fylkeNr: '50' }), rad('lokalt', { kommune: 'Oslo', kommuneNr: '0301', fylke: 'Oslo', fylkeNr: '03' }),
  ];
  it('regionalt: kommuner med antall, flest først', () => {
    expect(områdeValg(R, 'regionalt')).toEqual([{ id: 'k:3005', navn: 'Drammen', antall: 2 }, { id: 'k:3205', navn: 'Lillestrøm', antall: 1 }, { id: 'k:3002', navn: 'Moss', antall: 1 }]);
  });
  it('nasjonalt: landsdeler, ikke fylker; Bergen og Stavanger er samme landsdel', () => {
    expect(områdeValg(R, 'nasjonalt')).toEqual([{ id: 'l:Vestlandet', navn: 'Vestlandet', antall: 2 }, { id: 'l:Trøndelag', navn: 'Trøndelag', antall: 1 }]);
  });
  it('lokalt og ukjent skala gir ingen valg; anslåtte rader (uten kjent kommune) telles ikke', () => {
    expect(områdeValg(R, 'lokalt')).toEqual([]); expect(områdeValg(R, 'ukjent')).toEqual([]); expect(områdeValg(null, 'regionalt')).toEqual([]);
    expect(områdeValg([rad('regionalt', { kommune: 'Drammen', kommuneNr: '3005' }, true)], 'regionalt')).toEqual([]);
  });
  it('Våler i to fylker er to valg (nummer, ikke navn)', () => {
    const v = [rad('regionalt', { kommune: 'Våler', kommuneNr: '3019', fylke: 'Østfold', fylkeNr: '31' }), rad('regionalt', { kommune: 'Våler', kommuneNr: '3420', fylke: 'Innlandet', fylkeNr: '34' })];
    expect(områdeValg(v, 'regionalt').map(x => x.id).sort()).toEqual(['k:3019', 'k:3420']);
  });
  it('iOmrådeValg: radene i valget, ingen filtrering uten valg', () => {
    expect(R.filter(r => iOmrådeValg(r, 'regionalt', 'k:3005'))).toHaveLength(2);
    expect(R.filter(r => iOmrådeValg(r, 'nasjonalt', 'l:Vestlandet'))).toHaveLength(2);
    expect(R.filter(r => iOmrådeValg(r, 'regionalt', null))).toHaveLength(R.length);
  });
});

import { områdeRadHtml } from '../src/views/auto.js';
describe('andre trinn tegnes og kobles (v1.218.447)', () => {
  const liste = [{ id: 'k:3005', navn: 'Drammen', antall: 2 }, { id: 'k:3002', navn: 'Moss', antall: 1 }];
  it('knapper med navn og antall, valgt markert; tittel følger skalaen', () => {
    const h = områdeRadHtml({ skala: 'regionalt', valgt: 'k:3005', liste });
    expect(h).toContain('data-omr="k:3005"'); expect(h).toMatch(/aria-pressed="true">Drammen<small class="omr-linjer">2<\/small>/); expect(h).toMatch(/aria-pressed="false">Moss/);
    expect(h).toContain('<span class="at-rekkevidde-tittel">kommune</span>');
    expect(områdeRadHtml({ skala: 'nasjonalt', valgt: null, liste: [{ id: 'l:Vestlandet', navn: 'Vestlandet', antall: 1 }, { id: 'l:Trøndelag', navn: 'Trøndelag', antall: 1 }] })).toContain('>landsdel<');
  });
  it('ingenting å velge mellom (under to): tomt', () => {
    expect(områdeRadHtml({ skala: 'regionalt', valgt: null, liste: [liste[0]] })).toBe(''); expect(områdeRadHtml(null)).toBe(''); expect(områdeRadHtml({ liste: [] })).toBe('');
  });
  it('hvor langt-raden bærer andre trinn, og Auto-tavla filtrerer og nullstiller', () => {
    expect(rekkeviddeRadHtml('regionalt', { lokalt: 0, regionalt: 3, nasjonalt: 0, områder: { skala: 'regionalt', valgt: null, liste } })).toContain('data-omr="k:3002"');
    const kode = readFileSync('src/views/auto.js', 'utf8');
    expect(kode).toMatch(/if \(skala && _område\) \{ const iO = x => iOmrådeValg\(x, skala, _område, _mineOmr\)/);
    expect(kode).toMatch(/_område = null; _aKey = '';   \/\/ nytt skalavalg/);
    expect(kode).toMatch(/if \(!\(omrListe\.some\(o => o\.id === _område\) \|\| \(_område === MINE && omrListe\.some\(o => o\.mine\)\)\)\) _område = null;/);
  });
});

import { MINE } from '../src/rekkevidde.js';
describe('mine områder (v1.218.448)', () => {
  const rad = (r, sted) => ({ rekkevidde: { r, anslått: false }, sted });
  const R = [rad('regionalt', { kommune: 'Drammen', kommuneNr: '3005' }), rad('regionalt', { kommune: 'Drammen', kommuneNr: '3005' }), rad('regionalt', { kommune: 'Moss', kommuneNr: '3002' }), rad('regionalt', { kommune: 'Ski', kommuneNr: '3207' })];
  it('husket område står først og er merket; uten husket er rekkefølgen som før', () => {
    expect(områdeValg(R, 'regionalt', ['k:3002']).map(o => o.id)).toEqual(['k:3002', 'k:3005', 'k:3207']);
    expect(områdeValg(R, 'regionalt', ['k:3002'])[0]).toMatchObject({ mine: true });
    expect(områdeValg(R, 'regionalt').map(o => o.id)).toEqual(['k:3005', 'k:3002', 'k:3207']);
    expect(områdeValg(R, 'regionalt').some(o => 'mine' in o)).toBe(false);
  });
  it('«mine» slipper bare husket områder gjennom', () => {
    expect(R.filter(r => iOmrådeValg(r, 'regionalt', MINE, ['k:3005', 'k:3002']))).toHaveLength(3);
    expect(R.filter(r => iOmrådeValg(r, 'regionalt', MINE, []))).toHaveLength(0);
  });
});

import { lesMineOmråder, MINE_OMR_KEY } from '../src/views/auto.js';
describe('mine områder i tavla (v1.218.448)', () => {
  const liste = [{ id: 'k:3002', navn: 'Moss', antall: 1, mine: true }, { id: 'k:3005', navn: 'Drammen', antall: 2 }];
  it('★ på husket, «mine»-knapp med sum, og «husk» på det valgte området', () => {
    const h = områdeRadHtml({ skala: 'regionalt', valgt: 'k:3005', liste });
    expect(h).toContain('★ Moss'); expect(h).toMatch(/data-omr="mine"[^>]*>mine<small class="omr-linjer">1<\/small>/); expect(h).toMatch(/data-omr-husk="k:3005"[^>]*>☆ husk</);
    expect(områdeRadHtml({ skala: 'regionalt', valgt: 'k:3002', liste })).toMatch(/data-omr-husk="k:3002"[^>]*>★ husket</);
  });
  it('uten husket område: ingen «mine»-knapp; uten valgt område: ingen «husk»', () => {
    const h = områdeRadHtml({ skala: 'regionalt', valgt: null, liste: liste.map(x => ({ ...x, mine: false })) });
    expect(h).not.toContain('data-omr="mine"'); expect(h).not.toContain('data-omr-husk');
  });
  it('lagringen tåler søppel og begrenser seg', () => {
    expect(MINE_OMR_KEY).toBe('t.mineOmråder');
    localStorage.setItem('default::' + MINE_OMR_KEY, 'ikke json'); expect(lesMineOmråder()).toEqual([]);
  });
  it('Auto-tavla bruker husket i valg, filter og husk-knapp', () => {
    const kode = readFileSync('src/views/auto.js', 'utf8');
    expect(kode).toMatch(/områdeValg\(\[\.\.\.del\.ikke, \.\.\.del\.rekker\], skala, _mineOmr\)/);
    expect(kode).toMatch(/iOmrådeValg\(x, skala, _område, _mineOmr\)/);
    expect(kode).toMatch(/_mineOmr = _mineOmr\.includes\(id\) \? _mineOmr\.filter\(x => x !== id\) : \[\.\.\._mineOmr, id\]/);
  });
});
