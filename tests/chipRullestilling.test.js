/** Chip-raden: rulleposisjonen står stille og siste chip kan nås (v1.218.660). */
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { bindRullVakt, rullerNå, skrivFilterdel, filterdelPlan, filterNode, RULL_RO_MS } from '../src/ui/filterRad.js';

const rad = (n) => '<div class="rk-filterdel"><div class="rk-chiprad">' + Array.from({ length: n }, (_, i) => '<button class="rk-fchip">chip ' + i + '</button>').join('') + '</div></div>';
// jsdom har ingen layout: scrollWidth/clientWidth/scrollLeft styres her.
const lag = (el, { sw = 800, cw = 358 } = {}) => {
  const r = el.querySelector('.rk-chiprad'); let x = 0;
  Object.defineProperty(r, 'scrollWidth', { get: () => sw, configurable: true }); Object.defineProperty(r, 'clientWidth', { get: () => cw, configurable: true });
  Object.defineProperty(r, 'scrollLeft', { get: () => x, set: v => { x = v; }, configurable: true }); return r;
};
let fast;
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1_800_000_000_000); document.body.innerHTML = '<div id="f"></div>'; fast = document.getElementById('f'); });

describe('omtegning tar med rulleposisjonen', () => {
  it('filterdelen skrives på nytt til nye knapper (så nye handlere kan bindes)', () => {
    fast.innerHTML = rad(4); lag(fast).scrollLeft = 240;
    const gammel = fast.querySelector('.rk-chiprad');
    skrivFilterdel(fast, rad(4).replace('chip 0', 'chip 0 endret'));
    const ny = fast.querySelector('.rk-chiprad'); expect(ny).not.toBe(gammel);
    expect(ny.textContent).toContain('chip 0 endret');
  });
  it('gjenopprettes og begrenses til den nye radens ende', () => {
    fast.innerHTML = rad(4); lag(fast, { sw: 800, cw: 358 }).scrollLeft = 400;
    // etter omtegning gir målene en kortere rad: maks = 500 - 358 = 142
    const orig = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    Object.defineProperty(fast, 'innerHTML', { configurable: true, set(v) { orig.set.call(this, v); lag(this, { sw: 500, cw: 358 }); }, get() { return orig.get.call(this); } });
    skrivFilterdel(fast, rad(3)); expect(fast.querySelector('.rk-chiprad').scrollLeft).toBe(142);
  });
  it('uten rulling skjer ingenting rart (scrollLeft 0 forblir 0), og _sistHtml huskes', () => {
    fast.innerHTML = rad(2); skrivFilterdel(fast, rad(2)); expect(fast.querySelector('.rk-chiprad').scrollLeft).toBe(0); expect(fast._sistHtml).toBe(rad(2));
  });
});
describe('ingen omtegning mens du ruller eller rører', () => {
  it('berøring og rulling gir rullerNå i RULL_RO_MS, så slippes raden', () => {
    fast.innerHTML = rad(4); bindRullVakt(fast); const r = fast.querySelector('.rk-chiprad');
    expect(rullerNå(fast)).toBe(false);
    r.dispatchEvent(new Event('touchstart', { bubbles: true })); expect(rullerNå(fast)).toBe(true);
    vi.setSystemTime(Date.now() + 5000); expect(rullerNå(fast)).toBe(true);   // fingeren er fortsatt nede
    r.dispatchEvent(new Event('touchend', { bubbles: true })); expect(rullerNå(fast)).toBe(true);   // momentum etter slipp
    vi.setSystemTime(Date.now() + RULL_RO_MS + 1); expect(rullerNå(fast)).toBe(false);
  });
  it('scroll-hendelser alene (momentum) holder den også urørt', () => {
    fast.innerHTML = rad(4); bindRullVakt(fast); fast.querySelector('.rk-chiprad').dispatchEvent(new Event('scroll'));
    expect(rullerNå(fast)).toBe(true); vi.setSystemTime(Date.now() + RULL_RO_MS + 1); expect(rullerNå(fast)).toBe(false);
  });
  it('vakten bindes bare én gang', () => {
    const f = vi.spyOn(fast, 'addEventListener'); bindRullVakt(fast); const n = f.mock.calls.length; bindRullVakt(fast); expect(f.mock.calls.length).toBe(n);
  });
});
describe('uendret HTML røres aldri, og omtegning ved scroll loggføres (v1.218.661)', () => {
  it('logger når en rad med scroll > 0 erstattes, ikke ved scroll 0', () => {
    fast.innerHTML = rad(4); lag(fast).scrollLeft = 120; const logg = vi.fn();
    skrivFilterdel(fast, rad(3), logg); expect(logg).toHaveBeenCalledTimes(1); expect(logg.mock.calls[0][0]).toContain('120 px');
    fast.innerHTML = rad(4); skrivFilterdel(fast, rad(3), logg); expect(logg).toHaveBeenCalledTimes(1);
  });
});
describe('planen for omtegningen', () => {
  const N = {};
  it('lik HTML og samme node røres aldri — også under rulling; endret under rulling utsettes; endret og rolig skrives', () => {
    expect(filterdelPlan({ sist: 'a', ny: 'a', ruller: false, sistNode: N, node: N })).toBe('urørt');
    expect(filterdelPlan({ sist: 'a', ny: 'a', ruller: true, sistNode: N, node: N })).toBe('urørt');
    expect(filterdelPlan({ sist: 'a', ny: 'b', ruller: true, sistNode: N, node: N })).toBe('utsett');
    expect(filterdelPlan({ sist: 'a', ny: 'b', ruller: false, sistNode: N, node: N })).toBe('skriv');
    expect(filterdelPlan({ sist: undefined, ny: 'b', ruller: false })).toBe('skriv');
  });
  it('lik HTML men raden er tømt eller byttet av andre → skrives på nytt (chipsene forsvant, v1.218.661)', () => {
    expect(filterdelPlan({ sist: 'a', ny: 'a', ruller: false, sistNode: N, node: null })).toBe('skriv');
    expect(filterdelPlan({ sist: 'a', ny: 'a', ruller: false, sistNode: N, node: {} })).toBe('skriv');
    expect(filterdelPlan({ sist: 'a', ny: 'a', ruller: true, sistNode: N, node: null })).toBe('skriv');
    expect(filterdelPlan({ sist: 'a', ny: 'a', ruller: false, sistNode: null, node: null })).toBe('skriv');   // ingenting skrevet av oss
    expect(filterdelPlan({ sist: 'a', ny: 'a', ruller: false })).toBe('skriv');
  });
  it('ekte DOM: tømt #auto-fast tegnes igjen, urørt rad beholder noden, tom HTML skrives ikke hvert tikk', () => {
    const el = document.createElement('div'); const html = rad(3);
    const tikk = h => { const p = filterdelPlan({ sist: el._sistHtml, ny: h, ruller: false, sistNode: el._sistNode, node: filterNode(el) }); if (p === 'skriv') skrivFilterdel(el, h); return p; };
    expect(tikk(html)).toBe('skriv'); const node = el.firstChild;
    expect(tikk(html)).toBe('urørt'); expect(el.firstChild).toBe(node);
    el.innerHTML = '';                       // en annen skriver tømmer raden
    expect(tikk(html)).toBe('skriv'); expect(el.querySelector('.rk-fchip')).toBeTruthy();
    expect(tikk('')).toBe('skriv'); expect(tikk('')).toBe('urørt');
  });
});
describe('koblingen og CSS', () => {
  const a = readFileSync('src/views/auto.js', 'utf8'), css = readFileSync('src/style/settings.css', 'utf8');
  it('auto.js: utsetter omtegningen under rulling, skriver med skrivFilterdel, og binder ikke handlere på uskrevne knapper', () => {
    expect(a).toContain('filterdelPlan({ sist: fast._sistHtml, ny: _fastHtml, ruller: rullerNå(fast), sistNode: fast._sistNode, node: filterNode(fast) })');
    expect(a).toContain("const _fastUberørt = _fastPlan !== 'skriv';");
    expect(a).toContain("if (_fastPlan === 'utsett') setTimeout(");
    expect(a).toContain("else if (_fastPlan === 'skriv') { skrivFilterdel(fast, _fastHtml, msg =>");
    expect(a).toContain('...(fast && !_fastUberørt ? fast.querySelectorAll(sel) : [])');
    expect(a).not.toContain('fast.innerHTML = _fastHtml;');
    expect(a).toContain("åpen.scrollIntoView({ inline: 'nearest', block: 'nearest' })");
  });
  it('CSS: scroll-padding og en avslutter som sikrer høyre margin ved full rulling', () => {
    expect(css).toContain('.rk-chiprad{scroll-padding-inline:16px}'); expect(css).toMatch(/\.rk-chiprad::after\{content:"";flex:0 0 1px\}/);
  });
});
