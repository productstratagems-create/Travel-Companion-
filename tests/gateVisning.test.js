// v1.218.835 — gatevisning: integrasjon og opprydding (selve WebGL-tegningen er sett på bilde, ikke testet her).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const sel = readFileSync('src/views/selected.js', 'utf8'), gv = readFileSync('src/ui/gateVisning.js', 'utf8');
describe('gateVisning.js', () => {
  it('ingen animasjonsløkke (batteri); tegner bare i oppdater', () => {
    expect(gv).not.toContain('requestAnimationFrame'); expect(gv).not.toContain('setAnimationLoop');
    expect(gv).toContain('renderer.render(scene, kamera);');
  });
  it('lukk frigjør geometri, kontekst og lerret', () => {
    expect(gv).toContain('rydd(); frigjør(scene);'); expect(gv).toContain('renderer.forceContextLoss()'); expect(gv).toContain('renderer.dispose();'); expect(gv).toContain('removeChild(renderer.domElement)');
    expect(gv).toContain('o.geometry.dispose()'); expect(gv).toContain('o.material.dispose()');
  });
  it('feiler three.js eller WebGL: null (kartet blir stående)', () => {
    expect(gv).toContain("try { THREE = await import('three'); } catch { return null; }");
    expect(gv).toContain('catch { return null; }');
  });
});
describe('selected.js', () => {
  it('lastes først ved trykk, lukkes når navigasjonen slutter, og uten retning sies det', () => {
    expect(sel).toContain("await import('../ui/gateVisning.js')");
    expect(sel).toMatch(/function _gangSlutt\(\) \{\n  _gateLukk\(\);/);
    expect(sel).toContain("'ingen retning ennå · nord er oppover'");
    expect(sel).toContain("leggTilVerktøy(_selMap, 'gate'");
    expect(sel).toContain('_gateOppdater();\n  if (!_gangFør');
  });
  it('kartet beholdes (ikke fjernet) og svarer med melding når det ikke kan lastes', () => {
    expect(sel).toContain('gatevisning støttes ikke her · kartet står'); expect(sel).toContain('gatevisning kunne ikke lastes · kartet står');
  });
});
