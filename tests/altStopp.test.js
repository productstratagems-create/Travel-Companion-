// Alternativstoppet på kartet (v1.218.415): ikke en gangrute til et fjernt stopp når samme linje og retning går like tidlig fra hovedstoppet.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { velgAltRad } from '../src/altStopp.js';

const rad = (linje, front, ms, o = {}) => ({ d: { lines: [{ id: linje }], frontText: front }, ms, call: o.fra ? { _fra: o.fra } : {}, rekk: o.rekk || null });
const linjeId = r => r.d.lines[0].id;
const gjelder = () => true;
const NABO = { id: 'NSR:far', name: 'Fjernt stopp' };

// Bildet: ved Mortensrud går 74 «nå» og 76 snart; det fjerne stoppet har en 74 litt senere.
const HOVED74 = rad('RUT:74', 'Helsfyr', 1000);
const HOVED76 = rad('RUT:76', 'Oslo bussterminal', 1100);
const FJERN74 = rad('RUT:74', 'Helsfyr', 1300, { fra: NABO });

// Slik valgte koden før: første rad fra et annet stopp, uten å se på hovedstoppet.
const gammel = rekker => rekker.find(r => { const f = r.rekk ? r.rekk.stopp : r.call && r.call._fra; return f && gjelder(f.id || f.navn || f.name, linjeId(r)); });

describe('alternativstoppet på kartet', () => {
  it('REPRODUKSJON: samme linje og retning går tidligere fra hovedstoppet → ingen gangrute til det fjerne stoppet', () => {
    const rader = [HOVED74, HOVED76, FJERN74];
    expect(gammel(rader)).toBe(FJERN74);                                 // slik det var: fjernt stopp valgt
    expect(velgAltRad(rader, { gjelder, linjeId })).toBeNull();          // nå: ingen
  });
  it('en annen linje fra nabostoppet er et ekte alternativ', () => {
    const r = rad('RUT:81', 'Ljabru', 1300, { fra: NABO });
    expect(velgAltRad([HOVED74, r], { gjelder, linjeId })).toBe(r);
  });
  it('samme linje fra nabostoppet som går TIDLIGERE enn hovedstoppets er et alternativ', () => {
    const r = rad('RUT:74', 'Helsfyr', 900, { fra: NABO });
    expect(velgAltRad([HOVED74, r], { gjelder, linjeId })).toBe(r);
  });
  it('«rekk den lenger ned» er alltid et alternativ, også når samme linje går senere fra hovedstoppet', () => {
    const r = rad('RUT:74', 'Helsfyr', 1300, { rekk: { stopp: { id: 'NSR:ned', navn: 'Stenbråten' } } });
    expect(velgAltRad([HOVED74, r], { gjelder, linjeId })).toBe(r);
  });
  it('hopper over en utelukket rad og tar den neste gyldige', () => {
    const gyldig = rad('RUT:81', 'Ljabru', 1500, { fra: { id: 'NSR:to', name: 'Annet' } });
    expect(velgAltRad([HOVED74, FJERN74, gyldig], { gjelder, linjeId })).toBe(gyldig);
  });
  it('linja som ikke går fra stoppet gir ikke alternativ (v1.218.392 beholdt)', () => {
    expect(velgAltRad([FJERN74], { gjelder: () => false, linjeId })).toBeNull();
  });
  it('auto.js bruker den ene definisjonen', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s).toMatch(/import \{ velgAltRad \} from '\.\.\/altStopp\.js';/);
    expect(s).toMatch(/const x = velgAltRad\(del\.rekker, /);
  });
});
