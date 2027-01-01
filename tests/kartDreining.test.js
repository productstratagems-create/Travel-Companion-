// v1.218.838 — kartet dreier etter retningen din. Fortegnet måles på et ekte dreid kart (leaflet-rotate), ikke på formelen.
import { describe, it, expect, beforeEach } from 'vitest';

const { default: L } = await import('leaflet'); L.Browser.any3d = true;   // jsdom sier nei, og da gjør setBearing ingenting
const { createMap, userDot } = await import('../src/ui/map.js');
const { state } = await import('../src/state.js');

const HER = { lat: 59.9, lon: 10.7 };
let map;
beforeEach(() => {
  for (const [k, v] of [['clientWidth', 390], ['clientHeight', 700], ['offsetWidth', 390], ['offsetHeight', 700]]) Object.defineProperty(HTMLElement.prototype, k, { configurable: true, get: () => v });
  document.body.innerHTML = '<div><div id="k"></div></div>'; map = createMap(document.getElementById('k'), { expandable: true }); map.setView([HER.lat, HER.lon], 17, { animate: false });
});
/** Retningen på skjermen (0 = opp, 90 = høyre) fra kartets midte til et punkt `g` grader fra nord. */
const påSkjerm = g => {
  const r = g * Math.PI / 180, a = map.latLngToContainerPoint([HER.lat, HER.lon]), b = map.latLngToContainerPoint([HER.lat + Math.cos(r) * 0.001, HER.lon + Math.sin(r) * 0.001 / Math.cos(HER.lat * Math.PI / 180)]);
  return (Math.atan2(b.x - a.x, a.y - b.y) * 180 / Math.PI + 360) % 360;
};
const grader = el => ((Number(/rotate\((-?[\d.]+)deg\)/.exec(el.style.transform)[1]) % 360) + 360) % 360;

const { nesteDreining, dinPlass, retningPåSkjerm, DØDSONE_GRADER } = await import('../src/kartDreining.js');
/** Kjør til kartet står. */
const kjør = (dreining, kurs) => { let n = { dreining, beveger: false }, spor = []; for (let i = 0; i < 200; i++) { n = nesteDreining({ ...n, kurs }); spor.push(n.dreining); if (!n.beveger) break; } return { ...n, spor }; };
describe('nesteDreining', () => {
  it('ender med kursen rett opp', () => { for (const k of [0, 30, 90, 200, 350]) expect(Math.min(retningPåSkjerm(k, kjør(150, k).dreining), 360 - retningPåSkjerm(k, kjør(150, k).dreining))).toBeCloseTo(0, 6); });
  it('står stille innenfor dødsonen, men fullfører en dreining som er i gang', () => {
    expect(DØDSONE_GRADER).toBe(8); expect(nesteDreining({ dreining: 0, kurs: 7 })).toEqual({ dreining: 0, beveger: false }); expect(nesteDreining({ dreining: 0, kurs: 9 }).beveger).toBe(true);
    expect(nesteDreining({ dreining: 0, kurs: 7, beveger: true }).beveger).toBe(true);
  });
  it('korteste vei forbi nord', () => { const { spor } = kjør(5, 15); expect(spor.every(d => d >= 344 || d <= 5)).toBe(true); });
  it('mykt: aldri mer enn en femdel av resten per bilde', () => { expect(nesteDreining({ dreining: 0, kurs: 270 }).dreining).toBeCloseTo(18, 6); });
  it('uten kurs: kartet blir stående', () => { expect(nesteDreining({ dreining: 33, kurs: null, beveger: true })).toEqual({ dreining: 33, beveger: false }); });
});
it('dinPlass: midt i bredden, i nedre del, under stripa', () => { expect(dinPlass({ bredde: 390, høyde: 700 })).toEqual({ x: 195, y: 504 }); expect(dinPlass({ bredde: 390, høyde: 700, topp: 100 })).toEqual({ x: 195, y: 532 }); });

it('kartet er posisjonert også når formen byttes etter at det ble laget (ellers ligger lagene 16 px feil)', async () => {
  const { readFileSync } = await import('node:fs'); expect(readFileSync('src/style/base.css', 'utf8')).toContain(':where(.leaflet-container){position:relative}');
});
describe('fortegnet på et dreid kart', () => {
  it('kjeglen peker dit kursen faktisk går på skjermen', () => {
    map.setBearing(40); expect(map.getBearing()).toBeCloseTo(40, 3);
    const lag = L.layerGroup().addTo(map); Object.assign(state, { homeLL: HER, posAt: Date.now(), posAcc: 8, walkFromLL: null });
    userDot(lag, HER, { kurs: () => 90 });
    expect(Math.abs(grader(document.querySelector('.bruker-kjegle')) - påSkjerm(90))).toBeLessThan(2);
  });
  it('nåla på «Nord opp» peker mot nord på skjermen', () => {
    map.setBearing(40); expect(map.getBearing()).toBeCloseTo(40, 3);
    const nål = [...document.querySelectorAll('svg')].find(s => s.style.transform.includes('rotate'));
    expect(Math.abs(grader(nål) - påSkjerm(0))).toBeLessThan(2);
  });
});
