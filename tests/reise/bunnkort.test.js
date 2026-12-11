// Reises bunnkort ER Reisekort-komponenten (ui/reisekort.js, visning 'reise') — bestilt: «samme tilnærming som Auto-kort og Reisekort». Erstatter den egne bunnflaten (bunnflate.js, slettet v1.218.471).
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { aktiverReisekort, reisekortAktivt, reisekortBunn, åpneKort, KORT_VISNINGER, RK_MIN_PX, RK_HØYDE_KEY, RK_LAV_ANDEL, RK_LAV_MIN_PX } from '../../src/ui/reisekort.js';
import { storage } from '../../src/storage.js';

const ID = ['rs-kart', 'rs-hode', 'rs-valgtsted', 'rs-topp', 'rs-innhold-grp'];
beforeEach(() => { aktiverReisekort(false, document, 'reise'); storage.remove(RK_HØYDE_KEY); document.body.innerHTML = '<div id="v-reise" class="rs">' + ID.map(i => `<section id="${i}"></section>`).join('') + '</div>'; });
const barn = () => [...document.getElementById('v-reise').children].map(x => x.id);

describe('visning «reise» i Reisekort-komponenten', () => {
  it('finnes i KORT_VISNINGER (én komponent, ikke en egen variant)', () => { expect(KORT_VISNINGER.reise.viewId).toBe('v-reise'); });
  it('på: kartet først, hodebrikke og valgt-sted blir stående over kartet, toppen under håndtaket, resten i kortets innhold', () => {
    expect(aktiverReisekort(true, document, 'reise')).toBe(true);
    expect(barn()).toEqual(['rs-kart', 'rs-hode', 'rs-valgtsted', 'rk-ark']);
    expect([...document.querySelectorAll('#rk-topp > *')].map(x => x.id)).toEqual(['rs-topp']); expect([...document.querySelectorAll('#rk-innhold > *')].map(x => x.id)).toEqual(['rs-innhold-grp']);
    expect(document.getElementById('v-reise').classList.contains('reisekort')).toBe(true);
  });
  it('av: alt tilbake i opprinnelig rekkefølge, kortet borte', () => {
    aktiverReisekort(true, document, 'reise'); aktiverReisekort(false, document, 'reise');
    expect(barn()).toEqual(ID); expect(document.getElementById('rk-ark')).toBeNull(); expect(reisekortAktivt()).toBe(false);
  });
  it('samme høyde-preferanse som Reisekort (t.reisekortH), og høyden følger fingeren trinnløst', () => {
    storage.set(RK_HØYDE_KEY, '300'); aktiverReisekort(true, document, 'reise'); expect(reisekortBunn()).toBe(300);
    const hd = document.getElementById('rk-handle'); const ptr = (t, y) => window.dispatchEvent(Object.assign(new MouseEvent(t, { clientY: y, bubbles: true })));
    hd.dispatchEvent(new MouseEvent('pointerdown', { clientY: 500, bubbles: true })); ptr('pointermove', 460); expect(reisekortBunn()).toBe(340); ptr('pointermove', 447); expect(reisekortBunn()).toBe(353); ptr('pointerup', 447);
    expect(storage.get(RK_HØYDE_KEY)).toBe('353');
  });
  it('åpneKort(): lavt kort åpnes til startandelen, et høyt kort røres ikke; uten kort gjør det ingenting', () => {
    expect(() => åpneKort()).not.toThrow();
    storage.set(RK_HØYDE_KEY, String(RK_MIN_PX)); aktiverReisekort(true, document, 'reise'); const lav = reisekortBunn(); åpneKort(); expect(reisekortBunn()).toBeGreaterThan(lav);
    const høy = reisekortBunn(); åpneKort(); expect(reisekortBunn()).toBe(høy);
  });
  it('REGRESJON flimmer: høyden er stabil selv om toppen skifter høyde og ResizeObserver kalles igjen og igjen (kortet har ett oppsett, ingen navn utledet av målingen)', () => {
    const ro = []; globalThis.ResizeObserver = class { constructor(f) { ro.push(f); } observe() {} disconnect() {} };
    try {
      storage.set(RK_HØYDE_KEY, '250'); aktiverReisekort(true, document, 'reise'); const t = document.getElementById('rk-topp'); let hh = 200; Object.defineProperty(t, 'offsetHeight', { get: () => hh });
      const rekke = []; for (let i = 0; i < 10; i++) { hh = i % 2 ? 100 : 220; ro.forEach(f => f()); rekke.push(reisekortBunn()); }
      expect(rekke.every(x => x >= RK_MIN_PX)).toBe(true); expect(new Set(rekke.filter((_, i) => i % 2 === 0)).size).toBe(1);   // samme toppmåling gir alltid samme høyde
    } finally { delete globalThis.ResizeObserver; }
  });
  it('rk-lav settes av den ØNSKEDE høyden mot en fast andel av flaten (ikke av en måling), og fjernes når kortet slås av', () => {
    const lav = () => document.getElementById('v-reise').classList.contains('rk-lav'), vindu = window.innerHeight - 56, grense = Math.round(Math.max(vindu * RK_LAV_ANDEL, RK_LAV_MIN_PX));
    storage.set(RK_HØYDE_KEY, String(grense - 20)); aktiverReisekort(true, document, 'reise'); expect(lav()).toBe(true);
    aktiverReisekort(false, document, 'reise'); expect(lav()).toBe(false);
    storage.set(RK_HØYDE_KEY, String(grense + 20)); aktiverReisekort(true, document, 'reise'); expect(lav()).toBe(false);
  });
  it('rk-lav er uavhengig av toppens målte høyde (ResizeObserver kan ikke snu den)', () => {
    const ro = []; globalThis.ResizeObserver = class { constructor(f) { ro.push(f); } observe() {} disconnect() {} };
    try { storage.set(RK_HØYDE_KEY, '300'); aktiverReisekort(true, document, 'reise'); const t = document.getElementById('rk-topp'); const v = document.getElementById('v-reise'); Object.defineProperty(t, 'offsetHeight', { get: () => (v.classList.contains('rk-lav') ? 100 : 400) });   // som i appen: toppen er lavere i det kompakte oppsettet
      const sett = new Set(); for (let i = 0; i < 8; i++) { ro.forEach(f => f()); sett.add(v.classList.contains('rk-lav') + ':' + reisekortBunn()); } expect(sett.size).toBe(1);   // samme klasse og høyde hver gang
    } finally { delete globalThis.ResizeObserver; }
  });
});
