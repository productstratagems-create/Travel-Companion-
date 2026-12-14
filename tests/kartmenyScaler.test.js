import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const css = fs.readFileSync('src/style/components.css', 'utf8');
describe('kartmenyen skalerer (v1.218.523)', () => {
  it('taket i kortvisninger er den synlige kartflaten (--rk-h, statuslinje, meny)', () => {
    const r = css.split('\n').join(' ').match(/\.reisekort \.kart-verktøy \.kv-panel\{[^}]*\}/)[0];
    expect(r).toContain('max-height:calc(100dvh');
    expect(r).toContain('var(--rk-h,0px)');
    expect(r).toContain('env(safe-area-inset-top,0px)');
    expect(r).toMatch(/!important/);
    expect(r).toMatch(/overflow-y:auto/);
  });
  it('mange linjer står i flere kolonner', () => {
    expect(css).toMatch(/#line-filter\{display:grid!important;[^}]*repeat\(auto-fill,minmax\(4\.6rem,1fr\)\)/);
  });
});
