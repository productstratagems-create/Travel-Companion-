// Samme symbol for samme ting i tidslinje, kart og tegnforklaring: betydningen står i formen (glyf + form + ord), ikke bare i farge. ÉN definisjon (symboler.js).
import { describe, it, expect, vi, beforeEach } from 'vitest';
const kall = { markers: [], polylines: [] };
vi.mock('leaflet', () => ({ default: { divIcon: o => o, marker: (ll, o) => ({ addTo: () => { kall.markers.push({ ll, o }); } }), polyline: (pts, st) => ({ addTo: () => { kall.polylines.push({ pts, st }); } }), latLngBounds: pts => ({ pts }) } }));
vi.mock('../src/ui/map.js', () => ({ createMap: () => ({ fitBounds: () => {}, invalidateSize: () => {} }), fitPadding: () => 8 }));
import { SYMBOLER, symbolFor, tidslinjeSymbol } from '../src/views/utflukt/symboler.js';
import { IKONER, ikon } from '../src/views/utflukt/ikoner.js';
import { tegnTurKart } from '../src/views/utflukt/kart.js';
import { ikonNavnFor, byggDetaljer } from '../src/views/utflukt/detaljer.js';

const P = { etapper: [{ type: 'kollektiv', rolle: 'utreise', fra: { navn: 'A', lat: 59.9, lon: 10.7 } }, { type: 'kollektiv', rolle: 'retur', til: { navn: 'A', lat: 59.9, lon: 10.7 } }], opplevelser: [{ navn: 'Fossen', koordinat: { lat: 59.91, lon: 10.71 } }, { navn: 'Toppen', koordinat: { lat: 59.92, lon: 10.72 } }], måltid: { navn: 'Burger King', koordinat: { lat: 59.915, lon: 10.715 } } };
const TUR = { antallOpplevelser: 2, matpauser: 1, tidslinje: [] };
const svg = n => ikon(document, n).innerHTML;
beforeEach(() => { kall.markers = []; kall.polylines = []; });

describe('symboler.js: én definisjon', () => {
  it('hvert symbol har ikon som finnes, et ord og en form; tidslinjetypene og kartnøklene dekkes', () => {
    for (const n of ['opplevelse', 'lunsj', 'start', 'hjem', 'gange', 'transport']) { const s = SYMBOLER[n]; expect(s, n).toBeTruthy(); expect(IKONER[s.ikon], n + ' ikon').toBeTruthy(); expect(s.ord.length).toBeGreaterThan(2); expect(['sirkel', 'rute', 'prikket']).toContain(s.form); }
    expect(SYMBOLER.opplevelse.ikon).toBe('stjerne'); expect(SYMBOLER.lunsj.ikon).toBe('kopp'); expect(SYMBOLER.gange.ikon).toBe('gange'); expect(SYMBOLER.start.ikon).toBe('hus'); expect(SYMBOLER.lunsj.form).toBe('rute'); expect(SYMBOLER.gange.form).toBe('prikket');
  });
  it('ingen to symboler har samme glyf OG form (de kan skilles uten farge), unntatt start/hjem som er samme sted', () => {
    const nøkler = ['opplevelse', 'lunsj', 'gange', 'transport', 'start']; const par = nøkler.map(n => SYMBOLER[n].ikon + '/' + SYMBOLER[n].form); expect(new Set(par).size).toBe(nøkler.length); expect(SYMBOLER.start.ikon).toBe(SYMBOLER.hjem.ikon);
  });
  it('tidslinjens ikon for hver radtype kommer fra samme tabell: ikonNavnFor og tidslinjeSymbol er enige', () => {
    expect(ikonNavnFor({ type: 'opplevelse' })).toBe(SYMBOLER.opplevelse.ikon); expect(ikonNavnFor({ type: 'mat' })).toBe(SYMBOLER.lunsj.ikon); expect(ikonNavnFor({ type: 'gange' })).toBe(SYMBOLER.gange.ikon);
    expect(ikonNavnFor({ type: 'transport', tittel: 'Buss 73' })).toBe('buss'); expect(ikonNavnFor({ type: 'transport', tittel: 'T-bane 2' })).toBe('tog');
    expect(tidslinjeSymbol('mat')).toBe('lunsj'); expect(tidslinjeSymbol('opplevelse')).toBe('opplevelse'); expect(tidslinjeSymbol('gange')).toBe('gange'); expect(tidslinjeSymbol('transport')).toBe('transport'); expect(symbolFor('ukjent')).toBeNull();
  });
});
describe('kartmarkørene bruker samme symbol som tidslinjen', () => {
  const el = { clientHeight: 300, textContent: '' };
  it('hver markør har samme glyf som tidslinjeikonet for samme type, samme form, rekkefølgenummer og et tilgjengelig navn', () => {
    tegnTurKart(el, TUR, P); const m = kall.markers.map(x => x.o), html = x => x.icon.html;
    expect(m).toHaveLength(5);   // start, opplevelse, lunsj, opplevelse, hjem
    const per = nøkkel => m.filter(x => x.icon.className.includes('uf-markør--' + nøkkel));
    for (const [nøkkel, navn] of [['opplevelse', 'stjerne'], ['lunsj', 'kopp'], ['start', 'hus'], ['hjem', 'hus']]) { const x = per(nøkkel); expect(x.length, nøkkel).toBeGreaterThan(0); for (const y of x) expect(html(y), nøkkel).toContain(svg(navn)); }
    expect(per('lunsj')[0].icon.className).toContain('uf-markør--rute'); expect(per('opplevelse')[0].icon.className).toContain('uf-markør--sirkel');   // lunsj er firkant (som tidslinjen), opplevelse er rund
    expect(m.map(x => /<b class="uf-markør-nr">(\d)<\/b>/.exec(x.icon.html)[1])).toEqual(['1', '2', '3', '4', '5']);   // rekkefølgen står som tall
    expect(m.map(x => x.title)).toEqual(['Start: A', 'Opplevelse: Fossen', 'Lunsj: Burger King', 'Opplevelse: Toppen', 'Hjem: A']);
  });
  it('tidslinjeikon og kartmarkør har samme glyf, i faktisk DOM: ikonene i en tegnet tidslinje er identiske med markørene', () => {
    const rot = document.createElement('div'); document.body.append(rot); const tur = { navn: 'T', beskrivelse: 'b', status: 'gjennomførbar', transport: 'Buss', varighetTekst: '1 t', antallOpplevelser: 2, matpauser: 1,
      tidslinje: [{ type: 'transport', tittel: 'Buss 73', klokke: '10:00', tekst: 'x', bekreftet: true, varighetMin: 10 }, { type: 'gange', tittel: 'Gange', klokke: '10:10', tekst: 'x', bekreftet: true, varighetMin: 5 }, { type: 'opplevelse', tittel: 'Fossen', klokke: '10:15', tekst: 'x', bekreftet: true, varighetMin: 60 }, { type: 'mat', tittel: 'Burger King', klokke: '11:15', tekst: 'x', bekreftet: true, varighetMin: 60 }] };
    byggDetaljer(document, rot, tur, {}, { onTilbake() {}, onLagre() {}, onSjekk() {}, onFane() {} });
    const ikonHtml = type => rot.querySelector(`.uf-tid-rad--${type} .uf-tid-ikon`).innerHTML;
    expect(ikonHtml('opplevelse')).toContain(svg('stjerne')); expect(ikonHtml('mat')).toContain(svg('kopp')); expect(ikonHtml('gange')).toContain(svg('gange')); expect(ikonHtml('transport')).toContain(svg('buss'));
    tegnTurKart({ clientHeight: 300, textContent: '' }, TUR, P); expect(kall.markers.find(x => x.o.icon.className.includes('--opplevelse')).o.icon.html).toContain(ikonHtml('opplevelse').match(/<path[^>]*>|<polygon[^>]*>/)[0]);
  });
  it('en tur med bare det som finnes: ingen lunsjmarkør uten lunsj, og opplevelser 1–3 får hver sin stjerne', () => {
    tegnTurKart(el, { antallOpplevelser: 3, matpauser: 0 }, { ...P, måltid: null, opplevelser: [1, 2, 3].map(n => ({ navn: 'O' + n, koordinat: { lat: 59.9 + n / 100, lon: 10.7 } })) }); const m = kall.markers.map(x => x.o.icon.className);
    expect(m.filter(c => c.includes('--opplevelse'))).toHaveLength(3); expect(m.some(c => c.includes('--lunsj'))).toBe(false);
  });
});
describe('tegnforklaring under kartet', () => {
  const rot = tur => { const r = document.createElement('div'); document.body.append(r); byggDetaljer(document, r, { navn: 'T', beskrivelse: 'b', status: 'gjennomførbar', transport: 'Buss', varighetTekst: '1 t', tidslinje: [], antallOpplevelser: 2, matpauser: 1, ...tur }, { fane: 'kart' }, { onTilbake() {}, onLagre() {}, onSjekk() {}, onFane() {} }); return r; };
  it('viser hvert symbol med samme glyf og form som kartet og tidslinjen, og med ord (aldri bare farge); gange som prikket linje', () => {
    const r = rot({}), f = r.querySelector('ul.uf-forklaring'); expect(f).toBeTruthy(); expect(f.getAttribute('aria-label')).toBe('Tegnforklaring');
    const rad = nøkkel => f.querySelector(`[data-symbol="${nøkkel}"]`); for (const [n, ord] of [['opplevelse', 'Opplevelse'], ['lunsj', 'Lunsj'], ['start', 'Start og hjem'], ['gange', 'Gange']]) { expect(rad(n), n).toBeTruthy(); expect(rad(n).textContent).toContain(ord); }
    expect(rad('opplevelse').innerHTML).toContain(svg('stjerne')); expect(rad('lunsj').innerHTML).toContain(svg('kopp')); expect(rad('start').innerHTML).toContain(svg('hus')); expect(rad('gange').innerHTML).toContain(svg('gange'));
    expect(rad('lunsj').querySelector('.uf-symbol').className).toContain('uf-symbol--rute'); expect(rad('opplevelse').querySelector('.uf-symbol').className).toContain('uf-symbol--sirkel');
  });
  it('bare symboler som finnes på turen: uten lunsj ingen lunsjrad; uten gangrute ingen gangrad er ikke nødvendig (gange er alltid med)', () => {
    const r = rot({ matpauser: 0 }); expect(r.querySelector('[data-symbol="lunsj"]')).toBeNull(); expect(r.querySelector('[data-symbol="opplevelse"]')).toBeTruthy();
    const r2 = rot({ antallOpplevelser: 0 }); expect(r2.querySelector('[data-symbol="opplevelse"]')).toBeNull();
  });
});
