// REISEKORT (v1.218.396): Auto-tavle med fullskjerms kart bak og et bunnkort som trekkes trinnløst.
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const store = {};
vi.mock('../src/storage.js', () => ({ storage: { get: k => (k in store ? store[k] : null), set: (k, v) => { store[k] = String(v); }, remove: k => { delete store[k]; } } }));
const { klemKortHøyde, høydeVedDrag, aktiverReisekort, reisekortAktivt, reisekortBunn, RK_MIN_PX, RK_HØYDE_KEY, RK_MAKS_ANDEL } = await import('../src/ui/reisekort.js');
const { NAV_ITEMS, MENY_SKJERMER, NAV_UNDER_INNSTILLINGER } = await import('../src/ui/nav.js');

describe('trinnløs høyde (rene regler)', () => {
  it('klemmes mellom laveste og høyeste, uten trinn', () => {
    expect(klemKortHøyde(10, 800)).toBe(RK_MIN_PX);
    expect(klemKortHøyde(5000, 800)).toBe(Math.round(800 * RK_MAKS_ANDEL));
    expect(klemKortHøyde(333, 800)).toBe(333);              // hvilken som helst høyde i mellom, ikke 3 trinn
    expect(klemKortHøyde(NaN, 800)).toBe(400);              // ingen lagret: halve vinduet
  });
  it('høyden følger fingeren 1:1: opp gjør høyere, ned lavere', () => {
    expect(høydeVedDrag(400, 500, 450, 800)).toBe(450);
    expect(høydeVedDrag(400, 500, 560, 800)).toBe(340);
    expect(høydeVedDrag(400, 500, 501, 800)).toBe(399);     // 1 px er 1 px
  });
});

const lagSide = () => {
  document.body.innerHTML = '<div id="app-nav"></div><div id="v-auto"><div id="auto-ombord"></div><div id="auto-topp"><div class="auto-tittel"></div><div id="auto-map-wrap"><div id="auto-map"></div></div><div id="auto-where"></div></div><div id="auto-her"></div><div id="auto-body"></div></div>';
};
const rekkefølge = () => [...document.getElementById('v-auto').querySelectorAll(':scope > *, #auto-topp > *')].map(e => e.id || e.className);

describe('Reisekort-formen', () => {
  beforeEach(() => { lagSide(); for (const k in store) delete store[k]; if (reisekortAktivt()) aktiverReisekort(false); });
  it('kartet ut av toppen, resten inn i kortet, med id og noder bevart', () => {
    const body = document.getElementById('auto-body'), kart = document.getElementById('auto-map-wrap');
    aktiverReisekort(true);
    expect(document.getElementById('rk-ark')).toBeTruthy();
    expect(document.getElementById('v-auto').classList.contains('reisekort')).toBe(true);
    expect(kart.parentNode.id).toBe('v-auto');                          // kartet er ikke i kortet
    expect(document.getElementById('rk-innhold').contains(body)).toBe(true);
    expect(document.getElementById('auto-body')).toBe(body);            // samme node: auto.js sine lyttere og id-er virker
  });
  it('slått av: hvert element tilbake der det var', () => {
    const før = rekkefølge();
    aktiverReisekort(true); aktiverReisekort(false);
    expect(rekkefølge()).toEqual(før);
    expect(document.getElementById('rk-ark')).toBeNull();
    expect(document.getElementById('v-auto').classList.contains('reisekort')).toBe(false);
    aktiverReisekort(false); aktiverReisekort(true); aktiverReisekort(true);   // gjentatte kall er trygge
    expect(document.querySelectorAll('#rk-ark').length).toBe(1);
  });
  it('dra i håndtaket: høyden følger fingeren hele veien, lagres ved slipp', () => {
    aktiverReisekort(true);
    const h = document.getElementById('rk-handle'), ark = document.getElementById('rk-ark');
    const start = reisekortBunn();
    const ev = (t, y) => h.dispatchEvent(new MouseEvent(t === 'down' ? 'pointerdown' : t === 'up' ? 'pointerup' : 'pointermove', { clientY: y, bubbles: true }));
    ev('down', 500);
    const sett = [];
    for (const y of [490, 470, 430, 421]) { ev('move', y); sett.push(reisekortBunn() - start); }
    expect(sett).toEqual([10, 30, 70, 79]);                              // trinnløst: hvert pikselsteg teller
    ev('up', 421);
    expect(store[RK_HØYDE_KEY]).toBe(String(reisekortBunn()));
    expect(ark.style.getPropertyValue('--rk-h')).toBe(reisekortBunn() + 'px');
  });
  it('tastatur: piltaster endrer høyden, Home/End hopper til ytterkantene', () => {
    aktiverReisekort(true);
    const h = document.getElementById('rk-handle'), v0 = reisekortBunn();
    h.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(reisekortBunn()).toBeGreaterThan(v0);
    h.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(reisekortBunn()).toBe(RK_MIN_PX);
  });
  it('huskes fra forrige gang', () => {
    store[RK_HØYDE_KEY] = '333'; aktiverReisekort(true);
    expect(reisekortBunn()).toBe(333);
  });
});

describe('Reisekort i menyen og i koden', () => {
  it('er en skjerm på lik linje med de andre: i menylinjen, i valgene og under innstillinger', () => {
    expect(NAV_ITEMS.some(i => i.view === 'v-reisekort' && i.label === 'reisekort')).toBe(true);
    expect(MENY_SKJERMER).toContain('v-reisekort');
    expect(NAV_UNDER_INNSTILLINGER.some(i => i.view === 'v-reisekort')).toBe(true);
  });
  it('en modus av Auto-tavle: navTo, tittel, kart som ikke kan skjules, innramming over kortet', () => {
    const n = readFileSync('src/ui/nav.js', 'utf8'), a = readFileSync('src/views/auto.js', 'utf8');
    expect(n).toMatch(/id === 'v-autokort'\) \{\s*const bytte = id === 'v-bytte', rk = id === 'v-reisekort', ak = id === 'v-autokort', kort = rk \|\| ak;/);
    expect(n).toMatch(/window\._settReisekort\(kort\)/);
    expect(n).toMatch(/window\._erReisekort && window\._erReisekort\(\) && iMeny\('v-reisekort'\)\) return 'v-reisekort'/);
    expect(a).toMatch(/_reisekort && autoTavle \? 'reisekort'/);
    expect(a).toMatch(/const kartSkjult = \(\) => _kartSkjultRå\(\) && !_reisekort;/);
    expect(a).toMatch(/L\.point\(2 \* FIT_PAD, 2 \* FIT_PAD \+ _rkB\)/);
    expect(a).toMatch(/panBy\(\[0, Math\.round\(_rkB \/ 2\)\]/);
  });
});

describe('dra-feltet er håndtaket + topplinja med beste stopp (v1.218.397)', () => {
  beforeEach(() => { lagSide(); for (const k in store) delete store[k]; if (reisekortAktivt()) aktiverReisekort(false); });
  const ptr = (el, t, y) => el.dispatchEvent(new MouseEvent(t, { clientY: y, bubbles: true }));
  it('topplinja (#auto-topp) står fast rett under håndtaket, utenfor rullefeltet', () => {
    aktiverReisekort(true);
    const ark = document.getElementById('rk-ark'), topp = document.getElementById('auto-topp');
    expect([...ark.children].map(c => c.id)).toEqual(['rk-handle', 'rk-topp', 'rk-innhold']);
    expect(document.getElementById('rk-topp').contains(topp)).toBe(true);
    expect(document.getElementById('rk-innhold').contains(topp)).toBe(false);
  });
  it('å dra i topplinja endrer høyden på samme måte som håndtaket', async () => {
    aktiverReisekort(true);
    const topp = document.getElementById('rk-topp'), v0 = reisekortBunn();
    ptr(topp, 'pointerdown', 500); ptr(topp, 'pointermove', 440); ptr(window, 'pointerup', 440);
    expect(reisekortBunn()).toBe(v0 + 60);
    expect(store[RK_HØYDE_KEY]).toBe(String(v0 + 60));
    await new Promise(r => setTimeout(r, 5));   // klikk-svelgeren fjernes etter en tikk
  });
  it('et trykk (under terskelen) er ikke et drag: høyden står, og klikket slippes gjennom', () => {
    aktiverReisekort(true);
    const topp = document.getElementById('rk-topp'), knapp = document.createElement('button'); document.getElementById('auto-where').appendChild(knapp);
    let klikk = 0; knapp.addEventListener('click', () => klikk++);
    const v0 = reisekortBunn();
    knapp.dispatchEvent(new MouseEvent('pointerdown', { clientY: 500, bubbles: true })); ptr(window, 'pointermove', 497); ptr(window, 'pointerup', 497);
    knapp.click();
    expect(reisekortBunn()).toBe(v0); expect(klikk).toBe(1); expect(store[RK_HØYDE_KEY]).toBeUndefined();
  });
  it('klikket rett etter et drag svelges (så en knapp ikke utløses av at du drar)', () => {
    aktiverReisekort(true);
    const knapp = document.createElement('button'); document.getElementById('auto-where').appendChild(knapp);
    let klikk = 0; knapp.addEventListener('click', () => klikk++);
    knapp.dispatchEvent(new MouseEvent('pointerdown', { clientY: 500, bubbles: true })); ptr(window, 'pointermove', 440); ptr(window, 'pointerup', 440);
    knapp.click();
    expect(klikk).toBe(0);
  });
  it('terskel og CSS: erDrag, ingen sticky-forskyvning i kortet, dra-flaten stopper nettleserens rulling', async () => {
    const { erDrag, RK_DRAG_TERSKEL_PX } = await import('../src/ui/reisekort.js');
    expect(erDrag(100, 100 + RK_DRAG_TERSKEL_PX - 1)).toBe(false); expect(erDrag(100, 100 - RK_DRAG_TERSKEL_PX)).toBe(true);
    const css = readFileSync('src/style/settings.css', 'utf8');
    expect(css).toMatch(/#v-auto\.reisekort \.rk-topp #auto-topp\{position:static;margin:0;/);
    expect(css).toMatch(/\.rk-topp\{flex:none;touch-action:none;/);
  });
});

describe('kartets kontroller over kortet (v1.218.400)', () => {
  beforeEach(() => { lagSide(); for (const k in store) delete store[k]; if (reisekortAktivt()) aktiverReisekort(false); });
  it('kartTrangt: søylen skjules når kartstripa over kortet er for lav', async () => {
    const { kartTrangt, RK_SØYLE_PX } = await import('../src/ui/reisekort.js');
    expect(kartTrangt(800, 400)).toBe(false);
    expect(kartTrangt(800, 800 - RK_SØYLE_PX)).toBe(false);
    expect(kartTrangt(800, 800 - RK_SØYLE_PX + 1)).toBe(true);
    expect(kartTrangt(NaN, 100)).toBe(false);
  });
  it('--rk-h følger kortet på #v-auto (kartets kontroller bruker den), og ryddes når modusen slås av', () => {
    aktiverReisekort(true);
    const v = document.getElementById('v-auto'), h = document.getElementById('rk-handle');
    expect(v.style.getPropertyValue('--rk-h')).toBe(reisekortBunn() + 'px');
    h.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(v.style.getPropertyValue('--rk-h')).toBe(reisekortBunn() + 'px');
    h.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(v.classList.contains('rk-trangt')).toBe(true);
    aktiverReisekort(false);
    expect(v.style.getPropertyValue('--rk-h')).toBe(''); expect(v.classList.contains('rk-trangt')).toBe(false);
  });
  it('CSS løfter søylen over kortet, og fokusrammen romme kortet', () => {
    const css = readFileSync('src/style/settings.css', 'utf8'), a = readFileSync('src/views/auto.js', 'utf8');
    expect(css).toMatch(/#v-auto\.reisekort #auto-map \.leaflet-bottom\{bottom:calc\(var\(--rk-h,0px\) \+ 8px\)\}/);
    expect(css).toMatch(/#v-auto\.reisekort\.rk-trangt #auto-map \.kart-verktøy\{display:none\}/);
    expect(a).toMatch(/function _rammFokus\(r\) \{\s+const _rkB = reisekortBunn\(\);/);
    expect(a).toMatch(/40 \+ \(lappB \? 30 : 0\) \+ _rkB\]/);
    expect(a).toMatch(/nesteFokus\(_kartFokus, _autoTavle \? KART_FOKUS_TAVLE : KART_FOKUS\)/);   // samme fokusrekke som Auto-tavle
  });
});

describe('Auto-kort (v1.218.402): Auto-reises innhold i samme kortform', () => {
  it('er en skjerm på lik linje med de andre: menylinjen, valgene og under innstillinger', () => {
    expect(NAV_ITEMS.some(i => i.view === 'v-autokort' && i.label === 'auto-kort')).toBe(true);
    expect(MENY_SKJERMER).toContain('v-autokort');
    expect(NAV_UNDER_INNSTILLINGER.some(i => i.view === 'v-autokort')).toBe(true);
  });
  it('en modus av Auto-REISE (ikke tavle): kortformen er den samme, tittelen og aktiv-merket skiller dem', () => {
    const n = readFileSync('src/ui/nav.js', 'utf8'), a = readFileSync('src/views/auto.js', 'utf8');
    expect(n).toMatch(/const på = id === 'v-autotavle' \|\| bytte \|\| rk \|\| \(!ak && bareAutoTavle\(\)\);/);   // auto-kort er aldri tavle
    expect(n).toMatch(/window\._settReisekort\(kort\)/);
    expect(n).toMatch(/window\._erAutoKort && window\._erAutoKort\(\) && iMeny\('v-autokort'\)\) return 'v-autokort'/);
    expect(a).toMatch(/export function erReisekort\(\) \{ return _reisekort && _autoTavle; \}/);
    expect(a).toMatch(/export function erAutoKort\(\) \{ return _reisekort && !_autoTavle; \}/);
    expect(a).toMatch(/const ny = !!på;/);                                  // kortformen krever ikke tavle lenger
    expect(a).not.toMatch(/if \(!på && _reisekort\) settReisekort\(false\);/);   // å slå av tavle slår ikke av kortformen
  });
});

describe('Auto-rute (v1.218.404): Rutes innhold i samme kortform', () => {
  const lagRute = () => {
    document.body.innerHTML = '<div id="app-nav"></div><div id="v-board"><div id="demo-note"></div><div id="board-updated"></div><div class="map-wrap"><div id="board-map"></div></div><div class="board-header-slim"><span id="station-name"></span></div><div id="line-strip"></div><div id="dep-list"></div></div>'
      + '<div id="v-auto"><div id="auto-topp"><div id="auto-map-wrap"><div id="auto-map"></div></div></div><div id="auto-body"></div></div>';
  };
  const orden = () => [...document.getElementById('v-board').children].map(e => e.id || e.className);
  beforeEach(() => { if (reisekortAktivt()) { aktiverReisekort(false, document, 'rute'); aktiverReisekort(false, document, 'auto'); } lagRute(); for (const k in store) delete store[k]; });   // av FØR siden bygges på nytt
  it('Rute: kartet (direkte barn) ut og bak, topplinja (.board-header-slim) under håndtaket, tittel «auto-rute», resten i kortet', () => {
    aktiverReisekort(true, document, 'rute');
    const v = document.getElementById('v-board');
    expect(v.classList.contains('reisekort')).toBe(true);
    expect(document.getElementById('rk-topp').contains(document.querySelector('.board-header-slim'))).toBe(true);
    expect(document.querySelector('#rk-topp .screen-label').textContent).toBe('auto-rute');
    expect(document.getElementById('rk-innhold').contains(document.getElementById('dep-list'))).toBe(true);
    expect(v.querySelector(':scope > .map-wrap')).toBeTruthy();                 // kartet ligger utenfor kortet
  });
  it('slått av: alt tilbake i NØYAKTIG opprinnelig rekkefølge (kartet var midt i lista), uten kort og tittel', () => {
    const før = orden();
    aktiverReisekort(true, document, 'rute'); aktiverReisekort(false, document, 'rute');
    expect(orden()).toEqual(før);
    expect(document.getElementById('rk-ark')).toBeNull();
    expect(document.querySelector('.screen-label')).toBeNull();
  });
  it('ett kort om gangen: Auto-kort overtar fra Auto-rute (og motsatt), og av-kall for en annen visning rører ingenting', () => {
    aktiverReisekort(true, document, 'rute');
    aktiverReisekort(false, document, 'auto');                                   // feil visning: ingen effekt
    expect(document.getElementById('v-board').classList.contains('reisekort')).toBe(true);
    aktiverReisekort(true, document, 'auto');                                    // Auto-kort overtar
    expect(document.getElementById('v-board').classList.contains('reisekort')).toBe(false);
    expect(document.getElementById('v-auto').classList.contains('reisekort')).toBe(true);
    expect(document.querySelectorAll('#rk-ark').length).toBe(1);
    expect(orden()).toContain('map-wrap');                                       // Rute er hel igjen
  });
  it('menyen, navTo, navActive og Rute-kartet bruker kortet', () => {
    expect(NAV_ITEMS.some(i => i.view === 'v-autorute' && i.label === 'auto-rute')).toBe(true);
    expect(MENY_SKJERMER).toContain('v-autorute'); expect(NAV_UNDER_INNSTILLINGER.some(i => i.view === 'v-autorute')).toBe(true);
    const n = readFileSync('src/ui/nav.js', 'utf8'), b = readFileSync('src/views/board.js', 'utf8'), css = readFileSync('src/style/settings.css', 'utf8');
    expect(n).toMatch(/if \(id === 'v-board' \|\| id === 'v-autorute'\) \{\s*const kort = id === 'v-autorute';/);
    expect(n).toMatch(/window\._erRuteKort && window\._erRuteKort\(\) && iMeny\('v-autorute'\)\) return 'v-autorute'/);
    expect(b).toMatch(/aktiverReisekort\(_ruteKort, document, 'rute'\)/);
    expect((b.match(/bunn: reisekortBunn\(\)/g) || []).length).toBeGreaterThanOrEqual(5);   // alle innrammingene rommer kortet
    expect(b).toMatch(/40 \+ _rkB\]/);
    expect(css).toMatch(/#v-board\.reisekort > \.map-wrap\{position:fixed;/);
    expect(css).toMatch(/#v-board\.reisekort #board-map \.leaflet-bottom\{bottom:calc\(var\(--rk-h,0px\) \+ 8px\)\}/);
  });
});
