// Flyplass steg 3 (v1.218.561): frist-linja — HTML og bindingen i Auto-tavle/Reisekort.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { flyFristHtml } from '../src/ui/flyFrist.js';

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 16, 6, 0, 0)); localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); });
afterEach(() => vi.useRealTimers());
const lokal = (h, m) => new Date(2026, 11, 16, h, m, 0).getTime();
const rad = (kode, avg, ank, marg) => ({ linjer: [{ kode, farge: 'E60000', modus: 'rail' }], avgangMs: lokal(...avg), ankMs: lokal(...ank), margMin: marg });
const d = h => { const e = document.createElement('div'); e.innerHTML = h; return e; };
describe('flyFristHtml', () => {
  it('feltet står alltid, med verdien og en tilgjengelig etikett', () => {
    const e = d(flyFristHtml({ navn: 'Gardermoen', frist: '2099-01-02T07:30' }));
    expect(e.querySelector('[data-fly-frist]').value).toBe('2099-01-02T07:30'); expect(e.textContent).toContain('Være ved Gardermoen'); expect(e.querySelector('[data-fly-frist]').getAttribute('aria-label')).toBeTruthy();
    expect(e.querySelector('.fly-svar')).toBeNull();
  });
  it('reiser: «Reis senest kl. … — framme … · N min før», trykkbare med indeks', () => {
    const e = d(flyFristHtml({ navn: 'Gardermoen', frist: '08:00', fristMs: lokal(8, 0), tilstand: 'ok', rader: [rad('F1', [7, 0], [7, 35], 25), rad('F2', [6, 30], [7, 5], 55)] }));
    const k = e.querySelectorAll('.fly-rad'); expect(k).toHaveLength(2); expect(k[0].dataset.flyI).toBe('0'); expect(k[0].textContent).toContain('Reis senest kl. 07:00 — framme 07:35 · 25 min før');
  });
  it('ingen reise: sier at søket ikke er uttømmende; feil: «kunne ikke sjekke» (ukjent er ikke «ingen»); henter: venter', () => {
    expect(d(flyFristHtml({ frist: '08:00', fristMs: lokal(8, 0), tilstand: 'ok', rader: [] })).textContent).toMatch(/Fant ingen reise som er framme innen kl\. 08:00.*ikke uttømmende/);
    expect(d(flyFristHtml({ frist: '08:00', tilstand: 'feil' })).textContent).toMatch(/Kunne ikke sjekke/);
    expect(d(flyFristHtml({ frist: '08:00', tilstand: 'henter' })).textContent).toMatch(/Ser etter reiser/);
  });
  it('ingen antakelse om innsjekk eller sikkerhet i noen tilstand', () => {
    for (const t of ['ingen', 'henter', 'feil', 'ok']) expect(flyFristHtml({ frist: '08:00', fristMs: lokal(8, 0), tilstand: t, rader: [rad('F1', [7, 0], [7, 35], 25)] })).not.toMatch(/innsjekk|sikkerhet|bagasje/i);
  });
  it('escapes navn og frist', () => { expect(flyFristHtml({ navn: '<b>x</b>', frist: '"><i>' })).not.toMatch(/<b>x|<i>/); });
});
describe('auto.js: frist-linja', () => {
  const a = readFileSync('src/views/auto.js', 'utf8');
  it('bare når «mot flyplassen» er valgt; ett søk per vindu mot én felles mål-definisjon; budsjett; feil ≠ ingen', () => {
    expect(a).toMatch(/if \(_atRetning !== 'fly'\) return '';/); expect(a).toMatch(/søkevinduer\(fristMs, nå\)/); expect(a).toMatch(/budsjettTillater\(_søkLogg, nå, vinduer\.length\)/);
    expect(a).toMatch(/post\.tps = svar\.every\(x => x === null\) \? 'feil' : svar\.flatMap\(x => x \|\| \[\]\);/);   // alle søk feilet = ukjent, aldri «ingen reise»
    expect(a).toMatch(/flyMål\(f\)/); expect(a).toMatch(/\[data-fly-frist\]/); expect(a).toMatch(/\[data-fly-i\]/);
  });
});
