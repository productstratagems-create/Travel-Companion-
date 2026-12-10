import { describe, it, expect, beforeEach } from 'vitest';
import { hvorErDu } from '../src/geo.js';
import { state } from '../src/state.js';

const NOW = 1_800_000_000_000;
const sett = (lat, lon) => { state.homeLL = { lat, lon }; state.posAcc = 15; };
describe('ro i hvorErDu().ll (steg 5)', () => {
  beforeEach(() => { state.homeLL = null; state.walkFromLL = null; hvorErDu(NOW); });
  it('skjelving på 10 m flytter ikke ll, men gps følger bokstavelig', () => {
    sett(59.9, 10.75); const a = hvorErDu(NOW).ll;
    sett(59.90009, 10.75); const b = hvorErDu(NOW + 1000);     // ca. 10 m
    expect(b.ll).toEqual(a); expect(b.gps.lat).toBe(59.90009);
  });
  it('en tydelig flytting (150 m) som varer, flytter ll — først etter 8 s', () => {
    sett(59.9, 10.75); hvorErDu(NOW);
    sett(59.9014, 10.75);
    expect(hvorErDu(NOW + 2000).ll.lat).toBe(59.9);
    expect(hvorErDu(NOW + 11000).ll.lat).toBe(59.9014);
  });
  it('valgt sted vinner, og uten GPS er ll null', () => {
    sett(59.9, 10.75); state.walkFromLL = { lat: 60, lon: 11 };
    expect(hvorErDu(NOW).ll).toEqual({ lat: 60, lon: 11 });
    state.walkFromLL = null; state.homeLL = null; expect(hvorErDu(NOW).ll).toBeNull();
  });
});
