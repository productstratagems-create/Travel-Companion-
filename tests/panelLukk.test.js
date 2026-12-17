import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const css = readFileSync('src/style/settings.css', 'utf8');
it('panel: luft mot kanten og 44 px ✕', () => {
  expect(css).toMatch(/\.rk-panel\{[^}]*padding:\.5rem 1rem \.8rem/);
  expect(css).toMatch(/\.rk-panel-lukk\{min-width:44px;min-height:44px/);
});
