import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { storage } from '../src/storage.js';
import { fokusFolder, FOKUS_KEY, FOKUS_ALT_KEY } from '../src/fokus.js';
const s = readFileSync('src/views/auto.js', 'utf8');

describe('«Vis alt» i Fokus: kartet viser alt (v1.218.700)', () => {
  beforeEach(() => { storage.remove(FOKUS_KEY); storage.remove(FOKUS_ALT_KEY); });
  it('fokusFolder: bare Fokus på og «vis alt» ikke trykket for visningen', () => {
    expect(fokusFolder('v-auto')).toBe(false);
    storage.set(FOKUS_KEY, 'på');
    expect(fokusFolder('v-auto')).toBe(true);
    storage.set(FOKUS_ALT_KEY, JSON.stringify(['v-auto']));
    expect(fokusFolder('v-auto')).toBe(false);
    expect(fokusFolder('v-track')).toBe(true);   // «vis alt» gjelder bare visningen det ble trykket på
  });
  it('kartet og «Filter på»-linja leser fokusFolder, ikke fokusPå', () => {
    expect(s).toContain("fokusKartAktiv({ fokus: fokusFolder('v-auto')");
    expect(s).toContain("const _fokusFilterLinje = fokusFolder('v-auto') ?");
    expect(s).not.toContain('fokusKartAktiv({ fokus: fokusPå()');
  });
});
