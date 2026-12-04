// Reise: layout mot menyen og linjemerket (CSS-kontrakter; målt i Playwright, se docs/reise/arkitektur.md). Bunnflaten skal aldri dekke menyen, og Enturs merke (.lm) skal aldri strekkes.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const uten = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
const css = uten(fs.readFileSync('src/style/reise.css', 'utf8')), komp = uten(fs.readFileSync('src/style/components.css', 'utf8'));
const regel = (kilde, sel) => { const alle = [...kilde.matchAll(new RegExp('(?:^|\\n)' + sel.replace(/[.[\]#]/g, '\\$&') + '\\{([^}]*)\\}', 'g'))]; return alle.length ? alle.at(-1)[1] : null; };   // siste regel med selektoren vinner

describe('Reise ligger mellom statuslinja og menyen', () => {
  it('.rs er fast: top = safe-area, bottom = menyhøyde + safe-area; ingen 100dvh-beregning, og egen stacking context (menyens 190 vinner over arkets 1100)', () => {
    const r = regel(css, '.rs'); expect(r).toBeTruthy();
    expect(r).toMatch(/position:fixed/); expect(r).toMatch(/top:env\(safe-area-inset-top/); expect(r).toMatch(/bottom:calc\(var\(--app-nav-h,56px\) \+ env\(safe-area-inset-bottom/);
    expect(r).toMatch(/z-index:0/); expect(r).toMatch(/isolation:isolate/); expect(r).not.toMatch(/dvh|height:/);
  });
  it('visningen har ingen egen polstring som flytter flaten (siste #v-reise-regel nuller den)', () => {
    const alle = [...css.matchAll(/(?:^|\n)#v-reise\{([^}]*)\}/g)].map(m => m[1]); expect(alle.at(-1)).toBe('padding:0');
  });
  it('arkets og hodets z-index er fortsatt over Leaflets kontroller (scroll-fiksen), men bare inni .rs', () => {
    expect(+/z-index:(\d+)/.exec(regel(css, '.rs-ark'))[1]).toBeGreaterThan(1000);
    const menyZ = +/z-index:\s*(\d+)/.exec(regel(komp, '.app-nav') || '')?.[1]; expect(menyZ).toBeGreaterThan(0); expect(menyZ).toBeLessThan(1000);   // menyen er et søsken utenfor Reises stacking context
  });
});
describe('Enturs linjemerke (.lm) er likt overalt', () => {
  it('aldri strukket av en flex-kolonne og aldri brutt', () => {
    const r = regel(komp, '.lm{align-self:flex-start;width:fit-content;max-width:100%;white-space:nowrap') || komp.match(/\.lm\{align-self:flex-start[^}]*\}/)?.[0];
    expect(r).toMatch(/align-self:flex-start/); expect(r).toMatch(/width:fit-content/); expect(r).toMatch(/white-space:nowrap/);
  });
  it('i reiseforløpet: merket krymper ikke og teksten ved siden av kan bryte (ingen overlapp)', () => {
    expect(regel(css, '.rs-etappe-topp .lm')).toMatch(/flex:none/); expect(regel(css, '.rs-etappe-topp strong')).toMatch(/min-width:0/);
  });
  it('Reise bruker det felles merket (ui/linjemerke.js) og ingen egen merkestil', () => {
    const f = fs.readFileSync('src/views/reise/reiseforlop.js', 'utf8'); expect(f).toMatch(/from '\.\.\/\.\.\/ui\/linjemerke\.js'/); expect(f).toMatch(/linjemerke\(\{/);
    const rule = regel(css, '.rs-linje'); expect(rule).toBe('vertical-align:middle');   // bare justering, ingen egen bakgrunn/størrelse
  });
});
