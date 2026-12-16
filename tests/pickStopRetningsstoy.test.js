// «Kartet hopper frem og tilbake» (video 2, v1.218.562): to stopp du står mellom bytter «bedre band» fra tikk til tikk (retningen mot dem flipper med GPS-støy), og pickStop byttet hver gang uten dvelen — overskrift, kart og innramming hoppet. Målt i den ekte appen: 14 bytter på 40 s mellom Ljabru og Kantarellen.
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { pickStop, PICK_BEDRE_MS, CLOSE_M } from '../src/besteStopp.js';

const s = (id, distM) => ({ id, name: id, distM });
const L = s('Ljabru', 670), K = s('Kantarellen', 497);
const band = mot => x => (x.id === mot ? 1 : 2);   // stoppet du «går mot» har bedre band
// Nullstiller utfordrer-tilstanden (modulen husker den): den sittende først i lista tømmer den.
const nullstill = () => pickStop([K, L], K, false, band('Kantarellen'), 1);
describe('retningsstøy: bedre band alene bytter ikke stopp', () => {
  beforeEach(nullstill);
  it('støy hvert sekund (hvem som «går mot» veksler) → holder det sittende i 60 s', () => {
    let cur = K; const sett = new Set();
    for (let i = 0; i < 60; i++) {
      const mot = i % 2 ? 'Ljabru' : 'Kantarellen';
      const liste = mot === 'Ljabru' ? [L, K] : [K, L];
      const r = pickStop(liste, cur, false, band(mot), 1_000_000 + i * 1000); cur = r.stop; sett.add(cur.id);
    }
    expect([...sett]).toEqual(['Kantarellen']);
  });
  it('en utfordrer med bedre band som ligger først i PICK_BEDRE_MS i strekk, overtar', () => {
    let cur = K; const t0 = 2_000_000;
    expect(pickStop([L, K], cur, false, band('Ljabru'), t0).stop.id).toBe('Kantarellen');
    expect(pickStop([L, K], cur, false, band('Ljabru'), t0 + PICK_BEDRE_MS - 1).stop.id).toBe('Kantarellen');
    const r = pickStop([L, K], cur, false, band('Ljabru'), t0 + PICK_BEDRE_MS); expect(r.stop.id).toBe('Ljabru'); expect(r.changed).toBe(true);
  });
  it('du står ved det nye stoppet (band 0, innen CLOSE_M): ingen dvelen', () => {
    const ved = s('Ved', CLOSE_M - 10), gammel = s('Gammel', 300);
    const r = pickStop([ved, gammel], gammel, false, x => (x.id === 'Ved' ? 0 : 2), 3_000_000);
    expect(r.stop.id).toBe('Ved'); expect(r.changed).toBe(true);
  });
  it('det sittende stoppet er ute av lista: ingen dvelen (som før)', () => {
    const r = pickStop([L], K, false, band('Ljabru'), 4_000_000); expect(r.stop.id).toBe('Ljabru'); expect(r.changed).toBe(true);
  });
  it('PICK_BEDRE_MS er kortere enn dvelen for lenger-unna-utfordrere, og dokumentert', () => {
    expect(PICK_BEDRE_MS).toBe(8_000);
    expect(readFileSync('src/besteStopp.js', 'utf8')).toMatch(/MÅLT I EKTE APP \(v1\.218\.562\)/);
  });
});
