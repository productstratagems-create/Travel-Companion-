/** Diagnose (v1.218.631): tiden og ruta i avgangsdetaljene må bruke samme stopp — avviket loggs. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const src = readFileSync('src/views/selected.js', 'utf8');
describe('gangmål avviker', () => {
  it('logger når tidsstoppet og påstigningen er > 150 m fra hverandre, én gang per par', () => {
    expect(src).toMatch(/m > 150 && sig !== _gangMålAvvik/);
    expect(src).toMatch(/logMsg\('gangmål avviker:/);
    expect(src).toMatch(/haver\(tl\.lat, tl\.lon, påstigning\.lat, påstigning\.lon\)/);
  });
});
