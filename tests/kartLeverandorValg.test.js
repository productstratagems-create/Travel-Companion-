// @vitest-environment jsdom
// v1.218.840 — brukeren velger Stadia eller Kartverket; det andre er reserven. v1.218.841: Kartverket er standard.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import L from 'leaflet';
import { kartValg, settKartValg, kartStatus, kartVises, påReserve, sjekkKart, onKartLeverandør, _nullstill, RESERVE_URL, gangkartUrl, GANG_FLIS } from '../src/ui/kartReserve.js';
import { storage } from '../src/storage.js';
import { createMap, currentTileUrl, gangkartStil, settGangkart, retileMaps } from '../src/ui/map.js';
const svar = status => ({ ok: status === 200, status, headers: { get: () => 'image/png' } });
const ok = async () => svar(200), nede = async () => svar(500);
let m = null, el;
const nyttKart = () => { el = document.createElement('div'); document.body.append(el); m = createMap(el); m.setView([63.4, 10.4], 10); return m; };
const grunnlag = () => { const a = []; m.eachLayer(l => { if (l instanceof L.TileLayer && /basemap-tiles/.test(l.options.className || '')) a.push(l); }); return a; };
beforeEach(() => { localStorage.clear(); _nullstill(); storage.set('t.kart', 'stadia'); });
afterEach(() => { if (m) m.remove(); m = null; document.body.innerHTML = ''; vi.restoreAllMocks(); });

describe('valget', () => {
  it('uten eget valg: Kartverket, og Stadia spørres aldri', async () => {
    storage.remove('t.kart'); const f = vi.fn(ok); await sjekkKart({ fetchFn: f }); expect(kartValg()).toBe('kartverket'); expect(currentTileUrl()).toBe(RESERVE_URL); f.mock.calls.forEach(c => expect(c[0]).toContain('cache.kartverket.no'));
    nyttKart(); expect(el.querySelector('.basemap-kartverket')).not.toBeNull(); expect(el.innerHTML).not.toContain('reservekart');
  });
  it('trykker du på kartet som alt er standard, er det ditt valg', () => { storage.remove('t.kart'); const f = vi.fn(ok); expect(settKartValg('kartverket', { fetchFn: f })).toBeNull(); expect(storage.get('t.kart')).toBe('kartverket'); expect(f).not.toHaveBeenCalled(); });
  it('valget huskes, og en ukjent verdi er standarden', async () => {
    expect(kartValg()).toBe('stadia'); await settKartValg('kartverket', { fetchFn: ok }); _nullstill(); expect(kartValg()).toBe('kartverket'); expect(kartVises()).toBe('kartverket');
    await settKartValg('stadia', { fetchFn: ok }); expect(kartValg()).toBe('stadia'); await settKartValg('noe annet', { fetchFn: ok }); expect(kartValg()).toBe('kartverket');
  });
  it('bytter kart som står åpne med én gang: ett grunnkart, riktig filter og kreditering', async () => {
    nyttKart(); expect(grunnlag()[0]._url).toContain('stadiamaps'); const p = settKartValg('kartverket', { fetchFn: ok });
    expect(grunnlag()).toHaveLength(1); expect(grunnlag()[0]._url).toBe(RESERVE_URL); expect(el.querySelectorAll('.basemap-kartverket')).toHaveLength(1);
    const k = () => el.querySelector('.leaflet-control-attribution').innerHTML; expect(k()).toContain('Kartverket'); expect(k()).not.toContain('reservekart'); expect(k()).not.toContain('Stadia'); await p;
    await settKartValg('stadia', { fetchFn: ok }); expect(el.querySelector('.basemap-kartverket')).toBeNull(); expect(k()).toContain('Stadia');
  });
  it('temabytte bytter flisene, ikke laget', () => { nyttKart(); const a = grunnlag()[0]; retileMaps(); expect(grunnlag()[0]).toBe(a); });
  it('spørres ikke Stadia når Kartverket er valgt og svarer', async () => {
    const f = vi.fn(ok); await settKartValg('kartverket', { fetchFn: f }); await sjekkKart({ fetchFn: f }); expect(f).toHaveBeenCalledTimes(2); f.mock.calls.forEach(c => expect(c[0]).toMatch(/^https:\/\/cache\.kartverket\.no.*\/10\/276\/541\.png\?probe=/)); expect(currentTileUrl()).toBe(RESERVE_URL);
  });
  it('samme valg om igjen gjør ingenting', () => { const f = vi.fn(ok); expect(settKartValg('stadia', { fetchFn: f })).toBeNull(); expect(f).not.toHaveBeenCalled(); });
});
describe('reserven virker begge veier, og det sies', () => {
  it('Kartverket nede: Stadia vises, og valget står', async () => {
    const fn = vi.fn(), av = onKartLeverandør(fn); await settKartValg('kartverket', { fetchFn: nede }); expect(fn).toHaveBeenCalledTimes(2); av();
    expect(kartVises()).toBe('stadia'); expect(kartValg()).toBe('kartverket'); expect(currentTileUrl()).toContain('stadiamaps'); expect(kartStatus()).toBe('Kartverket svarer ikke nå · viser Stadia.');
    await sjekkKart({ fetchFn: ok }); expect(kartVises()).toBe('kartverket'); expect(kartStatus()).toBe('I Gangruta dreier gatenavnene med kartet. Stadia holder dem rett vei.');
  });
  it('Stadia nede: Kartverket vises som reserve, også på et kart som åpnes da', async () => {
    await sjekkKart({ fetchFn: nede }); nyttKart(); expect(el.querySelector('.basemap-kartverket')).not.toBeNull(); expect(el.querySelector('.leaflet-control-attribution').innerHTML).toContain('reservekart'); expect(kartStatus()).toBe('Stadia svarer ikke nå · viser Kartverket.');
    await sjekkKart({ fetchFn: ok }); expect(kartStatus()).toBe('');
  });
  it('å velge det som alt vises som reserve, fjerner «reservekart»', async () => { await sjekkKart({ fetchFn: nede }); nyttKart(); await settKartValg('kartverket', { fetchFn: ok }); expect(påReserve()).toBe(false); expect(el.querySelector('.leaflet-control-attribution').innerHTML).not.toContain('reservekart'); });
  it('bytter du mens det spørres, gjelder ikke det gamle svaret', async () => {
    let løs; const a = sjekkKart({ fetchFn: () => new Promise(r => { løs = r; }) }); await settKartValg('kartverket', { fetchFn: ok }); løs(svar(500)); expect(await a).toBeNull(); expect(påReserve()).toBe(false); expect(kartVises()).toBe('kartverket');
  });
  it('det nye kartet sjekkes selv om det gamle ikke har svart ennå', async () => { let løs; const a = sjekkKart({ fetchFn: () => new Promise(r => { løs = r; }) }); await settKartValg('kartverket', { fetchFn: nede }); expect(kartVises()).toBe('stadia'); løs(svar(200)); await a; expect(kartVises()).toBe('stadia'); });
  it('byttet skjer før svaret kommer, også når reserven sto', async () => { await sjekkKart({ fetchFn: nede }); const p = settKartValg('kartverket', { fetchFn: ok }); expect(kartVises()).toBe('kartverket'); expect(påReserve()).toBe(false); await p; });
});
it('Kartverket har ingen fliser over trinn 18: på skarpe skjermer spørres det ikke om trinn 19', async () => {
  const før = L.Browser.retina; await settKartValg('kartverket', { fetchFn: ok });
  for (const retina of [true, false]) { L.Browser.retina = retina; nyttKart(); const o = grunnlag()[0].options; expect(o.maxNativeZoom + o.zoomOffset).toBe(18); m.remove(); m = null; } L.Browser.retina = før;
});
it('grunnkartet ligger alltid under de andre kartlagene', async () => { nyttKart(); await settKartValg('kartverket', { fetchFn: ok }); expect(grunnlag()[0].options.zIndex).toBe(0); });
describe('stilen for gangkartet', () => {
  afterEach(() => document.documentElement.removeAttribute('data-theme'));
  it('Stadia: vektorkart, navnene står rett vei', () => { const g = gangkartStil(); expect(g.stil).toContain('stadiamaps'); expect(g.navnRettVei).toBe(true); });
  it('Kartverket: samme fliser som kartet under, aldri over trinn 18, og navnene dreier med', async () => {
    await settKartValg('kartverket', { fetchFn: ok }); const g = gangkartStil(), k = g.stil.sources.kart; expect(g.navnRettVei).toBe(false); expect(k.tiles).toEqual([RESERVE_URL]); expect(k.maxzoom).toBe(18); expect(k.tileSize).toBe(256);
  });
  it('samme gråtone som CSS-filteret på kartet under, lyst og mørkt', async () => {
    await settKartValg('kartverket', { fetchFn: ok }); const css = readFileSync('src/style/settings.css', 'utf8');
    const lys = css.match(/\n\.basemap-kartverket\{filter:contrast\(([\d.]+)\) brightness\(([\d.]+)\)\}/).slice(1).map(Number), mørk = Number(css.match(/\.basemap-kartverket\{filter:invert\(1\) hue-rotate\(180deg\) brightness\(([\d.]+)\)\}/)[1]);
    const tone = () => { const p = gangkartStil().stil.layers[0].paint; return x => p['raster-brightness-min'] + (p['raster-brightness-max'] - p['raster-brightness-min']) * x; };
    document.documentElement.setAttribute('data-theme', 'light'); for (const x of [0, .5, 1]) expect(tone()(x)).toBeCloseTo(Math.min(1, ((x - .5) * lys[0] + .5) * lys[1]), 5);
    document.documentElement.setAttribute('data-theme', 'dark'); for (const x of [0, .5, 1]) expect(tone()(x)).toBeCloseTo((1 - x) * mørk, 5);
  });
});
it('valget følger profilen, og knappene finnes', () => {
  expect(readFileSync('src/storage.js', 'utf8').split('];')[0]).toContain("'t.kart'");
  const h = readFileSync('index.html', 'utf8').split('id="pref-kart"')[1].split('</div>')[0]; expect([...h.matchAll(/data-val="(\w+)"/g)].map(x => x[1])).toEqual(['kartverket', 'stadia']);
});

describe('kartet i Gangruta (v1.218.845): Norges grunnkart', () => {
  const tema = t => document.documentElement.setAttribute('data-theme', t), gang = () => grunnlag().find(l => /basemap-gang/.test(l.options.className)), vanlig = () => grunnlag().find(l => !/basemap-gang/.test(l.options.className));
  beforeEach(async () => { tema('light'); await settKartValg('kartverket', { fetchFn: ok }); nyttKart(); });
  afterEach(() => document.documentElement.removeAttribute('data-theme'));
  it('åpnet: det vanlige står under til det nye er lastet; lukket: det vanlige igjen', () => {
    settGangkart(m, true); expect(gang()).toBeTruthy(); expect(vanlig(), 'ikke tomt mens det lastes').toBeTruthy();
    gang().fire('load'); expect(vanlig()).toBeUndefined(); expect(el.querySelector('.leaflet-control-attribution').innerHTML).toContain('Kartverket');
    settGangkart(m, false); expect(gang()).toBeUndefined(); expect(vanlig()._url).toBe(RESERVE_URL); expect(grunnlag()).toHaveLength(1);
  });
  it('svikter en rute, før eller etter, er det vanlige kartet under, og 🛣 bruker det', () => {
    settGangkart(m, true); gang().fire('tileerror'); gang().fire('load'); expect(vanlig()).toBeTruthy(); expect(gangkartStil(m).stil.sources.kart.tiles).toEqual([RESERVE_URL]);
    settGangkart(m, false); settGangkart(m, true); gang().fire('load'); expect(vanlig()).toBeUndefined(); expect(gangkartStil(m).stil.sources.kart.tiles[0]).toContain('norges_grunnkart'); gang().fire('tileerror'); expect(vanlig()).toBeTruthy();
  });
  it('har du valgt Stadia, beholder du Stadia; bytter du mens det er åpent, følger kartet med', async () => {
    settGangkart(m, true); await settKartValg('stadia', { fetchFn: ok }); expect(gang()).toBeUndefined(); expect(vanlig()._url).toContain('stadiamaps'); expect(gangkartStil(m).stil).toContain('stadiamaps');
    await settKartValg('kartverket', { fetchFn: ok }); expect(gang()).toBeTruthy();
  });
  it('mørkt tema: gråtoneutgaven, også når temaet byttes underveis; bare kartet som er åpent får det', () => {
    settGangkart(m, true); expect(gang()._url).not.toContain('graatone'); tema('dark'); retileMaps(); expect(grunnlag().filter(l => /basemap-gang/.test(l.options.className))).toHaveLength(1); expect(gang()._url).toContain('norges_grunnkart_graatone');
    const paint = gangkartStil(m).stil.layers[0].paint, css = Number(readFileSync('src/style/settings.css', 'utf8').match(/\.basemap-gang\{filter:invert\(1\) brightness\(([\d.]+)\)\}/)[1]);
    for (const x of [0.75, 0.9, 1]) { const k = (x - 0.5) / (1 - paint['raster-contrast']) + 0.5; expect(paint['raster-brightness-min'] + (paint['raster-brightness-max'] - paint['raster-brightness-min']) * k, 'samme tone på skrå').toBeCloseTo(css * (1 - x), 5); }
    settGangkart(m, false); retileMaps(); expect(gang()).toBeUndefined();
  });
  it('rutene: riktig utsnitt i meter, og skarpe skjermer får dobbelt så store bilder', () => {
    const før = L.Browser.retina;
    for (const [retina, px] of [[false, 512], [true, 1024]]) { L.Browser.retina = retina; settGangkart(m, true); const u = new URL(gang().getTileUrl(Object.assign(L.point(2, 0), { z: 3 }))), b = u.searchParams.get('bbox').split(',').map(Number);
      expect(u.searchParams.get('width')).toBe(String(px)); expect(b[2] - b[0]).toBeCloseTo(b[3] - b[1], 0); expect(b[0], 'vest: nullmeridianen').toBeCloseTo(0, 0); expect(b[1]).toBeCloseTo(10018754.17, 0); expect(b[3]).toBeCloseTo(20037508.34, 0); expect(gang().options.tileSize).toBe(GANG_FLIS); }
    L.Browser.retina = før; expect(gangkartUrl(false, 512)).toContain('{bbox}'); expect(gangkartStil(m).stil.sources.kart.tiles[0]).toContain('{bbox-epsg-3857}');
  });
  it('lagres aldri i service workeren: Kartverket ber om det', () => expect(readFileSync('public/sw.js', 'utf8')).not.toContain('geonorge'));
});
