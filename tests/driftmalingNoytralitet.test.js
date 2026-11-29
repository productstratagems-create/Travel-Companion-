/* ATFERDSNØYTRALITET OG FEILSIKKERHET for drift-målingen (#809, v1.218.336).
 * Samme fikssekvens gjennom geo.js (og gangrute-nøkkelen i approach.js) med målingen av, på og kastende → IDENTISK. */
import { describe, it, expect, afterEach, vi } from 'vitest';

const state = { walkOvr: null, statLL: {}, homeLL: null, dIdx: 0, nearestStation: null, nearestStations: [], gpsError: null, posAt: null,
                posAsked: false, posAcc: null, posRejAt: null, posTrail: [], posTrailLang: [], posJumpAt: null, posJumpM: null };
vi.mock('../src/state.js', () => ({ state, intervals: {} }));
vi.mock('../src/config.js', () => ({ default: { defaultWalkMinutes: 8, dirs: [{ key: 'out' }], api: { geocoderReverse: 'https://x/reverse', journeyPlanner: 'https://x/jp' } } }));
vi.mock('../src/ui/log.js', () => ({ logMsg: vi.fn() }));
const lager = new Map(), setKall = [];
vi.mock('../src/storage.js', () => ({ storage: { get: k => (lager.has(k) ? lager.get(k) : null), set: (k, v) => { setKall.push(k); lager.set(k, v); }, remove: k => { lager.delete(k); } } }));
const geocode = vi.fn(() => Promise.resolve({ json: () => Promise.resolve({ features: [{ properties: { name: 'Mortensrud', id: 'NSR:StopPlace:1', category: ['metroStation'] }, geometry: { coordinates: [10.82, 59.86] } }] }) }));
vi.mock('../src/api/http.js', () => ({ enturFetch: (...a) => geocode(...a) }));
const rute = vi.fn(() => Promise.resolve({ latlngs: [], src: 'test', metres: 100 }));
vi.mock('../src/api/walkApproach.js', () => ({ approachRoute: (...a) => rute(...a) }));
vi.mock('../src/api/route.js', () => ({ fetchFootRouteEntur: () => Promise.resolve(null) }));

const M = 1 / 111_320, T0 = Date.UTC(2026, 10, 2, 7, 0, 0);
const fix = (lat, lon, acc, ts) => ({ coords: { latitude: lat, longitude: lon, accuracy: acc }, timestamp: ts });
/** Stille med støy (krysser 11 m-cellen), gange, dårlig acc (forkastes), hopp (holdes tilbake), mange minutter så målingen faktisk foldes. Deterministisk. */
function sekvens() {
  const ut = []; let t = T0, lat = 59.8600, lon = 10.8200, s = 7;
  const r = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 2 ** 32 - 0.5;
  const slå = (dtMs, dLat, acc, støy = 0) => { t += dtMs; lat += dLat; ut.push(fix(lat + r() * støy * M, lon + r() * støy * M * 1.7, acc, t)); };
  for (let i = 0; i < 200; i++) slå(1000, 0, 8, 14);                      // 3+ minutter «stille» med 14 m støy
  for (let i = 0; i < 150; i++) slå(1000, 1.4 * M, 8, 3);                 // gange
  for (let i = 0; i < 40; i++) slå(900 + (i % 4) * 300, (i % 2 ? 1 : -1) * 5 * M, 70, 0);   // dårlig acc → ACC_GATE
  slå(2000, 3000 * M, 10); slå(1000, 0, 10); slå(1000, 0, 10); slå(1000, 0, 10);              // hopp
  for (let i = 0; i < 80; i++) slå(1000, 1.4 * M, 6, 2);
  return ut;
}
async function kjør({ måling, kaster = false }) {
  vi.resetModules(); lager.clear(); setKall.length = 0; geocode.mockClear(); rute.mockClear();
  Object.assign(state, { homeLL: null, nearestStation: null, nearestStations: [], gpsError: null, posAt: null, posAsked: false, posAcc: null, posRejAt: null, posTrail: [], posTrailLang: [], posJumpAt: null, posJumpM: null });
  if (måling) lager.set('t.memoryConsent', '1');
  if (kaster) vi.doMock('../src/api/driftmaling.js', () => ({ driftRå: () => { throw new Error('x'); }, driftAkseptert: () => { throw new Error('x'); }, driftHendelse: () => { throw new Error('x'); } }));
  else vi.doUnmock('../src/api/driftmaling.js');
  let cb, opts; vi.stubGlobal('navigator', { geolocation: { watchPosition: (ok, _f, o) => { cb = ok; opts = o; return 7; }, clearWatch: () => {} }, userAgent: 'Mozilla/5.0 (Linux; Android 14)', maxTouchPoints: 5 });
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(T0);   // appens Date.now() følger fiksenes tid (ekte drift skjer i sanntid)
  const geo = await import('../src/geo.js'); const ap = await import('../src/api/approach.js'); geo._nullstillFilter(); geo.locateUser(() => {}, () => {});
  const STOPP = { lat: 59.8650, lon: 10.8300 }; const seq = sekvens(); setKall.length = 0; let kasterUt = 0;
  for (const p of seq) { vi.setSystemTime(p.timestamp); try { cb(p); } catch { kasterUt++; } if (state.homeLL) ap.ensureApproach({ lat: state.homeLL.lat, lon: state.homeLL.lon }, STOPP); }
  const underCallback = [...setKall]; await new Promise(r => setTimeout(r, 0));
  const slutt = seq[seq.length - 1].timestamp + 1000, js = o => JSON.parse(JSON.stringify(o));
  return { ut: { posTrail: js(state.posTrail), posTrailLang: js(state.posTrailLang), homeLL: js(state.homeLL), posAt: state.posAt, posAcc: state.posAcc, posRejAt: state.posRejAt, posJumpAt: state.posJumpAt, posJumpM: state.posJumpM, gpsError: state.gpsError,
    nearest: js(state.nearestStation), geokodeKall: geocode.mock.calls.length, ruteKall: rute.mock.calls.length, ruteArgs: js(rute.mock.calls.map(c => [c[0], c[1]])), fart: geo.fartNå(slutt), framskrevet: geo.framskrevetPos(slutt), kasterUt }, underCallback, opts, geo, ap };
}
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.doUnmock('../src/api/driftmaling.js'); });

describe('samme sekvens: identisk med målingen av, på og kastende', () => {
  it('posisjonsbehandling, geokodekall OG gangrutekall (antall og argumenter) er dypt like', async () => {
    const av = await kjør({ måling: false }), på = await kjør({ måling: true }), ka = await kjør({ måling: true, kaster: true });
    expect(av.ut.geokodeKall).toBeGreaterThan(0); expect(av.ut.ruteKall).toBeGreaterThan(3);   // støyen krysser 11 m-celler: målingen har noe å telle
    expect(på.ut).toEqual(av.ut); expect(ka.ut).toEqual(av.ut);
    expect(ka.ut.kasterUt).toBe(0);
  });
  it('målingen teller faktisk noe på den sekvensen (ellers beviser likheten ingenting), og viser at stille minutter har walkKey-endringer', async () => {
    const på = await kjør({ måling: true });
    const dm = await import('../src/api/driftmaling.js'); dm.skrivDrift();
    const s = dm.driftStatistikk(T0 + 3_600_000), stille = s.perNettoForflytning['under 5 m'], alle = Object.values(s.perNettoForflytning);
    expect(alle.reduce((a, t) => a + t.antallMinutter, 0)).toBeGreaterThan(2);
    expect(JSON.stringify(s)).toContain('walkKeyEndringer'); expect(på.ut.ruteKall).toBeGreaterThan(0);
  });
  it('ingen synkron lagring i GPS-veien: samme lagringskall med og uten måling; t.driftmaling skrives først ved skjult side', async () => {
    const på = await kjør({ måling: true }), av = await kjør({ måling: false });
    expect(på.underCallback).toEqual(av.underCallback); expect(på.underCallback).not.toContain('t.driftmaling');
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    expect(lager.has('t.driftmaling')).toBe(true);
  });
  it('watchPosition-alternativene er uendret; frosset pos kaster ikke', async () => {
    const r = await kjør({ måling: true }); expect(r.opts).toEqual({ enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 });
    vi.resetModules(); lager.clear(); lager.set('t.memoryConsent', '1'); let cb; vi.stubGlobal('navigator', { geolocation: { watchPosition: ok => { cb = ok; return 7; }, clearWatch: () => {} } });
    const geo = await import('../src/geo.js'); geo._nullstillFilter(); geo.locateUser(() => {}, () => {});
    expect(() => cb(Object.freeze({ coords: Object.freeze({ latitude: 59.86, longitude: 10.82, accuracy: 8 }), timestamp: T0 }))).not.toThrow();
  });
});
