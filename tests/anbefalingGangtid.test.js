// Gangtiden står i selve anbefalingskortet (v1.218.542): «gå om N» og «N min å gå» sammen.
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import { anbefalingKortHtml } from '../src/ui/anbefalingKort.js';
import { tavleRadHtml } from '../src/ui/tavleRad.js';

const nå = Date.UTC(2026, 11, 16, 7, 0);
const rad = (ekstra = {}) => ({ ms: nå + 5 * 60000, gåOm: 3, rekker: true, innstilt: false, herNavn: 'Bøler', d: { frontText: 'Stortinget', lines: [{ code: '3', mode: 'metro', colour: '#EC700C' }] },
  call: { _fra: { name: 'Bøler' }, quay: { publicCode: '2' }, realtime: true }, ...ekstra });
const kort = (gang) => { const d = document.createElement('div'); d.innerHTML = anbefalingKortHtml({ a: { rad: rad(), grunn: 'første-du-rekker', alternativer: [] }, i: 0, margin: null, nå, meld: null, gang }); return d; };
beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); });

describe('anbefalt-kortet viser gangtiden', () => {
  it('«fra Bøler · 2 min å gå» når gangtiden er målt', () => {
    expect(kort({ mins: 2, målt: true }).querySelector('.at-fra-stopp').textContent).toContain('fra Bøler · 2 min å gå');
  });
  it('«ca.» når gangtiden er anslått', () => {
    expect(kort({ mins: 10, målt: false }).querySelector('.at-fra-stopp').textContent).toContain('fra Bøler · ca. 10 min å gå');
  });
  it('uten gangtid (null / ukjent): ingen gangtekst, ingen feil', () => {
    expect(kort(null).querySelector('.at-fra-stopp').textContent).not.toMatch(/min å gå/);
    expect(kort({ mins: NaN, målt: true }).querySelector('.at-fra-stopp').textContent).not.toMatch(/min å gå/);
  });
  it('«gå om» (handling) og «min å gå» (årsak) står i samme kort', () => {
    const d = kort({ mins: 2, målt: true }); expect(d.querySelector('.at-margin').textContent).toBe('3 min margin'); expect(d.querySelector('.anb-kort').textContent).toContain('2 min å gå');
  });
  it('vanlige rader er uendret: gangtiden vises bare når raden går fra et ANNET stopp', () => {
    const vanlig = document.createElement('div'); vanlig.innerHTML = tavleRadHtml(rad({ gang: 4 }), nå, 0, null);
    expect(vanlig.querySelector('.at-fra-stopp').textContent).not.toMatch(/min å gå/);
    const annet = document.createElement('div'); annet.innerHTML = tavleRadHtml(rad({ call: { _fra: { name: 'Mortensrud' }, quay: {}, realtime: true }, gang: 12 }), nå, 0, null);
    expect(annet.querySelector('.at-fra-stopp').textContent).toContain('fra Mortensrud · 12 min å gå');
  });
  it('én definisjon: auto.js regner gangen én gang (_gangMålt) og bruker den både i kortet og i marginen', () => {
    const a = fs.readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/const anbGang = _anbPerr \? \{ mins: _anbPerr\.mins, målt: true, dist: _anbPerr\.dist \} : anb \? _gangMålt\(/);   // v1.218.560: inne på stasjonen = perrongen, ellers som før
    expect(a).toContain('gang: anbGang ? { ...anbGang, ved:');   // v1.218.551: samme anbGang, med «ved stoppet» avledet av den
    expect(a).toContain('målt: (g || {}).målt !== false');   // marginen leser den samme (v1.218.770: `_margFor(rad, gang)`, ett navn for alle kort)
    expect(a).toContain('const _margInn = anb ? _margFor(anb.rad, anbGang) : null;');
  });
});
