// «Tilbudet rundt deg»: ett symbol pr. transportmiddel = nærmeste stopp som har det. Konstruerte data (bygd og storby).
import { describe, it, expect } from 'vitest';
import { tilbudPerModus } from '../../src/views/reise/tilbud.js';

const NÅ = Date.parse('2026-12-07T08:00:00Z'), MIN = 60000;
const rad = (id, kode, modus, min) => ({ id, linje: { code: kode, modus }, nesteMs: NÅ + min * MIN });
const stopp = (id, navn, gangMin, rader, gangM = gangMin * 80) => ({ id, navn, lat: 59.9, lon: 10.8, gangMin, gangM, rader });
const OK = { kind: 'ok', usable: true, grå: false, acc: 10 };

describe('tilbudPerModus', () => {
  const by = [
    stopp('A', 'Bussen', 2, [rad('a1', '73', 'bus', 2), rad('a2', '76', 'bus', 6)]),
    stopp('B', 'Trikken', 5, [rad('b1', '11', 'tram', 4), rad('b2', '73', 'bus', 1)]),
    stopp('C', 'Stasjonen', 10, [rad('c1', '3', 'metro', 3), rad('c2', 'L1', 'rail', 9)]),
  ];
  it('nærmeste stopp pr. modus, med neste avgang derfra; nærmest først', () => {
    const t = tilbudPerModus(by, { posisjon: OK, nå: NÅ });
    expect(t.map(x => [x.modus, x.stoppId])).toEqual([['bus', 'A'], ['tram', 'B'], ['metro', 'C'], ['rail', 'C']]);
    expect(t[0]).toMatchObject({ linje: '73', min: 2, radId: 'a1', gangMin: 2, gåOm: 0, rekker: 'rekker' });
  });
  it('bussen på det fjerne stoppet B (1 min) vinner IKKE: nærmeste stopp teller, ikke tidligste avgang', () => {
    expect(tilbudPerModus(by, { posisjon: OK, nå: NÅ }).find(x => x.modus === 'bus').stoppId).toBe('A');
  });
  it('uavhengig av rekkefølgen på stoppene', () => {
    expect(tilbudPerModus([...by].reverse(), { posisjon: OK, nå: NÅ }).map(x => x.modus)).toEqual(tilbudPerModus(by, { posisjon: OK, nå: NÅ }).map(x => x.modus));
  });
  it('bygd: bare det som finnes (buss og tog) gir to symboler; ingen avganger gir tom liste', () => {
    const bygd = [stopp('X', 'Skolen', 6, [rad('x1', '210', 'bus', 20)]), stopp('Y', 'Stasjon', 14, [rad('y1', 'R10', 'rail', 55)])];
    expect(tilbudPerModus(bygd, { posisjon: OK, nå: NÅ }).map(x => x.modus)).toEqual(['bus', 'rail']);
    expect(tilbudPerModus([stopp('Z', 'Tomt', 3, [])], { posisjon: OK, nå: NÅ })).toEqual([]); expect(tilbudPerModus(null, { posisjon: OK, nå: NÅ })).toEqual([]);
  });
  it('tak: høyst `maks` symboler uansett hvor mange modi', () => {
    const mange = ['bus', 'tram', 'metro', 'rail', 'water', 'air', 'taxi'].map((m, i) => stopp('S' + i, 'S' + i, i + 1, [rad('r' + i, String(i), m, 5)]));
    expect(tilbudPerModus(mange, { posisjon: OK, nå: NÅ }).length).toBe(6); expect(tilbudPerModus(mange, { posisjon: OK, nå: NÅ, maks: 3 }).length).toBe(3);
  });
  it('rekker/gå om følger posisjon og gangtid; ukjent gangtid gir null og «vet-ikke»', () => {
    const s = [stopp('A', 'A', 10, [rad('a1', '3', 'metro', 4)]), stopp('B', 'B', null, [rad('b1', '5', 'bus', 4)])];
    const t = tilbudPerModus(s, { posisjon: OK, nå: NÅ });
    expect(t.find(x => x.modus === 'metro')).toMatchObject({ rekker: 'rekker-ikke', gåOm: -6 }); expect(t.find(x => x.modus === 'bus')).toMatchObject({ gangMin: null, gåOm: null, rekker: 'vet-ikke' });
  });
});
