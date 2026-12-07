// Én betegnelse for «neste stopp»: Auto-reise, Underveis og Reise leser ordene fra src/ui/stoppOrd.js, og ordet «stasjon» står ikke igjen i turens tekster.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { stoppIgjenTekst, omStoppTekst, nesteStoppTekst, NESTE_STOPP } from '../src/ui/stoppOrd.js';

describe('stoppOrd', () => {
  it('ordene', () => {
    expect(stoppIgjenTekst(0)).toBe('siste stopp'); expect(stoppIgjenTekst(1)).toBe('1 stopp igjen'); expect(stoppIgjenTekst(14)).toBe('14 stopp igjen'); expect(stoppIgjenTekst(null)).toBeNull();
    expect(omStoppTekst(1)).toBe('neste stopp'); expect(omStoppTekst(3)).toBe('om 3 stopp'); expect(NESTE_STOPP).toBe('neste stopp'); expect(nesteStoppTekst('Helsfyr')).toBe('Neste stopp: Helsfyr');
  });
  it('alle tre visninger bruker den felles definisjonen', () => {
    const les = f => fs.readFileSync(f, 'utf8');
    expect(les('src/views/auto.js')).toMatch(/stoppOrd\.js/); expect(les('src/views/journeyStrip.js')).toMatch(/stoppOrd\.js/); expect(les('src/views/reise/visningsmodell.js')).toMatch(/stoppOrd\.js/);
  });
});
