// Reise: layout mot menyen og linjemerket (CSS-kontrakter; målt i Playwright, se docs/reise/arkitektur.md). Bunnflaten skal aldri dekke menyen, og Enturs merke (.lm) skal aldri strekkes.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const uten = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
const css = uten(fs.readFileSync('src/style/reise.css', 'utf8')), komp = uten(fs.readFileSync('src/style/components.css', 'utf8'));
const regel = (kilde, sel) => { const alle = [...kilde.matchAll(new RegExp('(?:^|\\n)' + sel.replace(/[.[\]#]/g, '\\$&') + '\\{([^}]*)\\}', 'g'))]; return alle.length ? alle.at(-1)[1] : null; };   // siste regel med selektoren vinner

describe('Reise ligger mellom statuslinja og menyen', () => {
  it('kortformen: kartet er fast mellom topp og menyen (som Reisekort), visningen har ingen polstring, og det finnes ingen egen fast .rs-rot lenger', () => {
    const r = regel(css, '#v-reise.reisekort > .rs-kart'); expect(r).toBeTruthy();
    expect(r).toMatch(/position:fixed/); expect(r).toMatch(/top:0/); expect(r).toMatch(/bottom:calc\(var\(--app-nav-h,56px\) \+ var\(--nav-safe/); expect(r).not.toMatch(/dvh/);
    expect(regel(css, '.rs') || '').not.toMatch(/position:fixed/);
  });
  it('visningen har ingen egen polstring som flytter flaten (siste #v-reise-regel nuller den)', () => {
    const alle = [...css.matchAll(/(?:^|\n)#v-reise\{([^}]*)\}/g)].map(m => m[1]); expect(alle.at(-1)).toBe('padding:0');
  });
  it('hodebrikken og valgt-sted-spørsmålet ligger over bunnkortet (z-index), og menyen under Leaflets 1000', () => {
    const settings = uten(fs.readFileSync('src/style/settings.css', 'utf8')), kort = +/z-index:(\d+)/.exec(regel(settings, '.rk-ark'))[1], hode = +/z-index:(\d+)/.exec(regel(css, '#v-reise.reisekort > .rs-hode'))[1];
    expect(hode).toBeGreaterThan(kort);
    const menyZ = +/z-index:\s*(\d+)/.exec(regel(komp, '.app-nav') || '')?.[1]; expect(menyZ).toBeGreaterThan(0); expect(menyZ).toBeLessThan(1000);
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
