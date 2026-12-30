// v1.218.785: regnskapet vet om Fokus var på da anbefalingen sto der — samme «fulgt»-definisjon, to grupper, ingen ny teller.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sammendrag, fokusTekst, FOKUS_MIN } from '../src/anbefalingsregnskap.js';

const NÅ = Date.parse('2026-12-20T12:00:00+01:00');
const p = (kat, fokus, i = 0) => ({ turId: 't' + i + kat + fokus, avgangMs: NÅ - 3600000 - i * 1000, info: fokus === undefined ? {} : { fokus }, utfall: { kategori: kat } });
const mange = (n, kat, fokus) => Array.from({ length: n }, (_, i) => p(kat, fokus, i));

describe('sammendrag deler på Fokus', () => {
  it('teller fulgt og antall per gruppe', () => {
    const s = sammendrag([...mange(3, 'fulgt-sannsynlig', true), ...mange(1, 'annet-sannsynlig', true), ...mange(1, 'fulgt-sannsynlig', false), ...mange(2, 'ukjent', false)], NÅ);
    expect(s.medFokus).toEqual({ antall: 4, fulgt: 3 });
    expect(s.utenFokus).toEqual({ antall: 3, fulgt: 1 });
  });
  it('gamle poster uten felt telles ingen steder (ikke som «uten Fokus»)', () => {
    const s = sammendrag([...mange(4, 'fulgt-sannsynlig', undefined), ...mange(1, 'fulgt-sannsynlig', true)], NÅ);
    expect(s.medFokus.antall).toBe(1); expect(s.utenFokus.antall).toBe(0); expect(s.antall).toBe(5);
  });
  it('totaltallene er uendret', () => {
    const s = sammendrag([...mange(2, 'fulgt-sannsynlig', true), ...mange(1, 'ukjent', false)], NÅ);
    expect([s.antall, s.fulgt, s.ukjent]).toEqual([3, 2, 1]);
  });
});

describe('fokusTekst', () => {
  const s = (a, b) => ({ medFokus: a, utenFokus: b });
  it('tom under terskel i EN av gruppene', () => {
    expect(FOKUS_MIN).toBe(5);
    expect(fokusTekst(s({ antall: 12, fulgt: 9 }, { antall: 4, fulgt: 3 }))).toBeNull();
    expect(fokusTekst(s({ antall: 4, fulgt: 3 }, { antall: 12, fulgt: 9 }))).toBeNull();
    expect(fokusTekst(null)).toBeNull();
  });
  it('tekst når begge har nok; med forbehold, ikke påstand om årsak', () => {
    const t = fokusTekst(s({ antall: 12, fulgt: 9 }, { antall: 8, fulgt: 3 }));
    expect(t).toContain('Med Fokus: 9 av 12'); expect(t).toContain('uten: 3 av 8');
    expect(t).not.toMatch(/bedre|best|skyldes/i);
  });
  it('ren: muterer ikke inndata', () => {
    const logg = mange(6, 'fulgt-sannsynlig', true), kopi = JSON.stringify(logg); sammendrag(logg, NÅ); expect(JSON.stringify(logg)).toBe(kopi);
  });
});

describe('kildebinding', () => {
  it('auto.js setter fokus i forslag.info; innstillinger viser linja', () => {
    expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/gjennomførbar: x\.rekker !== false[^\n]*fase, fokus: !!fokusPå\(\)/);
    const st = readFileSync('src/views/settings.js', 'utf8'); expect(st).toContain('fokusTekst('); expect(readFileSync('index.html', 'utf8')).toContain('id="regnskap-fokus"');
  });
});
