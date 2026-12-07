// Kompakt bunnflate (v1.218.379): kortet dekker ikke for mye av kartet, og «Velg denne» er ikke for stor. Regler lest fra CSS (layout måles i nettleser, ikke i jsdom).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const css = fs.readFileSync('src/style/reise.css', 'utf8'), komp = fs.readFileSync('src/style/components.css', 'utf8');

describe('kompakt bunnflate', () => {
  it('peek: stopphode + hero-rad + én linje; gangtid-setningen skjult; grunn på én linje med ellipsis; liten, ikke full-bredde «Velg denne»', () => {
    expect(css).toMatch(/\.rs-ark\[data-trinn=peek\] \.rs-neste \.rs-neste-under\{display:none\}/);
    expect(css).toMatch(/\.rs-kort-grunn\{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis/);
    expect(css).toMatch(/\.rs-ark\[data-trinn=peek\] \.rs-neste \.rs-knapp--hoved\{flex:0 0 auto;width:auto;min-height:3\dpx/);
    expect(css).toMatch(/grid-template-columns:1fr auto/);
  });
  it('«Velg denne» er mindre i alle trinn (40 px, ikke 48/52)', () => {
    expect(css).toMatch(/\.rs-kort-boks \.rs-knapp--hoved\{min-height:40px;font-size:1\.1rem/);
  });
  it('kortets kontur er nøytral (ikke grønn) når toppkortet er tavleraden', () => {
    expect(css).toMatch(/\.rs-ark \.rs-neste:has\(\.at-hero\) \.rs-kort-boks\{border-color:var\(--rs-kant\)\}/);
  });
  it('mindre luft under menylinjen: --nav-safe (40 % av safe-area) brukes overalt der menyhøyden regnes; ingen rå env() ved siden av --app-nav-h', () => {
    expect(komp).toMatch(/--nav-safe: calc\(env\(safe-area-inset-bottom, 0px\) \* \.4\)/);
    for (const f of ['components', 'reise', 'selected', 'utflukt']) {
      const s = fs.readFileSync('src/style/' + f + '.css', 'utf8');
      for (const l of s.split('\n')) if (l.includes('app-nav-h') && !l.includes('--nav-safe:') && !l.startsWith('/*')) expect(l, f).not.toMatch(/env\(safe-area-inset-bottom/);
    }
  });
});
