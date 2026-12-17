// Innstilte avganger foldes sammen med «avganger du ikke rekker» (v1.218.399).
// Rapportert (skjermbilde, Furulund): en innstilt 31 til Tonsenhagen om 12 min sto som første rad i hovedlista.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { tavleDel, ikkeTekst } from '../src/ui/tavleRad.js';

const NÅ = Date.parse('2026-12-07T21:00:00Z');
const MIN = 60000;
const dir = (kode, front, calls) => ({ frontText: front, lines: [{ code: kode, id: 'RUT:Line:' + kode, mode: 'bus' }], calls });
const kall = (min, innstilt = false) => ({ ms: NÅ + min * MIN, call: { serviceJourney: { id: kode_id(min, innstilt) } }, innstilt });
let n = 0; const kode_id = () => 'sj' + (++n);
// du har 8 min å gå: det som går om < 8 min rekkes ikke
const kanRekke = ms => Math.floor((ms - 8 * MIN - NÅ) / MIN) >= 0;

const skjerm = () => [
  dir('13B', 'Skøyen', [kall(2)]),                 // ikke rekker
  dir('160', 'Nationaltheatret', [kall(2, true)]), // innstilt og ikke rekker
  dir('31', 'Grorud T', [kall(2, true)]),          // innstilt og ikke rekker
  dir('31', 'Tonsenhagen', [kall(12, true)]),      // INNSTILT, men rekkes tidsmessig
  dir('73', 'Holmlia', [kall(15)]),                // vanlig, rekkes
];

describe('tavleDel: innstilte hører til gruppen du ikke kan ta', () => {
  const d = tavleDel(skjerm(), NÅ, kanRekke, 50);
  it('REPRODUKSJON fra skjermbildet: den innstilte som rekkes tidsmessig står ikke i hovedlista', () => {
    expect(d.rekker.map(x => x.d.frontText)).toEqual(['Holmlia']);
    expect(d.ikke.map(x => x.d.frontText)).toEqual(['Skøyen', 'Nationaltheatret', 'Grorud T', 'Tonsenhagen']);
  });
  it('første rad i hovedlista er aldri innstilt, uansett blanding', () => {
    for (let s = 0; s < 40; s++) {
      const dirs = Array.from({ length: 8 }, (_, i) => dir('L' + i, 'M' + i, [kall(1 + ((s * 7 + i * 5) % 30), ((s + i) % 3) === 0)]));
      const r = tavleDel(dirs, NÅ, kanRekke, 50);
      if (r.rekker.length) expect(r.rekker[0].innstilt).toBe(false);
      expect(r.rekker.some(x => x.innstilt)).toBe(false);
      expect(r.ikke.length + r.rekker.length).toBe(8);   // ingenting kastes
    }
  });
  it('innstilte rader beholdes (overstrøket) inne i gruppen, i tidsrekkefølge', () => {
    expect(d.ikke.filter(x => x.innstilt)).toHaveLength(3);
    expect(d.ikke.map(x => x.ms)).toEqual([...d.ikke.map(x => x.ms)].sort((a, b) => a - b));
  });
});

describe('ikkeTekst', () => {
  const r = (innstilt, rekker = false) => ({ innstilt, rekker });
  it('ren «ikke rekker», ren innstilt, og blandet, med riktig ental/flertall', () => {
    expect(ikkeTekst([r(false)])).toBe('1 avgang du ikke rekker');
    expect(ikkeTekst([r(false), r(false)])).toBe('2 avganger du ikke rekker');
    expect(ikkeTekst([r(true, true)])).toBe('1 innstilt avgang');
    expect(ikkeTekst([r(true, true), r(true, false)])).toBe('2 innstilte avganger');
    expect(ikkeTekst([r(false), r(false), r(true, false), r(true, true)])).toBe('2 avganger du ikke rekker · 2 innstilt');
    expect(ikkeTekst([])).toBe('');
  });
  it('en innstilt som OGSÅ er utenfor rekkevidde telles som innstilt, ikke som begge', () => {
    expect(ikkeTekst([r(true, false), r(false, false)])).toBe('1 avgang du ikke rekker · 1 innstilt');
  });
});

describe('tegningen', () => {
  it('summary bruker ikkeTekst, og alt-innstilt har en forklaring i stedet for en tom liste', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/<summary title="' \+ esc\(ikkeTekst\(del\.ikke\)\) \+ '">' \+ esc\(_reisekort \? ikkeKort\(del\.ikke\) : ikkeTekst\(del\.ikke\)\)/);   // v1.218.584: kort form i chip-raden, den lange som tooltip/Auto-tavle
    expect(a).toMatch(/ingen avganger du kan ta nå/);
  });
});
