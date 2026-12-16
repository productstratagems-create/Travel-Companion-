import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
const src = readFileSync('src/views/auto.js', 'utf8');
describe('fristfeltet byttes ikke ut mens tidsvelgeren er åpen', () => {
  it('_renderBody hopper over tegning når fristfeltet har fokus', () => {
    expect(src).toMatch(/function _renderBody\(\) \{\s*_kortRute = null;\s*\{ const a = [^\n]*\n\s*if \(a && a\.matches && a\.matches\('\[data-fly-frist\]'\)\) \{ _flyFristVenter = true; return; \} \}/);
  });
  it('change lagrer bare verdien; blur tegner', () => {
    expect(src).toMatch(/addEventListener\('change', \(\) => \{ _flyFrist = i\.value \|\| ''; \}\)/);
    expect(src).toMatch(/addEventListener\('blur', \(\) => \{ _flyFrist = i\.value \|\| ''; _flyFristVenter = false; _renderBody\(\); \}\)/);
  });
});
