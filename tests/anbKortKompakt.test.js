/** Anbefalt-kortet kompakt (v1.218.658): rutenettet bor i CSS; layouten er målt i nettleser (390 px, kort og lange navn), reglene som bærer den bindes her. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/style/settings.css', 'utf8');
const blokk = css.slice(css.indexOf('ANBEFALT-KORTET KOMPAKT (v1.218.658)'));
describe('anbefalt-kortet kompakt', () => {
  it('tre kolonner (gå om · midten · tidene), og tomt sporfelt tar ingen plass', () => {
    expect(blokk).toMatch(/\.anb-kort \.at-rad\{grid-template-columns:auto minmax\(0,1fr\) auto;/);
    expect(blokk).toContain('.anb-kort .at-spor:empty{display:none}');
  });
  it('midten løses opp i rutenettet, så fra-linja kan gå over hele bredden', () => {
    expect(blokk).toContain('.anb-kort .at-midt{display:contents}');
    expect(blokk).toMatch(/\.anb-kort \.at-fra\{grid-column:1 \/ -1;min-width:0;max-width:100%/);
  });
  it('lange navn skalerer: tittelen klippes etter tre linjer, stoppnavnet kortes med …, ingenting går utenfor', () => {
    expect(blokk).toMatch(/\.anb-kort \.at-front\{[^}]*-webkit-line-clamp:3;overflow:hidden;overflow-wrap:anywhere;min-width:0/);
    expect(blokk).toMatch(/\.fra-navn\{flex:0 1 auto;min-width:0;max-width:calc\(100% - 1\.3em\)\}/);
    expect(blokk).toMatch(/\.fra-navn b\{display:block;min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap\}/);
  });
  it('gå-om-tallet og tidene står i hver sin kolonne over tre rader', () => {
    expect(blokk).toContain('.anb-kort .at-min{grid-column:1;grid-row:1 / span 3');
    expect(blokk).toContain('.anb-kort .at-klokke{grid-column:3;grid-row:1 / span 3');
  });
  it('alle barn i midten får kolonne 2 som standard (flyplasslinja og avviksmerket sprengte kortet, v1.218.667)', () => {
    const fangst = blokk.indexOf('.anb-kort .at-midt > *{grid-column:2;');
    expect(fangst).toBeGreaterThan(0);
    expect(fangst).toBeLessThan(blokk.indexOf('.anb-kort .at-fra{'));   // etter ville den overstyrt fra-linja
    expect(fangst).toBeLessThan(blokk.indexOf('.anb-kort .lm-par{'));
    expect(fangst).toBeLessThan(blokk.indexOf('.anb-kort .at-spor{'));
    expect(blokk).toMatch(/\.anb-kort \.at-midt > \*\{grid-column:2;min-width:0;/);
  });
  it('hver klasse tavleRad tegner inne i midten er kjent: egen regel eller fangsten', () => {
    const tr = readFileSync('src/ui/tavleRad.js', 'utf8');
    const midt = tr.slice(tr.indexOf('<span class="at-midt">'), tr.indexOf("'<span class=\"at-klokke"));
    expect(midt).toContain('at-fly-av'); expect(midt).toContain('at-avvik');   // beviser at de ligger i midten
    for (const k of ['at-fly-av', 'at-avvik']) expect(blokk.includes('.anb-kort .' + k) || blokk.includes('.at-midt > *')).toBe(true);
  });
});
