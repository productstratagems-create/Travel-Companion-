// Elementene på kartet blinket: nøkkelen flippet på en avrundingskant for hver GPS-fiks (v1.218.395).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { mapKey, snapPos, snapMin, POS_HYST_M, kartGangNøkkel } from '../src/views/auto.js';

const stopp = { id: 'NSR:StopPlace:5717' };
// Står på en avrundingskant (lon 10.8205 → 10.820 / 10.821 ved tre desimaler) og jitter ±3 m
const jitter = i => ({ lat: 59.8498, lon: 10.8205 + (i % 2 ? 0.00002 : -0.00002) });

describe('kartnøkkelen er stabil mot GPS-jitter på en avrundingskant', () => {
  it('REPRODUKSJON: ren avrunding flipper nøkkelen for hver fiks (dette var feilen)', () => {
    const nøkler = new Set([0, 1, 2, 3, 4, 5].map(i => mapKey(stopp, jitter(i), [], [], null)));
    expect(nøkler.size).toBe(2);
  });
  it('med snapPos er nøkkelen den samme for alle fiksene', () => {
    let k = null; const nøkler = new Set();
    for (let i = 0; i < 6; i++) { k = snapPos(jitter(i), k); nøkler.add(mapKey(stopp, k, [], [], null)); }
    expect(nøkler.size).toBe(1);
  });
  it('men flytter du deg POS_HYST_M eller mer, byttes den (kartet følger deg)', () => {
    const a = snapPos({ lat: 59.8498, lon: 10.8205 }, null);
    const b = snapPos({ lat: 59.8498 + 0.0007, lon: 10.8205 }, a);   // ~78 m nord
    expect(b).not.toBe(a); expect(POS_HYST_M).toBeLessThan(78);
    expect(snapPos({ lat: 59.8498 + 0.0002, lon: 10.8205 }, a)).toBe(a);   // ~22 m: samme
    expect(snapPos(null, a)).toBeNull();
  });
  it('gangminutter: ±1 på en kant er ikke en endring, med mindre du har flyttet deg', () => {
    expect(snapMin(7, 8, false)).toBe(7); expect(snapMin(7, 6, false)).toBe(7);
    expect(snapMin(7, 9, false)).toBe(9);                 // ekte endring (f.eks. målt rute kom)
    expect(snapMin(7, 8, true)).toBe(8);                  // flyttet: ny verdi
    expect(snapMin(null, 8, false)).toBe(8);
    const nøkler = new Set([7, 8, 7, 8, 7].map((m, i) => kartGangNøkkel({ mins: i ? snapMin(7, m, false) : 7 }, null)));
    expect(nøkler.size).toBe(1);
  });
  it('tegningen bruker de stabile verdiene, og skjul-chipens modifikator overlever tegningen', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/const _kp = snapPos\(userPos, _keyPos\);/);
    expect(a).toMatch(/mapKey\(_stop, _kp, others, walkPts/);
    expect(a).toMatch(/kartGangNøkkel\(\{ mins: _gangSist\.g \}, \{ gangMin: _gangSist\.a \}\)/);
    expect(a).toMatch(/knapp\.className = 'auto-kart-chip' \+ \(kartChipSide\(lastHånd\(\)\) === 'høyre'/);
  });
});

describe('Rute-kartet bruker samme hysterese', () => {
  it('nøkkelen leser den stabile posisjonen, ikke avrundet rå posisjon', () => {
    const b = readFileSync('src/views/board.js', 'utf8');
    expect(b).toMatch(/_bKeyPos = snapPos\(pos, _bKeyPos\);/);
    expect(b).toMatch(/_bKeyPos \? _bKeyPos\.lat\.toFixed\(3\)/);
    expect(b).not.toMatch(/pos \? pos\.lat\.toFixed\(3\)/);
  });
});
