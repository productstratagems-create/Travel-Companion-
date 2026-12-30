// @vitest-environment jsdom
// v1.218.784: ved stoppet står «det du skal se etter» på ÉN linje — linje, «mot X» og plattform sammen; plattformen står aldri to steder.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { fokusHandlingHtml } from '../src/ui/fokusHandling.js';

import { readFileSync } from 'node:fs';
const require_css = () => readFileSync('src/style/fokus.css', 'utf8');
const NÅ = Date.parse('2026-12-01T22:00:00Z');
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NÅ); });
afterEach(() => vi.useRealTimers());
const rad = (o = {}) => ({
  ms: NÅ + 8 * 60000, gåOm: 3, rekker: true, innstilt: false, herNavn: 'Mortensrud',
  d: { frontText: 'Holmlia', lines: [{ id: 'RUT:Line:73', code: '73', colour: '#e60000', mode: 'bus' }] },
  call: { realtime: true, quay: { id: 'NSR:Quay:1', publicCode: 'B' }, _fra: { name: 'Mortensrud' } },
  ank: { ms: NÅ + 33 * 60000 }, ...o,
});
const h = (fase, o) => { const d = document.createElement('div'); d.innerHTML = fokusHandlingHtml({ a: { rad: rad(o), grunn: 'første-du-rekker', alternativer: [] }, gang: { mins: 5, målt: true }, nå: NÅ, fase }); return d; };

describe('«se etter»: ÉN linje ved stoppet', () => {
  it('venter: plattformen står i linja sammen med linje og «mot X», og ikke i raden under', () => {
    const d = h('venter');
    expect(d.querySelector('.fh-linje [data-el="spor"]').textContent).toBe('plattform B');
    expect(d.querySelector('.fh-linje').textContent).toContain('mot Holmlia');
    expect(d.querySelectorAll('[data-el="spor"]')).toHaveLength(1);
    expect(d.querySelector('.fh-rad [data-el="spor"]')).toBeNull();
  });
  it('på vei og orienterer: som før (plattformen i raden, ikke i linja)', () => {
    for (const f of ['', 'på vei']) { const d = h(f); expect(d.querySelector('.fh-rad [data-el="spor"]')).not.toBeNull(); expect(d.querySelector('.fh-linje [data-el="spor"]')).toBeNull(); }
  });
  it('destinasjonen kuttes aldri: linja får klassen som lar den brytes (bare ved stoppet)', () => {
    expect(h('venter').querySelector('.fh-linje').classList.contains('fh-se-etter')).toBe(true);
    expect(h('på vei').querySelector('.fh-linje').classList.contains('fh-se-etter')).toBe(false);
    expect(require_css()).toMatch(/\.fh-se-etter\s+\.fh-retning\{[^}]*white-space:normal/);
  });
  it('ukjent plattform: ingen tom plass, ingen gjetning', () => {
    const d = h('venter', { call: { realtime: true, quay: { id: 'NSR:Quay:1' }, _fra: { name: 'Mortensrud' } } });
    expect(d.querySelector('[data-el="spor"]')).toBeNull();
    expect(d.querySelector('.fh-rad')).toBeNull();
  });
});
