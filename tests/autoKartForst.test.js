/* KART FØRST I HELE v-auto (v1.218.341): Auto-reise, Auto-tavle og «Ett bytte unna» deler #v-auto og ett kart. Samme rekkefølge som Rute (v1.218.339):
 * [«Sitter du på noe?»] → kart → pillene → ↻ ⋮ → «du er ved» (v1.218.343: tittelen helt øverst) → lista. Bestilt av brukeren 30.11. */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const html = fs.readFileSync('index.html', 'utf8');
const v = html.slice(html.indexOf('id="v-auto"'), html.indexOf('id="v-saved"'));
const p = k => { const i = v.indexOf(k); expect(i, k).toBeGreaterThan(-1); return i; };
describe('rekkefølgen i #v-auto', () => {
  it('«Sitter du på noe?» → kart → «vis kart» → toppbar → kontroller → «du er ved» → neste → meldinger → kort → liste', () => {
    const ks = ['class="auto-tittel"', 'id="auto-ombord"', 'id="auto-map-wrap"', 'id="auto-map-vis"', 'id="auto-ctl"', 'id="auto-her"', 'class="auto-knapper"', 'id="auto-where"', 'id="auto-neste"', 'id="auto-alerts"', 'id="auto-dest-body"', 'id="auto-body"'].map(p);
    for (let i = 1; i < ks.length; i++) expect(ks[i - 1], 'posisjon ' + i).toBeLessThan(ks[i]);
  });
  it('tittelen står øverst (over kartet); ↻ og ⋮ ligger én gang i auto-knapper, under kartet; ingen toppbar', () => {
    expect(v).not.toMatch(/screen-header-solo/);
    expect(v.match(/class="auto-tittel"/g)).toHaveLength(1);
    expect(v.slice(p('class="auto-tittel"'), p('id="auto-ombord"'))).toMatch(/>auto-reise</);
    for (const k of ['id="auto-refresh"', 'data-more']) expect(v.match(new RegExp(k, 'g')), k).toHaveLength(1);
    const kn = v.slice(p('class="auto-knapper"'), p('id="auto-where"'));
    expect(kn).toContain('id="auto-refresh"'); expect(kn).toContain('data-more');
    expect(p('id="auto-refresh"')).toBeGreaterThan(p('id="auto-map-wrap"'));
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
