/** v1.218.774: forrangen mellom avgang/ankomst-knappen og det skjulte kartfokus-valget i Fokus-kartet. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { kartRammeValg, ANKOMST_UKJENT_TEKST } from '../src/ui/fokusKart.js';
describe('kartRammeValg', () => {
  it('REPRODUKSJON: i Fokus vinner siden, selv med et gammelt «spor»-valg (før: kartfokus ble rammet og ⇥ gjorde ingenting)', () => {
    expect(kartRammeValg({ fkAkt: true, side: 'ankomst', harAnkomst: true, kartFokus: 'spor' })).toBe('ankomst');
    expect(kartRammeValg({ fkAkt: true, side: 'avgang', harAnkomst: true, kartFokus: 'spor' })).toBe('avgang');
  });
  it('tabell: ankomst uten kjent linje gir avgang (aldri tomt kart); utenfor Fokus er det som før', () => {
    for (const kf of ['oversikt', 'gang', 'spor']) for (const ha of [true, false]) {
      expect(kartRammeValg({ fkAkt: true, side: 'ankomst', harAnkomst: ha, kartFokus: kf })).toBe(ha ? 'ankomst' : 'avgang');
      expect(kartRammeValg({ fkAkt: true, side: 'avgang', harAnkomst: ha, kartFokus: kf })).toBe('avgang');
      expect(kartRammeValg({ fkAkt: false, side: 'ankomst', harAnkomst: ha, kartFokus: kf })).toBe(kf === 'oversikt' ? 'standard' : 'kartfokus');
    }
    expect(kartRammeValg()).toBe('standard');
  });
});
describe('koblingen i auto.js', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('rammen bruker forrangen; rKey har siden; kartfokus rammes bare når valget er «kartfokus»; lappen finnes', () => {
    expect(s).toContain("const _rv = kartRammeValg({ fkAkt: _fkAkt, side: _kartSide, tilgjengelige: _sideTilgNå, kartFokus: _kartFokus });");
    expect(s).toContain("const _fr = _rv === 'kartfokus' ? fokusRamme(_kartFokus, _fokusData()) : null;");
    expect(s).toContain("(_trinn !== 'avgang' ? '|side:' + _trinn : '')");
    expect(ANKOMST_UKJENT_TEKST).toMatch(/Ankomst ukjent/);
  });
});
