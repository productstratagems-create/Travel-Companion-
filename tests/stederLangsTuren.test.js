// v1.218.736 — «Steder» gjelder ved ankomststedet og langs turen, ikke ved beste/nærmeste stopp eller GPS-posisjonen.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { langsTurenPunkter, slåSammenSteder, LANGS_MAKS, LANGS_MIN_AVSTAND_M } from '../src/ui/stederLangsTuren.js';
import { stederPanelStatusHtml } from '../src/ui/stederVedAvstigning.js';

// En linje med 8 stopp, ~700 m mellom hvert, nordover.
const kall = (i, navn = 'Stopp ' + i) => ({ quay: { id: 'Q' + i, latitude: 59.85 + i * 0.0063, longitude: 10.82, stopPlace: { id: 'SP' + i, name: navn } } });
const CALLS = Array.from({ length: 8 }, (_, i) => kall(i));
const på = { quayId: 'Q0', navn: 'Stopp 0' };
const av = { navn: 'Stopp 7', stoppId: 'SP7', lat: CALLS[7].quay.latitude, lon: 10.82 };

describe('langsTurenPunkter (v1.218.736)', () => {
  it('høyst 3, strengt mellom påstigning og avstigning, jevnt fordelt og med avstand', () => {
    const p = langsTurenPunkter(CALLS, på, av);
    expect(p.length).toBeGreaterThan(0);
    expect(p.length).toBeLessThanOrEqual(LANGS_MAKS);
    expect(p.map(x => x.id)).not.toContain('SP0');
    expect(p.map(x => x.id)).not.toContain('SP7');
    p.forEach((a, i) => p.slice(i + 1).forEach(b => expect(Math.abs(a.lat - b.lat) * 111000).toBeGreaterThanOrEqual(LANGS_MIN_AVSTAND_M)));
    const lat = p.map(x => x.lat); expect([...lat].sort((a, b) => a - b)).toEqual(lat);   // i kjørerekkefølge
  });
  it('tett linje (stopp 100 m fra hverandre): punktene holder likevel minst 300 m avstand', () => {
    const tett = Array.from({ length: 12 }, (_, i) => ({ quay: { id: 'T' + i, latitude: 59.85 + i * 0.0009, longitude: 10.82, stopPlace: { id: 'TS' + i, name: 'T' + i } } }));
    const p = langsTurenPunkter(tett, { quayId: 'T0', navn: 'T0' }, { navn: 'T11', stoppId: 'TS11', lat: tett[11].quay.latitude, lon: 10.82 });
    expect(p.length).toBeGreaterThan(0);
    p.forEach((a, i) => p.slice(i + 1).forEach(b => expect(Math.abs(a.lat - b.lat) * 111000).toBeGreaterThanOrEqual(LANGS_MIN_AVSTAND_M - 5)));
  });
  it('ukjent påstigning/avstigning → tom liste (ingen gjetting); for nær hverandre → færre', () => {
    expect(langsTurenPunkter(CALLS, { navn: 'Finnes ikke' }, av)).toEqual([]);
    expect(langsTurenPunkter(CALLS, på, { navn: 'Ukjent', lat: 1, lon: 1 })).toEqual([]);
    expect(langsTurenPunkter(CALLS.slice(0, 2), på, { navn: 'Stopp 1', stoppId: 'SP1', lat: CALLS[1].quay.latitude, lon: 10.82 })).toEqual([]);   // ingen stopp imellom
    expect(langsTurenPunkter(null, på, av)).toEqual([]);
  });
});

describe('slåSammenSteder', () => {
  const s = (osmId, navn, lat) => ({ osmId, name: navn, lat, lon: 10.8, gruppe: 'mat' });
  it('dedupe, rolle ved/langs, et sted i begge står som «ved»', () => {
    const m = slåSammenSteder([{ status: 'ok', steder: [s('1', 'A', 59.9)], t: 5 }, { status: 'ok', steder: [s('1', 'A', 59.9), s('2', 'B', 59.8)], t: 3 }]);
    expect(m.steder.map(x => x.name + ':' + x.rolle)).toEqual(['A:ved', 'B:langs']);
    expect(m.status).toBe('ok');
  });
  it('mangler ett svar → null (henter); alle feil → feil; noen feil → delvis', () => {
    expect(slåSammenSteder([{ status: 'ok', steder: [], t: 1 }, null])).toBeNull();
    expect(slåSammenSteder([])).toBeNull();
    expect(slåSammenSteder([{ status: 'feil', steder: [], t: 1, grunn: 'x' }, { status: 'feil', steder: [], t: 1 }]).status).toBe('feil');
    const d = slåSammenSteder([{ status: 'ok', steder: [s('1', 'A', 59.9)], t: 1 }, { status: 'feil', steder: [], t: 1, grunn: 'tidsavbrudd' }]);
    expect(d.delvis).toBe(true); expect(d.status).toBe('ok');
  });
});

describe('panelet sier hvor stedene gjelder', () => {
  it('ukjent ankomststed → forklaring, ikke tall fra et annet stopp', () => {
    const h = stederPanelStatusHtml({ valgte: ['mat'], v: null, anker: null });
    expect(h).toContain('Velg en retning');
    expect(h).not.toContain('Ved ');
  });
  it('tall ved ankomst og langs turen hver for seg', () => {
    const v = { status: 'ok', steder: [{ gruppe: 'mat', rolle: 'ved' }, { gruppe: 'mat', rolle: 'ved' }, { gruppe: 'mat', rolle: 'langs' }] };
    const h = stederPanelStatusHtml({ valgte: ['mat'], v, anker: { name: 'Jernbanetorget' } });
    expect(h).toMatch(/Ved Jernbanetorget: [^·<]*2/);
    expect(h).toMatch(/Langs turen: [^·<]*1/);
  });
});

describe('kilde: forankringen (v1.218.736)', () => {
  const a = readFileSync('src/views/auto.js', 'utf8');
  it('stedene forankres i avstigningen, ikke i stoppet tavla viser', () => {
    expect(a).toMatch(/_stederOppdater\(_avAnker, langs, _stederValgt, nå\)/);
    expect(a).not.toMatch(/_stederOppdater\(_stederValgt, nå\)/);
    expect(a).toMatch(/const _panelAnker = _avAnker;/);
    const f = a.slice(a.indexOf('function _stederOppdater('), a.indexOf('function _stederOppdater(') + 1800);
    expect(f).not.toMatch(/_tavle\(\)/);
    expect(f).not.toMatch(/userPos|hvorErDu/);
  });
});
