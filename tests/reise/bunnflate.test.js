// Reise: den ekspanderbare bunnflaten. Trinn, tastatur, sveip, ARIA, og at flaten ikke eier innholdet (ingen ombygging av DOM).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import { byggBunnflate, nesteTrinn, trinnEtterSveip, TRINN, SVEIP_PX } from '../../src/views/reise/bunnflate.js';

const ptr = (type, y) => { const e = new MouseEvent(type, { bubbles: true, clientY: y }); return e; };
beforeEach(() => { document.body.innerHTML = ''; });
const mont = (o = {}) => { const b = byggBunnflate(document, o); document.body.append(b.rot); return b; };

describe('trinnlogikk (ren)', () => {
  it('syklus peek → halv → full → peek; piler stopper i endene', () => {
    expect(TRINN).toEqual(['peek', 'halv', 'full']);
    expect(['peek', 'halv', 'full'].map(t => nesteTrinn(t, 0))).toEqual(['halv', 'full', 'peek']);
    expect([nesteTrinn('peek', 1), nesteTrinn('halv', 1), nesteTrinn('full', 1)]).toEqual(['halv', 'full', 'full']);
    expect([nesteTrinn('peek', -1), nesteTrinn('halv', -1), nesteTrinn('full', -1)]).toEqual(['peek', 'peek', 'halv']);
    expect(nesteTrinn('ukjent', 0)).toBe('halv');
  });
  it('sveip: oppover åpner, nedover lukker, under terskelen er ikke et sveip (grensen er SVEIP_PX)', () => {
    expect(trinnEtterSveip('peek', -SVEIP_PX)).toBe('halv'); expect(trinnEtterSveip('halv', SVEIP_PX)).toBe('peek');
    expect(trinnEtterSveip('peek', -(SVEIP_PX - 1))).toBeNull(); expect(trinnEtterSveip('peek', SVEIP_PX - 1)).toBeNull(); expect(trinnEtterSveip('peek', NaN)).toBeNull();
    expect(trinnEtterSveip('full', -200)).toBe('full');
  });
});

describe('DOM, ARIA og betjening', () => {
  it('starter kompakt: handle er en knapp med aria-expanded=false, innholdet er skjult', () => {
    const b = mont(); const h = b.rot.querySelector('.rs-ark-handle');
    expect(h.tagName).toBe('BUTTON'); expect(h.getAttribute('aria-expanded')).toBe('false'); expect(b.rot.dataset.trinn).toBe('peek'); expect(b.innhold.hidden).toBe(true); expect(h.getAttribute('aria-controls')).toBe('rs-ark-innhold'); expect(h.getAttribute('aria-label')).toMatch(/kompakt.*utvide/);
  });
  it('klikk/Enter på handle åpner ett trinn om gangen og varsler kalleren; full lukker igjen', () => {
    const on = vi.fn(), b = mont({ onTrinn: on }), h = b.rot.querySelector('.rs-ark-handle');
    h.click(); expect(b.trinn()).toBe('halv'); expect(h.getAttribute('aria-expanded')).toBe('true'); expect(b.innhold.hidden).toBe(false);
    h.click(); expect(b.trinn()).toBe('full'); expect(h.getAttribute('aria-label')).toMatch(/lukke/);
    h.click(); expect(b.trinn()).toBe('peek'); expect(on.mock.calls.map(c => c[0])).toEqual(['halv', 'full', 'peek']);
  });
  it('piltaster hopper trinn og Escape lukker; tastene gjør ingenting uten effekt', () => {
    const on = vi.fn(), b = mont({ onTrinn: on }), h = b.rot.querySelector('.rs-ark-handle'), tast = k => h.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    tast('ArrowUp'); tast('ArrowUp'); expect(b.trinn()).toBe('full'); tast('ArrowUp'); expect(on).toHaveBeenCalledTimes(2);
    tast('ArrowDown'); expect(b.trinn()).toBe('halv'); tast('Escape'); expect(b.trinn()).toBe('peek'); tast('Escape'); expect(on).toHaveBeenCalledTimes(4);
  });
  it('sveip oppover på handle og på toppen åpner; nedover lukker; kort bevegelse gjør ingenting; sveipet utløser ikke også et klikk', () => {
    const b = mont(), h = b.rot.querySelector('.rs-ark-handle');
    h.dispatchEvent(ptr('pointerdown', 300)); h.dispatchEvent(ptr('pointerup', 300 - SVEIP_PX)); expect(b.trinn()).toBe('halv'); h.click(); expect(b.trinn()).toBe('halv');   // klikket etter sveipet svelges
    b.topp.dispatchEvent(ptr('pointerdown', 100)); b.topp.dispatchEvent(ptr('pointerup', 100 + SVEIP_PX)); expect(b.trinn()).toBe('halv');   // i halv trinn scroller flaten selv: topp-sveip lukker ikke (handle gjør)
    h.dispatchEvent(ptr('pointerdown', 100)); h.dispatchEvent(ptr('pointerup', 100 + SVEIP_PX)); expect(b.trinn()).toBe('peek');
    h.dispatchEvent(ptr('pointerdown', 100)); h.dispatchEvent(ptr('pointerup', 100 - (SVEIP_PX - 1))); expect(b.trinn()).toBe('peek');
    h.dispatchEvent(ptr('pointercancel', 0)); h.dispatchEvent(ptr('pointerup', 0)); expect(b.trinn()).toBe('peek');
  });
  it('å sette trinn utenfra (sett) varsler ikke når varsle=false, ugyldig trinn ignoreres, og innholdet i topp/innhold berøres ikke (samme DOM-noder)', () => {
    const on = vi.fn(), b = mont({ onTrinn: on }); const p = document.createElement('p'); b.innhold.append(p);
    b.sett('halv', { varsle: false }); expect(on).not.toHaveBeenCalled(); b.sett('ugyldig'); expect(b.trinn()).toBe('halv'); b.sett('full'); b.sett('peek');
    expect(b.innhold.firstChild).toBe(p); expect(on.mock.calls.map(c => c[0])).toEqual(['full', 'peek']);
  });
  it('ugyldig starttrinn faller tilbake til peek', () => { expect(mont({ trinn: 'x' }).trinn()).toBe('peek'); expect(mont({ trinn: 'full' }).trinn()).toBe('full'); });
});

describe('scroll-vennlig: flaten scroller med fingeren i halv/full', () => {
  it('sveip på toppen virker bare i kompakt trinn; i halv/full gjør det ingenting og tar ikke pekeren (setPointerCapture)', () => {
    const b = mont(); const cap = vi.fn(); b.topp.setPointerCapture = cap;
    const med = (ev, y, id = 1) => { const e = ptr(ev, y); e.pointerId = id; return e; };
    b.topp.dispatchEvent(med('pointerdown', 300)); b.topp.dispatchEvent(med('pointerup', 300 - SVEIP_PX)); expect(b.trinn()).toBe('halv'); expect(cap).not.toHaveBeenCalled();   // kompakt: sveip opp åpner — UTEN pekerfangst (fangst på toppen retter click bort fra knappene i den)
    cap.mockClear(); b.topp.dispatchEvent(med('pointerdown', 300)); b.topp.dispatchEvent(med('pointerup', 300 + 3 * SVEIP_PX)); expect(b.trinn()).toBe('halv'); expect(cap).not.toHaveBeenCalled();   // halv: ingen sveip, ingen pekerfangst
    b.sett('full'); b.topp.dispatchEvent(med('pointerdown', 300)); b.topp.dispatchEvent(med('pointerup', 300 + 3 * SVEIP_PX)); expect(b.trinn()).toBe('full'); expect(cap).not.toHaveBeenCalled();
  });
  it('pekerfangst bare på handle: toppen fanger aldri pekeren, så knappene i den (Velg denne, Følg reisen …) får sin click', () => {
    const b = mont(), h = b.rot.querySelector('.rs-ark-handle'), capT = vi.fn(), capH = vi.fn(); b.topp.setPointerCapture = capT; h.setPointerCapture = capH;
    const ned = (el) => { const e = ptr('pointerdown', 100); e.pointerId = 7; el.dispatchEvent(e); }; ned(b.topp); expect(capT).not.toHaveBeenCalled(); ned(h); expect(capH).toHaveBeenCalledWith(7);
    expect(fs.readFileSync('src/views/reise/bunnflate.js', 'utf8')).toMatch(/el === handle && e\.pointerId != null && el\.setPointerCapture/);
  });
  it('sveip på handle virker i alle trinn (lukker fra full)', () => {
    const b = mont({ trinn: 'full' }), h = b.rot.querySelector('.rs-ark-handle'); h.dispatchEvent(ptr('pointerdown', 100)); h.dispatchEvent(ptr('pointerup', 100 + SVEIP_PX)); expect(b.trinn()).toBe('halv');
  });
  it('CSS-kontrakt: flaten ligger over Leaflets kontroller (z-index 1000), så de ikke stjeler berøring der de overlapper flaten; hodebrikken over flaten', () => {
    const css = fs.readFileSync('src/style/reise.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), z = sel => +new RegExp('(?:^|\\n)' + sel.replace(/[.[\]]/g, '\\$&') + '\\{[^}]*z-index:(\\d+)').exec(css)[1];
    expect(z('.rs-ark')).toBeGreaterThan(1000); expect(z('.rs-hode')).toBeGreaterThan(z('.rs-ark'));
  });
  it('CSS-kontrakt: touch-action:none bare på handle og på toppen i kompakt trinn; toppen er pan-y i halv/full; ark og innhold har aldri touch-action:none', () => {
    const css = fs.readFileSync('src/style/reise.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), regler = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]]);
    const medNone = regler.filter(([, d]) => /touch-action:\s*none/.test(d)).map(([sel]) => sel).sort();
    expect(medNone).toEqual(['.rs-ark-handle', '.rs-ark[data-trinn=peek] .rs-ark-topp']);
    expect(css).toMatch(/\.rs-ark\[data-trinn=halv\] \.rs-ark-topp,\.rs-ark\[data-trinn=full\] \.rs-ark-topp\{touch-action:pan-y\}/);
    expect(css).toMatch(/\.rs-ark \.rs-neste,\.rs-ark \.rs-forløp,\.rs-ark \.rs-alt,\.rs-ark \.rs-sammenlign\{animation:none\}/);
  });
});
