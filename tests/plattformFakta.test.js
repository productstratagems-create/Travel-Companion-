// v1.218.801 — leskur og holdeplasskilt (512) på plattformen: bare det registeret har oppgitt, aldri en negativ påstand.
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { plattformerAv, plattformFaktaAv, plattformFaktaFraSvar, faktaTekst } from '../src/plattformFakta.js';
import { plattformFakta, hentKaiKoder, stoppType, kaiKode, _nullstillKaiKoder } from '../src/api/kaiKode.js';
import { _platFaktaHtml } from '../src/views/selected.js';

const skur = (o = {}) => ({ type: 'ShelterEquipment', value: { enclosed: true, seats: 2, ...o } });
const skilt = (kode = '512') => ({ type: 'GeneralSign', value: { id: 'NSR:GeneralSign:1', privateCode: { value: kode }, signContentType: 'TRANSPORT_MODE' } });
const pe = (...u) => ({ id: 'NSR:PlaceEquipment:1', installedEquipmentRefOrInstalledEquipment: u });
const liste = (...q) => ({ id: 'NSR:StopPlace:1', quays: q });
const nvr = (...q) => ({ id: 'NSR:StopPlace:1', quays: { quayRefOrQuay: q } });

describe('plattformfakta fra registeret', () => {
  it('leskur og skilt leses fra formene registeret har (liste og quayRefOrQuay)', () => {
    const q = { id: 'Q1', placeEquipments: pe(skur(), skilt()) };
    for (const sp of [liste(q), nvr(q), nvr({ Quay: q })]) expect(plattformFaktaFraSvar(sp).get('Q1')).toEqual({ leskur: { lukket: true, sete: true }, skilt: true });
  });
  it('utstyr som nøkkel (NeTEx-lignende) og direkte felt tåles', () => {
    const f = plattformFaktaAv({ id: 'Q', placeEquipments: { installedEquipmentRefOrInstalledEquipment: [{ ShelterEquipment: { enclosed: false, seats: 0 } }, { GeneralSign: { privateCode: '512' } }] } });
    expect(f).toEqual({ leskur: { lukket: false, sete: false }, skilt: true });
  });
  it('bare kode 512 er holdeplasskilt (513 trikk og 514 drosje er ikke «holdeplass buss»)', () => {
    for (const k of ['513', '514', '51', '5120', '', 'x']) expect(plattformFaktaAv({ placeEquipments: pe(skilt(k)) }).skilt, k).toBe(false);
    expect(plattformFaktaAv({ placeEquipments: pe(skilt(' 512 ')) }).skilt).toBe(true);
  });
  it('åpent/lukket/ukjent og sitteplass', () => {
    expect(plattformFaktaAv({ placeEquipments: pe(skur({ enclosed: 'true' })) }).leskur.lukket).toBe(true);
    expect(plattformFaktaAv({ placeEquipments: pe(skur({ enclosed: false })) }).leskur.lukket).toBe(false);
    expect(plattformFaktaAv({ placeEquipments: pe({ type: 'ShelterEquipment', value: { seats: 3 } }) }).leskur).toEqual({ lukket: null, sete: true });
    expect(plattformFaktaAv({ placeEquipments: pe(skur({ seats: 0 })) }).leskur.sete).toBe(false);
    expect(plattformFaktaAv({ placeEquipments: pe(skur({ enclosed: false, seats: 0 }), skur({ enclosed: true, seats: 4 })) }).leskur).toEqual({ lukket: true, sete: true });
  });
  it('plattform uten kjent utstyr eller skilt kommer ikke med i lista (ukjent er ikke «nei»)', () => {
    const sp = liste({ id: 'A' }, { id: 'B', placeEquipments: pe({ type: 'SanitaryEquipment', value: {} }) }, { id: 'C', placeEquipments: pe({ ref: 'NSR:InstalledEquipment:1' }) }, { id: 'D', placeEquipments: pe(skur()) });
    expect([...plattformFaktaFraSvar(sp).keys()]).toEqual(['D']); expect(plattformFaktaFraSvar(null).size).toBe(0); expect(plattformerAv(null)).toEqual([]);
  });
  it('teksten: ingen negativ påstand, aldri tall', () => {
    expect(faktaTekst({ leskur: { lukket: false, sete: true }, skilt: true })).toBe('leskur, åpent, med sitteplass · holdeplasskilt');
    expect(faktaTekst({ leskur: { lukket: true, sete: false }, skilt: false })).toBe('leskur, lukket');
    expect(faktaTekst({ leskur: { lukket: null, sete: false }, skilt: false })).toBe('leskur'); expect(faktaTekst({ leskur: null, skilt: true })).toBe('holdeplasskilt');
    for (const f of [null, undefined, { leskur: null, skilt: false }]) expect(faktaTekst(f)).toBe('');
    expect(faktaTekst({ leskur: { lukket: false, sete: true }, skilt: true })).not.toMatch(/512|ingen|mangler|uten/);
  });
});
describe('ett oppslag gir koder, type og fakta', () => {
  beforeEach(() => { _nullstillKaiKoder(); });
  const svar = { stopPlaceType: 'BUS_STATION', quays: { quayRefOrQuay: [{ id: 'Q1', privateCode: { value: '2' }, placeEquipments: pe(skur(), skilt()) }, { id: 'Q2', privateCode: { value: '3' } }] } };
  it('én forespørsel; fakta bare for plattformen som har dem; én ny tegning', async () => {
    let n = 0; globalThis.fetch = async () => { n++; return { ok: true, json: async () => svar }; };
    let tegnet = 0; await hentKaiKoder('NSR:StopPlace:1', () => tegnet++);
    expect(n).toBe(1); expect(tegnet).toBe(1); expect(kaiKode('Q1')).toBe('2'); expect(stoppType('NSR:StopPlace:1')).toBe('BUS_STATION');
    expect(plattformFakta('Q1')).toEqual({ leskur: { lukket: true, sete: true }, skilt: true }); expect(plattformFakta('Q2')).toBeNull(); expect(plattformFakta(undefined)).toBeNull();
  });
  it('bare fakta (ingen koder, ingen type) gir også en ny tegning', async () => {
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ quays: [{ id: 'Q9', placeEquipments: pe(skilt()) }] }) });
    let tegnet = 0; await hentKaiKoder('NSR:StopPlace:9', () => tegnet++); expect(tegnet).toBe(1); expect(plattformFakta('Q9').skilt).toBe(true);
  });
});
describe('avgangsdetaljene', () => {
  beforeEach(() => { _nullstillKaiKoder(); });
  it('raden står under cellene og først når registeret har svart; tom uten fakta og uten quay-id', async () => {
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ quays: [{ id: 'Q1', placeEquipments: pe(skur({ enclosed: false }), skilt()) }, { id: 'Q2' }] }) });
    const c = id => ({ quay: { id, publicCode: '2', stopPlace: { id: 'NSR:StopPlace:7' } } });
    expect(_platFaktaHtml(c('Q1'))).toBe('');                       // ikke slått opp ennå: ingenting
    await hentKaiKoder('NSR:StopPlace:7');
    expect(_platFaktaHtml(c('Q1'))).toBe('<div class="jd-fakta">leskur, åpent, med sitteplass · holdeplasskilt</div>');
    expect(_platFaktaHtml(c('Q2'))).toBe(''); expect(_platFaktaHtml({ quay: { publicCode: '2' } })).toBe(''); expect(_platFaktaHtml(null)).toBe('');
  });
  it('å vise raden starter oppslaget (ett kall per stopp), og uten stopp-id spørres ikke', async () => {
    let n = 0; globalThis.fetch = async () => { n++; return { ok: true, json: async () => ({ quays: [] }) }; };
    _platFaktaHtml({ quay: { id: 'Q1', stopPlace: { id: 'NSR:StopPlace:7' } } }); _platFaktaHtml({ quay: { id: 'Q1', stopPlace: { id: 'NSR:StopPlace:7' } } });
    _platFaktaHtml({ quay: { id: 'Q1' } }); await new Promise(r => setTimeout(r, 20)); expect(n).toBe(1);
  });
  it('selected.js tegner raden etter cellene (ikke inni dem)', () => {
    const k = readFileSync('src/views/selected.js', 'utf8');
    expect(k).toMatch(/\+ '<\/div>'\s*\n\s*\+ _platFaktaHtml\(c\);/);
  });
  it('raden har egen stil, full bredde', () => { expect(readFileSync('src/style/selected.css', 'utf8')).toMatch(/\.jd-fakta\{[^}]*font-size:11px/); });
});
