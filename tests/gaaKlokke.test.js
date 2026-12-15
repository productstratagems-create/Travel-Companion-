// Klokkeslettet du må gå står under «gå om N min» i anbefalingskortet (Reisekort iterasjon 3, v1.218.544).
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import { tavleRadHtml, gåKlokkeTekst } from '../src/ui/tavleRad.js';
import { clk } from '../src/ui/fmt.js';

const nå = Date.UTC(2026, 11, 16, 7, 0);
const rad = (e = {}) => ({ ms: nå + 23 * 60000, gåOm: 13, rekker: true, innstilt: false, herNavn: 'Mortensrud', d: { frontText: 'Kolsås', lines: [{ code: '3', mode: 'metro', colour: '#EC700C' }] }, call: { _fra: { name: 'Mortensrud' }, quay: { publicCode: '1' }, realtime: true }, ...e });
const html = (x) => { const d = document.createElement('div'); d.innerHTML = tavleRadHtml(x, nå, 0, () => []); return d; };
beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); });

describe('gåKlokkeTekst', () => {
  it('«gå kl. HH:MM» (avgang − gangtid), «gå ca. kl.» når gangtiden er anslått', () => {
    const ms = nå + 23 * 60000;
    expect(gåKlokkeTekst(ms, 10, false)).toBe('gå kl. ' + clk(ms - 10 * 60000)); expect(gåKlokkeTekst(ms, 10, true)).toBe('gå ca. kl. ' + clk(ms - 10 * 60000));
  });
  it('tom uten tall (gangtid ukjent eller avgang ukjent)', () => { expect(gåKlokkeTekst(NaN, 10, false)).toBe(''); expect(gåKlokkeTekst(nå, NaN, false)).toBe(''); });
});

describe('anbefalt-kortet (gangVises)', () => {
  const fra = x => html(x).querySelector('.at-fra-stopp').textContent;
  it('fra-linja har gangtiden og klokkeslettet: «fra Mortensrud · 10 min å gå · gå kl. 07:13» (avgang 07:23 − 10 min gange)', () => {
    expect(fra(rad({ gang: 10, gangVises: true }))).toContain('fra Mortensrud · 10 min å gå · gå kl. ' + clk(nå + 13 * 60000));
  });
  it('klokkeslettet er en egen ikke-brytbar enhet', () => { const e = html(rad({ gang: 10, gangVises: true })).querySelector('.at-fra-stopp .at-gaa-kl'); expect(e).not.toBe(null); expect(e.textContent).toMatch(/^· gå kl\. \d\d:\d\d$/); expect(fs.readFileSync('src/style/settings.css', 'utf8')).toMatch(/\.at-gaa-kl\{white-space:nowrap/); });
  it('anslått gangtid: «ca. 10 min å gå · gå ca. kl.»', () => { expect(fra(rad({ gang: 10, gangVises: true, gangCa: true }))).toContain('ca. 10 min å gå · gå ca. kl. '); });
  it('«gå nå» (gå om ≤ 0) har ikke noe klokkeslett å vise, men gangtiden står', () => { const t = fra(rad({ gåOm: 0, gang: 10, gangVises: true })); expect(t).toContain('10 min å gå'); expect(t).not.toContain('gå kl.'); });
  it('vanlige rader er uendret (uten gangVises)', () => { expect(fra(rad({ gang: 10 }))).not.toMatch(/min å gå|gå kl\./); });
  it('endret avgangssted: ingen «gå kl.» (tidene gjelder et annet sted enn gangen vi kjenner)', () => {
    const x = rad({ gang: 10, gangVises: true, rekk: { stopp: { navn: 'P. A. Holms vei', lat: 59.9, lon: 10.8, id: 'S9' }, ms: nå + 40 * 60000, gangMin: 15, målt: true, fra: 'Mortensrud' }, rekker: false, gåOm: -4 });
    expect(html(x).textContent).not.toContain('gå kl.');
  });
});
