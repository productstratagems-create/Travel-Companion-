/** Chip-raden: rulleposisjonen står stille og siste chip kan nås (v1.218.660). */
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { bindRullVakt, gjenopprettRull, tømFilterdel, chipsManglerIDom, HOPP_PX, rullerNå, skrivFilterdel, filterdelPlan, filterNode, RULL_RO_MS } from '../src/ui/filterRad.js';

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
    r.dispatchEvent(new Event('scroll')); r.dispatchEvent(new Event('touchend', { bubbles: true })); expect(rullerNå(fast)).toBe(true);   // rullet med fingeren nede: momentum etter slipp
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
describe('trykk er et valg, ikke en rulling (v1.218.666)', () => {
  const ev = (el, t) => el.dispatchEvent(new Event(t, { bubbles: true }));
  it('rent trykk (touchstart, touchend, click) gir ingen rulletid, og endret HTML skrives straks', () => {
    fast.innerHTML = rad(4); bindRullVakt(fast); fast._sistHtml = 'a'; const knapp = fast.querySelector('.rk-fchip');
    ev(knapp, 'touchstart'); expect(rullerNå(fast)).toBe(true);   // fingeren er nede
    ev(knapp, 'touchend'); expect(rullerNå(fast)).toBe(false);
    ev(knapp, 'click');
    expect(filterdelPlan({ sist: 'a', ny: 'b', ruller: rullerNå(fast), sistNode: 1, node: 1 })).toBe('skriv');
  });
  it('rulling med fingeren nede gir fortsatt rulletid etter slipp (utsettelsen står)', () => {
    fast.innerHTML = rad(4); bindRullVakt(fast); const r = lag(fast);
    ev(r, 'touchstart'); r.scrollLeft = 80; ev(r, 'scroll'); ev(r, 'touchend');
    expect(rullerNå(fast)).toBe(true);
    vi.setSystemTime(1_800_000_000_000 + RULL_RO_MS + 1); expect(rullerNå(fast)).toBe(false);
  });
  it('slipp etter rulling forlenger rolig-tiden fra slippet (momentum)', () => {
    fast.innerHTML = rad(4); bindRullVakt(fast); const r = lag(fast); const t0 = Date.now();
    ev(r, 'touchstart'); r.scrollLeft = 80; ev(r, 'scroll');
    vi.setSystemTime(t0 + 500); ev(r, 'touchend');
    vi.setSystemTime(t0 + 500 + RULL_RO_MS - 50); expect(rullerNå(fast)).toBe(true);   // bare sann om slippet selv satte tiden
  });
  it('trykk midt i rulletiden er et valg: tegnes straks, og flagget brukes opp', () => {
    fast.innerHTML = rad(4); bindRullVakt(fast); const r = lag(fast); r.scrollLeft = 80; ev(r, 'scroll');
    expect(rullerNå(fast)).toBe(true);
    ev(r.querySelector('.rk-fchip'), 'click'); expect(rullerNå(fast)).toBe(false);
    skrivFilterdel(fast, rad(4)); expect(fast._valgt).toBe(false);
    ev(fast.querySelector('.rk-chiprad'), 'click'); ev(fast.querySelector('.rk-chiprad'), 'touchstart'); expect(fast._valgt).toBe(false);   // klikk uten omtegning: neste berøring starter på nytt
    fast.innerHTML = rad(4); const r2 = lag(fast); r2.scrollLeft = 90; ev(r2, 'scroll'); expect(rullerNå(fast)).toBe(true);
  });
  it('fingeren nede uten rulling og uten klikk er fortsatt rolig', () => {
    fast.innerHTML = rad(4); bindRullVakt(fast); ev(fast.querySelector('.rk-chiprad'), 'touchstart'); expect(rullerNå(fast)).toBe(true);
  });
});
describe('tilbakestilling utenfra rettes (v1.218.663)', () => {
  const scroll = (r, x) => { r.scrollLeft = x; r.dispatchEvent(new Event('scroll')); };
  it('hopp til 0 fra langt ute, uten finger, settes tilbake og loggføres', () => {
    fast.innerHTML = rad(4); const logg = vi.fn(); bindRullVakt(fast, logg); const r = lag(fast);
    scroll(r, 120); scroll(r, 240); expect(fast._husk).toBe(240);
    scroll(r, 0);                                   // noe utenfra nullstiller
    expect(r.scrollLeft).toBe(240); expect(logg).toHaveBeenCalledTimes(1); expect(logg.mock.calls[0][0]).toContain('240 px');
  });
  it('rulling tilbake til start med fingeren på raden, eller i små steg, er brukerens eget valg', () => {
    fast.innerHTML = rad(4); const logg = vi.fn(); bindRullVakt(fast, logg); const r = lag(fast);
    scroll(r, 240); r.dispatchEvent(new Event('touchstart', { bubbles: true })); scroll(r, 0);
    expect(r.scrollLeft).toBe(0); expect(fast._husk).toBe(0); expect(logg).not.toHaveBeenCalled();
    r.dispatchEvent(new Event('touchend', { bubbles: true }));
    scroll(r, HOPP_PX); scroll(r, 0); expect(r.scrollLeft).toBe(0);   // ikke et hopp over terskelen
  });
  it('ny rad på start tegnes tilbake til husket posisjon; urørt rad og ingen husk røres ikke', () => {
    fast.innerHTML = rad(4); const logg = vi.fn(); bindRullVakt(fast, logg); let r = lag(fast); scroll(r, 200);
    fast.innerHTML = rad(4); r = lag(fast);          // en annen skriver byttet raden: scrollLeft 0, ingen scroll-hendelse
    expect(gjenopprettRull(fast)).toBe(true); expect(r.scrollLeft).toBe(200);
    expect(gjenopprettRull(fast)).toBe(false);       // allerede satt
    fast._husk = 0; r.scrollLeft = 0; expect(gjenopprettRull(fast)).toBe(false);
    fast._husk = 200; fast._rører = true; expect(gjenopprettRull(fast)).toBe(false);   // fingeren er på raden
  });
});
describe('filterdelen tømmes ikke hvert sekund (v1.218.664, loggen 11:48)', () => {
  it('tavle med stopp og avganger: ikke tømt; alt annet: tømt', () => {
    expect(tømFilterdel({ åpenListe: false, stopp: {}, tavle: 3 })).toBe(false);
    expect(tømFilterdel({ åpenListe: true, stopp: {}, tavle: 3 })).toBe(true);
    expect(tømFilterdel({ åpenListe: false, stopp: null, tavle: 3 })).toBe(true);
    expect(tømFilterdel({ åpenListe: false, stopp: {}, tavle: 0 })).toBe(true);
    expect(tømFilterdel({ åpenListe: false, stopp: {}, tavle: false })).toBe(true);
  });
  it('auto.js bruker den, og tømmer ikke ubetinget', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toContain("const tøm = tømFilterdel({ åpenListe: _open, stopp: _stop, tavle: _autoTavle && _dirs.length }), f0 = _el('auto-fast'), i0 = _el('auto-ikoner'); if (tøm && f0) f0.innerHTML = '';");
    expect(a).not.toContain("if (f0) f0.innerHTML = '';");
  });
});
describe('diagnostikk når chip-raden mangler (v1.218.668)', () => {
  it('chipsManglerIDom: ja bare når HTML har chips men DOM ikke', () => {
    fast.innerHTML = ''; expect(chipsManglerIDom(fast, rad(2))).toBe(true);
    fast.innerHTML = rad(2); expect(chipsManglerIDom(fast, rad(2))).toBe(false);
    fast.innerHTML = ''; expect(chipsManglerIDom(fast, '')).toBe(false); expect(chipsManglerIDom(null, rad(2))).toBe(false);
  });
  it('auto.js logger tom filterdel med årsak, bare ved endring', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toContain("if (_reisekort && _fastHtml === '' && _fastLogg !== 'tom')");
    expect(a).toContain("'chip-rad tom: retning=' + !!_retningInnhold + ' transport=' + !!_transportDel + ' steder=' + !!_stSynlig");
    expect(a).toContain("else if (_fastHtml !== '') _fastLogg = '';");
  });
  it('auto.js logger det før planen', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toContain('if (chipsManglerIDom(fast, _fastHtml))'); expect(a.indexOf('chipsManglerIDom(fast, _fastHtml)')).toBeLessThan(a.indexOf('const _fastPlan'));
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
describe('koblingen: tilbakestilling', () => {
  it('auto.js binder vakten med logg og kaller gjenopprettRull etter skrivingen', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toContain("if (fast) bindRullVakt(fast, msg =>");
    const i = a.indexOf("_fastPlan === 'skriv') { skrivFilterdel"), j = a.indexOf('if (fast) gjenopprettRull(fast);');
    expect(i).toBeGreaterThan(0); expect(j).toBeGreaterThan(i);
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
