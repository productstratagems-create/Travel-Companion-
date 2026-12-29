/** Fokusvisning, ingenting flyter oppå innhold og kortet står stille under fingeren (v1.218.647). */
// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';

const store = {};
import { vi } from 'vitest';
vi.mock('../src/storage.js', () => ({ storage: { get: k => (k in store ? store[k] : null), set: (k, v) => { store[k] = String(v); }, remove: k => { delete store[k]; } } }));
const { initFokus, settVekk, plasserFokus, fokusVisning } = await import('../src/fokus.js');
const { reisekortDrar } = await import('../src/ui/reisekort.js');

const css = readFileSync('src/style/fokus.css', 'utf8');
const regel = sel => { const i = css.indexOf(sel); return i < 0 ? '' : css.slice(i, css.indexOf('}', i) + 1); };
const side = (medArk) => {
  document.documentElement.removeAttribute('data-fokus-har');
  document.body.innerHTML = '<div id="v-auto" class="' + (medArk ? 'reisekort' : '') + '">' + (medArk ? '<section class="rk-ark" id="rk-ark"><div class="rk-topp" id="rk-topp"></div><div class="rk-innhold"><div id="auto-body"></div></div></section>' : '<div id="auto-body"></div>') + '</div>';
  initFokus(document);
};
beforeEach(() => { for (const k of Object.keys(store)) delete store[k]; });

describe('vekkelinja står i flyten, aldri flytende', () => {
  it('CSS: ingen fast posisjon eller z-index på vekkelinja', () => {
    const r = css.slice(css.indexOf('/* Vekkelinja'));
    expect(r).not.toMatch(/position:\s*fixed/); expect(r).not.toMatch(/z-index/);
  });
  it('elementet står rett før tavla (stabil forelder: ikke slettet når tavla tegnes)', () => {
    side(true);
    const v = document.getElementById('fokus-vekk'), b = document.getElementById('auto-body');
    expect(v.nextSibling).toBe(b); expect(v.parentNode).toBe(b.parentNode);
    b.innerHTML = '<p>tegnet på nytt</p>'; expect(document.getElementById('fokus-vekk')).toBe(v);
  });
});

describe('«vis alt»-knappen: i kortet på Reisekort, ellers som før', () => {
  it('Reisekort på visningen: knappen står i topplinja og er ikke fast posisjonert', () => {
    side(true); fokusVisning('v-auto'); plasserFokus(document);
    const s = document.getElementById('fokus-stripe');
    expect(s.parentNode.id).toBe('rk-topp'); expect(s.classList.contains('fokus-stripe-ark')).toBe(true);
    const r = regel('.fokus-stripe.fokus-stripe-ark');
    expect(r).toMatch(/position:\s*static/); expect(r).not.toMatch(/z-index:\s*5/);
  });
  it('uten kort, eller på en annen visning: knappen tilbake på siden (flytende som før)', () => {
    side(true); fokusVisning('v-auto'); plasserFokus(document);
    fokusVisning('v-track');
    const s = document.getElementById('fokus-stripe'); expect(s.parentNode).toBe(document.body); expect(s.classList.contains('fokus-stripe-ark')).toBe(false);
    side(false); fokusVisning('v-auto'); expect(document.getElementById('fokus-stripe').parentNode).toBe(document.body);
  });
  it('kortet slås av: knappen følger med ut (rk-endret)', () => {
    side(true); fokusVisning('v-auto'); plasserFokus(document);
    document.getElementById('v-auto').classList.remove('reisekort');
    window.dispatchEvent(new Event('rk-endret'));
    expect(document.getElementById('fokus-stripe').parentNode).toBe(document.body);
  });
  it('ingen ekstra bunnpolstring for flytende elementer lenger', () => { expect(css).not.toMatch(/\.rk-innhold\{padding-bottom/); });
});

describe('vekkelinja skriver bare ved endring', () => {
  const m = { grunn: 'plattform', tone: 'varsel', tekst: 'Plattformen er endret' };
  it('samme melding hvert tikk: samme DOM-node, ingen ny skriving', () => {
    side(true); settVekk(m, document);
    const v = document.getElementById('fokus-vekk'), node = v.firstChild;
    for (let i = 0; i < 5; i++) settVekk({ ...m }, document);
    expect(v.firstChild).toBe(node); expect(v.hidden).toBe(false);
  });
  it('endret tekst skriver, og null skjuler (også etter gjentatte null)', () => {
    side(true); settVekk(m, document);
    settVekk({ ...m, tekst: 'Ny tekst' }, document); expect(document.getElementById('fokus-vekk').textContent).toBe('Ny tekst');
    settVekk(null, document); settVekk(null, document);
    expect(document.getElementById('fokus-vekk').hidden).toBe(true); expect(document.getElementById('fokus-vekk').textContent).toBe('');
    settVekk(m, document); expect(document.getElementById('fokus-vekk').hidden).toBe(false);
  });
  it('innstilt er assertive, også når den kommer etter en polite med samme tekst', () => {
    side(true); settVekk({ ...m, grunn: 'rekker-ikke' }, document); settVekk({ ...m, grunn: 'innstilt' }, document);
    expect(document.getElementById('fokus-vekk').getAttribute('aria-live')).toBe('assertive');
  });
});

describe('tavla står stille under fingeren', () => {
  it('reisekortDrar er sann bare mens kortet dras', () => {
    document.body.innerHTML = '<section class="rk-ark" id="rk-ark"></section>';
    expect(reisekortDrar()).toBe(false);
    document.getElementById('rk-ark').classList.add('rk-drar'); expect(reisekortDrar()).toBe(true);
  });
  it('auto.js: ingen tegning under drag, og én tegning når du slipper', () => {
    const auto = readFileSync('src/views/auto.js', 'utf8');
    expect(auto).toMatch(/_flyFristVenter = true; return; \} \}\n  if \(reisekortDrar\(\)\) \{ _draVenter = true; return; \}/);
    expect(auto).toMatch(/addEventListener\('rk-sluppet', \(\) => \{ if \(_draVenter\) \{ _draVenter = false; _renderBody\(\); \} \}\)/);
    const rk = readFileSync('src/ui/reisekort.js', 'utf8');
    expect(rk).toMatch(/ark\.classList\.remove\('rk-drar'\);\n\s+_varsle\('rk-sluppet'\);/);
    expect(rk.split("_varsle('rk-endret')").length - 1).toBe(2);   // kortet slås PÅ og AV: knappen følger med begge veier
  });
});

describe('knappen i overskriftsraden (v1.218.659)', () => {
  const medHode = () => {
    side(true);
    document.getElementById('rk-topp').insertAdjacentHTML('afterbegin', '<div id="auto-topp"><div class="auto-knapper"><button>↻</button></div><div id="auto-where"></div></div><div id="auto-fast"></div>');
    fokusVisning('v-auto'); plasserFokus(document);
  };
  it('pillen står i #auto-topp rett etter ↻⋮ (tegnes ikke på nytt), ikke som egen rad under filtrene', () => {
    medHode();
    const s = document.getElementById('fokus-stripe');
    expect(s.parentNode.id).toBe('auto-topp'); expect(s.previousElementSibling.className).toBe('auto-knapper'); expect(s.classList.contains('fokus-stripe-ark')).toBe(true);
    document.getElementById('auto-where').innerHTML = 'tegnet på nytt'; expect(document.getElementById('fokus-stripe').parentNode.id).toBe('auto-topp');
  });
  it('uten #auto-topp (andre ark) faller den tilbake til topplinja; flytende utenfor ark', () => {
    side(true); fokusVisning('v-auto'); plasserFokus(document);
    expect(document.getElementById('fokus-stripe').parentNode.id).toBe('rk-topp');
    side(false); fokusVisning('v-auto'); plasserFokus(document); expect(document.getElementById('fokus-stripe').parentNode).toBe(document.body);
  });
  it('kortform i raden, full tekst ellers; etikettraden er like høy som pillen', () => {
    medHode(); const s = document.getElementById('fokus-stripe');
    document.body.dataset.x = ''; // tekst settes av _oppdaterUi
    expect(readFileSync('src/fokus.js', 'utf8')).toContain(`<span class="fs-lang">' + full + '</span><span class="fs-kort" aria-hidden="true">' + (alt ? FOKUS_SYMBOL.alt : FOKUS_SYMBOL.fokus) + '</span>`);   // v1.218.673: kortform = symbol (v1.218.755: de to knappene Fokus alltid hadde)
    expect(css).toMatch(/\.fokus-stripe \.fs-kort\{display:none\}/); expect(css).toMatch(/\.fokus-stripe-ark \.fs-lang\{display:none\}/); expect(css).toMatch(/\.fokus-stripe-ark \.fs-kort\{display:inline\}/);
    expect(regel('.fokus-stripe.fokus-stripe-ark')).toMatch(/float:right/); expect(regel('.fokus-stripe.fokus-stripe-ark')).toMatch(/min-height:32px/);
    expect(css).toMatch(/#v-auto\.reisekort #auto-where > \.set-label:first-child\{min-height:34px;display:flow-root\}/);
    expect(s).toBeTruthy();
  });
});
