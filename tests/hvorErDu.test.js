// Ett navn for «hvor du er» (v1.218.428): `hvorErDu()` i geo.js. Ingen skjerm leser `state.homeLL` / `state.walkFromLL` direkte.
// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { state } from '../src/state.js';
import { hvorErDu, settValgtSted, slettValgtSted } from '../src/geo.js'
import * as geoAlle from '../src/geo.js';

const NÅ = Date.UTC(2026, 11, 10, 8, 0);
beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); state.homeLL = null; state.walkFromLL = null; state.posAt = null; state.posAcc = null; state.gpsError = null; state.posAsked = true; });

describe('hvorErDu', () => {
  it('uten posisjon: alt null, ingen kilde', () => {
    const h = hvorErDu(NÅ);
    expect(h.ll).toBeNull(); expect(h.gps).toBeNull(); expect(h.valgt).toBeNull(); expect(h.kilde).toBeNull();
  });
  it('bare GPS: ll = gps, kilde gps, nøyaktighet og alder', () => {
    state.homeLL = { lat: 59.85, lon: 10.82 }; state.posAcc = 12; state.posAt = NÅ - 4000;
    const h = hvorErDu(NÅ);
    expect(h.ll).toEqual(state.homeLL); expect(h.gps).toEqual(state.homeLL); expect(h.valgt).toBeNull();
    expect(h.kilde).toBe('gps'); expect(h.nøyaktighetM).toBe(12); expect(h.alderMs).toBe(4000);
  });
  it('REPRODUKSJON: valgt sted vinner `ll`, men fysisk GPS beholdes i `gps`', () => {
    state.homeLL = { lat: 59.85, lon: 10.82 }; state.posAt = NÅ;
    settValgtSted({ lat: 60.39, lon: 5.32 });
    const h = hvorErDu(NÅ);
    expect(h.ll).toEqual({ lat: 60.39, lon: 5.32 }); expect(h.gps).toEqual({ lat: 59.85, lon: 10.82 }); expect(h.valgt).toEqual({ lat: 60.39, lon: 5.32 });
    expect(h.kilde).toBe('valgt');
    expect(geoAlle.userLL).toBeUndefined(); expect(geoAlle.startPunkt).toBeUndefined();   // de gamle navnene er borte (steg 7)
    slettValgtSted(); expect(hvorErDu(NÅ).kilde).toBe('gps');
  });
  it('kvalitet og grå kommer fra posState/posGrå, ett sted', () => {
    state.homeLL = { lat: 59.85, lon: 10.82 }; state.posAt = NÅ - 10 * 60000; state.posAcc = 10;
    const h = hvorErDu(NÅ);
    expect(typeof h.kvalitet).toBe('string'); expect(h.grå).toBe(true);   // 10 min gammel posisjon er grå
  });
});

function filer(dir, ut = []) {
  for (const n of readdirSync(dir)) { const f = join(dir, n); if (statSync(f).isDirectory()) filer(f, ut); else if (f.endsWith('.js')) ut.push(f); }
  return ut;
}
describe('håndheving', () => {
  it('ingen fil utenfor geo.js leser eller skriver `state.homeLL` / `state.walkFromLL` direkte', () => {
    const TILLATT = new Set(['src/geo.js', 'src/state.js']);   // geo.js eier tilstanden
    const brudd = [];
    for (const f of filer('src')) {
      if (TILLATT.has(f.replace(/\\/g, '/'))) continue;
      const kode = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      kode.split('\n').forEach((l, i) => { if (/state\.(homeLL|walkFromLL)\b/.test(l)) brudd.push(f + ':' + (i + 1)); });
    }
    expect(brudd).toEqual([]);
  });
});

// ── v1.218.429: fart og testposisjon er også en del av «hvor du er» ──
import { fartFakta } from '../src/geo.js';
import { settTestPos, slettTestPos } from '../src/api/testPos.js';

describe('fart i hvorErDu', () => {
  it('REPRODUKSJON: fartMS, iFart og gangGjelder kommer fra ett sted', () => {
    const h = hvorErDu(NÅ);
    expect(h).toHaveProperty('fartMS'); expect(h).toHaveProperty('iFart'); expect(h).toHaveProperty('gangGjelder');
  });
  it('fartFakta er ren: terskelen er den samme som i api/ombord.js (≈ 10 km/t)', () => {
    expect(fartFakta(null, false)).toEqual({ fartMS: null, iKjøretøy: false, iFart: false, gangGjelder: true });
    expect(fartFakta(1.2, false)).toMatchObject({ iFart: false, gangGjelder: true });         // gange
    expect(fartFakta(8, false)).toMatchObject({ iFart: true, gangGjelder: false });           // buss/tog: gangtid gjelder ikke
    expect(fartFakta(8, true)).toMatchObject({ iFart: true, gangGjelder: true });             // valgt sted: gangtid gjelder uansett
  });
  it('uten posisjonsfilter er farten ukjent, og gangtid gjelder', () => {
    const h = hvorErDu(NÅ);
    expect(h.fartMS).toBeNull(); expect(h.iFart).toBe(false); expect(h.gangGjelder).toBe(true);
  });
});

describe('testposisjon som kilde', () => {
  it('REPRODUKSJON: kilde er «test» mens testposisjonen er på, og navnet følger med', () => {
    state.homeLL = { lat: 60.39, lon: 5.32 };
    settTestPos({ navn: 'Bergen, Byparken', lat: 60.39, lon: 5.32 });
    const h = hvorErDu(NÅ);
    expect(h.kilde).toBe('test'); expect(h.test).toMatchObject({ navn: 'Bergen, Byparken' });
    settValgtSted({ lat: 59.9, lon: 10.7 });
    expect(hvorErDu(NÅ).kilde).toBe('valgt');                 // valgt sted vinner `ll` også over testposisjon
    slettValgtSted(); slettTestPos();
    expect(hvorErDu(NÅ).kilde).toBe('gps'); expect(hvorErDu(NÅ).test).toBeNull();
  });
});

describe('håndheving: fart og testposisjon leses via hvorErDu', () => {
  it('ingen fil utenfor geo.js kaller fartNå()', () => {
    const brudd = [];
    for (const f of filer('src')) {
      if (f.replace(/\\/g, '/') === 'src/geo.js') continue;
      const kode = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      kode.split('\n').forEach((l, i) => { if (/\bfartNå\(/.test(l)) brudd.push(f + ':' + (i + 1)); });
    }
    expect(brudd).toEqual([]);
  });
  it('testStripe leser testposisjonen fra hvorErDu', () => {
    expect(readFileSync('src/ui/testStripe.js', 'utf8')).toMatch(/hvorErDu\(\)\.test/);
  });
});

import { readFileSync as _les } from 'node:fs';
describe('steg 7: ingen bruker de gamle navnene', () => {
  it('ingen kode i src kaller userLL() eller startPunkt()', () => {
    for (const f of ['src/views/auto.js', 'src/views/track.js', 'src/views/selected.js', 'src/views/board.js', 'src/brukertilstand.js']) expect(_les(f, 'utf8'), f).not.toMatch(/(?<![\w.])(userLL|startPunkt)\(\)/);
  });
  it('geo.js definerer dem ikke lenger', () => { expect(_les('src/geo.js', 'utf8')).not.toMatch(/export function (userLL|startPunkt)\b/); });
  it('hvorErDu().start: valgt sted > kontekst > GPS', () => {
    settValgtSted({ lat: 60.39, lon: 5.32 }); expect(hvorErDu(NÅ).start).toEqual({ lat: 60.39, lon: 5.32 }); slettValgtSted();
    expect(hvorErDu(NÅ).start).toEqual(hvorErDu(NÅ).gps);
  });
});
