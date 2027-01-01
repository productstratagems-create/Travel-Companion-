// v1.218.834 — telefonens retning (kompass) og når den gjelder.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { retningFra, nøyaktighetFra, glatt, velgKurs, KOMPASS_MAKS_UNØYAKTIGHET, GPS_FORETREKKES_MS } from '../src/kompass.js';
import { lagKompassLytter } from '../src/ui/kompassLytter.js';

describe('retningFra', () => {
  it('iOS: webkitCompassHeading; absolutt alpha speilvendes; relativ alpha og tomt gir null', () => {
    expect(retningFra({ webkitCompassHeading: 90 })).toBe(90);
    expect(retningFra({ webkitCompassHeading: 365 })).toBe(5);
    expect(retningFra({ absolute: true, alpha: 90 })).toBe(270);   // alpha er mot klokka, retning med klokka
    expect(retningFra({ absolute: false, alpha: 90 })).toBeNull(); expect(retningFra({})).toBeNull(); expect(retningFra(null)).toBeNull();
  });
  it('nøyaktighet: tall, null når den mangler, uendelig dårlig når iOS sier ugyldig (negativt)', () => { expect(nøyaktighetFra({ webkitCompassAccuracy: 15 })).toBe(15); expect(nøyaktighetFra({ webkitCompassAccuracy: -1 })).toBe(Infinity); expect(velgKurs({ kompass: 80, nøyaktighet: nøyaktighetFra({ webkitCompassAccuracy: -1 }), gps: 200, fartMS: 0 }).kilde).toBe('gps'); expect(nøyaktighetFra({})).toBeNull(); });
});
describe('glatt', () => {
  it('jevner ut og hopper ikke over 359→1', () => {
    expect(glatt(null, 100)).toBe(100); expect(glatt(100, 140, 0.25)).toBe(110);
    const g = glatt(359, 3, 0.5); expect(g).toBe(1);   // 359 → 3 er +4, ikke −356
    expect(glatt(10, 350, 0.5)).toBe(0);
    expect(glatt(50, NaN)).toBe(50); expect(glatt(null, NaN)).toBeNull();
  });
});
describe('velgKurs', () => {
  it('står/sakte og godt kompass → kompass', () => { expect(velgKurs({ kompass: 80, nøyaktighet: 10, gps: 200, fartMS: 0.3 })).toEqual({ kurs: 80, kilde: 'kompass' }); });
  it('går fort → GPS vinner over kompasset', () => { expect(velgKurs({ kompass: 80, nøyaktighet: 10, gps: 200, fartMS: GPS_FORETREKKES_MS + 0.5 })).toEqual({ kurs: 200, kilde: 'gps' }); });
  it('grensen: akkurat 1 m/s er ikke «fort»', () => { expect(velgKurs({ kompass: 80, gps: 200, fartMS: GPS_FORETREKKES_MS }).kilde).toBe('kompass'); });
  it('dårlig kompass → GPS; akkurat på grensen er OK', () => {
    expect(velgKurs({ kompass: 80, nøyaktighet: KOMPASS_MAKS_UNØYAKTIGHET + 1, gps: 200, fartMS: 0 })).toEqual({ kurs: 200, kilde: 'gps' });
    expect(velgKurs({ kompass: 80, nøyaktighet: KOMPASS_MAKS_UNØYAKTIGHET, gps: 200, fartMS: 0 }).kilde).toBe('kompass');
  });
  it('ukjent nøyaktighet regnes som brukbar; uten noe → ingen kurs; bare GPS → GPS', () => {
    expect(velgKurs({ kompass: 80, gps: null, fartMS: 0 }).kilde).toBe('kompass');
    expect(velgKurs({})).toEqual({ kurs: null, kilde: null }); expect(velgKurs({ gps: 10 })).toEqual({ kurs: 10, kilde: 'gps' });
  });
});
describe('lagKompassLytter', () => {
  const vinduet = () => { const l = {}; return { l, addEventListener: vi.fn((h, f) => { l[h] = f; }), removeEventListener: vi.fn((h) => { delete l[h]; }) }; };
  it('iOS: ber om tillatelse; gitt → lytter, retning glattes; stopp fjerner lytteren', async () => {
    const w = vinduet(); const DOE = { requestPermission: vi.fn(() => Promise.resolve('granted')) };
    const k = lagKompassLytter(w, DOE);
    expect(await k.start()).toBe('gitt'); expect(DOE.requestPermission).toHaveBeenCalledTimes(1); expect(w.addEventListener).toHaveBeenCalledTimes(2);
    w.l.deviceorientation({ webkitCompassHeading: 90, webkitCompassAccuracy: 12 });
    expect(k.tilstand()).toMatchObject({ tillatelse: 'gitt', retning: 90, nøyaktighet: 12 });
    k.stopp(); expect(w.removeEventListener).toHaveBeenCalledTimes(2); expect(k.tilstand().retning).toBeNull();
  });
  it('avslått eller kaster → avslått, ingen lytter', async () => {
    for (const p of [() => Promise.resolve('denied'), () => Promise.reject(new Error('x'))]) {
      const w = vinduet(), k = lagKompassLytter(w, { requestPermission: p });
      expect(await k.start()).toBe('avslått'); expect(w.addEventListener).not.toHaveBeenCalled();
    }
  });
  it('Android (ingen requestPermission) → gitt; uten støtte → ikke støttet', async () => {
    const w = vinduet(); expect(await lagKompassLytter(w, {}).start()).toBe('gitt'); expect(w.addEventListener).toHaveBeenCalled();
    expect(await lagKompassLytter(null, null).start()).toBe('ikke støttet');
  });
  it('dobbel start legger ikke til lytter to ganger', async () => {
    const w = vinduet(), k = lagKompassLytter(w, {}); await k.start(); await k.start(); expect(w.addEventListener).toHaveBeenCalledTimes(2);
  });
});
describe('vedEndring (v1.218.837)', () => {
  it('høyst ett kall per skjermbilde, og ingen etter stopp', async () => {
    const win = new EventTarget(), bilder = []; let n = 0;
    const l = lagKompassLytter(win, function () {}, { vedEndring: () => n++, ramme: f => bilder.push(f) }); await l.start();
    const dreie = h => { const e = new Event('deviceorientation'); e.webkitCompassHeading = h; win.dispatchEvent(e); };
    dreie(10); dreie(20); dreie(30); expect(bilder.length).toBe(1); bilder.shift()(); expect(n).toBe(1);
    dreie(40); expect(bilder.length).toBe(1); l.stopp(); bilder.shift()(); expect(n).toBe(1);
  });
});
describe('kilde: selected.js', () => {
  const s = readFileSync('src/views/selected.js', 'utf8');
  it('kursen kommer fra velgKurs, lytteren stoppes ved slutt, og kompasset starter bare av trykk', () => {
    expect(s).toContain('gps: kursNå(state.posTrail), fartMS: h && h.fartMS }).kurs;');
    expect(s).toContain('kurs: _gangKurs(h), stoppNavn');
    expect(s).toContain('if (_gangKompass) { _gangKompass.stopp(); _gangKompass = null; }');
    expect(s).toContain('const l = lagKompassLytter(undefined, undefined, { vedEndring: _gangDreid }), svar = await l.start();');
  });
});
