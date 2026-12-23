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
});
