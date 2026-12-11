// Kompakt bunnflate (v1.218.379): kortet dekker ikke for mye av kartet, og «Velg denne» er ikke for stor. Regler lest fra CSS (layout måles i nettleser, ikke i jsdom).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const css = fs.readFileSync('src/style/reise.css', 'utf8'), komp = fs.readFileSync('src/style/components.css', 'utf8');

describe('bunnkortets innhold', () => {
  it('lavt kort = kompakt toppkort via klassen rk-lav (fast terskel, aldri målt) — ingen data-trinn eller .rs-ark igjen (rotårsaken til flimmeret, v1.218.470)', () => {
    expect(css).not.toMatch(/data-trinn/); expect(css).not.toMatch(/\.rs-ark/);
    expect(css).toMatch(/#v-reise\.rk-lav \.rs-neste \.rs-neste-under\{display:none\}/); expect(css).toMatch(/grid-template-columns:1fr auto/);
    expect(css).toMatch(/#v-reise\.rk-lav \.rs-neste \.rs-kort-grunn\{grid-column:1;grid-row:3\}/); expect(css).toMatch(/#v-reise\.rk-lav \.rs-neste \.rs-knapper\{grid-column:2;grid-row:3\}/);   // «Velg denne» skal ikke skyves ut av skjermen av margintekst
  });
  it('«Velg denne» er mindre i alle trinn (40 px, ikke 48/52)', () => {
    expect(css).toMatch(/\.rs-kort-boks \.rs-knapp--hoved\{min-height:40px;font-size:1\.1rem/);
  });
  it('kortets kontur er nøytral (ikke grønn) når toppkortet er tavleraden', () => {
    expect(css).toMatch(/\.rk-ark \.rs-neste:has\(\.at-hero\) \.rs-kort-boks\{border-color:var\(--rs-kant\)\}/);
  });
  it('mindre luft under menylinjen: --nav-safe (40 % av safe-area) brukes overalt der menyhøyden regnes; ingen rå env() ved siden av --app-nav-h', () => {
    expect(komp).toMatch(/--nav-safe: calc\(env\(safe-area-inset-bottom, 0px\) \* \.4\)/);
    for (const f of ['components', 'reise', 'selected', 'utflukt']) {
      const s = fs.readFileSync('src/style/' + f + '.css', 'utf8');
      for (const l of s.split('\n')) if (l.includes('app-nav-h') && !l.includes('--nav-safe:') && !l.startsWith('/*')) expect(l, f).not.toMatch(/env\(safe-area-inset-bottom/);
    }
  });
});
