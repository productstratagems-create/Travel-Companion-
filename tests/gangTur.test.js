// v1.218.837 — HELE GANGTUREN på det ekte kartet i selected.js (Leaflet i jsdom), med falsk GPS og falske rutesvar. Delene var testet hver for seg (v826–836); helheten sviktet.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const LAT = 59.9, LON = 10.7, dLat = m => m / 111320, dLon = m => m / (111320 * Math.cos(LAT * Math.PI / 180));
const p = (nord, øst = 0) => ({ lat: LAT + dLat(nord), lon: LON + dLon(øst) });
const STOPP = p(200, 200);   // 200 m nord, så 200 m øst
const ruter = vi.hoisted(() => ({ kall: [], hold: null }));
vi.mock('../src/api/walkApproach.js', async (orig) => ({ ...(await orig()), approachRoute: async (fra, til) => {
  ruter.kall.push(fra);
  if (ruter.hold) await ruter.hold;
  const første = fra.lon >= 10.6999 && fra.lat < til.lat;   // rett nord mot svingen; ellers (feil vei) rundt
  const pts = første ? [[fra.lat, fra.lon], [til.lat, fra.lon], [til.lat, til.lon]] : [[fra.lat, fra.lon], [fra.lat, til.lon], [til.lat, til.lon]];
  Object.defineProperty(pts, 'manøvrer', { value: [{ type: 10, begin_shape_index: 1, street_names: ['Munkerudveien'] }], enumerable: false });
  return { latlngs: pts, src: 'valhalla', metres: 400 };
} }));
vi.mock('../src/ui/log.js', async (orig) => ({ ...(await orig()), logMsg: () => {} }));

// Bildet av stoppet (v1.218.843): lista og Commons-svaret er falske.
const foto = vi.hoisted(() => ({ liste: {}, info: null, last: true, kall: [] }));
vi.mock('../src/api/http.js', async (orig) => ({ ...(await orig()), fetchMedFrist: async url => { foto.kall.push(String(url)); return { ok: true, json: async () => /stoppbilder\.json/.test(url) ? foto.liste : foto.info }; } }));
// MapLibre finnes ikke i jsdom (WebGL). En falsk utgave som husker hva den ble bedt om. `ml.modus`: 'klar' | 'tom' (lastet uten en eneste flis) | 'mangler' | 'tier' (laster aldri ferdig).
const ml = vi.hoisted(() => ({ modus: 'mangler', kart: [], laster: null }));
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?url', () => ({ default: 'arbeider.js' }));
vi.mock('maplibre-gl/dist/maplibre-gl.css', () => ({}));
vi.mock('maplibre-gl', () => {
  class Map_ {
    constructor(o) { if (ml.modus === 'mangler') throw new Error('ingen WebGL'); Object.assign(this, { o, b: o.bearing, kilder: {}, lag: [], lytt: {}, kamera: [], fjernet: false }); ml.kart.push(this); if (ml.modus === 'klar' || ml.modus === 'tom') Promise.resolve().then(() => { this.fyr('sourcedata', { tile: { state: ml.modus === 'tom' ? 'errored' : 'loaded' } }); this.fyr('load'); }); }
    on(h, f) { (this.lytt[h] = this.lytt[h] || []).push(f); } once(h, f) { this.on(h, f); } fyr(h, e) { (this.lytt[h] || []).forEach(f => f(e)); }
    addSource(id) { this.kilder[id] = { data: null, setData(d) { this.data = d; } }; } getSource(id) { return this.kilder[id]; } addLayer(l) { this.lag.push(l); }
    setPadding() {} getBearing() { return this.b; } jumpTo(k) { this.kamera.push(k); this.b = k.bearing; } easeTo(k) { this.kamera.push(k); } remove() { this.fjernet = true; }
  }
  class Marker { constructor(o) { this.el = o.element; } setLngLat(x) { this.x = x; return this; } addTo(k) { k.o.container.appendChild(this.el); return this; } remove() { this.el.remove(); } }
  return { Map: Map_, Marker, setWorkerUrl: vi.fn() };
});
const { state } = await import('../src/state.js');
const sel = await import('../src/views/selected.js');
const { resetApproach, approachPoints } = await import('../src/api/approach.js');

const T0 = Date.parse('2027-01-02T12:00:00Z');
let nå, dep;
const dir = { key: 'auto-tavle', from: 'Stoppet', to: 'Sentrum', stopId: 'NSR:StopPlace:1' };
const kall = (navn, ll, min) => ({ expectedDepartureTime: new Date(T0 + min * 60000).toISOString(), aimedDepartureTime: new Date(T0 + min * 60000).toISOString(), expectedArrivalTime: new Date(T0 + min * 60000).toISOString(), quay: { id: 'Q' + navn, latitude: ll.lat, longitude: ll.lon, stopPlace: { id: 'NSR:StopPlace:' + navn, name: navn, latitude: ll.lat, longitude: ll.lon } } });
function lagAvgang(id = 'J1') {
  const calls = [kall('Stoppet', STOPP, 7), kall('Sentrum', p(3000, 3000), 20)];
  const sj = { id, line: { id: 'L', publicCode: '3', transportMode: 'metro' }, estimatedCalls: calls };
  return { ...calls[0], serviceJourney: sj, _dir: dir, _fra: { id: 'NSR:StopPlace:Stoppet', name: 'Stoppet', lat: STOPP.lat, lon: STOPP.lon },
    _legs: [{ mode: 'metro', line: sj.line, serviceJourney: sj, fromPlace: { name: 'Stoppet', quay: calls[0].quay }, toPlace: { name: 'Sentrum', quay: calls[1].quay } }] };
}
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
/** Ett tikk der du er, `s` sekunder senere. */
async function tikk(pos, s = 1) {
  nå += s * 1000; vi.setSystemTime(nå);
  if (pos) { Object.assign(state, { homeLL: pos, posAt: nå, posAcc: 8 }); state.posTrail = [...(state.posTrail || []), { ...pos, t: nå, at: nå, acc: 8 }].slice(-30); }
  sel._renderSelMap(dep, 'Stoppet', 'Sentrum', nå); await flush();
  sel._renderSelMap(dep, 'Stoppet', 'Sentrum', nå); await flush();
}
const stripe = () => { const e = document.querySelector('.sel-gang-stripe'); return e ? e.textContent : null; };
const knapp = id => document.querySelector('[data-kv="' + id + '"]');
const synlig = id => !!knapp(id) && !knapp(id).hidden;
const prikk = () => { const e = document.querySelector('.bruker-prikk') || document.querySelector('.leaflet-bruker-pane .leaflet-marker-icon'); return e; };

beforeEach(async () => {
  localStorage.setItem('default::t.kart', 'stadia');   // gangkartet finnes bare med Stadia; Kartverket (standard) har egen test
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] }); nå = T0; vi.setSystemTime(nå);
  for (const [k, v] of [['clientWidth', 390], ['clientHeight', 500], ['offsetWidth', 390], ['offsetHeight', 500]]) Object.defineProperty(HTMLElement.prototype, k, { configurable: true, get: () => v });
  Element.prototype.scrollIntoView = () => {};
  document.body.innerHTML = '<div id="v-selected"><div id="sel-map-wrap"><div id="sel-map" class="map-mini"></div><button id="sel-map-expand"></button></div></div>';
  ruter.kall.length = 0; ruter.hold = null; resetApproach(); ml.modus = 'mangler'; ml.kart.length = 0;
  Object.assign(state, { walkFromLL: null, posTrail: [], homeLL: null });
  dep = lagAvgang(); state.sel = dep;
  await tikk(p(0));
});
afterEach(() => { sel.destroySelMap(); vi.useRealTimers(); });

const gåTil = async (fra, til, steg = 10) => { for (let k = 1; k <= steg; k++) await tikk(p(fra[0] + (til[0] - fra[0]) * k / steg, fra[1] + (til[1] - fra[1]) * k / steg), 7); };

describe('hele gangturen', () => {
  it('fra 🚶 til framme: sving, feil vei, ny rute, og lukkes selv etter 10 s', async () => {
    const vib = vi.fn(); Object.defineProperty(navigator, 'vibrate', { value: vib, configurable: true });
    expect(ruter.kall.length).toBe(1);
    knapp('gang').click(); await tikk(p(0));
    expect(stripe()).toContain('til høyre');
    // mot svingen: avstanden følger deg, ikke et ro-punkt 30 m bak
    await gåTil([0, 0], [175, 0]);
    expect(stripe()).toMatch(/om 30 m: til høyre/); expect(stripe()).toContain('Munkerudveien');
    await tikk(p(195), 12);
    const strek = () => document.querySelector('path[stroke-dasharray="0.1 10"]').getAttribute('d'), strekFør = strek(), vibFør = vib.mock.calls.length;
    expect(vibFør, 'snart og nå').toBe(2);
    // feil vei: rett fram forbi svingen
    await gåTil([195, 0], [270, 0], 6); await tikk(p(270), 1); await tikk(p(270), 3); await tikk(p(270), 1);
    expect(ruter.kall.length).toBe(2);
    expect(stripe(), 'navigasjonen skal stå gjennom ny rute').not.toBeNull();
    expect(stripe()).not.toContain('finner ny vei');
    expect(strek(), 'den nye ruta er tegnet').not.toBe(strekFør);
    // mot stoppet: første sving på den nye ruta har samme nummer som den gamle, men er en ny sving
    await gåTil([270, 0], [270, 200], 8); expect(vib.mock.calls.length, 'varsles på nytt').toBeGreaterThan(vibFør); await gåTil([270, 200], [239, 200], 3);
    expect(stripe(), '39 m').toMatch(/stoppet|rett foran/i); expect(stripe()).not.toContain('Du er framme');
    expect(approachPoints(), 'streken står helt fram').not.toBeNull();
    await tikk(p(215, 200), 15);
    expect(stripe(), '15 m').toContain('Du er framme');
    vi.advanceTimersByTime(10_500); await tikk(p(215, 200));
    expect(stripe()).toBeNull();
  });
  it('avgangen går mens du går: navigasjonen står, og sier det', async () => {
    knapp('gang').click(); await tikk(p(0)); expect(stripe()).toContain('gå senest');
    await tikk(p(50), 8 * 60);
    expect(stripe()).not.toBeNull(); expect(stripe()).toContain('avgangen er gått'); expect(stripe()).not.toContain('gå senest');
  });
  it('ruta kommer etter at du trykket 🚶: navigasjonen lukkes ikke', async () => {
    sel.destroySelMap(); resetApproach(); ruter.kall.length = 0; let slipp; ruter.hold = new Promise(r => { slipp = r; });
    await tikk(p(0)); knapp('gang').click(); await tikk(p(0));
    slipp(); await flush(); await tikk(p(0));
    expect(stripe()).toContain('til høyre');
  });
  it('prikken følger deg, og det er bare én', async () => {
    knapp('gang').click(); await tikk(p(0));
    const før = sel._selPrikkLL(); await tikk(p(20), 10); const etter = sel._selPrikkLL();
    expect(før.lat).toBeCloseTo(p(0).lat, 6); expect(etter.lat).toBeCloseTo(p(20).lat, 6);
  });
  it('andre gangs åpning har alle knappene', async () => {
    knapp('gang').click(); await tikk(p(0)); for (const k of ['gate', 'retning', 'stemme']) expect(synlig(k), k).toBe(true);
    knapp('gang').click(); await tikk(p(0)); for (const k of ['gate', 'retning', 'stemme']) expect(synlig(k), k).toBe(false);
    knapp('gang').click(); await tikk(p(0)); for (const k of ['gate', 'retning', 'stemme']) expect(synlig(k), k + ' 2. gang').toBe(true);
  });
  it('kompasset dreier kjeglen med én gang, uten å vente på neste sekund', async () => {
    const bilder = []; vi.stubGlobal('requestAnimationFrame', f => { bilder.push(f); return 1; }); vi.stubGlobal('DeviceOrientationEvent', function () {});
    knapp('gang').click(); await tikk(p(0)); knapp('retning').click(); await flush();
    const dreie = async h => { for (let i = 0; i < 40; i++) { const e = new Event('deviceorientation'); e.webkitCompassHeading = h; e.webkitCompassAccuracy = 5; window.dispatchEvent(e); while (bilder.length) bilder.shift()(); } };
    await dreie(90); const k = document.querySelector('.bruker-kjegle'); expect(k.style.transform).toBe('rotate(90deg)');
    await dreie(120); expect(document.querySelector('.bruker-kjegle'), 'samme ikon, bare dreid').toBe(k); expect(k.style.transform).toBe('rotate(120deg)');
    vi.unstubAllGlobals();
  });
  describe('kartet følger retningen din (v1.218.838)', () => {
    let bilder, kart;
    const spill = () => { let n = 0; while (bilder.length && n++ < 500) bilder.shift()(); return n; };
    const skjerm = (a, b) => { const x = kart.latLngToContainerPoint([a.lat, a.lon]), y = kart.latLngToContainerPoint([b.lat, b.lon]); return Math.round((Math.atan2(y.x - x.x, x.y - y.y) * 180 / Math.PI + 360) % 360) % 360; };
    beforeEach(async () => {
      const { default: L } = await import('leaflet'); L.Browser.any3d = true; bilder = [];
      vi.stubGlobal('requestAnimationFrame', f => { bilder.push(f); return bilder.length; }); vi.stubGlobal('cancelAnimationFrame', () => { bilder.length = 0; }); vi.stubGlobal('DeviceOrientationEvent', undefined);
      sel.destroySelMap(); await tikk(p(0)); kart = sel._selKart(); knapp('gang').click(); await tikk(p(0));
    });
    afterEach(() => vi.unstubAllGlobals());
    const østover = async () => { for (let m = 5; m <= 40; m += 5) { await tikk(p(0, m), 4); spill(); } };
    it('🧭 på: øst er opp når du går øst, og du står i nedre del av kartet', async () => {
      knapp('retning').click(); await flush(); await tikk(p(0)); expect(stripe()).toContain('kompass støttes ikke her · kartet følger gangretningen');
      await østover(); expect(skjerm(p(0, 40), p(0, 140))).toBe(0);
      const du = kart.latLngToContainerPoint([p(0, 40).lat, p(0, 40).lon]); expect(Math.abs(du.x - 195)).toBeLessThanOrEqual(13); expect(du.y).toBeGreaterThan(340); expect(du.y).toBeLessThan(375);
    });
    it('før 🧭, og etter 🧭 av, er nord opp; «Nord opp» slår det også av', async () => {
      await østover(); expect(kart.getBearing()).toBe(0);
      knapp('retning').click(); await flush(); await østover(); expect(kart.getBearing()).not.toBe(0);
      knapp('retning').click(); await flush(); await østover(); expect(kart.getBearing()).toBe(0);
      knapp('retning').click(); await flush(); await østover(); knapp('kompass').click(); await østover(); expect(kart.getBearing()).toBe(0); expect(knapp('retning').title).toBe('Kartet følger retningen din');
    });
    it('drar eller dreier du selv, stopper det; «Følg meg» starter igjen', async () => {
      for (const ta of [() => kart.fire('dragstart'), () => { const e = new Event('touchstart'); e.touches = [{ clientX: 100, clientY: 300 }, { clientX: 200, clientY: 300 }]; kart.getContainer().dispatchEvent(e); }]) {
        knapp('retning').click(); await flush(); await tikk(p(0)); spill(); ta(); await østover();
        expect(kart.getBearing()).toBe(0); expect(synlig('følg')).toBe(true);
        knapp('følg').click(); spill(); expect(kart.getBearing()).toBeCloseTo(270, 0); knapp('retning').click(); await flush(); state.posTrail = []; await tikk(p(0));
      }
    });
    const snuVest = async () => { state.posTrail = [{ ...p(0, 80), t: nå, at: nå, acc: 8 }]; await tikk(p(0, 40)); };
    it('snur du på stedet, dreier kartet rundt deg: prikken står', async () => {
      knapp('retning').click(); await flush(); await østover(); await tikk(p(0, 40)); spill();
      await snuVest(); spill(); expect(skjerm(p(0, 40), p(0, -60))).toBe(0);
      const du = kart.latLngToContainerPoint([p(0, 40).lat, p(0, 40).lon]); expect(Math.abs(du.x - 195)).toBeLessThan(2); expect(Math.abs(du.y - 360)).toBeLessThan(2);
    });
    it('drar du midt i en dreining, stopper kartet der det er', async () => {
      knapp('retning').click(); await flush(); await østover(); await snuVest(); bilder.shift()(); const b = kart.getBearing(); kart.fire('dragstart'); spill(); expect(kart.getBearing()).toBe(b);
    });
    it('🧭 etter at du har dratt i kartet, følger deg igjen', async () => {
      kart.fire('dragstart'); knapp('retning').click(); await flush(); await østover(); expect(skjerm(p(0, 40), p(0, 140))).toBe(0); expect(synlig('følg')).toBe(false);
    });
    it('slår du av mens telefonen spør om kompasset, lyttes det ikke videre', async () => {
      let svar; const DOE = function () {}; DOE.requestPermission = () => new Promise(r => { svar = r; }); vi.stubGlobal('DeviceOrientationEvent', DOE);
      const på = vi.spyOn(window, 'addEventListener'), av = vi.spyOn(window, 'removeEventListener'), ant = m => m.mock.calls.filter(c => String(c[0]).startsWith('deviceorientation')).length;
      knapp('retning').click(); await flush(); knapp('retning').click(); svar('granted'); await flush();
      expect(ant(på)).toBe(2); expect(ant(av)).toBe(2); på.mockRestore(); av.mockRestore();
    });
    describe('gangkartet (MapLibre, v1.218.839)', () => {
      const lastet = async () => { for (let i = 0; i < 12; i++) await new Promise(r => setImmediate(r)); };
      const på = async (modus = 'klar') => { ml.modus = modus; knapp('retning').click(); await lastet(); };
      const k = () => ml.kart.at(-1), sist = () => k().kamera.at(-1), boks = () => document.querySelector('.sel-gangkart');
      const opp = () => ((k().b % 360) + 360) % 360;
      it('🧭: dreier i stedet for kartet under; rute, prikk, stopp og lapp er de samme', async () => {
        await på(); expect(boks().classList.contains('laster')).toBe(false); const før = kart.getBearing();
        await østover(); expect(opp()).toBeCloseTo(90, 0); expect(kart.getBearing()).toBe(før);
        expect(sist().center[0]).toBeCloseTo(p(0, 40).lon, 6); expect(sist().center[1]).toBeCloseTo(p(0, 40).lat, 6); expect(sist().padding.top).toBe(220);   // 2 · 360 − 500
        expect(k().kilder.gang.data.features[0].geometry.coordinates.at(-1)).toEqual([STOPP.lon, STOPP.lat]); expect(boks().querySelector('.gangkart-lapp').textContent).toContain('Stoppet');
        expect(boks().querySelector('.bruker-kjegle').style.transform).toMatch(/rotate\((0|360)deg\)/);
        expect(knapp('kompass').querySelector('svg').style.transform).toMatch(/rotate\(27\d/);
        expect(k().o.style).toBe('https://tiles.stadiamaps.com/styles/alidade_smooth_dark.json'); expect(k().o.zoom).toBe(16);
      });
      it('zoomen følger neste sving, ett trinn under Leaflets (v1.218.847)', async () => {
        await på(); await østover(); expect(sist().zoom).toBe(16); expect(sist().zoom).toBe(k().o.zoom);   // langt til svingen: 17 her, 16 der
        for (let m = 0; m <= 185; m += 5) { await tikk(p(m), 4); spill(); } expect(sist().zoom).toBe(17.5); const d = k().kamera.filter(x => 'bearing' in x && 'zoom' in x); expect(d.length).toBeGreaterThan(0); expect(k().kamera.filter(x => 'bearing' in x && !('zoom' in x))).toEqual([]);
      });
      it('ny rute tegnes i gangkartet', async () => { await på(); const f = JSON.stringify(k().kilder.gang.data); for (const s of [7, 3, 1, 1]) await tikk(p(80, -60), s); expect(JSON.stringify(k().kilder.gang.data)).not.toBe(f); });
      it('🛣 viser samme kart på skrå og tilbake, og slår på 🧭 når den er av', async () => {
        ml.modus = 'klar'; knapp('gate').click(); await lastet(); await tikk(p(0)); expect(sist().pitch).toBe(55); expect(knapp('gate').title).toBe('Kartet rett ovenfra'); expect(stripe()).not.toContain('laster');
        knapp('gate').click(); expect(sist().pitch).toBe(0); expect(ml.kart.length).toBe(1); expect(k().fjernet).toBe(false);
      });
      it('kan det ikke lastes, dreier kartet under som før; på skrå sier den fra', async () => {
        await på('mangler'); expect(boks()).toBeNull(); await østover(); expect(kart.getBearing()).toBeCloseTo(270, 0); expect(stripe()).not.toContain('skrå');
        knapp('gate').click(); await lastet(); await tikk(p(0, 40)); expect(stripe()).toContain('kartet på skrå kunne ikke lastes'); expect(knapp('gate').title).toBe('Kartet på skrå');
      });
      it('svarer ikke kartet innen 8 s, ryddes det, og kartet under står', async () => {
        await på('tier'); expect(boks().classList.contains('laster')).toBe(true); vi.advanceTimersByTime(8100); await lastet(); expect(boks()).toBeNull(); expect(k().fjernet).toBe(true);
        await østover(); expect(kart.getBearing()).toBeCloseTo(270, 0);
      });
      it('lukker du mens det laster, kommer det ikke tilbake', async () => {
        await på('tier'); knapp('retning').click(); k().fyr('sourcedata', { tile: { state: 'loaded' } }); k().fyr('load'); await lastet(); expect(boks()).toBeNull(); expect(k().fjernet).toBe(true); await østover(); expect(k().kamera).toEqual([]);
      });
      it('kvoten brukt opp underveis: tilbake til kartet under, navigasjonen står', async () => {
        await på(); k().fyr('error', { error: { status: 404 } }); expect(boks()).not.toBeNull(); k().fyr('error', { error: { status: 429 } }); expect(boks()).toBeNull(); expect(stripe()).not.toBeNull();
        await østover(); expect(kart.getBearing()).toBeCloseTo(270, 0);
      });
      it('drar du i gangkartet, eier du det; våre egne bevegelser teller ikke', async () => {
        await på(); k().fyr('rotatestart', {}); expect(synlig('følg')).toBe(false); k().fyr('dragstart', { originalEvent: {} }); expect(synlig('følg')).toBe(true);
        const n = k().kamera.length; await østover(); expect(k().kamera.length).toBe(n); knapp('følg').click(); spill(); expect(opp()).toBeCloseTo(90, 0);
      });
      it('🛣 etter at du har dratt, vipper kartet uten å flytte det', async () => { await på(); k().fyr('dragstart', { originalEvent: {} }); knapp('gate').click(); expect(sist()).toEqual({ pitch: 55, duration: 400 }); });
      it('nekter leverandøren mens det laster, ventes det ikke ut', async () => { await på('tier'); k().fyr('error', { error: { status: 429 } }); await lastet(); expect(boks()).toBeNull(); expect(k().fjernet).toBe(true); });
      it('står du stille, sendes ikke ringen på nytt', async () => { await på(); await tikk(p(0)); const r = k().kilder.ring, f = vi.spyOn(r, 'setData'); await tikk(p(0)); expect(f).not.toHaveBeenCalled(); await tikk(p(3)); expect(f).toHaveBeenCalled(); });
      it('står retningen stille, gjør kartet det også', async () => { await på(); await østover(); const n = k().kamera.length; await tikk(p(0, 42)); spill(); k().kamera.slice(n).filter(x => 'bearing' in x).forEach(x => expect(Math.abs(((x.bearing % 360) + 360) % 360 - 90)).toBeLessThan(2)); expect(opp()).toBeCloseTo(90, 0); });
      it('svikter det på skrå, sies det; på nytt åpner det i den retningen kartet under står', async () => {
        await på(); knapp('gate').click(); k().fyr('error', { error: { status: 429 } }); await tikk(p(0)); expect(stripe()).toContain('kartet på skrå kunne ikke lastes'); expect(knapp('gate').title).toBe('Kartet på skrå'); await østover();
        knapp('gate').click(); await lastet(); expect(ml.kart.length).toBe(2); expect(((k().o.bearing % 360) + 360) % 360).toBeCloseTo(90, 0);
      });
      it('slår du av 🧭, er 🛣 av også', async () => { await på(); knapp('gate').click(); knapp('retning').click(); expect(knapp('gate').title).toBe('Kartet på skrå'); await på(); expect(sist().pitch).toBe(0); });
      it('kom ingen fliser, vises ikke et tomt kart: kartet under står', async () => { await på('tom'); expect(boks()).toBeNull(); expect(k().fjernet).toBe(true); await østover(); expect(kart.getBearing()).toBeCloseTo(270, 0); });
      it('fingrene når ikke kartet under', async () => { await på(); const f = vi.fn(); kart.getContainer().addEventListener('touchstart', f); boks().dispatchEvent(new Event('touchstart', { bubbles: true })); expect(f).not.toHaveBeenCalled(); });
      it('avslutter du, fjernes det', async () => { await på(); knapp('gang').click(); expect(boks()).toBeNull(); expect(k().fjernet).toBe(true); });
      describe('med Kartverket (v1.218.842)', () => {
        const KV = 'wms.geonorge.no/skwms1/wms.norges_grunnkart', url = () => k().o.style.sources.kart.tiles[0];
        beforeEach(async () => { const r = await import('../src/ui/kartReserve.js'); await r.settKartValg('kartverket', { fetchFn: async () => ({ ok: true, status: 200, headers: { get: () => 'image/png' } }) }); await tikk(p(0)); });
        it('grunnkartet vises mens Gangruta er åpen, og det vanlige kartet er tilbake når den lukkes (v1.218.845)', async () => { const g = () => document.querySelectorAll('.basemap-gang').length; expect(g()).toBe(1); knapp('gang').click(); expect(g()).toBe(0); expect(document.querySelectorAll('.basemap-kartverket').length).toBe(1); knapp('gang').click(); await tikk(p(0)); expect(g()).toBe(1); });
        it('🛣 er der, og viser det samme kartet på skrå og tilbake', async () => {
          ml.modus = 'klar'; expect(synlig('gate')).toBe(true); knapp('gate').click(); await lastet(); await tikk(p(0)); expect(url()).toContain(KV); expect(sist().pitch).toBe(55); expect(knapp('gate').title).toBe('Kartet rett ovenfra');
          await østover(); expect(opp()).toBeCloseTo(90, 0); knapp('gate').click(); expect(sist().pitch).toBe(0);
        });
        it('🧭 alene laster ikke kartmotoren: navnene blir ikke rettere av den', async () => { await på(); expect(ml.kart.length).toBe(0); await østover(); expect(kart.getBearing()).toBeCloseTo(270, 0); knapp('gate').click(); await lastet(); expect(ml.kart.length).toBe(1); });
        it('svikter det, sies det, og kartet under dreier', async () => { ml.modus = 'tom'; knapp('gate').click(); await lastet(); await tikk(p(0)); expect(stripe()).toContain('kartet på skrå kunne ikke lastes'); expect(boks()).toBeNull(); expect(synlig('gate')).toBe(true); });
      });
      it('er Stadia nede, vises Kartverket på skrå, og 🧭 alene prøver ikke', async () => {
        const r = await import('../src/ui/kartReserve.js'); await r.sjekkKart({ fetchFn: async () => ({ ok: false, status: 429 }) }); await på(); expect(ml.kart.length).toBe(0);
        knapp('gate').click(); await lastet(); expect(k().o.style.sources.kart.tiles[0]).toContain('wms.geonorge.no'); r._nullstill();
      });
    });
    it('uten kjent retning står kartet', async () => { knapp('retning').click(); await flush(); await tikk(p(0)); spill(); expect(kart.getBearing()).toBe(0); });
    it('avslutter du, er nord opp igjen', async () => { knapp('retning').click(); await flush(); await østover(); knapp('gang').click(); expect(kart.getBearing()).toBe(0); });
  });
  it('ny rute: kartet bygges ikke om, streken byttes, og det er fortsatt én prikk', async () => {
    knapp('gang').click(); await tikk(p(0)); const pane = document.querySelector('.leaflet-map-pane');
    for (const s of [7, 3, 1, 1]) await tikk(p(80, -60), s);
    expect(ruter.kall.length).toBe(2); expect(document.querySelector('.leaflet-map-pane')).toBe(pane); expect(document.querySelectorAll('.bruker-prikk').length).toBe(1);
  });
  it('utenfor navigasjonen bygges kartet om når avgangen går, som før', () => {
    const n = { reise: 'R', gangPunkter: 3, avgått: false, forrige: '' }, a = sel.kartNøkkel(n);
    expect(sel.kartNøkkel({ ...n, avgått: true, forrige: a })).not.toBe(a); expect(sel.kartNøkkel({ ...n, gangPunkter: 4, forrige: a })).not.toBe(a);
    expect(sel.kartNøkkel({ ...n, avgått: true, gangPunkter: 9, navigerer: true, forrige: a })).toBe(a); expect(sel.kartNøkkel({ ...n, reise: 'R2', navigerer: true, forrige: a })).not.toBe(a);
  });
  it('et GPS-hopp som ser ut som fart tar ikke ruta fra deg midt i navigasjonen', async () => {
    knapp('gang').click(); await tikk(p(0)); for (const m of [20, 45, 70, 95, 120]) await tikk(p(m), 2);   // 45 km/t
    expect(stripe()).toContain('til høyre');
  });
  it('bytter du avgang, lukkes navigasjonen', async () => {
    knapp('gang').click(); await tikk(p(0)); dep = lagAvgang('J2'); state.sel = dep; dep.serviceJourney.estimatedCalls.push(kall('Videre', p(5000, 5000), 30)); await tikk(p(0));
    expect(stripe()).toBeNull();
  });
});

describe('deg og neste sving i bildet, i Reisekort-formen (v1.218.847)', () => {
  // Telefonens mål: kartet 500 px, kortet dekker fra 250, knapperaden fra 430.
  const ekte = Element.prototype.getBoundingClientRect; let rk, kart;
  const boks = (t, b) => ({ top: t, bottom: b, left: 0, right: 390, x: 0, y: t, width: 390, height: b - t });
  beforeEach(async () => {
    { const { default: L } = await import('leaflet'); L.Browser.any3d = false; }   // uten animasjon: utsnittet er der med én gang
    rk = await import('../src/ui/reisekort.js'); sel.destroySelMap(); document.getElementById('v-selected').insertAdjacentHTML('beforeend', '<div id="s-content"></div>'); rk.aktiverReisekort(true, document, 'valgt');
    Element.prototype.getBoundingClientRect = function () { if (this.id === 'sel-map') return boks(0, 500); if (this.id === 'rk-ark') return document.querySelector('.rk-rad') ? boks(430, 500) : boks(250, 500); if (this.classList.contains('sel-gang-stripe')) return boks(10, 80); return ekte.call(this); };
    await tikk(p(0)); kart = sel._selKart(); kart.setView([p(0).lat, p(0).lon], 16, { animate: false }); knapp('gang').click(); vi.advanceTimersByTime(400); await tikk(p(0));
  });
  afterEach(() => { Element.prototype.getBoundingClientRect = ekte; rk.aktiverReisekort(false, document, 'valgt'); });
  const påKartet = ll => kart.latLngToContainerPoint([ll.lat, ll.lon]), fri = q => q.y > 80 && q.y < 430 && q.x > 0 && q.x < 390, SVING = p(200);
  it('nord opp: begge synlige over knapperaden hele veien til svingen, og kartet flyttes få ganger', async () => {
    const utsnitt = new Set(); for (let m = 5; m <= 195; m += 5) { await tikk(p(m), 4); await new Promise(r => setImmediate(r)); vi.advanceTimersByTime(300); expect(fri(påKartet(p(m))), 'du, ' + m + ' m: ' + påKartet(p(m)).y).toBe(true); if (m >= 100) expect(fri(påKartet(SVING)), 'svingen, ' + m + ' m').toBe(true); utsnitt.add(kart.getZoom() + '/' + kart.getCenter()); }
    expect(utsnitt.size).toBeLessThanOrEqual(5); expect(kart.getZoom()).toBeGreaterThanOrEqual(18);
  });
  it('får ikke svingen plass: du er i bildet, og kartet viser veien mot den, ikke bak deg', async () => {
    await new Promise(r => setImmediate(r)); vi.advanceTimersByTime(300); const q = påKartet(p(0)); expect(kart.getZoom()).toBe(17); expect(fri(q)).toBe(true); expect(q.y).toBeGreaterThan(300); expect(påKartet(SVING).y).toBeLessThan(80);
  });
  it('høy telefon, lang rett strekning: svingen kommer i bildet så snart den får plass', async () => {
    for (const k of ['clientHeight', 'offsetHeight']) Object.defineProperty(HTMLElement.prototype, k, { configurable: true, get: () => 844 });
    Element.prototype.getBoundingClientRect = function () { if (this.id === 'sel-map') return boks(0, 844); if (this.id === 'rk-ark') return document.querySelector('.rk-rad') ? boks(774, 844) : boks(394, 844); if (this.classList.contains('sel-gang-stripe')) return boks(10, 74); return ekte.call(this); };
    sel.destroySelMap(); resetApproach(); await tikk(p(-180)); kart = sel._selKart(); kart.setView([p(-180).lat, p(-180).lon], 16, { animate: false }); knapp('gang').click(); vi.advanceTimersByTime(400); await tikk(p(-180));
    expect(påKartet(SVING).y, 'for langt unna ennå').toBeLessThan(74); let sett = null;
    for (let m = -175; m <= 195; m += 5) { await tikk(p(m), 4); const a = påKartet(p(m)), b = påKartet(SVING), inne = q => q.y > 74 && q.y < 774; expect(inne(a), 'du, ' + m).toBe(true); if (inne(b) && sett == null) sett = m; if (sett != null) expect(inne(b), 'svingen, ' + m).toBe(true); }
    expect(sett).toBeLessThanOrEqual(-55);
  });
  it('🧭: du står på plassen din over knapperaden, med svingen i bildet', async () => {
    const L = (await import('leaflet')).default; L.Browser.any3d = true; const bilder = []; vi.stubGlobal('requestAnimationFrame', f => { bilder.push(f); return 1; }); vi.stubGlobal('DeviceOrientationEvent', undefined);
    knapp('retning').click(); await flush(); for (let m = 100; m <= 150; m += 5) { await tikk(p(m), 4); while (bilder.length) bilder.shift()(); }
    expect(fri(påKartet(p(150)))).toBe(true); expect(påKartet(p(150)).y).toBeGreaterThan(300); expect(påKartet(p(150)).y, '72 % av den frie delen, ikke av hele kartet').toBeLessThan(345); expect(fri(påKartet(SVING))).toBe(true); vi.unstubAllGlobals();
  });
  it('drar du i kartet, flytter ikke neste sving det', async () => { kart.fire('dragstart'); const c = kart.getCenter(), z = kart.getZoom(); await gåTil([60, 0], [190, 0]); expect(kart.getCenter()).toEqual(c); expect(kart.getZoom()).toBe(z); knapp('følg').click(); expect(fri(påKartet(p(190)))).toBe(true); });
  it('✕ er der bare i Gangruta, og tar deg tilbake til kortet', async () => {
    const html = document.documentElement.classList; expect(synlig('avslutt')).toBe(true); expect(html.contains('gang-apen')).toBe(true); expect(document.querySelector('.rk-rad')).not.toBeNull();
    knapp('avslutt').click(); await tikk(p(0)); expect(stripe()).toBeNull(); expect(synlig('avslutt')).toBe(false); expect(html.contains('gang-apen')).toBe(false); expect(document.querySelector('.rk-rad')).toBeNull();
    knapp('gang').click(); await tikk(p(0)); expect(synlig('avslutt'), 'andre gang').toBe(true);
  });
  it('forlater du skjermen, er menyen tilbake', () => { sel.destroySelMap(); expect(document.documentElement.classList.contains('gang-apen')).toBe(false); expect(document.querySelector('.rk-rad')).toBeNull(); });
});

describe('bilde av stoppet (v1.218.843)', () => {
  const info = (uten) => { const em = { Artist: { value: '<a>Kari Foto</a>' }, LicenseShortName: { value: 'CC BY 4.0' }, LicenseUrl: { value: 'https://l' }, DateTimeOriginal: { value: '2023-06-01 10:00' } }; delete em[uten]; return { query: { pages: { 1: { imageinfo: [{ thumburl: 'https://b/x.jpg', descriptionurl: 'https://side', extmetadata: em }] } } } }; };
  const lite = () => document.querySelector('.sel-gang-foto'), stort = () => document.querySelector('.sel-gang-stor'), plass = () => !!document.querySelector('.sel-gang-medfoto');
  const commons = () => foto.kall.filter(u => /commons/.test(u)).length;
  const ro = async () => { for (let i = 0; i < 6; i++) await flush(); };
  const bilde = globalThis.Image;
  beforeEach(async () => {
    const { _tømStoppbilder } = await import('../src/api/stoppbilder.js'); _tømStoppbilder();
    foto.liste = { sett: { 77: 'Stoppet.jpg' }, usett: {} }; foto.info = info(); foto.last = true; foto.kall.length = 0;
    globalThis.Image = class { set src(u) { Promise.resolve().then(() => foto.last ? this.onload() : this.onerror()); } };
    dep.quay = { ...dep.quay, stopPlace: { id: 'NSR:StopPlace:77' } };
  });
  afterEach(() => { globalThis.Image = bilde; });
  const åpne = async () => { knapp('gang').click(); await tikk(p(0)); await ro(); };

  it('hele veien: ikke på 300 m, på 200 m, stort og tilbake, og til framme', async () => {
    await åpne();
    expect(plass(), 'plassen er der fra start').toBe(true);
    await gåTil([0, 0], [100, 0]); await ro();
    expect(lite()).toBeNull(); expect(commons(), 'ingenting hentes før det trengs').toBe(0);
    await gåTil([100, 0], [200, 30]); await ro(); await tikk(p(200, 30));
    expect(lite().textContent).toBe('slik ser det ut'); expect(lite().querySelector('img').getAttribute('src')).toBe('https://b/x.jpg');
    const node = lite(); await tikk(p(200, 40)); expect(lite(), 'samme bilde, tegnes ikke på nytt').toBe(node);
    lite().click();
    expect(stort().textContent).toContain('tatt 2023'); expect(stort().textContent).toContain('Foto: Kari Foto · CC BY 4.0 · Wikimedia Commons');
    await tikk(p(200, 60)); expect(stort(), 'navigasjonen går videre under').not.toBeNull(); expect(stripe()).not.toBeNull();
    stort().querySelector('a').click(); expect(stort(), 'lisenslenka lukker ikke').not.toBeNull();
    stort().querySelector('img').click(); expect(stort()).toBeNull(); expect(lite()).not.toBeNull();
    await gåTil([200, 60], [200, 185]); expect(stripe()).toContain('Du er framme'); expect(lite()).not.toBeNull();
    lite().click(); vi.advanceTimersByTime(10_500); await tikk(p(200, 185));
    expect(stort(), 'lukkes med navigasjonen').toBeNull(); expect(commons()).toBe(1);
  });
  it.each([
    ['stoppet har ikke bilde', () => { foto.liste = { sett: { 5: 'Annet.jpg' } }; }, 0],
    ['uten fotograf', () => { foto.info = info('Artist'); }, 1],
    ['uten lisens', () => { foto.info = info('LicenseShortName'); }, 1],
    ['bildet lar seg ikke laste', () => { foto.last = false; }, 1],
  ])('%s: som før, og det spørres ikke om og om igjen', async (_, gjør, n) => {
    gjør(); await åpne(); await gåTil([200, 0], [200, 100]); await ro(); await tikk(p(200, 110)); await ro();
    expect(lite()).toBeNull(); expect(plass()).toBe(false); expect(commons()).toBe(n);
  });
  it('et bilde ingen har sett på, lover mindre', async () => {
    foto.liste = { sett: {}, usett: { 77: 'Stoppet.jpg' } }; await åpne(); await gåTil([200, 0], [200, 60]); await ro(); await tikk(p(200, 60)); expect(lite().textContent).toBe('bilde av stedet');
  });
  it('gammel posisjon: bildet står ikke', async () => {
    await åpne(); await gåTil([200, 0], [200, 60]); await ro(); await tikk(p(200, 60)); expect(lite()).not.toBeNull();
    await tikk(null, 20 * 60); expect(lite()).toBeNull();
  });
  it('en annen avgang fra et annet stopp: det gamle bildet er borte', async () => {
    await åpne(); await gåTil([200, 0], [200, 60]); await ro(); await tikk(p(200, 60)); expect(lite()).not.toBeNull();
    dep.quay = { ...dep.quay, stopPlace: { id: 'NSR:StopPlace:78' } }; await tikk(p(200, 62)); await ro();
    expect(lite()).toBeNull(); expect(plass()).toBe(false);
  });
});
