// Kompakt valgt avgang og underveis (v1.218.472+): primærknappen er den du gjør; «Avslutt reisen» er aldri primær; knappene står på én rad; forklaringen er liten.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { byggNesteKort } from '../../src/views/reise/topp.js';

const knapper = k => [...byggNesteKort(document, { ikon: 'x', tittel: 'T', under: 'u', tone: 'info', knapper: k }, {}).querySelectorAll('.rs-knapp')];
const css = fs.readFileSync('src/style/reise.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('knapper', () => {
  it('første knapp er primær, unntatt «Avslutt reisen» (destruktiv: aldri den store knappen) — REPRODUKSJON: den var primær og full bredde under «Gå av på …»', () => {
    const a = knapper([{ id: 'start', tekst: 'Start reisen' }, { id: 'avvelg', tekst: 'Velg en annen' }]); expect(a.map(b => b.classList.contains('rs-knapp--hoved'))).toEqual([true, false]);
    const b = knapper([{ id: 'avslutt', tekst: 'Avslutt reisen' }]); expect(b[0].classList.contains('rs-knapp--hoved')).toBe(false); expect(b[0].classList.contains('secondary')).toBe(true);
    const c = knapper([{ id: 'avslutt', tekst: 'Avslutt reisen' }, { id: 'ny', tekst: 'Ny' }]); expect(c.some(x => x.classList.contains('rs-knapp--hoved'))).toBe(false);
  });
});
describe('CSS: kompakte situasjonskort', () => {
  it('knappene på én rad (ikke full bredde hver), primær tar resten; forklaringen er liten og kuttet etter to linjer; hero-raden har lite luft', () => {
    expect(css).toMatch(/#v-reise \.rs-neste:not\(\.rs-neste--linje\) \.rs-knapper\{[^}]*flex-wrap:nowrap/); expect(css).toMatch(/#v-reise \.rs-neste:not\(\.rs-neste--linje\) \.rs-knapp--hoved\{[^}]*flex:2 1 0/); expect(css).toMatch(/\.rs-knapp\[data-handling=avslutt\]\{flex:0 0 auto;margin-left:auto/);
    expect(css).toMatch(/#v-reise \.rs-neste:not\(\.rs-neste--linje\) \.rs-neste-under\{[^}]*-webkit-line-clamp:2/); expect(css).toMatch(/#v-reise \.rs-neste:not\(\.rs-neste--linje\) \.at-hero\{[^}]*padding/);
  });
});
