// Reise: bunnkortet FØLGER STANDARDEN fra Reisekort (trinnløst, samme dra-regler, samme lagring). Mutasjon: bytt tilbake til steg/sveip og disse faller.
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import { byggBunnflate, trinnForHøyde, TRINN, TRINN_TOLERANSE_PX, PEEK_HYSTERESE_PX } from '../../src/views/reise/bunnflate.js';
import { RK_MIN_PX, RK_TASTESTEG, RK_DRAG_TERSKEL_PX, RK_HØYDE_KEY, klemKortHøyde } from '../../src/ui/reisekort.js';
import { storage } from '../../src/storage.js';

const VINDU = 800;
const ptr = (type, y, tgt = window) => { const e = new MouseEvent(type, { bubbles: true, clientY: y }); tgt.dispatchEvent(e); return e; };
beforeEach(() => { document.body.innerHTML = ''; storage.remove(RK_HØYDE_KEY); });
const mont = (o = {}) => { const b = byggBunnflate(document, { vindu: () => VINDU, ...o }); document.body.append(b.rot); return b; };
const h = b => b.høyde();

describe('trinnløs høyde (samme regler som Reisekort)', () => {
  it('start = 50 % av flaten når intet er husket (som Reisekort), og navnet er utledet fra høyden', () => {
    const b = mont(); expect(h(b)).toBe(klemKortHøyde(undefined, VINDU)); expect(h(b)).toBe(400); expect(b.trinn()).toBe('halv'); expect(b.rot.dataset.trinn).toBe('halv');
  });
  it('husket høyde (t.reisekortH, SAMME nøkkel som Reisekort) brukes og klemmes; en eksplisitt trinn-start vinner', () => {
    storage.set(RK_HØYDE_KEY, '300'); expect(h(mont())).toBe(300);
    document.body.innerHTML = ''; storage.set(RK_HØYDE_KEY, '9999'); expect(h(mont())).toBe(Math.round(VINDU * 0.9));
    document.body.innerHTML = ''; expect(mont({ trinn: 'peek' }).trinn()).toBe('peek');
  });
  it('hysterese: ut av peek først PEEK_HYSTERESE_PX over grensen (ellers flimrer kortet i grenseområdet)', () => {
    const g = RK_MIN_PX + TRINN_TOLERANSE_PX; expect(trinnForHøyde(g + 5, RK_MIN_PX, 720, 'peek')).toBe('peek'); expect(trinnForHøyde(g + PEEK_HYSTERESE_PX + 1, RK_MIN_PX, 720, 'peek')).toBe('halv'); expect(trinnForHøyde(g + 5, RK_MIN_PX, 720, 'halv')).toBe('halv');
  });
  it('trinnForHøyde: nær laveste = peek, nær høyeste = full, ellers halv', () => {
    expect(TRINN).toEqual(['peek', 'halv', 'full']); expect(trinnForHøyde(RK_MIN_PX, RK_MIN_PX, 720)).toBe('peek'); expect(trinnForHøyde(RK_MIN_PX + TRINN_TOLERANSE_PX + 1, RK_MIN_PX, 720)).toBe('halv'); expect(trinnForHøyde(720, RK_MIN_PX, 720)).toBe('full');
  });
});

describe('dra-feltet (håndtak + topp), terskel og lagring', () => {
  it('å dra oppover gjør kortet høyere trinnløst, og høyden lagres først når fingeren slippes', () => {
    const b = mont(); const før = h(b);
    ptr('pointerdown', 500, b.rot.querySelector('.rs-ark-handle')); ptr('pointermove', 450); expect(h(b)).toBe(før + 50); ptr('pointermove', 437); expect(h(b)).toBe(før + 63);   // ingen avrunding til trinn
    expect(storage.get(RK_HØYDE_KEY)).toBeNull(); ptr('pointerup', 437); expect(storage.get(RK_HØYDE_KEY)).toBe(String(før + 63));
  });
  it('under terskelen er det et trykk, ikke et drag; fra toppen virker draget i ALLE høyder', () => {
    const b = mont(); const før = h(b);
    ptr('pointerdown', 500, b.topp); ptr('pointermove', 500 - (RK_DRAG_TERSKEL_PX - 1)); expect(h(b)).toBe(før); ptr('pointerup', 500);
    ptr('pointerdown', 500, b.topp); ptr('pointermove', 460); expect(h(b)).toBe(før + 40); ptr('pointerup', 460);
  });
  it('klemmes mellom laveste og 90 % av flaten', () => {
    const b = mont(); ptr('pointerdown', 700, b.topp); ptr('pointermove', -500); expect(h(b)).toBe(Math.round(VINDU * 0.9)); ptr('pointermove', 5000); expect(h(b)).toBe(RK_MIN_PX); ptr('pointerup', 5000);
  });
  it('klikket rett etter et drag svelges (knappene i toppen utløses ikke av et drag)', () => {
    const b = mont(); let klikk = 0; const k = document.createElement('button'); k.addEventListener('click', () => klikk++); b.topp.append(k);
    ptr('pointerdown', 500, k); ptr('pointermove', 450); ptr('pointerup', 450); k.dispatchEvent(new MouseEvent('click', { bubbles: true })); expect(klikk).toBe(0);
    ptr('pointerdown', 500, k); ptr('pointerup', 500); return new Promise(r => setTimeout(r, 5)).then(() => { k.dispatchEvent(new MouseEvent('click', { bubbles: true })); expect(klikk).toBe(1); });
  });
});

describe('tastatur og ARIA som slider', () => {
  it('piltaster ±RK_TASTESTEG, Home = høyest, End = lavest; lagrer', () => {
    const b = mont(), hd = b.rot.querySelector('.rs-ark-handle'), taste = key => hd.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); const før = h(b);
    taste('ArrowUp'); expect(h(b)).toBe(før + RK_TASTESTEG); taste('ArrowDown'); taste('ArrowDown'); expect(h(b)).toBe(før - RK_TASTESTEG); taste('Home'); expect(h(b)).toBe(Math.round(VINDU * 0.9)); taste('End'); expect(h(b)).toBe(RK_MIN_PX); expect(storage.get(RK_HØYDE_KEY)).toBe(String(RK_MIN_PX));
  });
  it('håndtaket er en vertikal slider med verdi, grenser og lesbar tekst', () => {
    const b = mont(), hd = b.rot.querySelector('.rs-ark-handle');
    expect(hd.getAttribute('role')).toBe('slider'); expect(hd.getAttribute('aria-orientation')).toBe('vertical'); expect(hd.getAttribute('aria-valuenow')).toBe('400'); expect(hd.getAttribute('aria-valuemin')).toBe(String(RK_MIN_PX)); expect(hd.getAttribute('aria-valuemax')).toBe('720'); expect(hd.getAttribute('aria-valuetext')).toBe('halvt åpen');
  });
  it('innholdet skjules bare på laveste høyde', () => { const b = mont(); expect(b.innhold.hidden).toBe(false); b.sett('peek'); expect(b.innhold.hidden).toBe(true); });
});

describe('sett(trinn) utenfra (kallere som vil «åpne»)', () => {
  it('peek → laveste; halv åpner til startandel bare når kortet er lavt (ellers uendret); full → høyest; ugyldig ignoreres; varsler om trinnskifte', () => {
    const sett = []; const b = mont({ onTrinn: t => sett.push(t) });
    b.sett('peek'); expect(h(b)).toBe(RK_MIN_PX); b.sett('halv'); expect(h(b)).toBe(400); b.sett('full'); expect(h(b)).toBe(720); b.sett('halv'); expect(h(b)).toBe(720); b.sett('x'); expect(h(b)).toBe(720);
    expect(sett).toEqual(['peek', 'halv', 'full']);
    b.sett('peek', { varsle: false }); expect(sett).toEqual(['peek', 'halv', 'full']);
  });
  it('flaten eier ikke innholdet: å dra og sette trinn bygger ingen noder på nytt', () => {
    const b = mont(); const n = document.createElement('p'); b.innhold.append(n); b.sett('peek'); b.sett('full'); ptr('pointerdown', 500, b.topp); ptr('pointermove', 450); ptr('pointerup', 450); expect(b.innhold.firstChild).toBe(n); return new Promise(r => setTimeout(r, 5));   // svelgeren etter drag fjernes
  });
  it('trykk på håndtaket veksler mellom laveste og startandelen', () => { const b = mont(), hd = b.rot.querySelector('.rs-ark-handle'); hd.click(); expect(h(b)).toBe(RK_MIN_PX); hd.click(); expect(h(b)).toBe(400); });
});

describe('CSS-kontrakt', () => {
  const css = () => fs.readFileSync('src/style/reise.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  it('høyden kommer fra --rs-h (ingen faste høyder pr. trinn), og flaten ligger over Leaflets kontroller; hodebrikken over flaten', () => {
    const c = css(); expect(c).not.toMatch(/\.rs-ark\[data-trinn=(halv|full)\]\{height/); expect(c).toMatch(/\.rs-ark\{[^}]*height:var\(--rs-h/);
    const z = sel => +new RegExp('(?:^|\\n)' + sel.replace(/[.[\]]/g, '\\$&') + '\\{[^}]*z-index:(\\d+)').exec(c)[1]; expect(z('.rs-ark')).toBeGreaterThan(1000); expect(z('.rs-hode')).toBeGreaterThan(z('.rs-ark'));
  });
  it('touch-action:none på håndtaket og toppen (dra-feltet), aldri på kortet eller innholdet, som scroller selv', () => {
    const c = css(), regler = [...c.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]]);
    expect(regler.filter(([, d]) => /touch-action:\s*none/.test(d)).map(([sel]) => sel).sort()).toEqual(['.rs-ark-handle', '.rs-ark-topp']);
    expect(c).toMatch(/\.rs-ark-innhold\{[^}]*overflow-y:auto/);
  });
});

describe('REPRODUKSJON (skjermopptak): kortet flimret mellom kompakt og utvidet oppsett', () => {
  // Toppen er høyere i det utvidede oppsettet enn i det kompakte. Laveste høyde måles av toppen, og navnet (peek/halv) ble utledet av høyden mot den målte laveste høyden:
  // utvidet → høyden klemmes opp til laveste → «peek» → kompakt (toppen krymper) → laveste synker → «halv» → utvidet … i en evig løkke med ResizeObserver.
  it('navnet og høyden er stabile selv om toppen skifter høyde med oppsettet og ResizeObserver kalles igjen og igjen', () => {
    const roKall = []; globalThis.ResizeObserver = class { constructor(f) { roKall.push(f); } observe() {} disconnect() {} };
    try {
      storage.set(RK_HØYDE_KEY, '250');   // husket høyde nær det utvidede oppsettets laveste (44 + 220 = 264)
      const b = byggBunnflate(document, { vindu: () => VINDU }); document.body.append(b.rot);
      const målt = el => ({ get: () => (el === b.topp ? (b.rot.dataset.trinn === 'peek' ? 100 : 220) : 44) });
      Object.defineProperty(b.topp, 'offsetHeight', målt(b.topp)); Object.defineProperty(b.rot.querySelector('.rs-ark-handle'), 'offsetHeight', målt(b.rot.querySelector('.rs-ark-handle')));
      const rekke = []; for (let i = 0; i < 12; i++) { roKall.forEach(f => f()); rekke.push(b.rot.dataset.trinn + ':' + h(b)); }
      expect(new Set(rekke).size).toBe(1);   // samme navn og høyde hver gang
    } finally { delete globalThis.ResizeObserver; }
  });
});
