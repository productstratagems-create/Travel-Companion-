/* ⋮-MENYEN FÅR PLASS (v1.218.340). Rapportert 30.11: menyen ble for lang — «innstillinger» ble klippet av skjermkanten da kartet kom øverst. */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { plasserMeny, MENY_MARG, MENY_GAP } from '../src/ui/menyPlass.js';
const knapp = (top, h = 42) => ({ top, bottom: top + h });

describe('plasserMeny', () => {
  it('plass under: under knappen, uten maks-høyde', () => expect(plasserMeny(knapp(60), 480, 844)).toEqual({ side: 'under', maxHøyde: null }));
  it('ikke plass under, men over: OVER knappen (aldri oppå ⋮)', () => expect(plasserMeny(knapp(560), 480, 844)).toEqual({ side: 'over', maxHøyde: null }));
  it('plass på ingen av sidene: den siden med mest plass, med maks-høyde så menyen kan rulles', () => {
    const p = plasserMeny(knapp(300), 700, 667);                       // under: 667−348−8 = 311; over: 300−6−8 = 286
    expect(p).toEqual({ side: 'under', maxHøyde: 311 });
    expect(plasserMeny(knapp(400), 900, 667)).toEqual({ side: 'over', maxHøyde: 386 });   // under: 667−448−8 = 211; over: 386
  });
  it('grensene er eksakte: menyen som akkurat fyller plassen under står uten maks-høyde; én piksel mer får maks-høyde (rulles)', () => {
    const k = knapp(100), vindu = 844, ned = vindu - (k.bottom + MENY_GAP) - MENY_MARG;
    expect(plasserMeny(k, ned, vindu)).toEqual({ side: 'under', maxHøyde: null }); expect(plasserMeny(k, ned + 1, vindu)).toEqual({ side: 'under', maxHøyde: ned });
    const k2 = knapp(560), opp = k2.top - MENY_GAP - MENY_MARG;                               // under: for lite; over: akkurat plass → over, uten maks-høyde
    expect(plasserMeny(k2, opp, vindu)).toEqual({ side: 'over', maxHøyde: null }); expect(plasserMeny(k2, opp + 1, vindu).maxHøyde).not.toBe(null);
  });
  it('aldri negativ maks-høyde', () => expect(plasserMeny(knapp(5), 500, 40).maxHøyde).toBeGreaterThanOrEqual(0));
});
describe('koblet inn (kilde)', () => {
  it('toggleBoardMenu bruker plasserMeny og setter bottom/max-height; CSS ruller menyen', () => {
    const n = fs.readFileSync('src/ui/nav.js', 'utf8'), c = fs.readFileSync('src/style/board.css', 'utf8');
    expect(n).toContain('plasserMeny(r, menu.scrollHeight, window.innerHeight)'); expect(n).toContain("menu.style.maxHeight = p.maxHøyde + 'px'"); expect(n).toContain("p.side === 'over'");
    expect(c.slice(c.indexOf('.board-more-menu{'), c.indexOf('.board-more-item{'))).toMatch(/overflow-y:auto;overscroll-behavior:contain/);
    expect(c).toMatch(/\.board-more-menu #prefs-btn\{position:sticky;bottom:0;/);   // «innstillinger» alltid synlig, også når menyen rulles
  });
});
