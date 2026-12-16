// Skjermbilde 19:43: i «Velg hvor du er» flyttet kartet seg og adressen vistes når du trykket et forslag, men søkefeltet viste bare det du hadde skrevet («Trond»). Et valgt forslag (og en chip) skal stå i søkefeltet, og tastaturet skal lukkes så kartet er synlig.
import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('leaflet', () => ({ default: {} }));
vi.mock('../src/ui/mapCompass.js', () => ({ addCompass: () => {} }));
import { readFileSync } from 'node:fs';
import { fyllSøkefelt } from '../src/ui/stedKart.js';
import { bindPlaceInput } from '../src/ui/suggest.js';

beforeEach(() => { document.body.innerHTML = ''; });
describe('fyllSøkefelt', () => {
  it('feltet får teksten og mister fokus (tastaturet lukkes)', () => {
    const inp = document.createElement('input'); document.body.appendChild(inp); inp.focus(); inp.value = 'Trond';
    expect(document.activeElement).toBe(inp);
    fyllSøkefelt(inp, 'Trondheim lufthavn, Stjørdal');
    expect(inp.value).toBe('Trondheim lufthavn, Stjørdal'); expect(document.activeElement).not.toBe(inp);
  });
  it('ingen felt eller tom tekst: ingen feil', () => { expect(() => fyllSøkefelt(null, 'x')).not.toThrow(); const i = document.createElement('input'); fyllSøkefelt(i, undefined); expect(i.value).toBe(''); });
  it('å sette verdien utløser ikke et nytt søk (ingen input-hendelse)', async () => {
    vi.useFakeTimers();
    const inp = document.createElement('input'), sugg = document.createElement('div'); document.body.append(inp, sugg);
    const søk = vi.fn(() => Promise.resolve([{ label: 'Trondheim lufthavn, Stjørdal', lat: 63.45, lon: 10.92 }]));
    let valgt = null; bindPlaceInput(inp, sugg, søk, r => { valgt = r; fyllSøkefelt(inp, r.label); });
    inp.value = 'Trond'; inp.dispatchEvent(new Event('input')); await vi.advanceTimersByTimeAsync(600);
    expect(søk).toHaveBeenCalledTimes(1); sugg.querySelector('.sugg-btn').click();
    await vi.advanceTimersByTimeAsync(600);
    expect(valgt.label).toBe('Trondheim lufthavn, Stjørdal'); expect(inp.value).toBe('Trondheim lufthavn, Stjørdal'); expect(søk).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
describe('stedKart.js bruker den', () => {
  const k = readFileSync('src/ui/stedKart.js', 'utf8');
  it('forslag og chips fyller feltet før kartet flyttes', () => {
    expect(k).toMatch(/bindPlaceInput\(sok, lag\.querySelector\('\.stedkart-sugg'\), søk, r => \{ fyllSøkefelt\(sok, r\.label\); flytt\(r\); \}\);/);
    expect(k).toMatch(/if \(s\) \{ fyllSøkefelt\(sok, s\.name\); flytt\(s\); \}/);
  });
});
