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
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] }); nå = T0; vi.setSystemTime(nå);
  for (const [k, v] of [['clientWidth', 390], ['clientHeight', 500], ['offsetWidth', 390], ['offsetHeight', 500]]) Object.defineProperty(HTMLElement.prototype, k, { configurable: true, get: () => v });
  Element.prototype.scrollIntoView = () => {};
  document.body.innerHTML = '<div id="v-selected"><div id="sel-map-wrap"><div id="sel-map" class="map-mini"></div><button id="sel-map-expand"></button></div></div>';
  ruter.kall.length = 0; ruter.hold = null; resetApproach();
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
