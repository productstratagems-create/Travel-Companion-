// v1.218.801 — leskur og holdeplasskilt (512) på plattformen: bare det registeret har oppgitt, aldri en negativ påstand.
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { plattformerAv, plattformFaktaAv, plattformFaktaFraSvar, faktaTekst, retningAv, retningOrd, relativRetning, kjøreretning, kjøretøyOrd } from '../src/plattformFakta.js';
import { kjørePilHtml, retningPilHtml } from '../src/ui/retningPil.js';
import { plattformFakta, hentKaiKoder, stoppType, kaiKode, _nullstillKaiKoder } from '../src/api/kaiKode.js';
import { _platFaktaHtml, nesteStoppNavn } from '../src/views/selected.js';

const skur = (o = {}) => ({ type: 'ShelterEquipment', value: { enclosed: true, seats: 2, ...o } });
const skilt = (kode = '512') => ({ type: 'GeneralSign', value: { id: 'NSR:GeneralSign:1', privateCode: { value: kode }, signContentType: 'TRANSPORT_MODE' } });
const pe = (...u) => ({ id: 'NSR:PlaceEquipment:1', installedEquipmentRefOrInstalledEquipment: u });
const liste = (...q) => ({ id: 'NSR:StopPlace:1', quays: q });
const nvr = (...q) => ({ id: 'NSR:StopPlace:1', quays: { quayRefOrQuay: q } });

describe('plattformfakta fra registeret', () => {
  it('leskur og skilt leses fra formene registeret har (liste og quayRefOrQuay)', () => {
    const q = { id: 'Q1', placeEquipments: pe(skur(), skilt()) };
    for (const sp of [liste(q), nvr(q), nvr({ Quay: q })]) expect(plattformFaktaFraSvar(sp).get('Q1')).toEqual({ leskur: { lukket: true, sete: true }, skilt: true, retning: null });
  });
  it('utstyr som nøkkel (NeTEx-lignende) og direkte felt tåles', () => {
    const f = plattformFaktaAv({ id: 'Q', placeEquipments: { installedEquipmentRefOrInstalledEquipment: [{ ShelterEquipment: { enclosed: false, seats: 0 } }, { GeneralSign: { privateCode: '512' } }] } });
    expect(f).toEqual({ leskur: { lukket: false, sete: false }, skilt: true, retning: null });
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
const vent = () => new Promise(r => setTimeout(r, 200));   // v1.218.808: svar samles til én utløsning etter UTLØS_MS
describe('ett oppslag gir koder, type og fakta', () => {
  beforeEach(() => { _nullstillKaiKoder(); });
  const svar = { stopPlaceType: 'BUS_STATION', quays: { quayRefOrQuay: [{ id: 'Q1', privateCode: { value: '2' }, placeEquipments: pe(skur(), skilt()) }, { id: 'Q2', privateCode: { value: '3' } }] } };
  it('én forespørsel; fakta bare for plattformen som har dem; én ny tegning', async () => {
    let n = 0; globalThis.fetch = async () => { n++; return { ok: true, json: async () => svar }; };
    let tegnet = 0; await hentKaiKoder('NSR:StopPlace:1', () => tegnet++); await vent();
    expect(n).toBe(1); expect(tegnet).toBe(1); expect(kaiKode('Q1')).toBe('2'); expect(stoppType('NSR:StopPlace:1')).toBe('BUS_STATION');
    expect(plattformFakta('Q1')).toEqual({ leskur: { lukket: true, sete: true }, skilt: true, retning: null }); expect(plattformFakta('Q2')).toBeNull(); expect(plattformFakta(undefined)).toBeNull();
  });
  it('bare fakta (ingen koder, ingen type) gir også en ny tegning', async () => {
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ quays: [{ id: 'Q9', placeEquipments: pe(skilt()) }] }) });
    let tegnet = 0; await hentKaiKoder('NSR:StopPlace:9', () => tegnet++); await vent(); expect(tegnet).toBe(1); expect(plattformFakta('Q9').skilt).toBe(true);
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
    expect(k).toMatch(/\+ '<\/div>'\s*\n\s*\+ _platFaktaHtml\(c, dir\);/);
  });
  it('raden har egen stil, full bredde', () => { expect(readFileSync('src/style/selected.css', 'utf8')).toMatch(/\.jd-fakta\{[^}]*font-size:11px/); });
});

describe('kjøreretning (v1.218.807): retningstallet er MÅLT som kjøreretning', () => {
  it('retning fra registerformer; bare 0–359', () => {
    for (const [v, g] of [[90, 90], ['45', 45], [{ value: 10 }, 10], [0, 0], [359, 359]]) expect(retningAv({ compassBearing: v }), String(v)).toBe(g);
    for (const v of [360, -1, null, undefined, '', 'x', true, {}, NaN]) expect(retningAv({ compassBearing: v }), String(v)).toBeNull();
    expect(retningAv(null)).toBeNull();
  });
  it('plattform med bare retning kommer med i fakta-kartet; faktaTekst sier fortsatt ingenting om den', () => {
    const m = plattformFaktaFraSvar({ quays: [{ id: 'Q1', compassBearing: 90 }, { id: 'Q2' }] });
    expect([...m.keys()]).toEqual(['Q1']); expect(m.get('Q1')).toEqual({ leskur: null, skilt: false, retning: 90 }); expect(faktaTekst(m.get('Q1'))).toBe('');
  });
  it('kompassord for åtte sektorer og grensene', () => {
    expect([0, 22, 23, 90, 135, 180, 225, 270, 315, 337, 338, 359, 360, 405].map(retningOrd)).toEqual(['nord', 'nord', 'nordøst', 'øst', 'sørøst', 'sør', 'sørvest', 'vest', 'nordvest', 'nordvest', 'nord', 'nord', 'nord', 'nordøst']);
    expect(retningOrd(null)).toBeNull();
  });
  it('relativt til veien du går: fire kvadranter, rundt 0/360', () => {
    expect([[0, 0], [90, 0], [180, 0], [270, 0], [10, 350], [350, 10], [45, 0], [44, 0], [135, 0]].map(([r, g]) => relativRetning(r, g)))
      .toEqual(['bort fra deg', 'mot høyre', 'mot deg', 'mot venstre', 'bort fra deg', 'bort fra deg', 'mot høyre', 'bort fra deg', 'mot deg']);
    expect(relativRetning(90, null)).toBeNull(); expect(relativRetning(null, 90)).toBeNull();
  });
  it('kjøretøyord etter modus; ukjent modus sier «avgangen»', () => { expect(['bus', 'tram', 'metro', 'rail', 'water', 'x', null].map(kjøretøyOrd)).toEqual(['bussen', 'trikken', 'T-banen', 'toget', 'båten', 'avgangen', 'avgangen']); });
  it('leddene: uten retning null; neste og relativ bare når gitt', () => {
    expect(kjøreretning({ retning: null })).toBeNull(); expect(kjøreretning(null)).toBeNull();
    expect(kjøreretning({ retning: 45 }, { modus: 'bus' })).toEqual({ tekst: 'bussen kjører mot nordøst', ord: 'nordøst', grader: 45, neste: null, relativ: null });
    expect(kjøreretning({ retning: 90 }, { modus: 'tram', neste: 'Majorstuen', gang: 0 })).toMatchObject({ tekst: 'trikken kjører mot øst', neste: 'Majorstuen', relativ: 'mot høyre' });
  });
  it('kjørepilen har egen form og klasse, roteres, og er ikke «mot stoppet»-pilen', () => {
    const k = kjørePilHtml(90), m = retningPilHtml(90);
    expect(k).toContain('class="jd-kjorer-pil"'); expect(k).toContain('rotate(90deg)'); expect(m).not.toContain('jd-kjorer-pil'); expect(k).not.toContain('<path d="M12 3L18.5');
    expect(k).toContain('fill="none"'); expect(m).toContain('fill="currentColor"'); expect(kjørePilHtml(null)).toBe(''); expect(kjørePilHtml(-90)).toContain('rotate(270deg)');
  });
});
describe('kjøreretning på avgangsdetaljene', () => {
  beforeEach(() => { _nullstillKaiKoder(); });
  const sjc = (...n) => n.map((x, i) => ({ quay: { stopPlace: { id: 'NSR:StopPlace:' + (7 + i), name: x } } }));
  const c = (kall, modus = 'bus') => ({ quay: { id: 'Q1', publicCode: '2', stopPlace: { id: 'NSR:StopPlace:7' } }, serviceJourney: { estimatedCalls: kall, line: { transportMode: modus } } });
  it('neste stopp ved navn: kallet etter plattformens stopp; mangler det, null', () => {
    expect(nesteStoppNavn(c(sjc('Jernbanetorget', 'Majorstuen, Oslo', 'Lysaker')))).toBe('Majorstuen');
    expect(nesteStoppNavn(c(sjc('Lysaker')))).toBeNull(); expect(nesteStoppNavn(c([]))).toBeNull(); expect(nesteStoppNavn({ quay: { id: 'Q' } })).toBeNull(); expect(nesteStoppNavn(null)).toBeNull();
  });
  it('raden: ord, pil og neste stopp når registeret har retningen; ingenting uten', async () => {
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ quays: [{ id: 'Q1', compassBearing: 45 }, { id: 'Q2' }] }) });
    await hentKaiKoder('NSR:StopPlace:7');
    const h = _platFaktaHtml(c(sjc('Jernbanetorget', 'Majorstuen')));
    expect(h).toContain('<div class="jd-kjorer"><span class="jd-kj-ledd">bussen kjører mot nordøst <svg class="jd-kjorer-pil"'); expect(h).toContain('<span class="jd-kj-ledd">videre mot Majorstuen</span>');
    expect(h).not.toContain('sett fra veien');   // ingen god posisjon i testen
    expect(_platFaktaHtml({ ...c([]), quay: { id: 'Q2', stopPlace: { id: 'NSR:StopPlace:7' } } })).toBe('');
    expect(_platFaktaHtml(c(sjc('A', 'B'), 'tram'))).toContain('trikken kjører mot');
  });
  it('selected.js: relativ retning bare med god posisjon og over 30 m', () => {
    const k = readFileSync('src/views/selected.js', 'utf8');
    expect(k).toMatch(/Number\.isFinite\(f\.retning\) && h\.gangGjelder && !h\.grå\)/);
    expect(k).toContain('KJØRER_MIN_GANG_M = 30'); expect(k).toMatch(/fa && fa\.distM > KJØRER_MIN_GANG_M\) gang = fa\.retningGrader/);
  });
});
