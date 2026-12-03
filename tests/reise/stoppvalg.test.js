// Reise: «beste stopp herfra» med Auto-tavles og Auto-reises logikk (rankStops → fastFørst → pickStop → knutepunkt), og meldingene når utvalget er tomt.
import { describe, it, expect } from 'vitest';
import { velgStopp, stoppListe } from '../../src/views/reise/inngang.js';
import { bygg } from '../../src/views/reise/visningsmodell.js';
import { avgjør } from '../../src/views/reise/situasjon.js';
import { PICK_MARGIN_M } from '../../src/views/auto.js';

const nå = Date.parse('2026-12-04T10:00:00Z');
const st = (id, navn, distM, o = {}) => ({ id: 'NSR:StopPlace:' + id, name: navn, lat: 59.9 + distM / 111000, lon: 10.75, distM, modes: ['bus'], ...o });
const ingenBruk = () => ({ byId: new Map(), byName: new Map() }), bruk = id => ({ byId: new Map([[id, 5]]), byName: new Map() });
const velg = (liste, o = {}) => velgStopp({ liste, uses: ingenBruk(), trail: [], viktigAv: () => undefined, sagt: null, nå, forrige: null, ...o });

describe('velgStopp: Autos rangering, ikke geokoderens rekkefølge', () => {
  it('geokoderens rekkefølge teller ikke: det nærmeste stoppet innen gangavstand vinner, selv om det står sist i lista', () => {
    const r = velg([st(1, 'Langt', 700), st(2, 'Midt', 300), st(3, 'Nær', 90)]); expect(r.valgt.name).toBe('Nær'); expect(r.rangert.map(s => s.name)[0]).toBe('Nær');
  });
  it('et stopp du har brukt (vane) går foran et nærmere du ikke har brukt, utenfor «du står der»-båndet', () => {
    const uses = bruk('NSR:StopPlace:2'); const r = velg([st(1, 'Nærmest', 250), st(2, 'Vanestopp', 330)], { uses }); expect(r.valgt.name).toBe('Vanestopp');
    expect(velg([st(1, 'Nærmest', 250), st(2, 'Vanestopp', 330)]).valgt.name).toBe('Nærmest');   // uten bruk: avstanden avgjør
  });
  it('viktighet avgjør mellom stopp i samme bånd (flere transportmidler/linjer foran færre)', () => {
    const viktig = { 'NSR:StopPlace:2': { moduser: ['metro', 'bus'], linjer: 6, plattformer: 4 } }; const r = velg([st(1, 'Liten', 300), st(2, 'Stor', 340, { modes: ['metro', 'bus'] })], { viktigAv: s => viktig[s.id] }); expect(r.valgt.name).toBe('Stor');
  });
  it('står du ved et stopp (bånd 0) avgjør avstanden alene, uansett viktighet', () => {
    const viktig = { 'NSR:StopPlace:2': { moduser: ['metro', 'bus'], linjer: 9, plattformer: 6 } }; expect(velg([st(1, 'Her', 30), st(2, 'Stor', 90, { modes: ['metro'] })], { viktigAv: s => viktig[s.id] }).valgt.name).toBe('Her');
  });
  it('stabilt valg: en utfordrer innen marginen bytter ikke ut stoppet du har (ingen blafring), men et klart bedre bånd gjør', () => {
    const a = st(1, 'A', 200), b = st(2, 'B', 200 - (PICK_MARGIN_M - 10)), r = velg([b, a], { forrige: a }); expect(r.valgt.name).toBe('A'); expect(r.endret).toBe(false);
    const c = st(3, 'C', 30); const r2 = velg([c, a], { forrige: a }); expect(r2.valgt.name).toBe('C'); expect(r2.endret).toBe(true);   // du står ved C nå: annet bånd
    const d = st(4, 'D', 200 - (PICK_MARGIN_M + 30)); expect(velg([d, a], { forrige: a }).valgt.name).toBe('D');   // klart nærmere (utenfor marginen)
  });
  it('faste stopp (oppgitt av deg) står først på riktig tid når de er innen gangavstand', () => {
    const mandag = Date.parse('2026-12-07T07:30:00'); const sagt = { hjem: { stopId: 'NSR:StopPlace:2', navn: 'Fast' } }; const r = velgStopp({ liste: [st(1, 'Nærmere', 200), st(2, 'Fast', 400)], uses: ingenBruk(), trail: [], viktigAv: () => undefined, sagt, nå: mandag, forrige: null });
    expect(r.valgt.name).toBe('Fast');
  });
  it('knutepunktet: hovedstoppet først, så naboer innen gangavstand med nytt transportmiddel (høyst tre), ikke fjerne stopp', () => {
    const r = velg([st(1, 'Stasjon', 40, { modes: ['rail'] }), st(2, 'Buss ved', 120, { modes: ['bus'] }), st(3, 'Trikk ved', 150, { modes: ['tram'] }), st(4, 'Langt unna', 900, { modes: ['bus'] })]);
    expect(r.hub.map(s => s.name)[0]).toBe('Stasjon'); expect(r.hub.map(s => s.name)).toEqual(expect.arrayContaining(['Buss ved', 'Trikk ved'])); expect(r.hub.map(s => s.name)).not.toContain('Langt unna'); expect(r.hub.length).toBeLessThanOrEqual(4);
  });
  it('tom/ugyldig liste gir ingen stopp (ingen krasj)', () => { for (const l of [[], null, undefined, [{ name: 'uten id' }]]) { const r = velg(l); expect(r.valgt).toBeNull(); expect(r.hub).toEqual([]); } });
});

describe('stoppListe: Autos kilde (state.nearestStations), reserve ellers', () => {
  it('bruker state.nearestStations, ellers state.nearestStation; ingenting gir tom liste', () => {
    expect(stoppListe({ nearestStations: [st(1, 'A', 10), st(2, 'B', 20)], nearestStation: st(9, 'X', 5) }).map(s => s.name)).toEqual(['A', 'B']); expect(stoppListe({ nearestStations: [], nearestStation: st(9, 'X', 5) }).map(s => s.name)).toEqual(['X']); expect(stoppListe({ nearestStations: [], nearestStation: null })).toEqual([]);
  });
});

describe('meldingene når utvalget er tomt', () => {
  const m0 = (d, o = {}) => { const inn = { nå, posisjon: { kind: 'ok', usable: true, grå: false, acc: 10 }, discover: d, ...o }; return bygg(inn, avgjør(null, { nå, valgt: false, aktiv: false }, nå)); };
  const utv = merknad => ({ vis: false, aktiv: 'alle', knapper: [], merknad, hjemMangler: false, sortering: null });
  it('alt skjult av kartets filter: toppkortet sier det (ikke «Ingen avganger like ved») og veileder', () => {
    const m = m0({ status: 'ok', stopp: [], mot: [], hjem: [], rader: [], utvalg: utv('alt herfra er skjult i kartets filter') }); expect(m.neste.tittel).toBe('Alt herfra er skjult i kartets filter'); expect(m.neste.under).toMatch(/Slå på transportmiddel eller linjer/); expect(m.neste.tittel).not.toMatch(/Ingen avganger/);
  });
  it('ingen holdeplass innen rekkevidde skilles fra «holdeplassen har ingen avganger»', () => {
    expect(m0({ status: 'tom', stopp: [], mot: [], hjem: [], rader: [], ingenHoldeplass: true }).neste.tittel).toBe('Ingen holdeplass i nærheten'); expect(m0({ status: 'tom', stopp: [], mot: [], hjem: [] }).neste.tittel).toBe('Ingen avganger like ved');
  });
  it('hodet sier hvilket stopp utvalget bygger på («Du er ved X · ca. N min å gå»), og ingenting uten stopp', () => {
    const rad = { id: 'r', linje: { code: '3' }, mot: 'M', nesteMs: nå + 5 * 60000, flereMs: [] };
    expect(m0({ status: 'ok', stopp: [{ navn: 'Mortensrud', gangMin: 3, rader: [rad] }], mot: [], hjem: [], her: { navn: 'Mortensrud', gangMin: 3 } }).hode.stopp).toBe('Du er ved Mortensrud · ca. 3 min å gå');
    expect(m0({ status: 'ok', stopp: [{ navn: 'Mortensrud', gangMin: 0, rader: [rad] }], mot: [], hjem: [], her: { navn: 'Mortensrud', gangMin: 0 } }).hode.stopp).toBe('Du er ved Mortensrud');
    expect(m0({ status: 'tom', stopp: [], mot: [], hjem: [] }).hode.stopp).toBeNull();
  });
});
