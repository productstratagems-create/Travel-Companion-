// v1.218.800 — stopptype på stoppet i overskriften: ett ord når det sier noe, aldri for standardverdien, aldri for det ukjente.
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { STOPP_TYPER, normaliserStoppType, stoppTypeEtikett, stoppTypeHtml, navnetSierTypen } from '../src/stoppType.js';
import { stoppTypeFraSvar, stoppType, hentKaiKoder, _nullstillKaiKoder } from '../src/api/kaiKode.js';
import { stopHeadHtml } from '../src/views/auto.js';

const doc = readFileSync('docs/stoppested-standarder.md', 'utf8');
const ENUM = (/\*\*Stoppestedstype\*\* `stopPlaceType` \(([^)]*)\)/.exec(doc) || [])[1].match(/`([A-Z_]+)`/g).map(x => x.replace(/`/g, ''));

describe('etikett per type', () => {
  it('alle 15 verdier i Enturs enum har et bevisst svar (en ny verdi feiler her)', () => {
    expect(ENUM).toHaveLength(15); expect(Object.keys(STOPP_TYPER).sort()).toEqual([...ENUM].sort());
  });
  it('ordene (følger Enturs stedsnavn)', () => {
    expect(stoppTypeEtikett('RAIL_STATION')).toBe('jernbanestasjon'); expect(stoppTypeEtikett('METRO_STATION')).toBe('T-banestasjon'); expect(stoppTypeEtikett('FERRY_STOP')).toBe('ferjekai');
    expect(stoppTypeEtikett('BUS_STATION')).toBe('busstasjon'); expect(stoppTypeEtikett('ONSTREET_TRAM')).toBe('trikkeholdeplass'); expect(stoppTypeEtikett('AIRPORT')).toBe('lufthavn'); expect(stoppTypeEtikett('HARBOUR_PORT')).toBe('havn');
    for (const t of ENUM.filter(x => !['ONSTREET_BUS', 'OTHER'].includes(x))) expect(stoppTypeEtikett(t), t).toMatch(/\S/);
  });
  it('standardverdien, «annet», ukjent og tomt gir ingen tekst', () => {
    for (const t of ['ONSTREET_BUS', 'OTHER', 'NOE_NYTT', '', null, undefined, 5, {}, 'toString', '__proto__']) expect(stoppTypeEtikett(t), String(t)).toBeNull();
    expect(stoppTypeHtml('ONSTREET_BUS')).toBe(''); expect(stoppTypeHtml(null)).toBe('');
  });
  it('registerets form: streng, {value}, camelCase og små bokstaver gir samme svar', () => {
    for (const v of ['RAIL_STATION', { value: 'RAIL_STATION' }, 'railStation', 'rail_station', ' rail-station ']) expect(normaliserStoppType(v)).toBe('RAIL_STATION');
    expect(normaliserStoppType('onstreetBus')).toBe('ONSTREET_BUS'); expect(normaliserStoppType('')).toBeNull(); expect(normaliserStoppType(null)).toBeNull();
  });
  it('merket er ett eget element', () => { expect(stoppTypeHtml('FERRY_STOP')).toBe('<span class="auto-stop-type">ferjekai</span>'); });
});
describe('navnet sier det allerede', () => {
  it('ordet skjules når et ord i navnet ender på samme kjerne', () => {
    expect(stoppTypeHtml('FERRY_STOP', 'Måløy ferjekai')).toBe(''); expect(stoppTypeHtml('BUS_STATION', 'Sandvika busstasjon')).toBe(''); expect(stoppTypeHtml('RAIL_STATION', 'Stjørdal Stasjon')).toBe('');
    expect(stoppTypeHtml('RAIL_STATION', 'Voss stasjon, spor 1')).toBe(''); expect(stoppTypeHtml('AIRPORT', 'Trondheim lufthavn')).toBe(''); expect(stoppTypeHtml('HARBOUR_PORT', 'Bergen havn')).toBe('');
  });
  it('ordet står når navnet ikke sier det, også for ord som bare ligner', () => {
    expect(stoppTypeHtml('RAIL_STATION', 'Oslo S')).toContain('jernbanestasjon'); expect(stoppTypeHtml('FERRY_STOP', 'Kaiserveien')).toContain('ferjekai'); expect(stoppTypeHtml('METRO_STATION', 'Majorstuen')).toContain('T-banestasjon');
    expect(stoppTypeHtml('RAIL_STATION', undefined)).toContain('jernbanestasjon'); expect(navnetSierTypen(null, 'x')).toBe(false);
  });
});
const vent = () => new Promise(r => setTimeout(r, 200));   // v1.218.808: svar samles til én utløsning etter UTLØS_MS
describe('registeroppslaget leverer typen i samme svar', () => {
  beforeEach(() => { _nullstillKaiKoder(); });
  it('typen leses fra svaret; mangler den, er det null', () => {
    expect(stoppTypeFraSvar({ stopPlaceType: 'RAIL_STATION', quays: [] })).toBe('RAIL_STATION'); expect(stoppTypeFraSvar({ stopPlaceType: { value: 'ferryStop' } })).toBe('FERRY_STOP');
    expect(stoppTypeFraSvar({})).toBeNull(); expect(stoppTypeFraSvar(null)).toBeNull();
  });
  it('etter henting er typen kjent, og det er ÉN forespørsel som også gir plattformkoder', async () => {
    let n = 0; globalThis.fetch = async () => { n++; return { ok: true, json: async () => ({ stopPlaceType: 'RAIL_STATION', quays: { quayRefOrQuay: [{ id: 'Q1', privateCode: { value: '2' } }] } }) }; };
    expect(stoppType('NSR:StopPlace:59872')).toBeNull();
    let tegnet = 0; await hentKaiKoder('NSR:StopPlace:59872', () => tegnet++); await hentKaiKoder('NSR:StopPlace:59872', () => tegnet++); await vent();
    expect(stoppType('NSR:StopPlace:59872')).toBe('RAIL_STATION'); expect(n).toBe(1); expect(tegnet).toBe(1);
  });
  it('bare typen (ingen plattformkoder) gir også en ny tegning', async () => {
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ stopPlaceType: 'FERRY_STOP' }) });
    let tegnet = 0; await hentKaiKoder('NSR:StopPlace:58322', () => tegnet++); await vent(); expect(tegnet).toBe(1); expect(stoppType('NSR:StopPlace:58322')).toBe('FERRY_STOP');
  });
  it('feil gir ingen type og ingen unntak', async () => {
    globalThis.fetch = async () => ({ ok: false, status: 500 }); await hentKaiKoder('NSR:StopPlace:1'); expect(stoppType('NSR:StopPlace:1')).toBeNull();
  });
});
describe('overskriften', () => {
  const stop = { name: 'Oslo S', id: 'NSR:StopPlace:59872' };
  it('typen står på faktalinja, etter navnet, og ikke i navneraden', () => {
    const h = stopHeadHtml(stop, 0, false, { type: 'RAIL_STATION', walkDist: 229, walkMins: 5, pos: 'ok' });
    const navn = h.indexOf('auto-stop-label'), type = h.indexOf('auto-stop-type'), under = h.indexOf('auto-stop-under');
    expect(type).toBeGreaterThan(under); expect(under).toBeGreaterThan(navn);
    expect(/<span class="auto-stop-name">[^]*?<\/span><\/span>/.exec(h)[0]).not.toContain('jernbanestasjon');
    expect(h).toContain('<span class="auto-stop-type">jernbanestasjon</span>');
  });
  it('vanlig holdeplass og ukjent type: overskriften er uendret', () => {
    const base = stopHeadHtml(stop, 0, false, { walkDist: 229, walkMins: 5, pos: 'ok' });
    for (const t of ['ONSTREET_BUS', 'OTHER', null, undefined]) expect(stopHeadHtml(stop, 0, false, { type: t, walkDist: 229, walkMins: 5, pos: 'ok' })).toBe(base);
  });
  it('uten andre fakta står typen likevel (egen faktalinje)', () => {
    const h = stopHeadHtml(stop, 0, false, { type: 'METRO_STATION' });  // «Oslo S» sier ikke T-banestasjon expect(h).toContain('auto-stop-facts'); expect(h).toContain('T-banestasjon');
  });
  it('navnet som alt sier typen gir ingen dobbel beskjed', () => {
    expect(stopHeadHtml({ name: 'Måløy ferjekai', id: 'x' }, 0, false, { type: 'FERRY_STOP', walkMins: 8 })).not.toContain('auto-stop-type');
  });
  it('auto.js leser typen for stoppet i overskriften og slår det opp', () => {
    const k = readFileSync('src/views/auto.js', 'utf8');
    expect(k).toMatch(/type: stoppType\(hodeStopp && hodeStopp\.id\)/); expect(k).toMatch(/hentKaiKoder\(hodeStopp\.id, _tegnWhereNytt\)/);
  });
});

describe('rader fra et annet stopp (v1.218.802)', () => {
  const k = readFileSync('src/ui/tavleRad.js', 'utf8'), a = readFileSync('src/views/auto.js', 'utf8');
  it('fraMerke: typen står som egen gruppe etter navnet, og bare når den sier noe', async () => {
    const { fraMerke } = await import('../src/ui/endretSted.js');
    const h = fraMerke('Oslo S', 5, false, '', 'RAIL_STATION');
    expect(h).toContain('<b>Oslo S</b></span> <span class="auto-stop-type">jernbanestasjon</span> <span class="fra-gang">');
    const base = fraMerke('Skøyenåsen', 5);
    for (const [n, t] of [['Skøyenåsen', 'ONSTREET_BUS'], ['Skøyenåsen', null], ['Måløy ferjekai', 'FERRY_STOP']]) expect(fraMerke(n, 5, false, '', t)).toBe(fraMerke(n, 5));
    expect(fraMerke('Skøyenåsen', 5, false, '', 'OTHER')).toBe(base);
  });
  it('tavleRad gir typen for stoppet raden kommer fra, ikke for overskriftsstoppet', () => {
    expect(k).toMatch(/\(fra && fra !== x\.herNavn\) \|\| x\.gangVises \? stoppType\(x\.call\._fra\.id\) : null/);
  });
  it('auto.js slår opp stoppene radene kommer fra (ikke overskriftsstoppet), maks seks', () => {
    expect(a).toMatch(/x\.call\._fra\.name !== x\.herNavn && !stoppType\(x\.call\._fra\.id\) && x\.call\._fra\.id/);
    expect(a).toMatch(/_fra\.id\)\.filter\(Boolean\)\)\]\s*\n\s*\.slice\(0, 6\)\.forEach\(id => hentKaiKoder\(id, _tegnBodyNytt\)/);
  });
});
