import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'fs';
import { STEDSGRUPPER, stederVelgerSynlig, settStederVelger, gjeldendeGrupper, gruppeAv, kategorierFor, lesValgteGrupper, skrivValgteGrupper, veksleGruppe, stederOppsummering } from '../src/stedsgrupper.js';
import { stederTilListe, hentStederVedStopp, stederCache, _tømStederCache, STEDER_MAKS } from '../src/api/stederVedStopp.js';
import { stederFoldHtml } from '../src/views/auto.js';
import { LAPP_PRIO, lappType } from '../src/ui/lappPlass.js';

beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); _tømStederCache(); });
const sted = (name, amenity, dist, o = {}) => ({ name, amenity, dist, lat: 59.91 + dist / 1e5, lon: 10.8, osmId: 'n/' + name, ...o });
const stopp = { id: 'NSR:Q1', lat: 59.91, lon: 10.8, name: 'Brynseng' };

describe('stedsgrupper', () => {
  it('seks grupper; hver kategori hører til høyst én gruppe; gruppeAv/kategorierFor er konsistente', () => {
    expect(STEDSGRUPPER).toHaveLength(6);
    const alle = STEDSGRUPPER.flatMap(g => g.kat); expect(new Set(alle).size).toBe(alle.length);
    expect(gruppeAv('catering.cafe')).toBe('kaffe'); expect(gruppeAv('commercial.supermarket')).toBe('dagligvare'); expect(gruppeAv('nonsens')).toBeNull();
    expect(kategorierFor(['kaffe'])).toBe('catering.cafe,catering.bakery');
  });
  it('lagring og veksling; ingen valgt = av', () => {
    expect(lesValgteGrupper()).toEqual([]);
    skrivValgteGrupper(veksleGruppe([], 'mat')); skrivValgteGrupper(veksleGruppe(lesValgteGrupper(), 'kaffe'));
    expect(lesValgteGrupper()).toEqual(['kaffe', 'mat']);   // fast rekkefølge
    expect(stederOppsummering(lesValgteGrupper())).toBe('kaffe, mat');
    expect(veksleGruppe(['kaffe'], 'kaffe')).toEqual([]); expect(veksleGruppe([], 'ukjent')).toEqual([]);
  });
});

describe('steder ved stopp', () => {
  it('listen: bare valgte grupper, nærmest først, dedup, tak', () => {
    const rå = [sted('Rema', 'commercial.supermarket', 120), sted('Kaffe A', 'catering.cafe', 40), sted('Kaffe A', 'catering.cafe', 40), sted('Pub', 'catering.pub', 10), sted('X', 'ukjent', 5)];
    const l = stederTilListe(rå, ['kaffe', 'dagligvare']);
    expect(l.map(x => x.name)).toEqual(['Kaffe A', 'Rema']); expect(l[0].gruppe).toBe('kaffe');
    const mange = Array.from({ length: 80 }, (_, i) => sted('S' + i, 'catering.cafe', i));
    expect(stederTilListe(mange, ['kaffe'])).toHaveLength(STEDER_MAKS);
  });
  it('ÉN henting per stopp og gruppesett (cache); tom ≠ feil; feil gir status feil', async () => {
    const hent = vi.fn().mockResolvedValue([sted('Kaffe A', 'catering.cafe', 40)]);
    const a = await hentStederVedStopp(stopp, ['kaffe'], { hent }), b = await hentStederVedStopp(stopp, ['kaffe'], { hent });
    expect(hent).toHaveBeenCalledTimes(1); expect(a.status).toBe('ok'); expect(b).toBe(a);
    expect(hent.mock.calls[0][2]).toBe('catering.cafe,catering.bakery');
    expect((await hentStederVedStopp(stopp, ['bar'], { hent: async () => [] })).status).toBe('tom');
    const f = await hentStederVedStopp(stopp, ['mat'], { hent: async () => { throw new Error('x'); } });
    expect(f.status).toBe('feil'); expect(stederCache(stopp, ['mat'], f.t + 1000).status).toBe('feil'); expect(stederCache(stopp, ['mat'], f.t + 61000)).toBeNull();
  });
  it('ingen valgt gruppe eller stopp uten koordinat: ingen henting', async () => {
    const hent = vi.fn();
    expect((await hentStederVedStopp(stopp, [], { hent })).status).toBe('tom'); expect((await hentStederVedStopp({ id: 'x' }, ['mat'], { hent })).status).toBe('tom');
    expect(hent).not.toHaveBeenCalled();
  });
});

describe('folden og kartet', () => {
  it('summary: dempet «Steder · av», accent med grupper, og sier tom/feil', () => {
    const av = stederFoldHtml([], null);
    expect(av).toContain('data-fold="steder"'); expect(av).toContain('Steder · av'); expect(av).not.toContain('auto-filterfold--aktiv');
    expect(av).toContain('data-steder-gruppe="kaffe"');
    const på = stederFoldHtml(['kaffe', 'mat'], 'ok');
    expect(på).toContain('auto-filterfold--aktiv'); expect(på).toContain('Steder · kaffe, mat'); expect(på).toContain('aria-pressed="true"');
    expect(stederFoldHtml(['mat'], 'tom')).toContain('ingen funnet i OpenStreetMap'); expect(stederFoldHtml(['mat'], 'feil')).toContain('kunne ikke hente');
  });
  it('lappene: steder taper for alt annet', () => {
    expect(lappType(['map-label', 'lapp-sted'])).toBe('sted'); expect(LAPP_PRIO.sted).toBeGreaterThan(Math.max(...Object.entries(LAPP_PRIO).filter(([k]) => k !== 'sted').map(([, v]) => v)));
  });
  it('kartet: bare ved zoom ≥ 16, egen nøkkeldel, styrer ikke rammen; chips skriver valget', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s).toMatch(/_stederKart && _stederKart\.steder\.length && _aMap\.getZoom && _aMap\.getZoom\(\) >= 16/);
    expect(s).toMatch(/'\|st' \+ \(_stederKart \?/);
    expect(s.slice(s.indexOf('const rKey ='), s.indexOf('const rKey =') + 700)).not.toContain('_stederKart');
    expect(s).toMatch(/skrivValgteGrupper\(veksleGruppe\(lesValgteGrupper\(\), b\.dataset\.stederGruppe\)\)/);
  });
});

describe('skjul stedsvelgeren i Innstillinger (v1.218.577)', () => {
  it('standard synlig; skjult = ingen fold og ingen aktive grupper, men valget huskes', () => {
    expect(stederVelgerSynlig()).toBe(true);
    skrivValgteGrupper(['kaffe', 'mat']);
    expect(gjeldendeGrupper()).toEqual(['kaffe', 'mat']); expect(stederFoldHtml(['kaffe'], 'ok')).toContain('data-fold="steder"');
    settStederVelger(false);
    expect(stederVelgerSynlig()).toBe(false); expect(gjeldendeGrupper()).toEqual([]); expect(stederFoldHtml(['kaffe'], 'ok')).toBe('');
    expect(lesValgteGrupper()).toEqual(['kaffe', 'mat']);   // huskes
    settStederVelger(true); expect(gjeldendeGrupper()).toEqual(['kaffe', 'mat']);
  });
  it('Innstillinger har valget, og auto.js leser det (laget er av når velgeren er skjult)', () => {
    expect(readFileSync('index.html', 'utf8')).toMatch(/id="pref-steder"[\s\S]*data-val="på"[\s\S]*data-val="av"/);
    const s = readFileSync('src/views/settings.js', 'utf8');
    expect(s).toMatch(/settStederVelger\(btn\.dataset\.val === 'på'\)/); expect(s).toMatch(/\('#pref-steder \.pref-btn'\)/);
    expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/const _stederValgt = gjeldendeGrupper\(\);/);
  });
});
