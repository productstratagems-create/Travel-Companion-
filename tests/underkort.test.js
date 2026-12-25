/** Underkort inne i bunnkortet (v1.218.682): ren høyderegning + DOM. */
// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { underGrenser, klemUnder, underStart, underDrag, lukkesVedSlipp, åpneUnderkort, RU_MIN_PX } from '../src/ui/underkort.js';

describe('ren høyderegning', () => {
  it('grenser: aldri høyere enn kortet; laveste krymper med lavt kort', () => {
    expect(underGrenser(600)).toEqual({ min: RU_MIN_PX, maks: 600 }); expect(underGrenser(100)).toEqual({ min: 100, maks: 100 }); expect(underGrenser(0)).toEqual({ min: 0, maks: 0 });
  });
  it('klem og start', () => {
    expect(klemUnder(900, 600)).toBe(600); expect(klemUnder(10, 600)).toBe(RU_MIN_PX); expect(klemUnder(NaN, 600)).toBe(RU_MIN_PX);
    expect(underStart(600)).toBe(360); expect(underStart(200)).toBe(RU_MIN_PX);
  });
  it('drag: opp gjør høyere; lukkes bare godt under minimum', () => {
    expect(underDrag(300, 500, 400)).toBe(400); expect(underDrag(300, 500, 600)).toBe(200);
    expect(lukkesVedSlipp(RU_MIN_PX - 61, 600)).toBe(true); expect(lukkesVedSlipp(RU_MIN_PX - 59, 600)).toBe(false); expect(lukkesVedSlipp(RU_MIN_PX, 600)).toBe(false);
  });
});
describe('åpneUnderkort', () => {
  const lag = () => { document.body.innerHTML = '<section id="rk-ark"></section>'; const ark = document.getElementById('rk-ark'); Object.defineProperty(ark, 'clientHeight', { value: 600, configurable: true }); return ark; };
  it('lages INNE i kortet med startandel, og lukk() fjerner det og kaller onLukk én gang', () => {
    const ark = lag(), onLukk = vi.fn(), u = åpneUnderkort(ark, { onLukk });
    const rot = ark.querySelector(':scope > .rk-under'); expect(rot).not.toBe(null); expect(rot.style.getPropertyValue('--ru-h')).toBe('360px');
    expect(u.rot.parentNode).toBe(rot); expect(document.documentElement.classList.contains('rk-under-åpen')).toBe(true);
    u.lukk(); u.lukk(); expect(ark.querySelector('.rk-under')).toBe(null); expect(onLukk).toHaveBeenCalledTimes(1); expect(document.documentElement.classList.contains('rk-under-åpen')).toBe(false);
  });
  it('dra håndtaket opp øker høyden (klemt til kortet); dra godt ned lukker', () => {
    const ark = lag(), onLukk = vi.fn(); åpneUnderkort(ark, { onLukk });
    const h = ark.querySelector('.rk-under-handle'), ev = (t, y) => window.dispatchEvent(Object.assign(new Event(t), { clientY: y }));
    h.dispatchEvent(Object.assign(new Event('pointerdown'), { clientY: 500, button: 0 })); ev('pointermove', 300); ev('pointerup', 300);
    expect(ark.querySelector('.rk-under').style.getPropertyValue('--ru-h')).toBe('560px');
    h.dispatchEvent(Object.assign(new Event('pointerdown'), { clientY: 100, button: 0 })); ev('pointermove', 900); ev('pointerup', 900);
    expect(ark.querySelector('.rk-under')).toBe(null); expect(onLukk).toHaveBeenCalledTimes(1);
  });
  it('tastatur: ↑ øker, ↓ under minimum lukker, Esc lukker', () => {
    const ark = lag(); åpneUnderkort(ark); const h = ark.querySelector('.rk-under-handle');
    h.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' })); expect(ark.querySelector('.rk-under').style.getPropertyValue('--ru-h')).toBe('408px');
    h.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' })); h.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' })); expect(ark.querySelector('.rk-under')).toBe(null);
    const ark2 = lag(); åpneUnderkort(ark2); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); expect(ark2.querySelector('.rk-under')).toBe(null);
  });
});
describe('kilde', () => {
  it('selected.js bruker underkortet i kortformen og lukker det når avgangen byttes', () => {
    const s = readFileSync('src/views/selected.js', 'utf8');
    expect(s).toContain("import('../ui/underkort.js')"); expect(s).toContain('uk.åpneUnderkort(kort, {'); expect(s).toMatch(/export function stopSelRefresh\(\) \{\n  _lukkUnderKort\(\);/);
  });
});
