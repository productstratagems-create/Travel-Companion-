// Hold inne for å fjerne på Hjem (v1.218.500): gest, bunnark, angre, og at fjerning bare skjuler.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
vi.mock('leaflet', () => ({ default: {} })); vi.mock('leaflet-rotate', () => ({}));
import { holdGest, bunnark, angreLinje, HOLD_MS } from '../../src/views/hjem/holdMeny.js';
import { monterHjem } from '../../src/views/hjem/index.js';
import { skjulteNøkler, skjulFraHjem, reiseNøkkel } from '../../src/api/hjemSkjult.js';
import { loadPlan, savePlan, clearPlan } from '../../src/api/plan.js';

const ptr = (el, type, x = 0, y = 0) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { clientX: x, clientY: y, button: 0, isPrimary: true }));
beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = ''; localStorage.clear(); clearPlan(); });
afterEach(() => vi.useRealTimers());

describe('holdGest', () => {
  const mk = () => { const b = document.createElement('button'); document.body.append(b); const hold = vi.fn(), klikk = vi.fn(); holdGest(b, hold); b.addEventListener('click', klikk); return { b, hold, klikk }; };
  it('hold i 500 ms åpner; slipp før gjør ingenting', () => {
    const { b, hold } = mk(); ptr(b, 'pointerdown'); vi.advanceTimersByTime(HOLD_MS - 1); expect(hold).not.toHaveBeenCalled(); ptr(b, 'pointerup'); vi.advanceTimersByTime(50); expect(hold).not.toHaveBeenCalled();
    ptr(b, 'pointerdown'); vi.advanceTimersByTime(HOLD_MS); expect(hold).toHaveBeenCalledTimes(1);
  });
  it('bevegelse over 8 px avbryter (karusellen skal kunne scrolles); liten risting gjør ikke', () => {
    const { b, hold } = mk(); ptr(b, 'pointerdown', 0, 0); ptr(b, 'pointermove', 30, 0); vi.advanceTimersByTime(HOLD_MS + 10); expect(hold).not.toHaveBeenCalled();
    ptr(b, 'pointerdown', 0, 0); ptr(b, 'pointermove', 3, 2); vi.advanceTimersByTime(HOLD_MS); expect(hold).toHaveBeenCalledTimes(1);
  });
  it('klikket etter et langt trykk undertrykkes; vanlig trykk klikker', () => {
    const { b, hold, klikk } = mk(); ptr(b, 'pointerdown'); vi.advanceTimersByTime(HOLD_MS); ptr(b, 'pointerup'); b.click(); expect(hold).toHaveBeenCalled(); expect(klikk).not.toHaveBeenCalled();
    ptr(b, 'pointerdown'); ptr(b, 'pointerup'); b.click(); expect(klikk).toHaveBeenCalledTimes(1);
  });
  it('høyreklikk/contextmenu og tastatur (Delete, ContextMenu, Shift+F10) åpner samme', () => {
    const { b, hold } = mk(); b.dispatchEvent(new Event('contextmenu', { bubbles: true, cancelable: true })); expect(hold).toHaveBeenCalledTimes(1);
    for (const k of [{ key: 'Delete' }, { key: 'ContextMenu' }, { key: 'F10', shiftKey: true }]) b.dispatchEvent(new KeyboardEvent('keydown', { ...k, bubbles: true })); expect(hold).toHaveBeenCalledTimes(4);
    b.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true })); expect(hold).toHaveBeenCalledTimes(4);
  });
  it('pointercancel (scroll tok over) avbryter', () => { const { b, hold } = mk(); ptr(b, 'pointerdown'); ptr(b, 'pointercancel'); vi.advanceTimersByTime(HOLD_MS * 2); expect(hold).not.toHaveBeenCalled(); });
});

describe('bunnark og angre', () => {
  it('dialog med tittel, valg + Avbryt; Esc, Avbryt og utenfor lukker; fokus tilbake', () => {
    const tilbake = document.createElement('button'); document.body.append(tilbake);
    for (const hvordan of ['esc', 'avbryt', 'utenfor']) {
      bunnark(document, { tittel: 'A → B', valg: [{ id: 'x', tekst: 'Fjern' }], onValg: () => null, tilbake }); const ark = document.querySelector('.hold-ark');
      expect(ark.getAttribute('role')).toBe('dialog'); expect([...ark.querySelectorAll('button')].map(b => b.textContent)).toEqual(['Fjern', 'Avbryt']);
      if (hvordan === 'esc') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); else if (hvordan === 'avbryt') ark.querySelector('.hold-avbryt').click(); else document.querySelector('.hold-bakgrunn').click();
      expect(document.querySelector('.hold-ark')).toBe(null); expect(document.activeElement).toBe(tilbake);
    }
  });
  it('angre-linjen: Angre kaller tilbake; forsvinner etter 6 s', () => {
    const f = vi.fn(); angreLinje(document, 'Fjernet', f); expect(document.querySelector('.hold-angre').getAttribute('aria-live')).toBe('polite'); document.querySelector('.hold-angre button').click(); expect(f).toHaveBeenCalled(); expect(document.querySelector('.hold-angre')).toBe(null);
    angreLinje(document, 'Fjernet', f); vi.advanceTimersByTime(6001); expect(document.querySelector('.hold-angre')).toBe(null);
  });
});

describe('Hjem: fjern med hold, og angre', () => {
  const sted = (n, id) => ({ id, name: n, lat: 59.9, lon: 10.8 });
  const D = ms => new Date(ms).toISOString(), t0 = Date.now() + 3_600_000;
  const legs = [{ id: 'a', reise: 'r1', line: '3', mode: 'metro', from: sted('Mortensrud', 'S1'), to: sted('Hellerud', 'S2'), depIso: D(t0), arrIso: D(t0 + 780_000) }, { id: 'b', reise: 'r1', line: '2', mode: 'metro', from: sted('Hellerud', 'S2'), to: sted('Tveita', 'S3'), depIso: D(t0 + 900_000), arrIso: D(t0 + 1_020_000) }];
  const mont = () => { document.body.innerHTML = '<section id="v-hjem"></section>'; const h = monterHjem({ tving: true, handlinger: { reise: vi.fn(), bruk: vi.fn(), velgRute: vi.fn(), innstillinger: vi.fn(), visAlt: vi.fn() } }); h.tegn(); return h; };
  const hold = el => { ptr(el, 'pointerdown'); vi.advanceTimersByTime(HOLD_MS); ptr(el, 'pointerup'); };
  it('reise: hold → Fjern fra Hjem skjuler (planen urørt), Angre henter den tilbake', () => {
    savePlan(legs); mont(); const kort = () => document.querySelector('.hj-reiser .hj-kort'); expect(kort()).not.toBe(null);
    hold(kort()); document.querySelector('[data-valg=fjern]').click();
    expect(document.querySelector('.hj-reiser')).toBe(null); expect(skjulteNøkler().has(reiseNøkkel('r1'))).toBe(true); expect(loadPlan().length).toBe(2);
    document.querySelector('.hold-angre button').click(); expect(kort()).not.toBe(null); expect(skjulteNøkler().has(reiseNøkkel('r1'))).toBe(false);
  });
  it('reise: «Slett helt» krever bekreftelse; Avbryt i bekreftelsen sletter ingenting', () => {
    savePlan(legs); mont(); hold(document.querySelector('.hj-reiser .hj-kort')); document.querySelector('[data-valg=slett]').click();
    expect(document.querySelector('.hold-tittel').textContent).toMatch(/Slette/); document.querySelector('.hold-avbryt').click(); expect(loadPlan().length).toBe(2);
    hold(document.querySelector('.hj-reiser .hj-kort')); document.querySelector('[data-valg=slett]').click(); document.querySelector('[data-valg=slett-ja]').click(); expect(loadPlan().length).toBe(0);
  });
  it('langt trykk åpner IKKE reisen; kort trykk gjør det', () => {
    savePlan(legs); const h = mont(); const hj = { reise: vi.fn() }; void h;
    document.body.innerHTML = '<section id="v-hjem"></section>'; const reise = vi.fn(); monterHjem({ tving: true, handlinger: { reise, bruk: vi.fn(), velgRute: vi.fn(), innstillinger: vi.fn(), visAlt: vi.fn() } }).tegn();
    const k = document.querySelector('.hj-reiser .hj-kort'); hold(k); k.click(); expect(reise).not.toHaveBeenCalled(); document.querySelector('.hold-avbryt').click(); ptr(k, 'pointerdown'); ptr(k, 'pointerup'); k.click(); expect(reise).toHaveBeenCalledTimes(1);
  });
  it('hint «Hold inne for å fjerne» vises til gesten er brukt én gang', () => {
    savePlan(legs); mont(); expect(document.querySelector('.hj-hint')).not.toBe(null); hold(document.querySelector('.hj-reiser .hj-kort')); document.querySelector('.hold-avbryt').click(); mont(); expect(document.querySelector('.hj-hint')).toBe(null);
  });
  it('skjulFraHjem for strekning er uendret (vaner/favoritter røres ikke)', () => { expect(skjulFraHjem('A', 'B')).toBe(true); expect(skjulteNøkler().size).toBe(1); });
});
