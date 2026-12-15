// Sjekkskriptet for sentrumspunktene (v1.218.541): flertydige navn har søketekst med kommune, avvik gir exit-kode 1, og dokumentet sier hva som er målt.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const skript = fs.readFileSync('scripts/sjekk-sentra.mjs', 'utf8'), doc = fs.readFileSync('docs/retningschips.md', 'utf8');
describe('scripts/sjekk-sentra.mjs', () => {
  it('«Os» søkes som «Os, Bjørnafjorden» (flertydig navn)', () => {
    expect(skript).toMatch(/export const SØKETEKST = \{ Os: 'Os, Bjørnafjorden' \}/); expect(skript).toContain('SØKETEKST[S.by] || S.by');
  });
  it('avvik > 1 km gir exit-kode 1', () => { expect(skript).toContain('if (avvik) process.exitCode = 1;'); });
  it('dokumentet sier at koordinatene er bekreftet mot Entur, med datoen, og at sjekken ikke beviser «sentrum»', () => {
    expect(doc).toContain('bekreftet mot Entur 2026-12-16'); expect(doc).toContain('76 av 77'); expect(doc).toContain('ikke at punktet er det folk kaller «sentrum»');
    expect(doc).not.toContain('ikke slått opp mot Entur');
  });
});
