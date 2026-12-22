/** Bil-modus, etappe 2: behovene foran deg (v1.218.653). */
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { BIL_BEHOV, RADIUS_STIGE_M, peiling, kjøreretning, forranSteder, avstandTekst, kartLenke, bilBehovHtml } from '../src/bilForan.js';
import { hentOverpassGruppe } from '../src/api/stederVedStopp.js';
import { bilKartFra } from '../src/bilForan.js';
import { hentBilSteder, _tømBilCache, bilNøkkel } from '../src/api/bilSteder.js';
import { STEDSGRUPPER } from '../src/stedsgrupper.js';
import { parseOverpassElements, byggOverpassQL } from '../src/api/places.js';

const P = { lat: 59.9, lon: 10.75 };
const nord = m => ({ lat: P.lat + m / 111_000, lon: P.lon }), sør = m => nord(-m);
const sted = (n, pos) => ({ name: n, ...pos });
describe('retning', () => {
  it('peiling: nord 0°, øst 90°', () => { expect(Math.round(peiling(P, nord(1000)))).toBe(0); expect(Math.round(peiling(P, { lat: P.lat, lon: P.lon + 0.01 }))).toBe(90); });
  it('kjøreretning fra spor: tidligere fiks minst 50 m unna; stått stille eller for få fikser gir null', () => {
    expect(Math.round(kjøreretning([{ ...sør(200), at: 1 }, { ...P, at: 2 }]))).toBe(0);
    expect(kjøreretning([{ ...sør(20), at: 1 }, { ...P, at: 2 }])).toBeNull();
    expect(kjøreretning([{ ...P, at: 1 }])).toBeNull(); expect(kjøreretning(null)).toBeNull();
    expect(Math.round(kjøreretning([{ ...sør(300), at: 1 }, { ...sør(10), at: 2 }, { ...P, at: 3 }]))).toBe(0);   // hopper over fikser for nær
  });
});
describe('foran deg', () => {
  const s = [sted('foran 2 km', nord(2000)), sted('bak 500 m', sør(500)), sted('foran 5 km', nord(5000)), sted('foran 1 km', nord(1000)), sted('foran 8 km', nord(8000)), sted('side 1 km', { lat: P.lat, lon: P.lon + 0.0165 })];
  it('bare steder i sektoren, nærmest først, høyst tre', () => {
    const r = forranSteder(s, P, 0);
    expect(r.foran).toBe(true); expect(r.steder.map(x => x.name)).toEqual(['foran 1 km', 'foran 2 km', 'foran 5 km']);
  });
  it('sektorgrensen er ±60°: 60° er med, 61° er ikke', () => {
    const ved = g => ({ name: 'x', lat: P.lat + Math.cos(g * Math.PI / 180) * 0.01, lon: P.lon + Math.sin(g * Math.PI / 180) * 0.01 / Math.cos(P.lat * Math.PI / 180) });
    expect(forranSteder([ved(59)], P, 0).steder).toHaveLength(1); expect(forranSteder([ved(62)], P, 0).steder).toHaveLength(0);
  });
  it('sektorgrensen er inklusiv: akkurat på grensen er med, hårfint utenfor er ikke', () => {
    const x = { name: 'x', lat: P.lat + 0.01, lon: P.lon + 0.012 }, g = peiling(P, x);
    expect(forranSteder([x], P, 0, { sektor: g }).steder).toHaveLength(1); expect(forranSteder([x], P, 0, { sektor: g - 0.001 }).steder).toHaveLength(0);
  });
  it('et sted du står ved (<30 m) er med uansett retning', () => { expect(forranSteder([sted('her', sør(10))], P, 0).steder).toHaveLength(1); });
  it('uten retning: nærmeste rundt deg, og listen sier at den ikke er «foran»', () => {
    const r = forranSteder(s, P, null); expect(r.foran).toBe(false); expect(r.steder[0].name).toBe('bak 500 m');
  });
  it('tekster: «ca. 4,2 km foran», hundrevis av meter, rundt deg uten «foran», og kartlenke til stedet', () => {
    expect(avstandTekst(4200, true)).toBe('ca. 4,2 km foran'); expect(avstandTekst(480, true)).toBe('ca. 500 m foran'); expect(avstandTekst(12400, false)).toBe('ca. 12 km');
    expect(kartLenke({ lat: 59.9, lon: 10.75 })).toBe('https://www.google.com/maps/dir/?api=1&destination=59.900000,10.750000');
  });
});
describe('chips og resultat', () => {
  it('seks behov i fast rekkefølge; drivstoff og lading har egne kategorier og står IKKE i stedsgruppene', () => {
    expect(BIL_BEHOV.map(b => b.id)).toEqual(['drivstoff', 'lading', 'mat', 'kaffe', 'dagligvare', 'butikker']);
    const alle = STEDSGRUPPER.flatMap(g => g.kat); expect(alle).not.toContain('service.vehicle.fuel'); expect(alle).not.toContain('service.vehicle.charging_station');
    expect(BIL_BEHOV.find(b => b.id === 'mat').kat).toEqual(STEDSGRUPPER.find(g => g.id === 'mat').kat);   // én definisjon
  });
  it('tilstandene sier hva appen vet: leter, feil, tom (med radius), ikke-foran-melding, steder med lenke', () => {
    expect(bilBehovHtml({})).not.toContain('bil-res');
    expect(bilBehovHtml({ valgt: 'lading', res: { status: 'henter' } })).toContain('Leter');
    expect(bilBehovHtml({ valgt: 'lading', res: { status: 'feil' } })).toContain('Kunne ikke hente steder nå');
    expect(bilBehovHtml({ valgt: 'lading', res: { status: 'ok', steder: [], foran: true, radiusM: 25000 } })).toContain('Fant ingen foran deg innen 25 km');
    const h = bilBehovHtml({ valgt: 'drivstoff', res: { status: 'ok', foran: false, radiusM: 3000, steder: [{ name: 'Circle K <1>', lat: 59.9, lon: 10.75, avstM: 1200 }] } });
    expect(h).toContain('retningen din er ikke kjent'); expect(h).toContain('Circle K &lt;1&gt;'); expect(h).toContain('ca. 1,2 km'); expect(h).not.toContain('foran</span>'); expect(h).toContain('google.com/maps/dir');
    expect(h).toContain('aria-pressed="true"');
  });
});
describe('henting: radiusstige og navnløse', () => {
  beforeEach(() => _tømBilCache());
  it('stopper ved første radius med treff; tom på alle gir tom liste med største radius', async () => {
    const kall = []; const hent = async (la, lo, kat, r) => { kall.push(r); return r >= 10000 ? [{ name: 'a', lat: 1, lon: 1 }] : []; };
    const v = await hentBilSteder('drivstoff', P, { hent }); expect(kall).toEqual([3000, 10000]); expect(v.radiusM).toBe(10000); expect(v.steder).toHaveLength(1);
    _tømBilCache(); kall.length = 0;
    const t = await hentBilSteder('lading', P, { hent: async (la, lo, kat, r) => { kall.push(r); return []; } }); expect(kall).toEqual(RADIUS_STIGE_M); expect(t.status).toBe('ok'); expect(t.steder).toEqual([]); expect(t.radiusM).toBe(25000);
  });
  it('drivstoff/lading hentes uten navnekrav, mat med; feil gir status feil; cache gir ett kall per rute', async () => {
    const opts = []; await hentBilSteder('drivstoff', P, { hent: async (la, lo, k, r, o) => { opts.push(o.kunNavngitte); return [{ name: 'x', lat: 1, lon: 1 }]; } });
    await hentBilSteder('mat', P, { hent: async (la, lo, k, r, o) => { opts.push(o.kunNavngitte); return [{ name: 'x', lat: 1, lon: 1 }]; } });
    await hentBilSteder('lading', P, { hent: async (la, lo, k, r, o) => { opts.push(o.kunNavngitte); return [{ name: 'x', lat: 1, lon: 1 }]; } });
    expect(opts).toEqual([false, true, false]);
    _tømBilCache();
    expect((await hentBilSteder('lading', P, { hent: async () => { throw Object.assign(new Error('x'), { status: 500 }); } })).status).toBe('feil');
    let n = 0; const h = async () => { n++; return [{ name: 'y', lat: 1, lon: 1 }]; };
    await hentBilSteder('kaffe', P, { hent: h }); await hentBilSteder('kaffe', { lat: P.lat + 0.001, lon: P.lon }, { hent: h }); expect(n).toBe(1);
    expect(bilNøkkel('kaffe', P)).not.toBe(bilNøkkel('kaffe', nord(10000)));
  });
});
describe('når primærkilden feiler (v1.218.654)', () => {
  beforeEach(() => _tømBilCache());
  const feil = st => async () => { throw Object.assign(new Error('x'), { status: st }); };
  it('reserven brukes når primær feiler, og gir stedene', async () => {
    const v = await hentBilSteder('drivstoff', P, { hent: feil(429), reserve: async () => [{ name: 'Circle K', lat: 1, lon: 1 }] });
    expect(v.status).toBe('ok'); expect(v.steder.map(x => x.name)).toEqual(['Circle K']);
  });
  it('begge feiler: feil med begge årsaker, og feilen caches ikke', async () => {
    let n = 0; const reserve = async () => { n++; throw new TypeError('nett'); };
    const v = await hentBilSteder('drivstoff', P, { hent: feil(429), reserve });
    expect(v.status).toBe('feil'); expect(v.grunn).toBe('for mange forespørsler'); expect(v.grunnReserve).toBe('nettverk');
    await hentBilSteder('drivstoff', P, { hent: feil(429), reserve }); expect(n).toBe(2);   // «Prøv igjen» henter på nytt
    const ok = await hentBilSteder('drivstoff', P, { hent: async () => [{ name: 'a', lat: 1, lon: 1 }], reserve }); expect(ok.status).toBe('ok');
  });
  it('primær ok: reserven røres ikke', async () => {
    let r = 0; await hentBilSteder('mat', P, { hent: async () => [{ name: 'a', lat: 1, lon: 1 }], reserve: async () => { r++; return []; } }); expect(r).toBe(0);
  });
  it('feilteksten sier hvorfor og har «Prøv igjen»; andre tilstander har ikke knappen', () => {
    const h = bilBehovHtml({ valgt: 'drivstoff', res: { status: 'feil', grunn: 'tidsavbrudd' } });
    expect(h).toContain('Kunne ikke hente steder nå (tidsavbrudd).'); expect(h).toContain('data-bil-igjen');
    expect(bilBehovHtml({ valgt: 'drivstoff', res: { status: 'feil' } })).toContain('Kunne ikke hente steder nå.');
    expect(bilBehovHtml({ valgt: 'drivstoff', res: { status: 'henter' } })).not.toContain('data-bil-igjen');
    expect(bilBehovHtml({ valgt: 'drivstoff', res: { status: 'ok', steder: [], foran: true, radiusM: 3000 } })).not.toContain('data-bil-igjen');
  });
  it('auto.js: «Prøv igjen» nullstiller og henter på nytt', () => {
    expect(readFileSync('src/views/auto.js', 'utf8')).toMatch(/\[data-bil-igjen\]'\)\.forEach\(b => b\.addEventListener\('click', \(\) => \{ _bilRå = null;/);
  });
});
describe('Overpass: drivstoff og lading', () => {
  it('QL har amenity=fuel / charging_station; navnløse tas med bare når det bes om; ellers navn fra merke/operatør/type', () => {
    expect(byggOverpassQL(59.9, 10.75, 'service.vehicle.fuel,service.vehicle.charging_station', 3000)).toMatch(/"amenity"="fuel".*"amenity"="charging_station"/);
    const el = [{ type: 'node', id: 1, lat: 59.9, lon: 10.75, tags: { amenity: 'charging_station', operator: 'Mer' } }, { type: 'node', id: 2, lat: 59.9, lon: 10.76, tags: { amenity: 'fuel' } }];
    expect(parseOverpassElements(el, 59.9, 10.75)).toEqual([]);
    const r = parseOverpassElements(el, 59.9, 10.75, { reserveNavn: true }); expect(r.map(x => x.name)).toEqual(['Mer', 'drivstoff']); expect(r[0].amenity).toBe('service.vehicle.charging_station');
  });
});
describe('hentOverpassGruppe med og uten navnekrav', () => {
  const fetchFn = async () => ({ ok: true, json: async () => ({ elements: [{ type: 'node', id: 2, lat: 59.9, lon: 10.76, tags: { amenity: 'fuel' } }] }) });
  it('uten navnekrav gir en navnløs stasjon et reservenavn; med krav (standard) uendret', async () => {
    const a = await hentOverpassGruppe(59.9, 10.75, 'service.vehicle.fuel', 3000, { fetchFn, kunNavngitte: false });
    expect(a.map(x => x.name)).toEqual(['drivstoff']);
    expect(await hentOverpassGruppe(59.9, 10.75, 'service.vehicle.fuel', 3000, { fetchFn })).toEqual([]);
  });
});
describe('koblingen i auto.js', () => {
  const a = readFileSync('src/views/auto.js', 'utf8');
  it('behovene vises bare i bil-modus, henter ikke hvert sekund, og filtrerer på kjøreretning uten ny henting', () => {
    expect(a).toMatch(/_bilT === 'bil' \? bilKortHtml\(\) \+ _bilBehovHtml/);
    expect(a).toMatch(/_avst\(pos, _bilRå\.pos\) > 2000/);
    expect(a).toMatch(/forranSteder\(_bilRå\.steder, pos, kjøreretning\(state\.posTrail\)\)/);
    expect(a).toMatch(/!_bilHenter/);
  });
});

describe('kartet i bil-modus (v1.218.656)', () => {
  const res = { status: 'ok', foran: true, radiusM: 3000, steder: [{ name: 'A', lat: 59.91, lon: 10.76, avstM: 1200 }, { name: 'B', lat: 59.92, lon: 10.77, avstM: 2300 }, { name: 'C', lat: NaN, lon: 10.8, avstM: 3000 }] };
  it('nålene er stedene fra lista (gyldige koordinater), rammen er deg + nålene', () => {
    const k = bilKartFra({ valgt: 'drivstoff', res, pos: P });
    expect(k.emoji).toBe('⛽'); expect(k.nåler.map(n => n.name)).toEqual(['A', 'B']); expect(k.ramme).toHaveLength(3); expect(k.ramme[0]).toEqual([P.lat, P.lon]);
  });
  it('ingen nåler uten treff, uten valgt behov, ved feil/henter eller uten posisjon', () => {
    expect(bilKartFra({ valgt: 'drivstoff', res: { ...res, steder: [] }, pos: P })).toBeNull();
    expect(bilKartFra({ valgt: null, res, pos: P })).toBeNull();
    expect(bilKartFra({ valgt: 'drivstoff', res: { status: 'feil' }, pos: P })).toBeNull();
    expect(bilKartFra({ valgt: 'drivstoff', res, pos: null })).toBeNull();
  });
  it('nøkkelen følger settet og behovet, ikke posisjonen', () => {
    const a = bilKartFra({ valgt: 'mat', res, pos: P }).nøkkel, b = bilKartFra({ valgt: 'mat', res, pos: { lat: P.lat + .01, lon: P.lon } }).nøkkel;
    expect(a).toBe(b); expect(bilKartFra({ valgt: 'kaffe', res, pos: P }).nøkkel).not.toBe(a);
  });
  it('raden for valgt nål utheves, og har indeks', () => {
    const h = bilBehovHtml({ valgt: 'mat', res: { ...res, steder: res.steder.slice(0, 2) }, valgtSted: 1 });
    expect(h).toMatch(/class="bil-sted" data-bil-i="0"/); expect(h).toMatch(/class="bil-sted valgt" data-bil-i="1"/);
  });
  it('auto.js: bil-grenen rammer inn bare ved endret sett, tegner nåler og prikken, og går ut før resten', () => {
    const a = readFileSync('src/views/auto.js', 'utf8'), i = a.indexOf('if (_bilKart) {'), seg = a.slice(i, i + 1600);
    expect(seg).toMatch(/if \(fitStale\) \{ _aFitKey = rKey;/); expect(seg).toContain('userDot(_aLayer, userPos'); expect(seg).toMatch(/return;\n  \}/);
    expect(seg).toMatch(/m\.on\('click', \(\) => \{ _bilValgtSted = n\.i;/);
    expect(a).toContain('if ((_nyKart && _nyKart.nøkkel) !== (_bilKart && _bilKart.nøkkel)) _bilValgtSted = null;');
    expect(a).toContain('} else { _bilKart = null; _bilValgtSted = null; }');
    expect(a).toMatch(/'\|bk' \+ \(_bilKart \?/); expect(a).toMatch(/\(_bilKart \? 'bil:' \+ _bilKart\.nøkkel/);
  });
});
