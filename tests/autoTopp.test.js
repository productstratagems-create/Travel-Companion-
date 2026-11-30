/* Fast topp, kartet krymper med rullingen (v1.218.348). */
import { describe, it, expect } from 'vitest';
import { kartHøyde, KART_MIN_PX } from '../src/ui/autoTopp.js';
describe('kartHøyde', () => {
  it('naturlig høyde (null) ved scrollY ≤ 0', () => { expect(kartHøyde(0, 257)).toBeNull(); expect(kartHøyde(-30, 257)).toBeNull(); });
  it('krymper like mye som du ruller', () => { expect(kartHøyde(40, 257)).toBe(217); expect(kartHøyde(100, 257)).toBe(157); });
  it('stopper på minimum', () => { expect(kartHøyde(173, 257)).toBe(KART_MIN_PX); expect(kartHøyde(5000, 257)).toBe(KART_MIN_PX); });
  it('aldri over naturlig høyde', () => { expect(kartHøyde(1, 257)).toBeLessThanOrEqual(257); });
  it('null-sikker: ukjent høyde, NaN, eller kart som alt er ≤ minimum', () => {
    expect(kartHøyde(100, null)).toBeNull(); expect(kartHøyde(NaN, 257)).toBeNull(); expect(kartHøyde(100, NaN)).toBeNull();
    expect(kartHøyde(100, KART_MIN_PX)).toBeNull(); expect(kartHøyde(100, 60)).toBeNull();
  });
});
