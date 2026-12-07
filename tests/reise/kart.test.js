// Reise-kartet: tema-nøkkel, brukeren eier kartet, prikken flyttes (ikke tegnes på nytt), geometri bare ved endring. Leaflet og createMap er stubbet.
import { describe, it, expect, vi, beforeEach } from 'vitest';
const m = { setView: [], fit: [], handlers: {}, dot: null, dots: 0, setLatLng: 0, removed: 0, routes: 0, walks: 0, circles: 0 };
const fakeMap = { on: (e, f) => { for (const n of e.split(' ')) m.handlers[n] = f; }, setView: (...a) => { m.setView.push(a); }, fitBounds: (...a) => { m.fit.push(a); }, getContainer: () => ({ clientHeight: 300 }), removeLayer: () => { m.removed++; }, invalidateSize() {}, remove() {} };
vi.mock('leaflet', () => ({ default: { layerGroup: () => ({ addTo() { return this; }, clearLayers() {}, addLayer() {} }), circleMarker: () => ({ bindTooltip() { return this; }, addTo() { m.circles++; return this; } }), marker: (ll, o) => ({ on(e, f) { m.klikk = f; return this; }, addTo() { m.markører = (m.markører || 0) + 1; m.sisteMarkør = o; return this; } }), divIcon: o => o } }));
vi.mock('../../src/ui/map.js', () => ({ createMap: () => fakeMap, fitPadding: () => 8, drawRoute: () => { m.routes++; }, drawWalk: () => { m.walks++; }, userDot: () => { m.dots++; return { setLatLng: () => { m.setLatLng++; } }; } }));
import { lagReiseKart, rammePunkter, geometriSignatur } from '../../src/views/reise/kart.js';

const du = (dlat = 0) => ({ lat: 59.9 + dlat, lon: 10.8, acc: 15 }), stopp = [{ navn: 'A', lat: 59.901, lon: 10.801 }, { navn: 'B', lat: 59.903, lon: 10.805 }];
const f = (o = {}) => ({ du: du(), stopp, formler: [], gange: null, fra: null, mål: null, ...o });
beforeEach(() => { Object.assign(m, { setView: [], fit: [], handlers: {}, dots: 0, setLatLng: 0, removed: 0, routes: 0, walks: 0, circles: 0 }); });
const ant = () => m.fit.length + m.setView.length;

describe('rammePunkter (rene regler)', () => {
  it('oversikt: deg + stoppene; gå: deg + påstigningen; framme: deg + målet; bytte: påstigning + deg; reise: rutas ender + mål; uten punkter: tomt', () => {
    expect(rammePunkter('oversikt', f())).toHaveLength(3); expect(rammePunkter('gå', f({ fra: { lat: 59.9, lon: 10.81 } }))).toHaveLength(2); expect(rammePunkter('framme', f({ mål: { lat: 59.95, lon: 10.75 } }))).toHaveLength(2);
    expect(rammePunkter('bytte', f({ fra: { lat: 59.9, lon: 10.81 } }))).toHaveLength(2); expect(rammePunkter('reise', f({ formler: [[[59.9, 10.8], [59.91, 10.81], [59.92, 10.82]]], mål: { lat: 59.95, lon: 10.75 } }))).toHaveLength(3);
    expect(rammePunkter('oversikt', { du: null, stopp: [] })).toEqual([]);
  });
});
describe('geometriSignatur: bare geometri, ikke posisjon', () => {
  it('flytting av «du» endrer ikke signaturen; nye stopp, gangrute eller mål gjør', () => {
    expect(geometriSignatur(f({ du: du(0) }))).toBe(geometriSignatur(f({ du: du(0.0004) }))); expect(geometriSignatur(f())).not.toBe(geometriSignatur(f({ stopp: [stopp[0]] }))); expect(geometriSignatur(f())).not.toBe(geometriSignatur(f({ mål: { lat: 1, lon: 2 } })));
  });
});
describe('lagReiseKart', () => {
  it('rammer inn én gang for et tema; 60 posisjonsfikser etterpå flytter bare prikken (ingen ny innramming, ingen ny tegning av geometri)', () => {
    const k = lagReiseKart({}); k.oppdater(f(), { tema: 'discover', fokus: 'oversikt' }); expect(ant()).toBe(1); const tegnet = m.circles;
    for (let i = 1; i <= 60; i++) k.oppdater(f({ du: du(i * 0.00003) }), { tema: 'discover', fokus: 'oversikt' });
    expect(ant()).toBe(1); expect(m.circles).toBe(tegnet); expect(m.dots).toBe(1); expect(m.setLatLng).toBe(60);
  });
  it('nytt tema gir ny innramming; samme tema ikke', () => {
    const k = lagReiseKart({}); k.oppdater(f(), { tema: 'discover', fokus: 'oversikt' }); k.oppdater(f({ fra: { lat: 59.9, lon: 10.81 } }), { tema: 'gå:X', fokus: 'gå' }); expect(ant()).toBe(2); k.oppdater(f({ fra: { lat: 59.9, lon: 10.81 } }), { tema: 'gå:X', fokus: 'gå' }); expect(ant()).toBe(2);
  });
  it('brukeren eier kartet etter å ha rørt det: ingen innramming før temaet skifter; «Sentrer» gir eierskapet tilbake', () => {
    vi.useFakeTimers(); const k = lagReiseKart({}); k.oppdater(f(), { tema: 'a', fokus: 'oversikt' }); m.handlers.dragstart(); expect(k.eier()).toBe(false);   // selve innrammingen er programmatisk og gir ikke eierskap
    vi.advanceTimersByTime(700); m.handlers.dragstart(); expect(k.eier()).toBe(true); vi.useRealTimers();
    k.oppdater(f({ stopp: [...stopp, { navn: 'C', lat: 59.95, lon: 10.9 }] }), { tema: 'a', fokus: 'oversikt' }); expect(ant()).toBe(1);
    k.sentrer(f(), { tema: 'a', fokus: 'oversikt' }); expect(k.eier()).toBe(false); expect(ant()).toBe(2); k.oppdater(f(), { tema: 'b', fokus: 'oversikt' }); expect(ant()).toBe(3);
  });
  it('temaet venter på punkter: uten posisjon/stopp rammes det ikke, men så snart de finnes (første gang)', () => {
    const k = lagReiseKart({}); k.oppdater({ du: null, stopp: [], formler: [] }, { tema: 'discover', fokus: 'oversikt' }); expect(ant()).toBe(0); k.oppdater(f(), { tema: 'discover', fokus: 'oversikt' }); expect(ant()).toBe(1); k.oppdater(f({ du: du(0.01) }), { tema: 'discover', fokus: 'oversikt' }); expect(ant()).toBe(1);
  });
  it('brukeren som rørte kartet FØR temaet fikk punkter å romme, blir ikke overstyrt når punktene kommer', () => {
    vi.useFakeTimers(); const k = lagReiseKart({}); k.oppdater({ du: null, stopp: [], formler: [] }, { tema: 'discover', fokus: 'oversikt' }); m.handlers.zoomstart(); expect(k.eier()).toBe(true);
    k.oppdater(f(), { tema: 'discover', fokus: 'oversikt' }); expect(ant()).toBe(0); vi.useRealTimers();
  });
  it('nytt tema gir eierskapet tilbake automatisk (uten «Sentrer»): kartet rammes inn igjen for det nye temaet', () => {
    vi.useFakeTimers(); const k = lagReiseKart({}); k.oppdater(f(), { tema: 'a', fokus: 'oversikt' }); vi.advanceTimersByTime(700); m.handlers.dragstart(); expect(k.eier()).toBe(true);
    k.oppdater(f({ fra: { lat: 59.9, lon: 10.81 } }), { tema: 'gå:X', fokus: 'gå' }); expect(k.eier()).toBe(false); expect(ant()).toBe(2); vi.useRealTimers();
  });
  it('mistet posisjon fjerner prikken (ingen gammel prikk som later som den er fersk)', () => { const k = lagReiseKart({}); k.oppdater(f(), { tema: 'x', fokus: 'oversikt' }); k.oppdater(f({ du: null }), { tema: 'x', fokus: 'oversikt' }); expect(m.removed).toBe(1); });
  it('geometri tegnes bare på nytt når den endres', () => { const k = lagReiseKart({}); k.oppdater(f({ gange: [[59.9, 10.8], [59.901, 10.801]] }), { tema: 'x', fokus: 'gå' }); k.oppdater(f({ gange: [[59.9, 10.8], [59.901, 10.801]], du: du(0.001) }), { tema: 'x', fokus: 'gå' }); expect(m.walks).toBe(1); });
});

describe('markører med avgangsetikett (flere reisemuligheter på kartet)', () => {
  const med = (min = 8) => [{ navn: 'A', lat: 59.901, lon: 10.801, avg: [{ linje: '300', min, radId: 'r1' }, { linje: '67', min: 11, radId: 'r2' }] }, { navn: 'B', lat: 59.903, lon: 10.805, avg: [] }];
  beforeEach(() => { m.markører = 0; m.klikk = null; m.sisteMarkør = null; });
  it('stopp med avgang tegnes som markør med etikett (linje · minutter, +N), stopp uten som før; klikk velger FØRSTE avgang og rammer ikke inn', () => {
    const velg = vi.fn(), k = lagReiseKart({}, { onVelg: velg }); k.oppdater(f({ stopp: med() }), { tema: 'discover', fokus: 'oversikt' });
    expect(m.markører).toBe(1); expect(m.circles).toBe(1); expect(m.sisteMarkør.icon.html).toContain('300 · 8 min'); expect(m.sisteMarkør.icon.html).toContain('67 · 11 min'); expect(m.sisteMarkør.keyboard).toBe(true); expect(m.sisteMarkør.title).toContain('300, 67');
    const rammer = ant(); m.klikk(); expect(velg).toHaveBeenCalledWith('r1'); expect(ant()).toBe(rammer);
  });
  it('trykk på en avgangsbrikke velger NETTOPP den avgangen (data-rad), ikke bare den første', () => {
    const velg = vi.fn(), k = lagReiseKart({}, { onVelg: velg }); k.oppdater(f({ stopp: med() }), { tema: 'discover', fokus: 'oversikt' });
    expect(m.sisteMarkør.icon.html).toContain('data-rad="r2"'); m.klikk({ originalEvent: { target: { closest: () => ({ dataset: { rad: 'r2' } }) } } }); expect(velg).toHaveBeenLastCalledWith('r2');
  });
  it('signaturen følger rekker, gå om, anbefalt og mål (ellers bygges ikke laget på nytt når de endres)', () => {
    const a = med(8); const b = med(8); b[0].avg[0].rekker = 'rekker-ikke'; const c = med(8); c[0].avg[0].anbefalt = true; const d = med(8); d[0].mål = true;
    for (const x of [b, c, d]) expect(geometriSignatur(f({ stopp: x }))).not.toBe(geometriSignatur(f({ stopp: a })));
  });
  it('signaturen følger etikettene: nytt minutt eller ny linje bygger laget på nytt; samme etikett gjør ikke', () => {
    expect(geometriSignatur(f({ stopp: med(8) }))).toBe(geometriSignatur(f({ stopp: med(8), du: du(0.001) }))); expect(geometriSignatur(f({ stopp: med(8) }))).not.toBe(geometriSignatur(f({ stopp: med(7) })));
    const k = lagReiseKart({}, { onVelg() {} }); k.oppdater(f({ stopp: med(8) }), { tema: 'discover', fokus: 'oversikt' }); k.oppdater(f({ stopp: med(8) }), { tema: 'discover', fokus: 'oversikt' }); expect(m.markører).toBe(1); k.oppdater(f({ stopp: med(7) }), { tema: 'discover', fokus: 'oversikt' }); expect(m.markører).toBe(2);
  });
  it('uten onVelg eller uten rad-id er markøren ikke klikkbar (ingen feil)', () => { const k = lagReiseKart({}); k.oppdater(f({ stopp: med() }), { tema: 'discover', fokus: 'oversikt' }); expect(m.klikk).toBeNull(); });
});

describe('tilbudet rundt deg: stille stopp og signatur', () => {
  it('signaturen følger tilbud og stille stopp', () => {
    const a = [{ navn: 'A', lat: 59.9, lon: 10.8, avg: [{ linje: '3', min: 5 }] }], b = [{ ...a[0], tilbud: [{ modus: 'metro', gangMin: 4 }] }], c = [{ ...a[0], nøytral: true }], d = [{ ...a[0], tilbud: [{ modus: 'metro', gangMin: 5 }] }];
    const s = x => geometriSignatur(f({ stopp: x }));
    expect(new Set([s(a), s(b), s(c), s(d)]).size).toBe(4);
  });
  it('et stille stopp tegnes som liten prikk (ingen markør med brikker)', () => {
    m.markører = 0; const k = lagReiseKart({}, { onVelg() {} }); const c0 = m.circles; k.oppdater(f({ stopp: [{ navn: 'A', lat: 59.9, lon: 10.8, avg: [{ linje: '3', min: 5, radId: 'r' }], nøytral: true }] }), { tema: 'discover', fokus: 'oversikt' });
    expect(m.markører).toBe(0); expect(m.circles).toBe(c0 + 1);
  });
});

describe('lesbart utsnitt (v1.218.386)', () => {
  it('fjerneste stopp droppes til resten får plass på minstetrinnet; deg + nærmeste blir alltid igjen', async () => {
    const { lesbareKartpunkter } = await import('../../src/views/reise/kart.js');
    const pts = [[59.9, 10.8], [59.95, 10.8], [59.901, 10.801], [59.92, 10.8]];
    const zoomFor = q => (q.length >= 4 ? 13 : q.length === 3 ? 14 : 16);
    expect(lesbareKartpunkter(pts, zoomFor, 16)).toEqual([[59.9, 10.8], [59.901, 10.801]]);
    expect(lesbareKartpunkter(pts, () => 17, 16)).toHaveLength(4);
    expect(lesbareKartpunkter(pts, () => 1, 16)).toHaveLength(2);
  });
});
