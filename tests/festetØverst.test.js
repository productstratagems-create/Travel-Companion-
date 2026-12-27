import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const css = fs.readFileSync('src/style/settings.css', 'utf8');
const auto = fs.readFileSync('src/views/auto.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const rkKilde = fs.readFileSync('src/ui/reisekort.js', 'utf8');
const regel = start => css.split('\n').find(l => l.startsWith(start)) || '';

describe('filterlinja og «ikke rekker» i den faste toppen (v1.218.532)', () => {
  it('#auto-fast finnes i HTML og flyttes av reisekort.js inn i topplinja (ikke rullefeltet)', () => {
    expect(html).toContain('<div id="auto-fast"></div>');
    expect(rkKilde).toMatch(/topp: n => n\.id === 'auto-topp' \|\| n\.id === 'auto-her' \|\| n\.id === 'auto-ikoner' \|\| n\.id === 'auto-fast'/);   // v1.218.737 (bevisst endret): Fra → Reisen i den faste toppen
  });
  it('auto.js tegner filterlinja og ikke-folden i #auto-fast i kortform, ikke i lista', () => {
    expect(auto).toMatch(/const _fastHtml = _reisekort \? filterDelKortHtml\(\{ hånd: _hånd, åpen: _filterPanel, ikke: _ikkeRad,/);   // v1.218.585: chip-rad + panel + «ikke rekker»-rad
    expect(auto).toMatch(/skrivFilterdel\(fast, _fastHtml,/);   // v1.218.548: skrives bare ved endring (uendretTegning); v1.218.660: via skrivFilterdel, med rulleposisjon
    expect(auto).toContain("(_reisekort ? '' : ikkeHtml) + anbefalingAndreHtml(anb)");
    // filterlinja står ikke lenger først i body.innerHTML
    expect(auto).not.toMatch(/body\.innerHTML = \(_reisekort \? filterFoldHtml\(/);
  });
  it('handlerne finner knappene i begge rotene', () => {
    expect(auto).toContain("const rot = { qa: sel => [...body.querySelectorAll(sel), ...(fast && !_fastUberørt ? fast.querySelectorAll(sel) : []), ...(_ik && _ikSkrevet ? _ik.querySelectorAll(sel) : [])]");
    expect(auto).toContain("rot.qa('.at-retning [data-retning]')");
    expect(auto).toContain("const det = rot.q('.at-ikke');");
  });
  it('ingen sticky på filterlinja og ikke-folden; åpne folder har egen rulling', () => {
    expect(css).not.toMatch(/\.rk-innhold \.auto-filterfold\{position:sticky/);
    expect(css).not.toMatch(/\.rk-innhold \.at-ikke\{position:sticky/);
    expect(css).not.toContain('rk-stikk');
    const o = regel('#v-auto.reisekort .rk-topp #auto-fast .auto-filterfold[open]');
    expect(o).toContain('max-height:min(60dvh,calc(var(--rk-h,60dvh) - 8rem),28rem)');   // v1.218.572: taket følger kortets høyde
    expect(o).toContain('overflow-y:auto');
    expect(o).toContain('touch-action:pan-y');
  });
});

describe('«Andre alternativer» og kanten (v1.218.528–530)', () => {
  it('«Andre alternativer» er sticky øverst i rullefeltet under kanten', () => {
    const a = css.split('\n').find(l => l.startsWith('#v-auto.reisekort .rk-innhold .anb-andre{position:sticky'));
    expect(a).toContain('position:sticky');
    expect(a).toContain('top:var(--rk-kant,6px)');
    expect(a).toContain('background:var(--bg)');
  });
  it('en egen kant dekker glipen, og topplinja maler den statisk over rullefeltet', () => {
    expect(css).toMatch(/\.rk-innhold::before\{content:"";display:block;position:sticky;top:0;z-index:6;height:var\(--rk-kant,6px\);background:var\(--bg\)\}/);
    const t = regel('#v-auto.reisekort .rk-topp{position:relative;');
    expect(t).toContain('box-shadow:0 var(--rk-kant,6px) 0 0 var(--bg)');
    expect(+t.match(/z-index:(\d+)/)[1]).toBeGreaterThan(6);
  });
  it('ingen lapp eller negativ margin som dekker innhold', () => {
    expect(css).not.toMatch(/\.auto-filterfold::before/);
    expect(css).not.toMatch(/rk-stikk0/);
  });
  it('tomme/skjulte blokker over lista tar ingen plass', () => {
    expect(css).toMatch(/\.rk-innhold > :empty,#v-auto\.reisekort \.rk-innhold > \[hidden\]\{display:none\}/);
  });
});

describe('ingen gummibånd i rullefeltet (v1.218.531)', () => {
  it('.rk-innhold har overscroll-behavior-y:none, contain som reserve', () => {
    expect(regel('.rk-innhold{')).toContain('overscroll-behavior:contain;overscroll-behavior-y:none');
  });
});

describe('«Andre alternativer» snapper på plass (v1.218.536)', () => {
  it('rullefeltet har y proximity snap, med kanten og overskriften som snapp-punkter', () => {
    const r = css.split('\n').find(l => l.startsWith('#v-auto.reisekort .rk-innhold{scroll-snap-type'));
    expect(r).toContain('scroll-snap-type:y proximity');
    expect(r).toContain('scroll-padding-top:var(--rk-kant,6px)');
    expect(css).toContain('#v-auto.reisekort .rk-innhold::before{scroll-snap-align:start}');
    expect(css).toContain('#v-auto.reisekort .rk-innhold .anb-andre{scroll-snap-align:start}');
  });
  it('ikke mandatory (da kunne lista ikke rulles fritt forbi siste snapp-punkt)', () => {
    expect(css).not.toMatch(/\.rk-innhold\{scroll-snap-type:y mandatory/);
  });
});
