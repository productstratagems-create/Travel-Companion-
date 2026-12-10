import { describe, it, expect, beforeEach } from 'vitest';
import { walkMinsTo, hvorErDu } from '../src/geo.js';
import { state } from '../src/state.js';

const STOPP = { lat: 59.9045, lon: 10.75 };            // ca. 500 m nord
const sett = (lat, lon) => { state.homeLL = { lat, lon }; state.posAcc = 15; };
describe('gangtid regnes fra ro-punktet, ikke rå GPS (v1.218.440)', () => {
  beforeEach(() => { state.homeLL = null; state.walkFromLL = null; hvorErDu(Date.now() - 600000); });
  it('REPRODUKSJON: 10 m GPS-skjelving endrer ikke gangavstanden', () => {
    sett(59.9, 10.75); const a = walkMinsTo(STOPP);
    sett(59.90009, 10.75); const b = walkMinsTo(STOPP);       // ca. 10 m nærmere
    expect(b.dist).toBe(a.dist); expect(b.mins).toBe(a.mins);
  });
  it('en tydelig flytting slår igjennom etter at den har vart', () => {
    sett(59.9, 10.75); const a = walkMinsTo(STOPP);
    sett(59.9030, 10.75);                                     // ca. 330 m nærmere
    hvorErDu(Date.now() + 1000); const rett = walkMinsTo(STOPP);
    expect(rett.dist).toBe(a.dist);                           // < 8 s: ro-punktet står fast
    hvorErDu(Date.now() + 20000);
    expect(walkMinsTo(STOPP).dist).toBeLessThan(a.dist - 200);
  });
  it('valgt sted og eksplisitt «fra» er som før', () => {
    sett(59.9, 10.75); state.walkFromLL = { lat: 59.9040, lon: 10.75 };
    expect(walkMinsTo(STOPP).dist).toBeLessThan(120);
    expect(walkMinsTo(STOPP, { lat: 59.8955, lon: 10.75 }).dist).toBeGreaterThan(900);
  });
});
