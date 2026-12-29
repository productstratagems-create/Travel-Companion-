import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { lagSynlig } from '../src/views/auto.js';

// v1.218.571: filteret flyttet fra kartets lag-panel til kortet. Kartet har ikke lenger en lag-knapp med filterpaneler,
// og kortet står aldri med en tom filterdel (ingenting å velge = ingen del).
describe('filteret står aldri tomt (v1.218.92 → kortet v1.218.571)', () => {
  it('ingenting å velge: knappen/delen skjules', () => {
    expect(lagSynlig([])).toBe(false);
    expect(lagSynlig([{ modus: 'metro', antall: 1 }, { modus: 'bus', antall: 2 }])).toBe(true);
  });
  it('kartet har ikke lenger et lag-panel for filteret', () => {
    const s = fs.readFileSync('src/views/auto.js', 'utf8');
    expect(s).not.toContain('function _tegnModiKnapper');
    expect(s).not.toContain('leggTilLag(_aMap');
    expect(s).toMatch(/if \(!lagSynlig\(modi\) && !linjer\.length && !harSpor\) return '';/);
  });
});
