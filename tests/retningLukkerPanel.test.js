/** Enkeltvalg lukker panelet, flervalg ikke; rolig bekreftelse (v1.218.676). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { lukkerEtterValg, FILTER_LUKK_MS, FILTER_PULS_MS } from '../src/ui/filterRad.js';

const a = readFileSync('src/views/auto.js', 'utf8'), css = readFileSync('src/style/settings.css', 'utf8');
describe('lukker etter valg', () => {
  it('bare retning (enkeltvalg) lukker; transport, steder og ingen gjør ikke', () => {
    expect(lukkerEtterValg('retning')).toBe(true);
    for (const p of ['transport', 'steder', null, undefined]) expect(lukkerEtterValg(p)).toBe(false);
  });
  it('forsinkelsen lar valget synes, pulsen er rolig', () => {
    expect(FILTER_LUKK_MS).toBeGreaterThanOrEqual(150); expect(FILTER_LUKK_MS).toBeLessThanOrEqual(300);
    expect(FILTER_PULS_MS).toBeLessThanOrEqual(800);
  });
  it('auto.js: retningsvalg og nullstill kaller _valgGjort; hjem-dialogen og «husk valget» gjør ikke', () => {
    expect((a.match(/_renderWhere\(\); _valgGjort\(\);/g) || []).length).toBe(2);
    const hj = a.indexOf("if (b.dataset.retning === 'hjem' && !hjemStopp().length)"); const linje = a.slice(hj, a.indexOf('\n', hj));
    expect(linje).not.toContain('_valgGjort');
    expect(a).toMatch(/data-husk-valg\]'\)\.forEach\(b => b\.addEventListener\('click', \(\) => \{[^\n]*_renderBody\(\); \}\)\);/);
    expect(a).toContain("setTimeout(() => k.classList.remove('fi-puls'), FILTER_PULS_MS)");
    expect(a).toContain("if (!lukkerEtterValg(_filterPanel)) return;\n  clearTimeout(_lukkTid);");   // flervalg-panel lukkes aldri av et valg
    expect(a).toContain("k.classList.add('fi-puls');");
    expect(a).toContain("}, FILTER_LUKK_MS);");
  });
  it('CSS: puls uten layout-endring, og stille ved redusert bevegelse', () => {
    expect(css).toMatch(/\.fi-knapp\.fi-puls\{animation:fi-puls \.6s/); expect(css).toMatch(/@keyframes fi-puls\{0%\{box-shadow/);
    expect(css).toMatch(/prefers-reduced-motion:reduce\)\{\.fi-knapp\.fi-puls\{animation:none/);
    expect(css).not.toMatch(/@keyframes fi-puls\{[^@]*(width|height|margin|padding|top|left)/);
  });
});
