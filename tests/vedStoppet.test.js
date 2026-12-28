// Reisekort iterasjon 9 (v1.218.551): står du ved stoppet, sier anbefalt-kortet «ved <stopp>» og «går om N min» — ikke en gange du ikke skal gjøre.
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { anbefalingKortHtml } from '../src/ui/anbefalingKort.js';

beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); });
const nå = Date.UTC(2026, 11, 16, 7, 0);
const rad = { ms: nå + 4 * 60000, gåOm: 3, rekker: true, innstilt: false, herNavn: 'Bøler', ank: { ms: nå + 30 * 60000, navn: 'Jernbanetorget' },
  d: { frontText: 'Stortinget', lines: [{ code: '3', mode: 'metro', colour: '#EC700C' }] }, call: { _fra: { name: 'Bøler' }, quay: { publicCode: '2' }, realtime: true } };
const kort = gang => { const d = document.createElement('div'); d.innerHTML = anbefalingKortHtml({ a: { rad, grunn: 'første-du-rekker', alternativer: [] }, i: 0, margin: null, nå, meld: null, gang }); return d; };

describe('anbefalt-kortet ved stoppet', () => {
  it('«ved Bøler» uten gangtid og uten «gå kl.», og sporet står der', () => {
    const d = kort({ mins: 1, målt: true, ved: true });
    expect(d.querySelector('.at-fra-stopp').textContent).toContain('ved Bøler');
    expect(d.querySelector('.at-fra-stopp').textContent).not.toMatch(/min å gå|gå kl/);
    expect(d.querySelector('.at-spor').textContent).toContain('2');
  });
  it('det store tallet er tiden til AVGANG («går om 4 min»), ikke «gå om»', () => {
    const t = kort({ mins: 1, målt: true, ved: true }).querySelector('.at-min-gaa').textContent;
    expect(t).toMatch(/går om/); expect(t).toContain('4'); expect(t).not.toMatch(/gå om/);
  });
  it('avgang under ett minutt: «går nå»', () => {
    const d = document.createElement('div'); d.innerHTML = anbefalingKortHtml({ a: { rad: { ...rad, ms: nå + 20000, gåOm: 0 }, grunn: 'første-du-rekker', alternativer: [] }, i: 0, margin: null, nå, meld: null, gang: { mins: 0, målt: true, ved: true } });
    expect(d.querySelector('.at-min-gaa').textContent).toMatch(/går nå/);
  });
  it('ikke ved stoppet: som før («fra Bøler · N min å gå», «gå om»)', () => {
    const d = kort({ mins: 6, målt: true, ved: false });
    expect(d.querySelector('.at-fra-stopp').textContent).toContain('fra Bøler · 6 min å gå');
    expect(d.querySelector('.at-min-gaa')).toBeNull(); expect(d.querySelector('.at-margin').textContent).toMatch(/margin/);
    expect(kort({ mins: 6, målt: true }).querySelector('.at-fra-stopp').textContent).toContain('fra Bøler');
  });
  it('auto.js avleder «ved» fra den ene grensen AT_STOP_M på målt avstand', () => {
    const k = readFileSync('src/views/auto.js', 'utf8');
    expect(k).toMatch(/ved: Number\.isFinite\(anbGang\.dist\) && anbGang\.dist <= AT_STOP_M/);
    expect(k).toMatch(/function _gangMålt\(ll\) \{ const g = gangTil\(ll\); return g \? \{ mins: g\.mins, målt: g\.målt, dist: g\.dist \} : null; \}/);
  });
});
