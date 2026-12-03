// Reise steg 1 i DOM: retningsknapper (delt valg), sortering, kartfilter-merknad, «dit du pleier nå» og rader med spor/gå-om/framme, mot en visning montert som i appen (nett stubbet).
import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('../../src/ui/nav.js', () => ({ show: () => {}, oppdaterNav: () => {} }));
vi.mock('../../src/views/track.js', () => ({ buildTrackBar: () => {}, startTracking: () => {}, stopTracking: () => {} }));
vi.mock('../../src/views/board.js', () => ({ startBoard: () => {}, stopBoard: () => {} }));
vi.mock('../../src/views/selected.js', () => ({ renderSelected: () => {}, startSelRefresh: () => {}, stopSelRefresh: () => {} }));
const T0 = Date.now(), MIN = 60000, iso = m => new Date(T0 + m * MIN).toISOString();
const sp = (navn, id, lat, lon, m) => ({ quay: { stopPlace: { id, name: navn, latitude: lat, longitude: lon } }, aimedDepartureTime: iso(m), expectedDepartureTime: iso(m), aimedArrivalTime: iso(m), expectedArrivalTime: iso(m) });
const MOT = [['Ryen', 'NSR:StopPlace:R', 59.8991, 10.8001], ['Helsfyr', 'NSR:StopPlace:H', 59.9114, 10.7987], ['Majorstuen', 'NSR:StopPlace:M', 59.9298, 10.7137]], BORT = [['Skullerud', 'NSR:StopPlace:S', 59.8363, 10.8399], ['Bogerud', 'NSR:StopPlace:B', 59.82, 10.85]];
const avg = (m, kode, mode, mot, via, farge = 'ec700c') => ({ expectedDepartureTime: iso(m), aimedDepartureTime: iso(m), destinationDisplay: { frontText: mot }, quay: { publicCode: '1' }, realtime: true, serviceJourney: { id: 'SJ:' + kode + m, line: { publicCode: kode, id: 'RUT:Line:' + kode, transportMode: mode, presentation: { colour: farge, textColour: 'ffffff' } }, estimatedCalls: [sp('Mortensrud', 'NSR:StopPlace:MO', 59.8493, 10.8297, m), ...via.map(([n, i, la, lo], k) => sp(n, i, la, lo, m + 4 * (k + 1)))] } });
vi.mock('../../src/api/stops.js', async orig => ({ ...(await orig()), fetchStoppLinjer: vi.fn(async () => new Map()), fetchNearbyStops: vi.fn(async () => [{ id: 'NSR:StopPlace:MO|metro', name: 'Mortensrud', lat: 59.8493, lon: 10.8297, mode: 'metro', dist: 200 }]) }));
vi.mock('../../src/api/entur.js', async orig => ({ ...(await orig()), hentStoppAvganger: vi.fn(async id => ({ name: ({ 'NSR:StopPlace:B2': 'Annet stopp', 'NSR:StopPlace:NABO': 'Mortensrud bussterminal', 'NSR:StopPlace:FAR': 'Langt unna' })[id] || 'Mortensrud', estimatedCalls: [avg(9, '3', 'metro', 'Majorstuen', MOT), avg(19, '3', 'metro', 'Majorstuen', MOT), avg(12, '77', 'bus', 'Skullerud', BORT, 'e60000')] })) }));
import { monterReise } from '../../src/views/reise/index.js';
import { _nullstillDiscover, _nullstillGang } from '../../src/views/reise/inngang.js';
import { fetchNearbyStops, fetchStoppLinjer } from '../../src/api/stops.js';
import { hentStoppAvganger } from '../../src/api/entur.js';
import { state } from '../../src/state.js';
import { storage } from '../../src/storage.js';

const vent = async () => { for (let i = 0; i < 4; i++) await new Promise(r => setTimeout(r, 0)); };
const sett = (o = {}) => { state.homeLL = { lat: 59.8493, lon: 10.8297 }; state.posAt = Date.now() - 2000; state.posAcc = 12; state.posAsked = true; state.gpsError = null; Object.assign(state, o); };
const monter = () => { document.body.innerHTML = '<div id="v-reise"></div>'; return monterReise({ nå: () => Date.now(), tving: true, lagKart: () => null }); };
const koder = () => [...document.querySelectorAll('#rs-alt .rs-rader .rs-linje')].map(x => x.textContent);
beforeEach(() => { state.nearestStations = []; state.nearestStation = null; fetchNearbyStops.mockClear(); fetchStoppLinjer.mockClear(); hentStoppAvganger.mockClear(); state.jny = null; state.sel = null; state.view = 'reise'; _nullstillDiscover(); _nullstillGang(); for (const k of ['t.autoTavleRetning', 't.autoSort', 't.autoKartSkjult', 't.autoKartSkjulteLinjer', 't.freqArr', 't.smartHist', 't.hjemoverStopp']) storage.remove(k); sett(); });
const åpne = async () => { const r = monter(); r.start(); await vent(); return r; };

describe('retningsknapper i DISCOVER', () => {
  it('står med linjene bak (mot sentrum: 3, andre: 77), «alle» er valgt; radene har spor og framme', async () => {
    await åpne(); const k = [...document.querySelectorAll('#rs-alt .rs-chip')]; expect(k.map(x => x.dataset.retning)).toEqual(['alle', 'mot', 'hjem', 'andre']); expect(k.find(x => x.dataset.retning === 'mot').textContent).toMatch(/mot sentrum\s+3/); expect(k.find(x => x.dataset.retning === 'andre').textContent).toMatch(/andre retninger\s+77/);
    expect(k.filter(x => x.getAttribute('aria-pressed') === 'true').map(x => x.dataset.retning)).toEqual(['alle']); expect(document.querySelector('#rs-alt .rs-rad-spor').textContent).toBe('spor1'); expect(document.querySelector('#rs-alt .rs-rad-under').textContent).not.toMatch(/spor/);   // ENDRET MED VILJE: sporet er et eget, tydelig merke ved tiden
  });
  it('trykk lagrer valget i Auto-tavlas nøkkel og filtrerer lista; «alle» tilbake', async () => {
    await åpne(); document.querySelector('[data-retning=mot]').click(); await vent(); expect(storage.get('t.autoTavleRetning')).toBe('mot'); expect(koder()).toEqual(['3']); expect(document.querySelector('[data-retning=mot]').getAttribute('aria-pressed')).toBe('true');
    document.querySelector('[data-retning=andre]').click(); await vent(); expect(koder()).toEqual(['77']); expect(storage.get('t.autoTavleRetning')).toBe('andre'); document.querySelector('[data-retning=alle]').click(); await vent(); expect(storage.get('t.autoTavleRetning')).toBe('alle'); expect(koder().sort()).toEqual(['3', '77']);
  });
  it('et lagret valg fra Auto-tavle følger med inn i Reise (delt), men lesing skriver ingenting', async () => {
    storage.set('t.autoTavleRetning', 'andre'); const set = vi.spyOn(storage, 'set'); await åpne(); expect(koder()).toEqual(['77']); expect(set.mock.calls.filter(c => c[0] === 't.autoTavleRetning')).toEqual([]); set.mockRestore();
  });
  it('«hjemover» uten hjemover-stopp lagres ikke (som i Tavla) og forklarer i stedet for å vise en tom liste', async () => {
    await åpne(); document.querySelector('[data-retning=hjem]').click(); await vent(); const lagret = storage.get('t.autoTavleRetning'); expect(lagret === 'hjem').toBe(false); expect(document.getElementById('rs-alt').textContent).toMatch(/Legg til hjemover-stopp i Innstillinger/);
    document.querySelector('[data-retning=mot]').click(); await vent(); expect(document.getElementById('rs-alt').textContent).not.toMatch(/Legg til hjemover-stopp/); expect(storage.get('t.autoTavleRetning')).toBe('mot');
  });
});

describe('sortering og kartfilter', () => {
  it('«T-bane først ⇅» snur gruppene og lagres i Autos nøkkel', async () => {
    await åpne(); const knapp = document.getElementById('rs-sorter'); expect(knapp.textContent).toMatch(/^T-bane først ⇅$/); const først = koder()[0]; expect(først).toBe('3'); knapp.click(); await vent(); expect(storage.get('t.autoSort')).toBe('type-desc'); expect(koder()[0]).toBe('77');
  });
  it('kartets filter skjuler bussen og sier det; alt skjult sier det også', async () => {
    storage.set('t.autoKartSkjult', JSON.stringify(['bus'])); await åpne(); expect(koder()).toEqual(['3']); expect(document.getElementById('rs-merknad').textContent).toBe('skjult i kartets filter: Buss');
    storage.set('t.autoKartSkjult', JSON.stringify(['bus', 'metro'])); const r = monter(); r.start(); await vent(); expect(document.getElementById('rs-merknad').textContent).toBe('alt herfra er skjult i kartets filter');
  });
});

describe('«dit du pleier nå»', () => {
  const vane = n => storage.set('t.freqArr', JSON.stringify([{ name: 'Helsfyr', stopId: 'NSR:StopPlace:H', count: n, lastUsed: Date.now(), lat: 59.9114, lon: 10.7987 }]));
  it('uten vaner: ingen kortseksjon og overskriften er «Reisealternativer»', async () => { await åpne(); expect(document.querySelector('.rs-pleier')).toBeNull(); expect(document.querySelector('#rs-alt .rs-h3').textContent).toBe('Reisealternativer'); });
  it('med vane: kort med mål, framme, grunn, linje, spor og gå-om; overskriften blir «Andre reisealternativer»; trykk velger avgangen', async () => {
    vane(3); const r = await åpne(); const kort = document.querySelector('.rs-kort-knapp'); expect(kort).toBeTruthy(); expect(kort.textContent).toMatch(/Helsfyr/); expect(kort.textContent).toMatch(/framme \d\d:\d\d/); expect(kort.textContent).toMatch(/ofte valgt herfra|valgt før|pleier/); expect(kort.textContent).toMatch(/mot Majorstuen · spor 1/);
    expect(document.querySelector('.rs-pleier .rs-h3').textContent).toMatch(/Dit du pleier nå|Steder du har valgt før/); expect([...document.querySelectorAll('#rs-alt > .rs-h3')].map(x => x.textContent)).toContain('Andre reisealternativer');
    kort.click(); await vent(); expect(r.tilstand().situasjon).toBe('SELECTED'); expect(state.jny).toBeNull();
  });
  it('gå-om vises bare med god posisjon; grå posisjon gir ingen «gå nå» på kort eller rader', async () => {
    vane(3); await åpne(); expect(document.getElementById('rs-alt').textContent).toMatch(/gå (nå|om \d+ min|\d\d:\d\d)/);
    document.body.innerHTML = ''; _nullstillDiscover(); sett({ posAt: Date.now() - 10 * 60000 }); const r = monter(); r.start(); await vent(); expect(document.getElementById('rs-alt').textContent).not.toMatch(/gå nå|gå om/);
  });
});

describe('ro: utvalget bygges ikke på nytt av posisjonsfikser', () => {
  it('60 fikser: samme knapperad og samme kort', async () => {
    storage.set('t.freqArr', JSON.stringify([{ name: 'Helsfyr', stopId: 'NSR:StopPlace:H', count: 3, lastUsed: Date.now() }])); const r = await åpne(); const chips = document.querySelector('.rs-chips'), kort = document.querySelector('.rs-kort');
    for (let i = 0; i < 60; i++) { sett({ homeLL: { lat: 59.8493 + (i % 7) * 0.00003, lon: 10.8297 + (i % 5) * 0.00003 }, posAt: Date.now() - 200, posAcc: 8 + (i % 9) * 4 }); r.tikk(); }
    expect(document.querySelector('.rs-chips')).toBe(chips); expect(document.querySelector('.rs-kort')).toBe(kort);
  });
});

describe('beste stopp herfra: samme kilde og rangering som Auto', () => {
  const mo = (o = {}) => ({ id: 'NSR:StopPlace:MO', name: 'Mortensrud', lat: 59.8493, lon: 10.8297, distM: 60, modes: ['metro', 'bus'], ...o }), langt = () => ({ id: 'NSR:StopPlace:FAR', name: 'Langt unna', lat: 59.86, lon: 10.84, distM: 700, modes: ['bus'] });
  it('bruker geo.js sin liste (state.nearestStations), ikke geokoder-kallet; det nærmeste stoppet er utgangspunktet selv om det står sist, og hodet sier det', async () => {
    state.nearestStations = [langt(), mo()]; await åpne(); expect(fetchNearbyStops).not.toHaveBeenCalled(); expect(hentStoppAvganger.mock.calls[0][0]).toBe('NSR:StopPlace:MO');
    expect([...document.querySelectorAll('#rs-hode .rs-brikke')].map(x => x.textContent.trim())).toContain('Du er ved Mortensrud'); expect(hentStoppAvganger.mock.calls.map(c => c[0])).not.toContain('NSR:StopPlace:FAR');   // for langt unna til å være knutepunkt
    expect(fetchStoppLinjer).toHaveBeenCalledTimes(1); expect(fetchStoppLinjer.mock.calls[0][0]).toEqual(expect.arrayContaining(['NSR:StopPlace:MO', 'NSR:StopPlace:FAR']));   // viktighet for de nærmeste stoppene hentes (som Auto), ett kall
  });
  it('reserve: uten stopp fra geo.js brukes geokoderen (som før)', async () => { await åpne(); expect(fetchNearbyStops).toHaveBeenCalled(); expect(document.querySelector('#rs-neste .rs-neste-tittel').textContent).toMatch(/Buss|T-bane/); });
  it('knutepunktet: nabostopp innen gangavstand med annet transportmiddel hentes sammen med hovedstoppet', async () => {
    state.nearestStations = [mo({ modes: ['metro'] }), { id: 'NSR:StopPlace:NABO', name: 'Mortensrud bussterminal', lat: 59.8495, lon: 10.8299, distM: 90, modes: ['bus'] }]; await åpne(); expect(hentStoppAvganger.mock.calls.map(c => c[0]).sort()).toEqual(['NSR:StopPlace:MO', 'NSR:StopPlace:NABO']);
  });
  it('stoppet blafrer ikke av GPS-støy: 60 fikser mellom to nesten like stopp bytter ikke «Du er ved …»', async () => {
    const a = mo({ distM: 200 }), b = { id: 'NSR:StopPlace:B2', name: 'Annet stopp', lat: 59.8494, lon: 10.8298, distM: 210, modes: ['metro', 'bus'] }; state.nearestStations = [a, b]; const r = await åpne(); const tekst = () => document.querySelector('#rs-hode .rs-stopp').textContent, første = tekst();
    for (let i = 0; i < 60; i++) { state.nearestStations = i % 2 ? [{ ...b, distM: 195 }, { ...a, distM: 205 }] : [{ ...a, distM: 198 }, { ...b, distM: 202 }]; r.start(); await vent(); expect(tekst()).toBe(første); }
  });
  it('kartets filter skjuler alt: toppkortet sier det i stedet for «Ingen avganger like ved»', async () => {
    storage.set('t.autoKartSkjult', JSON.stringify(['bus', 'metro'])); await åpne(); expect(document.querySelector('#rs-neste .rs-neste-tittel').textContent).toBe('Alt herfra er skjult i kartets filter'); expect(document.getElementById('rs-merknad').textContent).toBe('alt herfra er skjult i kartets filter');
  });
  it('ingen holdeplass i nærheten (geokoder og geo.js tomme): egen melding', async () => {
    fetchNearbyStops.mockResolvedValueOnce([]); await åpne(); expect(document.querySelector('#rs-neste .rs-neste-tittel').textContent).toBe('Ingen holdeplass i nærheten');
  });
});

describe('karusell i toppkortet', () => {
  const slides = () => [...document.querySelectorAll('.rs-karusell-spor > .rs-neste')], teller = () => document.querySelector('.rs-karusell-teller').textContent;
  const pil = d => document.querySelector(d > 0 ? '.rs-pil--neste' : '.rs-pil--forrige');
  it('beste avgang først og de neste du rekker som egne kort, med ARIA, teller og piler (forrige deaktivert på første)', async () => {
    await åpne(); const k = document.querySelector('.rs-karusell'); expect(k.getAttribute('role')).toBe('group'); expect(k.getAttribute('aria-roledescription')).toBe('karusell'); expect(k.getAttribute('aria-label')).toBe('Avganger du rekker');
    expect(slides()).toHaveLength(2); expect(slides()[0].querySelector('.rs-neste-tittel').textContent).toMatch(/T-bane 3 mot Majorstuen/); expect(slides()[1].querySelector('.rs-neste-tittel').textContent).toMatch(/Buss 77 mot Skullerud/);
    expect(slides()[0].getAttribute('aria-label')).toBe('1 av 2'); expect(teller()).toBe('1 av 2'); expect(pil(-1).disabled).toBe(true); expect(pil(1).disabled).toBe(false); expect(pil(1).getAttribute('aria-label')).toBe('Neste avgang'); expect(slides()[1].querySelector('.rs-faktum--spor dd').textContent).toBe('1');
  });
  it('pil og tastatur flytter ett kort; teller, piler og prikker følger; «Velg denne» gjelder kortet du ser', async () => {
    const r = await åpne(); pil(1).click(); expect(teller()).toBe('2 av 2'); expect(pil(1).disabled).toBe(true); expect(pil(-1).disabled).toBe(false); expect(document.querySelectorAll('.rs-prikk-liten--på')).toHaveLength(1);
    slides()[1].querySelector('[data-handling=velg]').click(); await vent(); expect(r.tilstand().situasjon).toBe('SELECTED'); expect(r.tilstand().valgt.rad.linje.code).toBe('77');
  });
  it('tastaturpiler på sporet; endene stopper', async () => {
    await åpne(); const spor = document.querySelector('.rs-karusell-spor'), tast = key => spor.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); tast('ArrowRight'); expect(teller()).toBe('2 av 2'); tast('ArrowRight'); expect(teller()).toBe('2 av 2'); tast('ArrowLeft'); expect(teller()).toBe('1 av 2'); tast('ArrowLeft'); expect(teller()).toBe('1 av 2');
  });
  it('sveip (scroll) oppdaterer teller uten å bygge lista under på nytt', async () => {
    await åpne(); const spor = document.querySelector('.rs-karusell-spor'), liste = document.querySelector('#rs-alt .rs-rader'); Object.defineProperty(spor, 'clientWidth', { value: 300, configurable: true }); spor.scrollLeft = 300; spor.dispatchEvent(new Event('scroll')); await new Promise(x => setTimeout(x, 120));
    expect(teller()).toBe('2 av 2'); expect(document.querySelector('#rs-alt .rs-rader')).toBe(liste);
  });
  it('valgt kort står fast når kortene bygges på nytt (nytt minutt/oppfriskning), og husket valg forsvinner når karusellen forsvinner', async () => {
    const r = await åpne(); pil(1).click(); r.tegn(true); expect(teller()).toBe('2 av 2'); expect(document.querySelectorAll('.rs-karusell-spor > .rs-neste')).toHaveLength(2);
    storage.set('t.autoKartSkjult', JSON.stringify(['bus'])); r.tegn(true); expect(document.querySelector('.rs-karusell')).toBeNull();   // bare ett kort igjen: ingen karusell
    storage.remove('t.autoKartSkjult'); r.tegn(true); expect(teller()).toBe('1 av 2');   // karusellen kom tilbake: starter på kort 1, ikke på et glemt valg
  });
  it('60 posisjonsfikser bygger ikke karusellen på nytt', async () => {
    const r = await åpne(); const spor = document.querySelector('.rs-karusell-spor'); for (let i = 0; i < 60; i++) { sett({ homeLL: { lat: 59.8493 + (i % 7) * 0.00003, lon: 10.8297 }, posAt: Date.now() - 200, posAcc: 8 + (i % 9) * 4 }); r.tikk(); }
    expect(document.querySelector('.rs-karusell-spor')).toBe(spor);
  });
  it('uten god posisjon vises ingen «gå om»/«rekker» på kortene (de tidligste avgangene)', async () => {
    sett({ posAt: Date.now() - 10 * 60000 }); const r = monter(); r.start(); await vent(); for (const s of slides()) { expect(s.textContent).not.toMatch(/Du rekker/); expect(s.querySelector('.rs-faktum--gå')).toBeNull(); }
  });
});
