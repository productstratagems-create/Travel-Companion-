// v1.218.815 — Avgangsdetaljer, etappe A: «TIL AVGANG 16 min» + «passert for 10 min siden» leste som en motsigelse (skjermbilde 13:02: buss om 16 min, 13 min gange til stoppet + 13 min videre = 26 min). Begge tallene stemte; ordet «passert» sa ikke at DET ER GANGEN DU IKKE REKKER. Nå: «rekker ikke · mangler 10 min».
// Og «+ gå 13 min til X» sto to ganger når reiseplanen var åpen (den første raden i reiseløpet sier det samme).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { _subLine } from '../src/views/selected.js';

const NÅ = new Date(2026, 11, 10, 13, 3).getTime();
const AVG = NÅ + 16 * 60000, GÅ = AVG - 26 * 60000;
const kilde = readFileSync('src/views/selected.js', 'utf8');

describe('hero når du ikke rekker (etappe A)', () => {
  it('REPRODUKSJON: sier «rekker ikke» og hvor mye som mangler, ikke bare «passert»', () => {
    const t = _subLine('missed', -10, GÅ, AVG, NÅ);
    expect(t).toContain('rekker ikke');
    expect(t).toContain('mangler 10 min');
    expect(t).not.toContain('passert');
    expect(t).toContain('gå senest 12:53');
  });
  it('rekker du den, står det ikke «rekker ikke»', () => {
    expect(_subLine('r-ok', 8, NÅ + 8 * 60000, AVG, NÅ)).not.toContain('rekker ikke');
  });
});

describe('gangen til neste stopp sies én gang', () => {
  it('«+ gå N min til X» utelates når reiseplanen står åpen (reiseløpet har samme rad)', () => {
    expect(kilde).toMatch(/const reiseplanÅpen = isTransfer && !focus;/);
    expect(kilde).toMatch(/const gåVidere = gåTilTekst\(c\) && !reiseplanÅpen \?/);
  });
  it('folden bruker samme definisjon (ikke en ny betingelse)', () => {
    expect(kilde).toMatch(/\+ \(!reiseplanÅpen\n?\s*\? '<details class="itin-fold"'/);
  });
});
