/** Retning og transport som to små ikoner ved stoppnavnet (v1.218.669). */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { filterIkonerHtml, filterDelKortHtml } from '../src/ui/filterRad.js';
import { FOKUS_FOLD, FOKUS_ALDRI } from '../src/fokus.js';

const auto = readFileSync('src/views/auto.js', 'utf8'), html = readFileSync('index.html', 'utf8'), css = readFileSync('src/style/settings.css', 'utf8');

describe('filterIkonerHtml', () => {
  const r = { kort: 'mot Støren', full: 'Retning: mot Støren', aktiv: true }, t = { full: 'Transportmidler, linjer og steder', aktiv: false };
  it('retning = ikon + valgt retning i ord; transport = rent ikon; begge med data-filterpanel', () => {
    const h = filterIkonerHtml({ retning: r, transport: t });
    expect(h).toContain('data-filterpanel="retning"'); expect(h).toContain('data-filterpanel="transport"');
    expect(h).toContain('<span class="fi-tekst">mot Støren</span>');
    expect(h.match(/<span class="fi-tekst">/g).length).toBe(1);   // transport har ingen tekst
    expect(h).toMatch(/class="fi-knapp fi-retning aktiv"/); expect(h).toMatch(/class="fi-knapp fi-transport"/);
  });
  it('åpen markerer riktig knapp med aria-expanded', () => {
    const h = filterIkonerHtml({ retning: r, transport: t, åpen: 'transport' });
    expect(h).toMatch(/fi-transport åpen" data-filterpanel="transport" aria-expanded="true"/); expect(h).toMatch(/data-filterpanel="retning" aria-expanded="false"/);
  });
  it('teksten escapes, og tilgjengelig navn bærer hele retningen', () => {
    const h = filterIkonerHtml({ retning: { kort: '<b>x</b> & "y"', full: 'Retning: <i>', aktiv: false } });
    expect(h).not.toContain('<b>x</b>'); expect(h).toContain('&lt;b&gt;x&lt;/b&gt;'); expect(h).toContain('aria-label="Retning: &lt;i&gt;"');
  });
  it('ingenting å vise gir tom streng; én av dem er nok', () => {
    expect(filterIkonerHtml({})).toBe(''); expect(filterIkonerHtml({ transport: t })).not.toContain('fi-retning');
  });
  it('chip-raden tegnes ikke lenger uten chips', () => {
    expect(filterDelKortHtml({ chips: [], ikke: '', åpen: null })).not.toContain('rk-chiprad');
  });
});
describe('kobling', () => {
  it('#auto-ikoner (Reisen) står under Fra (#auto-where og #auto-her) og over #auto-fast, og foldes aldri i Fokus', () => {
    // v1.218.737 (bevisst endret): var «i #auto-topp før #auto-where» (flytende til høyre); nå en egen rad under Fra
    const i = html.indexOf('id="auto-ikoner"'); expect(i).toBeGreaterThan(html.indexOf('id="auto-where"'));
    expect(i).toBeGreaterThan(html.indexOf('id="auto-her"'));
    expect(i).toBeLessThan(html.indexOf('id="auto-fast"'));
    expect(FOKUS_ALDRI).toContain('.fokus-retning');   // v1.218.754 (bevisst): Reisen foldes når handlingsboksen står; retningen står igjen som .fokus-retning
    for (const v of Object.values(FOKUS_FOLD)) for (const sel of v) if (sel.includes('auto-ikoner')) expect(sel).toMatch(/^&:has\(\.fokus-handling\) #auto-ikoner$/);   // bare bak handlingsboksen
  });
  it('auto.js: ikonene tegnes i #auto-ikoner med uendret-vern, handlerne bindes bare når de er skrevet, og tidlig retur tar dem med', () => {
    expect(auto).toContain("const _ik = _el('auto-ikoner');");
    expect(auto).toContain("_ik.innerHTML = _ikonHtml; _ik._sistHtml = _ikonHtml; _ik._sistNode = _ik.firstChild; _ikSkrevet = true;");
    expect(auto).toContain('...(_ik && _ikSkrevet ? _ik.querySelectorAll(sel) : [])');
    expect(auto).toMatch(/&& \(!_ik \|\| \(_ikonHtml === '' \? _ik\.innerHTML === '' : uendretTegning\(\{ sist: _ik\._sistHtml/);
  });
  it('«Hvorfor: steder ved stoppet» er eget panel, og steder-ikonet lyser for steder (v1.218.702)', () => {
    // v1.218.736 (bevisst endret): panelet heter «steder på turen»
    expect(auto).toContain("tittel: 'Hvorfor: steder på turen', innhold: stederInnholdHtml(_stederValgt, {");
    expect(auto).toContain('aktiv: _stederValgt.length > 0');
    expect(auto).toContain('aktiv: filterAktivt() || _sporValgt.spor.length > 0 }');   // v1.218.756: spor lyser transportikonet
  });
  it('navnet krymper mot ikonene (tilpassNavn)', () => {
    expect(auto).toContain("document.getElementById('auto-ikoner')"); expect(auto).toContain('ir.bottom > rr.top && ir.top < rr.bottom');
  });
  it('CSS: trykkmål 32 px (flate 40 med ::before), panelet forankres i toppen, tomt felt tar ingen plass', () => {
    expect(css).toMatch(/\.fi-knapp\{[^}]*min-height:32px;min-width:32px/);
    expect(css).toContain('#v-auto.reisekort .rk-topp #auto-topp{position:relative;top:auto}');
    expect(css).toContain('#auto-ikoner:empty{display:none}'); expect(css).toMatch(/#auto-ikoner\{float:right;margin/);   // ingen clear: på samme rad som Fokus (v1.218.672)
    expect(css).toMatch(/\.fi-knapp\{[^}]*border-radius:8px/);
  });
  it('relativ topp arver ikke sticky-regelens top: env(safe-area-inset-top) (iPhone: ~59 px, skjøv toppen ned over kortet, v1.218.670)', () => {
    expect(css).toMatch(/#v-auto #auto-topp\{position:sticky;top:env\(safe-area-inset-top/);   // regelen som lekker
    const i = css.lastIndexOf('#v-auto.reisekort .rk-topp #auto-topp{position:relative');
    expect(css.slice(i, css.indexOf('}', i))).toContain('top:auto');
  });
  it('Fokus-knappen: kort tekst, hele ordlyden i aria-label og title (v1.218.672)', () => {
    const f = readFileSync('src/fokus.js', 'utf8');
    expect(f).toContain("s.setAttribute('aria-label', full); s.title = full;");
    expect(f).toContain("'Fokusvisning · ' + tekst");
  });
  it('Fokus-knappen er symbol uten tekst: ◐ / ☰, kvadratisk, ordlyden i aria-label (v1.218.673)', async () => {
    const { FOKUS_SYMBOL } = await import('../src/fokus.js'); const fc = readFileSync('src/style/fokus.css', 'utf8');
    expect(FOKUS_SYMBOL).toEqual({ fokus: '◐', alt: '☰' });
    expect(fc).toMatch(/fokus-stripe-ark\{[^}]*min-width:32px[^}]*font-size:16px/);
    expect(readFileSync('index.html', 'utf8')).toContain('<span class="bmi-ic">◐</span>');   // samme symbol som menyen
  });
});
