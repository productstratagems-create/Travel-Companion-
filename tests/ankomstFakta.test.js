// v1.218.820 — «målet ditt 16:21» med Oslo S 16:14 som linjas siste stopp: sted og tid hørte ikke sammen (skjermbilde 15:28).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ankomstRader } from '../src/ui/ankomstFakta.js';
import { sammendragHtml } from '../src/views/selected.js';

const T = new Date(2026, 11, 10, 15, 49).getTime();
const alight = { navn: 'Oslo S', spor: 'spor 8', ms: T + 25 * 60000 };   // 16:14
const final = T + 32 * 60000;                                           // 16:21

describe('ankomstRader', () => {
  it('REPRODUKSJON: gange etter siste stopp → to rader; stedet har sin egen tid', () => {
    const r = ankomstRader({ påLinja: null, alight, finalMs: final, gåMin: 7, målNavn: 'målet ditt', min: 32 });
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ sted: 'Oslo S', spor: 'spor 8', ms: alight.ms, min: null, gå: null });
    expect(r[1]).toMatchObject({ sted: 'målet ditt', spor: '', ms: final, min: 32, gå: 7 });
  });
  it('ingen gange → én rad med linjas egen tid og reisetiden', () => {
    const r = ankomstRader({ påLinja: null, alight, finalMs: alight.ms, gåMin: null, målNavn: 'målet ditt', min: 25 });
    expect(r).toEqual([{ sted: 'Oslo S', spor: 'spor 8', ms: alight.ms, min: 25, gå: null }]);
  });
  it('gange 0 min eller lik sluttid → ikke en ekstra rad', () => {
    expect(ankomstRader({ alight, finalMs: final, gåMin: 0, målNavn: 'x', min: 25 })).toHaveLength(1);
    expect(ankomstRader({ alight, finalMs: alight.ms, gåMin: 5, målNavn: 'x', min: 25 })).toHaveLength(1);
  });
  it('mål-stoppet finnes på linja → én rad som før', () => {
    const r = ankomstRader({ påLinja: { navn: 'Jernbanetorget', spor: 'spor A', ms: T + 25 * 60000 }, alight, finalMs: final, gåMin: 7, målNavn: 'x', min: 25 });
    expect(r).toEqual([{ sted: 'Jernbanetorget', spor: 'spor A', ms: T + 25 * 60000, min: 25, gå: null }]);
  });
  it('uten avstigningsdata: som før (mål + sluttid)', () => {
    expect(ankomstRader({ finalMs: final, målNavn: 'målet ditt', min: 32 })).toEqual([{ sted: 'målet ditt', spor: '', ms: final, min: 32, gå: null }]);
    expect(ankomstRader({})).toEqual([]);
  });
});

describe('sammendragHtml med rader', () => {
  const base = { fra: 'Kantarellen', spor: '', avg: T, rute: T, sanntid: false };
  const h = sammendragHtml({ ...base, rader: ankomstRader({ alight, finalMs: final, gåMin: 7, målNavn: 'målet ditt', min: 32 }) });
  const tekst = h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  it('avstigning og mål står på hver sin rad med riktig tid', () => {
    expect(tekst).toMatch(/Oslo S spor 8 16:14/);
    expect(tekst).toMatch(/gå 7 min til målet ditt 16:21 32 min/);
    expect((h.match(/ss-ank/g) || []).length).toBe(2);
  });
  it('uten rader: som før (én ankomstrad)', () => {
    expect(sammendragHtml({ ...base, til: 'Oslo S', ank: alight.ms, min: 25 })).toContain('ss-ank');
  });
});

describe('kilde', () => {
  const s = readFileSync('src/views/selected.js', 'utf8'), a = readFileSync('src/api/adapt.js', 'utf8');
  it('adapt eksponerer ankomsten på siste kjøretøyetappe', () => { expect(a).toMatch(/_alightArrival:\s+\(last\.toEstimatedCall/); });
  it('selected bygger radene med ankomstRader', () => {
    expect(s).toContain("import { ankomstRader } from '../ui/ankomstFakta.js';");
    expect(s).toMatch(/rader: ankomstRader\(/);
  });
});
