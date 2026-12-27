import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'fs';
import { STEDSGRUPPER, UTFASEDE_GRUPPER, kategorierFor, stederVelgerSynlig, settStederVelger, gjeldendeGrupper, gruppeAv, kategorierFor, lesValgteGrupper, skrivValgteGrupper, veksleGruppe, stederOppsummering } from '../src/stedsgrupper.js';
import { kø, stederTilListe, hentStederVedStopp, hentOverpassGruppe, feilGrunn, erForbigående, stederCache, _tømStederCache, STEDER_MAKS, STEDER_FRIST_MS, OVERPASS_SERVERE } from '../src/api/stederVedStopp.js';
import { stederFoldHtml } from '../src/views/auto.js';
import { LAPP_PRIO, lappType } from '../src/ui/lappPlass.js';

beforeEach(() => { kø.avstandMs = 0; kø.vent = async () => {}; kø._hale = Promise.resolve(); kø._sist = 0; localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); _tømStederCache(); });
const sted = (name, amenity, dist, o = {}) => ({ name, amenity, dist, lat: 59.91 + dist / 1e5, lon: 10.8, osmId: 'n/' + name, ...o });
const stopp = { id: 'NSR:Q1', lat: 59.91, lon: 10.8, name: 'Brynseng' };

describe('stedsgrupper', () => {
  it('to aktive grupper (mat, kultur) og fire utfasede som ikke er slettet; hver kategori hører til høyst én gruppe; gruppeAv/kategorierFor er konsistente', () => {
    expect(STEDSGRUPPER.map(g => g.id)).toEqual(['mat', 'kultur']); expect(UTFASEDE_GRUPPER.map(g => g.id)).toEqual(['kaffe', 'bar', 'dagligvare', 'butikker']);
    const alle = [...STEDSGRUPPER, ...UTFASEDE_GRUPPER].flatMap(g => g.kat); expect(new Set(alle).size).toBe(alle.length);
    expect(gruppeAv('catering.cafe')).toBe('kaffe'); expect(gruppeAv('commercial.supermarket')).toBe('dagligvare'); expect(gruppeAv('nonsens')).toBeNull();
    expect(kategorierFor(['kaffe'])).toBe('catering.cafe,catering.bakery');
  });
  it('lagring og veksling; ingen valgt = av', () => {
    expect(lesValgteGrupper()).toEqual([]);
    skrivValgteGrupper(veksleGruppe([], 'mat')); skrivValgteGrupper(veksleGruppe(lesValgteGrupper(), 'kultur'));
    expect(lesValgteGrupper()).toEqual(['mat', 'kultur']);   // fast rekkefølge
    expect(stederOppsummering(lesValgteGrupper())).toBe('mat, kultur');
    expect(veksleGruppe(['kultur'], 'kultur')).toEqual([]); expect(veksleGruppe([], 'kaffe')).toEqual([]);   // utfaset gruppe kan ikke velges
    expect(veksleGruppe(['kultur'], 'kultur')).toEqual([]); expect(veksleGruppe([], 'ukjent')).toEqual([]);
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
    expect(av).toContain('data-steder-gruppe="kultur"');
    const på = stederFoldHtml(['mat', 'kultur'], 'ok');
    expect(på).toContain('auto-filterfold--aktiv'); expect(på).toContain('Steder · mat, kultur'); expect(på).toContain('aria-pressed="true"');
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
    skrivValgteGrupper(['kultur', 'mat']);
    expect(gjeldendeGrupper()).toEqual(['mat', 'kultur']); expect(stederFoldHtml(['kultur'], 'ok')).toContain('data-fold="steder"');
    settStederVelger(false);
    expect(stederVelgerSynlig()).toBe(false); expect(gjeldendeGrupper()).toEqual([]); expect(stederFoldHtml(['kultur'], 'ok')).toBe('');
    expect(lesValgteGrupper()).toEqual(['mat', 'kultur']);   // huskes
    settStederVelger(true); expect(gjeldendeGrupper()).toEqual(['mat', 'kultur']);
  });
  it('Innstillinger har valget, og auto.js leser det (laget er av når velgeren er skjult)', () => {
    expect(readFileSync('index.html', 'utf8')).toMatch(/id="pref-steder"[\s\S]*data-val="på"[\s\S]*data-val="av"/);
    const s = readFileSync('src/views/settings.js', 'utf8');
    expect(s).toMatch(/settStederVelger\(btn\.dataset\.val === 'på'\)/); expect(s).toMatch(/\('#pref-steder \.pref-btn'\)/);
    expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/const _stederValgt = gjeldendeGrupper\(\);/);
  });
});

describe('robust henting (v1.218.579)', () => {
  const err = (o) => Object.assign(new Error('x'), o);
  it('årsaken sies i ord, og bare forbigående feil prøves på reserveserver', () => {
    expect(feilGrunn(err({ name: 'TimeoutError' }))).toBe('tidsavbrudd'); expect(feilGrunn(err({ status: 429 }))).toBe('for mange forespørsler');
    expect(feilGrunn(err({ status: 504 }))).toBe('serverfeil (HTTP 504)'); expect(feilGrunn(new TypeError('Failed to fetch'))).toBe('nettverk'); expect(feilGrunn(err({ status: 400 }))).toBe('avvist (HTTP 400)');
    expect(erForbigående(err({ status: 429 }))).toBe(true); expect(erForbigående(err({ status: 502 }))).toBe(true); expect(erForbigående(err({ name: 'TimeoutError' }))).toBe(true); expect(erForbigående(err({ status: 400 }))).toBe(false);
  });
  it('ÉN spørring per valgt gruppe, og delvis resultat vises med grunn', async () => {
    const hent = vi.fn(async (lat, lon, kat) => { if (kat.includes('bar') || kat.includes('pub')) throw err({ name: 'TimeoutError' }); return [sted('Kaffe A', 'catering.cafe', 40)]; });
    const v = await hentStederVedStopp(stopp, ['kaffe', 'bar', 'mat'], { hent });
    expect(hent).toHaveBeenCalledTimes(3); expect(hent.mock.calls.map(c => c[2])).toEqual([kategorierFor(['kaffe']), kategorierFor(['bar']), kategorierFor(['mat'])]);
    expect(v.status).toBe('ok'); expect(v.delvis).toBe(true); expect(v.grunn).toBe('tidsavbrudd'); expect(v.steder).toHaveLength(1);
    expect(stederCache(stopp, ['kaffe', 'bar', 'mat'], v.t + 61000)).toBeNull();   // delvis prøves igjen etter 60 s
  });
  it('alle feiler: status feil med grunn', async () => {
    const v = await hentStederVedStopp(stopp, ['kaffe', 'mat'], { hent: async () => { throw err({ status: 429 }); } });
    expect(v.status).toBe('feil'); expect(v.grunn).toBe('for mange forespørsler');
  });
  it('reserveserver: prøves ved 429/timeout, ikke ved 400; frist 25 s', async () => {
    const ok = { ok: true, json: async () => ({ elements: [{ type: 'node', id: 1, lat: 59.91, lon: 10.8, tags: { name: 'Kaffeverket', amenity: 'cafe' } }] }) };
    const f1 = vi.fn().mockResolvedValueOnce({ ok: false, status: 429 }).mockResolvedValueOnce(ok);
    const r = await hentOverpassGruppe(59.91, 10.8, 'catering.cafe', 250, { fetchFn: f1 });
    expect(f1.mock.calls.map(c => c[0])).toEqual([OVERPASS_SERVERE[0], OVERPASS_SERVERE[0]]); expect(r[0].name)   // v1.218.708: 429 gir ett nytt forsøk på SAMME server først
    ; const f3 = vi.fn().mockResolvedValueOnce({ ok: false, status: 429 }).mockResolvedValueOnce({ ok: false, status: 429 }).mockResolvedValueOnce(ok);
    await hentOverpassGruppe(59.91, 10.8, 'catering.cafe', 250, { fetchFn: f3 }); expect(f3.mock.calls.map(c => c[0])).toEqual([OVERPASS_SERVERE[0], OVERPASS_SERVERE[0], OVERPASS_SERVERE[1]]);
    expect(r[0].name).toBe('Kaffeverket');
    const f2 = vi.fn().mockResolvedValue({ ok: false, status: 400 });
    await expect(hentOverpassGruppe(59.91, 10.8, 'catering.cafe', 250, { fetchFn: f2 })).rejects.toMatchObject({ status: 400 }); expect(f2).toHaveBeenCalledTimes(1);
    expect(STEDER_FRIST_MS).toBe(25000);
    expect(f1.mock.calls[0][1].body).toContain(encodeURIComponent('["name"]'));   // bare navngitte steder
  });
  it('foldlinja sier grunnen og «noen grupper»', () => {
    expect(stederFoldHtml(['mat'], 'feil', 'tidsavbrudd')).toContain('kunne ikke hente (tidsavbrudd)');
    expect(stederFoldHtml(['mat', 'bar'], 'ok', 'tidsavbrudd', true)).toContain('noen grupper kunne ikke hentes');
    expect(stederFoldHtml(['mat'], 'ok', null, false)).not.toContain('kunne ikke');
    expect(stederFoldHtml([], null)).toContain('Skjul denne velgeren: Innstillinger → Posisjon og sted → steder ved stoppet');   // valget er lett å finne
  });
});
