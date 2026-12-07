// v1.218.188: kartregler — én zoomtrapp, én margin, én innramming.
import { describe, it, expect, vi } from 'vitest';
vi.mock('leaflet', () => ({ default: {} }));
vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: () => {} }));
import { readFileSync } from 'node:fs';
import { ZOOM, ramme } from '../src/ui/kartRamme.js';

const kart = h => { const kall = []; return { kall, getContainer: () => ({ clientHeight: h }),
  setView: (...a) => kall.push(['setView', ...a]), fitBounds: (...a) => kall.push(['fitBounds', ...a]) }; };

describe('trappen', () => {
  it('fem navngitte trinn, synkende', () => {
    expect(ZOOM).toEqual({ PLATTFORM: 18, GANG: 17, NÆRHET: 16, REISE: 15, RUTER: 14 });
  });
});

describe('ramme', () => {
  it('ett punkt: NÆRHET, aldri taket', () => {
    const m = kart(200); ramme(m, [[59.9, 10.7]], ZOOM.PLATTFORM);
    expect(m.kall[0]).toEqual(['setView', [59.9, 10.7], 16, { animate: false }]);
  });
  it('flere: kartets egen margin og trinnet som tak; animasjon bare når bedt', () => {
    const m = kart(200); ramme(m, [[1, 1], [2, 2]], ZOOM.GANG);
    expect(m.kall[0][2]).toEqual({ padding: [24, 24], maxZoom: 17, animate: false });
    const m2 = kart(200); ramme(m2, [[1, 1], [2, 2]], ZOOM.REISE, { animer: true, pad: 50 });
    expect(m2.kall[0][2]).toEqual({ padding: [50, 50], maxZoom: 15, animate: true });
  });
  it('bunn (flate over kartets nedre del): flere punkter får ekstra padding nederst; ett punkt løftes opp; uten bunn uendret', () => {
    const m = kart(200); ramme(m, [[1, 1], [2, 2]], ZOOM.GANG, { bunn: 180 });
    expect(m.kall[0][2]).toEqual({ paddingTopLeft: [24, 24], paddingBottomRight: [24, 204], maxZoom: 17, animate: false });
    const e = kart(200); e.panBy = (...a) => e.kall.push(['panBy', ...a]); ramme(e, [[59.9, 10.7]], ZOOM.GANG, { bunn: 180 }); expect(e.kall[1]).toEqual(['panBy', [0, 90], { animate: false }]);
    const u = kart(200); u.panBy = (...a) => u.kall.push(['panBy', ...a]); ramme(u, [[59.9, 10.7]], ZOOM.GANG); expect(u.kall).toHaveLength(1); const n = kart(200); ramme(n, [[1, 1], [2, 2]], ZOOM.GANG, { bunn: 0 }); expect(n.kall[0][2].padding).toEqual([24, 24]);
  });
  it('tomt: ingenting', () => {
    const m = kart(200); expect(ramme(m, [], ZOOM.GANG)).toBe(false); expect(m.kall).toEqual([]);
  });
});

describe('ingen kart velger sitt eget tall', () => {
  const filer = ['board', 'selected', 'track', 'plan', 'leisure', 'settings'].map(f => 'src/views/' + f + '.js');
  it('ingen maxZoom-tall og ingen faste px-marginer i skjermene', () => {
    filer.forEach(f => {
      const s = readFileSync(f, 'utf8');
      expect([f, s.match(/maxZoom: \d+/g)]).toEqual([f, null]);
      expect([f, s.match(/padding: \[\d+, \d+\]/g)]).toEqual([f, null]);
      expect([f, s.match(/setView\([^)]*, 1\d\)/g)]).toEqual([f, null]);
    });
  });
});

describe('ramme: flater over kartet (v1.218.384)', () => {
  it('topp og høyre blir padding, så pillene øverst og etikettene til høyre ikke dekker punktene', () => {
    const kall = []; const map = { getContainer: () => ({ clientHeight: 500 }), fitBounds: (...a) => kall.push(a) };
    ramme(map, [[59.9, 10.8], [59.91, 10.81]], 17, { topp: 90, høyre: 150, bunn: 200 });
    const o = kall[0][1]; expect(o.paddingTopLeft[1]).toBe(60 + 90); expect(o.paddingBottomRight).toEqual([60 + 150, 60 + 200]); expect(o.maxZoom).toBe(17);
  });
});
