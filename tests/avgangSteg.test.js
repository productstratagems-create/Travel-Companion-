// v1.218.821 — pilene sto tomme når avgangen kom fra Auto-tavle/Reisekort (stepDep leste bare Rute-tavla).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { stegMål } from '../src/ui/avgangSteg.js';
import { stepDep } from '../src/views/selected.js';

const T = Date.UTC(2026, 11, 10, 14, 0);
const rad = (m, extra) => ({ ms: T + m * 60000, call: { serviceJourney: { id: 'RUT:ServiceJourney:' + m }, expectedDepartureTime: new Date(T + m * 60000).toISOString(), ...(extra || {}) } });
const liste = [rad(0), rad(5), rad(10), rad(15)];

describe('stegMål', () => {
  it('REPRODUKSJON: Rute-listen uten avgangen gir null (dagens tomme piler), lista du trykket i gir nabo', () => {
    expect(stepDep([rad(99).call], liste[1].call, 1)).toBeNull();
    expect(stegMål(liste, 1, 1).rad).toBe(liste[2]);
    expect(stegMål(liste, 1, -1).rad).toBe(liste[0]);
  });
  it('indeksen følger: j er naboens plass', () => { expect(stegMål(liste, 1, 1).j).toBe(2); expect(stegMål(liste, 1, -1).j).toBe(0); });
  it('første og siste har bare én vei', () => { expect(stegMål(liste, 0, -1)).toBeNull(); expect(stegMål(liste, 3, 1)).toBeNull(); });
  it('tom/ugyldig → null', () => { expect(stegMål([], 0, 1)).toBeNull(); expect(stegMål(liste, -1, 1)).toBeNull(); expect(stegMål(null, 0, 1)).toBeNull(); });
  it('rader uten tid hoppes over', () => {
    const l = [rad(0), { ms: NaN, call: {} }, rad(10)];
    expect(stegMål(l, 0, 1).j).toBe(2);
  });
  it('innstilte avganger hoppes over, begge veier', () => {
    const l = [rad(0), rad(5, { cancellation: true }), rad(10), rad(15, { cancellation: true })];
    expect(stegMål(l, 0, 1).j).toBe(2);
    expect(stegMål(l, 2, -1).j).toBe(0);
    expect(stegMål(l, 2, 1)).toBeNull();
  });
});

describe('kilde', () => {
  const sel = readFileSync('src/views/selected.js', 'utf8'), auto = readFileSync('src/views/auto.js', 'utf8'), jr = readFileSync('src/journey.js', 'utf8');
  it('tap setter og nullstiller state.steg', () => { expect(jr).toContain('export function tap(i, opt)'); expect(jr).toContain('state.steg = (opt && opt.steg) || null;'); });
  it('pilene bruker state.steg før Rute-tavla', () => {
    expect(sel).toMatch(/const st = state\.steg, sm = st \? stegMål\(st\.liste, st\.i, dir\) : null;/);
    expect(sel).toContain('const target = st ? (sm && sm.rad) : stepDep(rows, c, dir);');
    expect(sel).toContain('st ? st.åpne(sm.j) : window.tap(target)');
  });
  it('auto.js gir lista og indeksen videre, og hopp åpner som et trykk', () => {
    expect(auto).toContain('i: liste.indexOf(x), åpne: j =>');
    expect(auto).toContain('window.tap(c, { steg })');
    expect(auto).toContain("window.tap(c, steg ? { steg } : undefined);");
    expect(auto).toContain("[...body.querySelectorAll('.at-rad')].map(el => rader[Number(el.dataset.i)])");
  });
});
