/* KART FØRST I HELE v-auto (v1.218.341): Auto-reise, Auto-tavle og «Ett bytte unna» deler #v-auto og ett kart. Samme rekkefølge som Rute (v1.218.339):
 * [«Sitter du på noe?»] → kart → pillene → ↻ ⋮ → «du er ved» (v1.218.343: tittelen helt øverst) → lista. Bestilt av brukeren 30.11. */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const html = fs.readFileSync('index.html', 'utf8');
const v = html.slice(html.indexOf('id="v-auto"'), html.indexOf('id="v-saved"'));
const p = k => { const i = v.indexOf(k); expect(i, k).toBeGreaterThan(-1); return i; };
describe('rekkefølgen i #v-auto', () => {
  it('«Sitter du på noe?» → fast topp (tittel → kart → «vis kart» → ↻ ⋮ → «du er ved») → forklaring → neste → meldinger → kort → liste', () => {
    const ks = ['id="auto-ombord"', 'id="auto-topp"', 'class="auto-tittel"', 'id="auto-map-wrap"', 'id="auto-map-vis"', 'class="auto-knapper"', 'id="auto-where"', 'id="auto-her"', 'id="auto-neste"', 'id="auto-alerts"', 'id="auto-dest-body"', 'id="auto-body"'].map(p);
    for (let i = 1; i < ks.length; i++) expect(ks[i - 1], 'posisjon ' + i).toBeLessThan(ks[i]);
  });
  it('v1.218.348: den faste toppen holder tittel, kart, ↻ ⋮ og stoppnavnet — og IKKE forklaringskortet (#auto-her), som må rulle bort', () => {
    const start = p('id="auto-topp"'), slutt = p('id="auto-her"');
    const topp = v.slice(start, slutt);
    for (const k of ['class="auto-tittel"', 'id="auto-map-wrap"', 'id="auto-refresh"', 'data-more', 'id="auto-where"']) expect(topp, k).toContain(k);
    expect(topp).not.toContain('id="auto-her"');
    expect(v).not.toMatch(/screen-header-solo/);
    expect(v.match(/class="auto-tittel"/g)).toHaveLength(1);
    expect(topp.slice(0, topp.indexOf('id="auto-map-wrap"'))).toMatch(/>auto-reise</);
    for (const k of ['id="auto-refresh"', 'data-more']) expect(v.match(new RegExp(k, 'g')), k).toHaveLength(1);
  });
  it('CSS: toppen er sticky med dekkende bakgrunn og tak; fullskjermkartet er ikke sticky; scroll-anchoring er av', () => {
    const css = fs.readFileSync('src/style/settings.css', 'utf8');
    const r = css.slice(css.indexOf('#v-auto #auto-topp{'), css.indexOf('}', css.indexOf('#v-auto #auto-topp{')));
    expect(r).toMatch(/position:sticky;top:env\(safe-area-inset-top,0px\)/);
    expect(r).toMatch(/background:var\(--bg-gradient\);background-attachment:fixed/);
    expect(r).toMatch(/max-height:calc\(100dvh/);
    expect(css).toMatch(/#v-auto:has\(#auto-map\.expanded\) #auto-topp\{position:static/);
    expect(css).toMatch(/#v-auto\{overflow-anchor:none\}/);
    expect(css).toMatch(/\[style\*="--auto-kart-h"\] #auto-map:not\(\.expanded\)\{aspect-ratio:auto;width:100%;height:var\(--auto-kart-h\)\}/);
  });
  it('kartblokka er uendret: kart, utvid, «flere», «skjul kart» — og utenfor #auto-where/#auto-body (1 Hz-tegningen berører den ikke)', () => {
    const blokk = v.slice(p('id="auto-map-wrap"'), p('id="auto-map-vis"'));
    for (const id of ['id="auto-map"', 'id="auto-map-expand"', 'id="auto-map-flere"', 'id="auto-map-skjul"', 'id="auto-map-bein-mangler"']) expect(blokk, id).toContain(id);
    expect(p('id="auto-map-wrap"')).toBeLessThan(p('id="auto-where"')); expect(p('id="auto-map-vis"')).toBeLessThan(p('id="auto-body"'));
  });

  it('↻ ser ut som på Rute: samme innrammede knapp', () => {
    const v = html.slice(html.indexOf('id="v-auto"'), html.indexOf('id="v-saved"'));
    const m = v.match(/<button[^>]*id="auto-refresh"[^>]*>/)[0];
    expect(m).toMatch(/class="board-more-btn board-refresh-btn"/);
    const rute = html.match(/<button[^>]*id="board-refresh-btn"[^>]*>/)[0];
    expect(rute).toMatch(/class="board-more-btn board-refresh-btn"/);
  });
});
