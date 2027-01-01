/** v1.218.757: kartknapp i Fokus: avgang ⇄ ankomst. Ankomst uten kjent mål gjettes aldri. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ankomstRamme, sideTekst, nesteSide, KART_TRINN, tilgjengeligeTrinn, hoppetOver, trinnNr, trinnIkon, plattformRamme, reiseRamme, ankomststoppRamme, kartRammeValg, ANKOMST_UKJENT_TEKST, TRINN_UKJENT } from '../src/ui/fokusKart.js';
import { fokusSelektorer } from '../src/fokus.js';
import { ZOOM } from '../src/ui/kartRamme.js';
const st = (n, i) => ({ name: n, lat: 59.9 + i / 100, lon: 10.8 });
const LINJE = ['A', 'B', 'C', 'D', 'E', 'F'].map(st);
describe('ankomstRamme', () => {
  it('siste ≤ 4 stopp inn mot målet, målet inkludert; nærhetstrinn', () => {
    const r = ankomstRamme(LINJE);
    expect(r.pts).toEqual(LINJE.slice(-4).map(s => [s.lat, s.lon])); expect(r.maksZoom).toBe(ZOOM.NÆRHET);
  });
  it('korte linjer: alle', () => { expect(ankomstRamme(LINJE.slice(0, 2)).pts.length).toBe(2); });
  it('ingen linje / ingen koordinater: null (ingenting gjettes)', () => {
    expect(ankomstRamme([])).toBeNull(); expect(ankomstRamme(null)).toBeNull();
    expect(ankomstRamme([{ name: 'X' }])).toBeNull();
  });
});
const ALLE = { harPlattform: true, harReise: true, harAnkomst: true, harAnkomststopp: true };
describe('fire trinn (v1.218.811): deg → plattform → hele reisen → ankomst', () => {
  it('rekkefølgen er én navngitt definisjon', () => { expect(KART_TRINN).toEqual(['avgang', 'plattform', 'reise', 'ankomst', 'ankomststopp']); expect(KART_TRINN.map(trinnNr)).toEqual([1, 2, 3, 4, 5]); });
  it('trykk sykler gjennom alle fire og rundt', () => {
    const t = tilgjengeligeTrinn(ALLE); let side = 'avgang'; const sett = [];
    for (let i = 0; i < 7; i++) { side = nesteSide(side, t); sett.push(side); }
    expect(sett).toEqual(['plattform', 'reise', 'ankomst', 'ankomststopp', 'avgang', 'plattform', 'reise']);
  });
  it('ukjente trinn hoppes over, «deg» finnes alltid', () => {
    expect(tilgjengeligeTrinn({})).toEqual(['avgang']);
    expect(nesteSide('avgang', tilgjengeligeTrinn({}))).toBe('avgang');
    expect(nesteSide('avgang', tilgjengeligeTrinn({ harReise: true, harAnkomst: true }))).toBe('reise');
    expect(nesteSide('reise', tilgjengeligeTrinn({ harPlattform: true }))).toBe('avgang');
    expect(nesteSide('plattform', tilgjengeligeTrinn({ harAnkomst: true }))).toBe('ankomst');
    expect(nesteSide('ankomst', tilgjengeligeTrinn({ harPlattform: true, harAnkomst: true }))).toBe('avgang');
    expect(nesteSide('ankomst', tilgjengeligeTrinn({ harAnkomst: true, harAnkomststopp: true }))).toBe('ankomststopp');
    expect(nesteSide('reise', tilgjengeligeTrinn({ harReise: true, harAnkomststopp: true }))).toBe('ankomststopp');   // også uten ankomst-trinnet
    expect(nesteSide('ankomststopp', tilgjengeligeTrinn({ harAnkomststopp: true }))).toBe('avgang');
  });
  it('hoppetOver sier hva som ble hoppet over (så det kan sies)', () => {
    expect(hoppetOver('avgang', tilgjengeligeTrinn({ harReise: true, harAnkomst: true }))).toEqual(['plattform']);
    expect(hoppetOver('avgang', tilgjengeligeTrinn({}))).toEqual(['plattform', 'reise', 'ankomst', 'ankomststopp']);
    expect(hoppetOver('ankomst', tilgjengeligeTrinn({ harAnkomst: true }))).toEqual(['ankomststopp']);
    expect(hoppetOver('avgang', tilgjengeligeTrinn(ALLE))).toEqual([]);
    expect(TRINN_UKJENT.ankomst).toBe(ANKOMST_UKJENT_TEKST); expect(TRINN_UKJENT.ankomststopp).toMatch(/Ankomststoppet ukjent/); expect(TRINN_UKJENT.plattform).toMatch(/Plattformer ukjent/); expect(TRINN_UKJENT.reise).toMatch(/reisen ukjent/i);
  });
  it('teksten sier hva NESTE trykk viser; ikonet er tallet på trinnet du står på', () => {
    const t = tilgjengeligeTrinn(ALLE);
    expect(sideTekst('avgang', t)).toMatch(/plattform/i); expect(sideTekst('plattform', t)).toMatch(/hele reisen/i);
    expect(sideTekst('reise', t)).toMatch(/ankomsten/i); expect(sideTekst('ankomst', t)).toMatch(/ankomststoppet/i); expect(sideTekst('ankomststopp', t)).toMatch(/deg/i);
    expect(sideTekst('avgang', tilgjengeligeTrinn({}))).toMatch(/ingen flere/i);
    expect(KART_TRINN.map(trinnIkon)).toEqual(['1', '2', '3', '4', '5']);
  });
});
describe('rammene for de nye trinnene', () => {
  const stopp = { id: 'S', lat: 59.9, lon: 10.8 };
  const pl = [{ kode: 'E', lat: 59.9001, lon: 10.8001 }, { kode: 'F', lat: 59.9002, lon: 10.8002 }, { kode: 'X', lat: null, lon: 10.8 }];
  it('plattformRamme: stoppet + plattformer med koordinat, plattformzoom; ellers null', () => {
    const r = plattformRamme({ anbefalt: stopp, plattformer: pl });
    expect(r.pts).toEqual([[59.9, 10.8], [59.9001, 10.8001], [59.9002, 10.8002]]); expect(r.maksZoom).toBe(ZOOM.PLATTFORM);
    expect(plattformRamme({ anbefalt: stopp, plattformer: [] })).toBeNull(); expect(plattformRamme({ anbefalt: stopp, plattformer: undefined })).toBeNull();
    expect(plattformRamme({ anbefalt: null, plattformer: pl })).toBeNull(); expect(plattformRamme({ anbefalt: stopp, plattformer: [pl[2]] })).toBeNull();
  });
  it('reiseRamme: alle stopp på linja, reisezoom; færre enn to = null', () => {
    const r = reiseRamme(LINJE); expect(r.pts).toEqual(LINJE.map(s => [s.lat, s.lon])); expect(r.maksZoom).toBe(ZOOM.REISE);
    expect(reiseRamme([LINJE[0]])).toBeNull(); expect(reiseRamme(null)).toBeNull(); expect(reiseRamme([{ name: 'X' }, { name: 'Y' }])).toBeNull();
  });
  it('ankomststoppRamme: plattformer kjent = stoppet + plattformene på plattformzoom; ellers stoppet alene på gangzoom; uten koordinat null', () => {
    const sl = { id: 'Z', lat: 59.95, lon: 10.9 };
    const m = ankomststoppRamme({ stopp: sl, plattformer: pl });
    expect(m.pts).toEqual([[59.95, 10.9], [59.9001, 10.8001], [59.9002, 10.8002]]); expect(m.maksZoom).toBe(ZOOM.PLATTFORM);
    for (const p of [undefined, null, []]) { const a = ankomststoppRamme({ stopp: sl, plattformer: p }); expect(a.pts).toEqual([[59.95, 10.9]]); expect(a.maksZoom).toBe(ZOOM.GANG); }
    expect(ankomststoppRamme({ stopp: { id: 'Z' }, plattformer: pl })).toBeNull(); expect(ankomststoppRamme({ stopp: null })).toBeNull();
  });
  it('kartRammeValg: trinnet gjelder i Fokus når det er tilgjengelig, ellers «avgang»; utenfor Fokus som før', () => {
    const t = tilgjengeligeTrinn({ harPlattform: true });
    expect(kartRammeValg({ fkAkt: true, side: 'plattform', tilgjengelige: t })).toBe('plattform');
    expect(kartRammeValg({ fkAkt: true, side: 'reise', tilgjengelige: t })).toBe('avgang');
    expect(kartRammeValg({ fkAkt: true, side: 'ankomst', harAnkomst: true })).toBe('ankomst');   // eldre kall uendret
    expect(kartRammeValg({ fkAkt: true, side: 'ankomst', harAnkomst: false })).toBe('avgang');
    expect(kartRammeValg({ fkAkt: false, side: 'plattform', kartFokus: 'spor', tilgjengelige: t })).toBe('kartfokus');
    expect(kartRammeValg({ fkAkt: true, side: 'ankomststopp', tilgjengelige: tilgjengeligeTrinn({ harAnkomststopp: true }) })).toBe('ankomststopp');
  });
});
describe('Fokus folder søylen, men ikke vår knapp', () => {
  it('selektoren skiller ut #auto-map-side', () => {
    const s = fokusSelektorer('v-auto').join('\n');
    expect(s).toContain('.kart-verktøy .kv-knapp:not(#auto-map-side)'); expect(s).not.toMatch(/#v-auto \.kart-verktøy\s*$/m);
  });
});
describe('koblingen (kildebinding)', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('knappen bare med Fokus-kartet aktivt; tilbake til avgang ved ny anbefaling', () => {
    expect(s).toMatch(/_tegnSideKnapp\(_fkAkt, _sideTilgNå\)/); expect(s).toMatch(/_kartSide = 'avgang'/);
  });
  it('nullstilling, trykk-vakt og ramme er bundet', () => {
    expect(s).toContain("if (_sideNøkkel !== _sideAnb) { _sideAnb = _sideNøkkel; _kartSide = 'avgang'; }");
    expect(s).toContain('function _sideLapp(tekst)'); expect(s).toContain('.setContent(tekst).openOn(_aMap)');   // v1.218.811: lappen sier hva som hoppes over (var: «ankomst ukjent» i v1.218.774)
    expect(s).toContain('const rammePts = _trinnPts ? _trinnPts.pts : _avgR ? _avgR.pts : gåRamme');
  });
  it('ankomst rammer inn med ankomstRamme og aldri etter at du har rørt kartet uten trykk', () => {
    expect(s).toMatch(/ankomstRamme\(/); expect(s).toMatch(/plattformRamme\(/); expect(s).toMatch(/reiseRamme\(/); expect(s).toMatch(/ankomststoppRamme\(/); expect(s).toMatch(/_aUserMoved = false; _aFitKey = ''; _aKey = ''; _renderMap\(\);\s*\}\s*\}\)/);
  });
});
describe('koblingen for de fire trinnene (kildebinding)', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('trykket bruker trinnlista og sier hva som ble hoppet over', () => {
    expect(s).toContain('_kartSide = nesteSide(_kartSide, _sideTilg)'); expect(s).toContain('hoppetOver(_kartSide, _sideTilg)');
  });
  it('trinnet står i rammenøkkelen (innramming bare ved trinnbytte) og plattformtrinnet får plattformzoom', () => {
    expect(s).toContain("(_trinn !== 'avgang' ? '|side:' + _trinn : '')"); expect(s).toContain("(_trinnAkt ? 'T' + _trinn + (_trinn === 'ankomststopp' && _ankStoppPl ? 'p' : '') : '')");   // plattformer som kommer skifter nøkkelen
    expect(s).toContain('Math.min(_fitTak, passRk)'); expect(s).toContain("_rv === 'plattform' || (_rv === 'ankomststopp' && _ankStoppPl) ? ZOOM_TRINN.PLATTFORM");   // ankomststopp med plattformer: 18; alene: GANG
    expect(s).toContain('_ankStoppId && _plattformer(_ankStoppId) === undefined && !_platHentet.has(_ankStoppId)');   // ankomststoppets plattformer hentes også
    expect(s).toContain('_anbLinje[_anbLinje.length - 1]');   // siste stopp, ikke første
    expect(s).toContain('ankomststoppRamme({ stopp: _ankStopp, plattformer: _ankStoppId ? _plattformer(_ankStoppId) : null })');   // plattformene når fram til rammen
    expect(s).toContain("_trinn === 'ankomststopp' ? _ankStoppPts : null");   // trinnet rammer inn med sin egen ramme
  });
  it('plattformene hentes én gang per stopp når Fokus-kartet trenger dem, og tegner om når de kommer', () => {
    expect(s).toContain('_platHentet.has('); expect(s).toContain('_platHentet.add(');
  });
});
