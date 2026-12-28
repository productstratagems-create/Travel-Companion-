// Reise-visningen end-to-end i jsdom: DISCOVER → SELECTED → APPROACHING via ekte inngang/doBoard (nett og kart er stubbet), gjenoppretting midt i en reise, og ro.
import { describe, it, expect, vi, beforeEach } from 'vitest';
const kall = { show: [] };
vi.mock('../../src/ui/nav.js', () => ({ show: v => { kall.show.push(v); }, oppdaterNav: () => {} }));
vi.mock('../../src/views/track.js', () => ({ buildTrackBar: () => {}, startTracking: () => {}, stopTracking: () => {} }));
vi.mock('../../src/views/board.js', () => ({ startBoard: () => {}, stopBoard: () => {} }));
vi.mock('../../src/views/selected.js', () => ({ renderSelected: () => {}, startSelRefresh: () => {}, stopSelRefresh: () => {} }));
const T0 = Date.parse('2026-12-05T10:00:00Z'), iso = m => new Date(T0 + m * 60000).toISOString();
const stoppC = (navn, id, m, extra = {}) => ({ quay: { stopPlace: { id, name: navn, latitude: 59.9 + m / 1000, longitude: 10.8 } }, aimedDepartureTime: iso(m), expectedDepartureTime: iso(m), aimedArrivalTime: iso(m), expectedArrivalTime: iso(m), ...extra });
const avgang = (m, kode = '300', mot = 'Jernbanetorget') => ({ expectedDepartureTime: iso(m), aimedDepartureTime: iso(m), destinationDisplay: { frontText: mot }, quay: { publicCode: 'B' }, realtime: true, serviceJourney: { id: 'SJ:' + kode + m, line: { publicCode: kode, id: 'RUT:Line:' + kode, transportMode: 'bus', presentation: { colour: 'e60000', textColour: 'ffffff' } }, estimatedCalls: [stoppC('Bogerud', 'NSR:StopPlace:1', m), stoppC('Helsfyr', 'NSR:StopPlace:2', m + 14), stoppC(mot, 'NSR:StopPlace:3', m + 24)] } });
vi.mock('../../src/api/stops.js', async orig => ({ ...(await orig()), fetchStoppLinjer: vi.fn(async () => new Map()), fetchNearbyStops: vi.fn(async () => [{ id: 'NSR:StopPlace:1|bus', name: 'Bogerud', lat: 59.9, lon: 10.8, mode: 'bus', dist: 300 }]) }));
vi.mock('../../src/api/entur.js', async orig => ({ ...(await orig()), hentStoppAvganger: vi.fn(async () => ({ name: 'Bogerud', estimatedCalls: [avgang(8), avgang(15, '300'), avgang(12, '67', 'Ryen')] })) }));
import { monterReise } from '../../src/views/reise/index.js';
import { radLi } from '../../src/views/reise/reiseforlop.js';
import { _nullstillDiscover, _nullstillGang, kartFakta, _discoverTilstand } from '../../src/views/reise/inngang.js';
import { state } from '../../src/state.js';

const vent = async () => { for (let i = 0; i < 4; i++) await new Promise(r => setTimeout(r, 0)); };
let NÅ = T0;
const sett = (o = {}) => { state.homeLL = { lat: 59.9, lon: 10.8 }; state.posAt = NÅ - 2000; state.posAcc = 12; state.posAsked = true; state.gpsError = null; Object.assign(state, o); };
const monter = (o = {}) => { document.body.innerHTML = '<div id="v-reise"></div>'; return monterReise({ nå: () => NÅ, tving: true, lagKart: () => null, ...o }); };
const legsDemo = () => [{ lineCode: '300', lineBg: '#e60000', lineFg: '#fff', mode: 'bus', frontText: 'Jernbanetorget', fromStation: 'Bogerud', toStation: 'Helsfyr', journeyId: 'SJ:1', depTime: { time: iso(6), clk: '10:06' }, arrTime: { time: iso(20), clk: '10:20' }, quay: 'B', gåEtter: 3, blisittende: false, stops: [] }, { lineCode: '5', lineBg: '#ec700c', lineFg: '#fff', mode: 'metro', frontText: 'Vestli', fromStation: 'Helsfyr', toStation: 'Jernbanetorget', journeyId: 'SJ:2', depTime: { time: iso(25), clk: '10:25' }, arrTime: { time: iso(40), clk: '10:40' }, quay: '2', gåEtter: null, blisittende: false, stops: [] }];

beforeEach(() => { kall.show = []; NÅ = T0; state.jny = null; state.sel = null; state.view = 'reise'; state.lockedJourneyMeta = null; _nullstillDiscover(); _nullstillGang(); try { localStorage.clear(); } catch { /* */ } sett(); });

describe('Reise: DISCOVER → SELECTED → APPROACHING', () => {
  it('åpner i DISCOVER med beste avgang du rekker som neste handling; avgangene står som alternativer', async () => {
    const r = monter(); r.start(); await vent(); const t = r.tilstand();
    expect(t.situasjon).toBe('DISCOVER');
    // KOMPAKT (v1.218.472): toppen er bare stopplinja; avgangene er radene under, anbefalt først med ★; ingen hero, ingen «Velg denne»
    expect(document.querySelector('#rs-neste .rs-stopplinje-navn').textContent).toBe('Bogerud'); expect(document.querySelector('#rs-neste .at-hero')).toBeNull(); expect(document.querySelector('#rs-neste .rs-knapp--hoved')).toBeNull();
    expect(document.querySelectorAll('#rs-alt .rs-rad').length).toBe(2);   // groupDirections: én rad pr. linje og retning (300 mot Jernbanetorget har to tider)
    const første = document.querySelector('#rs-alt .rs-rad'); expect(første.classList.contains('rs-rad--anbefalt')).toBe(true); expect(første.querySelector('.rs-anbefalt--stjerne')).toBeTruthy(); expect(første.querySelector('.at-front').textContent).toBe('Jernbanetorget'); expect(første.querySelector('.at-min').textContent).toMatch(/8/); expect(første.querySelector('.lm')).toBeTruthy();
    expect(document.querySelector('#rs-hode .rs-etikett')).toBeNull(); expect(document.querySelector('#rs-hode .rs-brikker').getAttribute('aria-label')).toBe('Finn en reise');   // ingen overskrift: bare en liten brikke over kartet
  });
  it('velger en rad → SELECTED (ikke aktiv: state.jny er null og state.sel urørt); «Start reisen» → APPROACHING via doBoard, og vi blir i Reise', async () => {
    const r = monter(); r.start(); await vent();
    document.querySelector('#rs-alt .rs-rad').click(); await vent(); expect(r.tilstand().situasjon).toBe('SELECTED'); expect(state.jny).toBeNull(); expect(state.sel).toBeNull();
    expect(document.querySelector('#rs-neste').textContent).toMatch(/\d\d:\d\d/); expect([...document.querySelectorAll('#rs-neste .rs-knapp')].map(b => b.dataset.handling)).toEqual(['start', 'avvelg']);
    document.querySelector('[data-handling=start]').click(); await vent();
    expect(state.jny).toBeTruthy(); expect(state.jny.dest).toBe('Jernbanetorget'); expect(kall.show).toEqual(['v-reise']); expect(r.tilstand().situasjon).toBe('APPROACHING'); expect(document.querySelector('#rs-neste .rs-neste-tittel').textContent).toBe('Gå til Bogerud');
  });
  it('«Velg en annen» tar deg tilbake til DISCOVER uten å røre state', async () => {
    const r = monter(); r.start(); await vent(); document.querySelector('#rs-alt .rs-rad').click(); await vent(); document.querySelector('[data-handling=avvelg]').click(); await vent(); expect(r.tilstand().situasjon).toBe('DISCOVER'); expect(state.jny).toBeNull();
  });
  it('«Avbryt reisen» (avslutt) fra APPROACHING gir DISCOVER og fjerner reisen', async () => {
    const r = monter(); r.start(); await vent(); document.querySelector('#rs-alt .rs-rad').click(); await vent(); document.querySelector('[data-handling=start]').click(); await vent(); document.querySelector('[data-handling=avslutt]').click(); await vent();
    expect(state.jny).toBeNull(); expect(r.tilstand().situasjon).toBe('DISCOVER');
  });
  it('søk etter reisemål: bare avganger som går dit; ingen treff sier det (reisesøk med bytte tar over, v1.218.489)', async () => {
    const r = monter(); r.start(); await vent(); const inp = document.getElementById('rs-søk'); inp.value = 'Ryen'; inp.dispatchEvent(new Event('input')); await new Promise(x => setTimeout(x, 300)); await vent();
    expect([...document.querySelectorAll('#rs-alt .rs-rad .at-front')].map(x => x.textContent).filter(t => /Ryen|Jernbane/.test(t))).toEqual(['Ryen']);
    const i2 = document.getElementById('rs-søk'); i2.value = 'Tromsø'; i2.dispatchEvent(new Event('input')); await new Promise(x => setTimeout(x, 300)); await vent(); expect(document.getElementById('rs-alt').textContent).toMatch(/Ingen direkte avgang herfra til «Tromsø»\./);
  });
  it('uten posisjon: ber om posisjon, rekker aldri noe, og viser ingen «Du rekker den»', async () => {
    sett({ homeLL: null, posAt: null, posAsked: false }); const r = monter(); r.start(); await vent(); expect(document.querySelector('#rs-neste .rs-neste-tittel').textContent).toBe('Finn din posisjon'); expect(document.getElementById('v-reise').textContent).not.toMatch(/Du rekker den/);
  });
});

describe('Reise: fakta-rad, hodebrikke og kartet bak «Vis kart»', () => {
  const kartKall = []; const monterMedKart = () => { kartKall.length = 0; document.body.innerHTML = '<div id="v-reise"></div>'; return monterReise({ nå: () => NÅ, tving: true, lagKart: el => { kartKall.push(el); return { oppdater() {}, invalider() {}, sentrer() {} }; } }); };
  it('DISCOVER: den anbefalte raden har SPOR · GÅR · GÅ OM som egne felt, og bare én hodebrikke (stoppet) med god posisjon', async () => {
    const r = monter(); r.start(); await vent(); const hero = document.querySelector('#rs-alt .rs-rad--anbefalt .at-rad'); expect(hero.textContent).toMatch(/\d\d:\d\d/); expect(hero.querySelector('.at-spor').textContent).toBe('plattformB'); expect(hero.querySelector('.at-min').textContent).toMatch(/\d/);
    const brikker = [...document.querySelectorAll('#rs-hode .rs-brikke')].map(x => x.textContent.trim()); expect(brikker.some(x => /^Du er her$/.test(x))).toBe(false); expect(brikker.some(x => /^Du er ved Bogerud/.test(x))).toBe(true);
  });
  it('dårlig posisjon: begge brikkene står', async () => { sett({ posAcc: 180 }); const r = monter(); r.start(); await vent(); const b = [...document.querySelectorAll('#rs-hode .rs-brikke')].map(x => x.textContent.trim()); expect(b.some(x => /Posisjonen er ca\./.test(x))).toBe(true); expect(b.some(x => /^Du er ved/.test(x))).toBe(true); });
  it('kartet er bakgrunnen: alltid synlig og laget ved start, ingen skjul-knapp; bunnflaten ligger over det og ligger i to grupper som Reisekort-komponenten legger i bunnkortet', async () => {
    const r = monterMedKart(); r.start(); await vent(); expect(kartKall).toHaveLength(1); expect(document.getElementById('rs-kartknapp')).toBeNull(); expect(document.getElementById('rs-kart').classList.contains('rs-kart--skjult')).toBe(false);
    expect([...document.querySelectorAll('#v-reise > *')].map(x => x.id)).toEqual(['rs-kart', 'rs-hode', 'rs-valgtsted', 'rs-topp', 'rs-innhold-grp']);   // bunnkortet er Reisekort-komponenten: slått på av nav.show(), ikke bygget her
  });
  it('kartet beholdes (ikke laget på nytt) når situasjonen skifter, og klikk på en markør sendes til onVelg', async () => {
    let opt = null; const r = (document.body.innerHTML = '<div id="v-reise"></div>', monterReise({ nå: () => NÅ, tving: true, lagKart: (el, o) => { opt = o; return { oppdater() {}, invalider() {}, sentrer() {}, eier: () => false }; } })); r.start(); await vent();
    expect(typeof opt.onVelg).toBe('function'); const rader = document.querySelectorAll('#rs-alt .rs-rad'); opt.onVelg(rader[0].dataset.id || 'x'); await vent();   // ukjent id: ingen feil, ingen situasjonsskifte
    expect(r.tilstand().situasjon).toBe('DISCOVER');
  });

});

describe('Reise: gjenoppretting midt i en reise (startet utenfra, f.eks. i Underveis)', () => {
  const med = (m, extra = {}) => { NÅ = T0 + m * 60000; sett({ posAt: NÅ - 2000 }); state.jny = { dest: 'Jernbanetorget', from: 'Bogerud', arrival: { time: iso(40), clk: '10:40' }, legs: legsDemo(), ...extra }; const r = monter(); r.start(); return r; };
  it.each([[0, 'APPROACHING'], [10, 'ONBOARD'], [22, 'TRANSFER'], [38, 'ARRIVING'], [45, 'COMPLETED']])('t+%i min gir %s', async (m, sit) => { const r = med(m); await vent(); expect(r.tilstand().situasjon).toBe(sit); expect(document.querySelector('#rs-neste .rs-neste-tittel').textContent.length).toBeGreaterThan(3); });
  it('COMPLETED: «Start en ny reise» fjerner den ferdige reisen og går til DISCOVER', async () => { const r = med(45); await vent(); document.querySelector('[data-handling=ny]').click(); await vent(); expect(state.jny).toBeNull(); expect(r.tilstand().situasjon).toBe('DISCOVER'); });
  it('Framme: «Finn neste reise», «Eller utforsk videre» med Utflukt og Rute som kaller navTo (og avslutter den ferdige reisen)', async () => {
    const navTo = vi.fn(); NÅ = T0 + 45 * 60000; sett({ posAt: NÅ - 2000 }); state.jny = { dest: 'Jernbanetorget', from: 'Bogerud', arrival: { time: iso(40), clk: '10:40' }, legs: legsDemo() }; const r = monter({ navTo }); r.start(); await vent();
    expect(document.querySelector('#rs-neste .rs-neste-tittel').textContent).toBe('Du er framme!'); expect(document.querySelector('[data-handling=ny]').textContent).toBe('Finn neste reise');
    expect([...document.querySelectorAll('.rs-utforsk-knapp')].map(b => b.dataset.handling)).toEqual(['utforsk-pakker', 'utforsk-rute']);
    document.querySelector('[data-handling=utforsk-pakker]').click(); await vent(); expect(navTo).toHaveBeenCalledWith('v-pakker'); expect(state.jny).toBeNull();
    state.jny = { dest: 'Jernbanetorget', from: 'Bogerud', arrival: { time: iso(40), clk: '10:40' }, legs: legsDemo() }; r.start(); await vent(); document.querySelector('[data-handling=utforsk-rute]').click(); await vent(); expect(navTo).toHaveBeenLastCalledWith('v-board');
  });
  it('På vei: pille «På vei» og «Ankomst ca. 10:40» i hodet', async () => {
    const r = (NÅ = T0, sett(), state.jny = { dest: 'Jernbanetorget', from: 'Bogerud', arrival: { time: iso(40), clk: '10:40' }, legs: legsDemo() }, monter()); r.start(); await vent();
    expect(document.querySelector('#rs-hode .rs-pille').textContent).toBe('På vei'); expect(document.querySelector('#rs-hode .rs-ankomst-brikke').textContent).toBe('Ankomst ca. 10:40');
  });
  it('felles komponenter: avgangsraden ER Auto-tavlas (.at-rad med .at-min, .at-midt, .at-spor); linjemerket er appens .lm', async () => {
    const r = monter(); r.start(); await vent(); const rader = [...document.querySelectorAll('#rs-alt .rs-rad')]; expect(rader.length).toBeGreaterThan(0);
    for (const x of rader) { expect(x.querySelector('.at-rad')).toBeTruthy(); expect(x.querySelector('.at-min')).toBeTruthy(); expect(x.querySelector('.at-midt .line-badge.lm')).toBeTruthy(); }
    const første = rader[0]; expect(første.querySelector('.at-min').textContent).toMatch(/\d/); expect(første.querySelector('.at-spor').textContent).toBe('plattformB');
  });
  it('radLi (= tavleRadHtml): rekker + gå om → stort «gå om N»; «rekker ikke» → dempet + merke; «gå nå»; ukjent: ingen gå-om/ikke-merke; 0 min = «nå»', () => {
    const r = (o) => radLi(document, { id: 'x', linje: { code: '300', bg: '#e60000', fg: '#fff', mode: 'bus' }, mot: 'Jernbanetorget', ms: NÅ + 8 * 60000, nå: NÅ, min: 8, gåOmMin: null, rekker: 'vet-ikke', spor: null, ...o });
    const ok = r({ rekker: 'rekker', gåOmMin: 3 }); expect(ok.querySelector('.at-min-gaa')).toBeNull(); expect(ok.querySelector('.at-margin').textContent).toBe('3 min margin'); expect(ok.querySelector('.at-rekker-ikke')).toBeNull();
    const ikke = r({ rekker: 'rekker-ikke' }); expect(ikke.querySelector('.at-rad').classList.contains('at-rekker-ikke')).toBe(true); expect(ikke.querySelector('.at-merk').textContent).toBe('rekker ikke');
    const nå = r({ rekker: 'rekker', gåOmMin: 0 }); expect(nå.querySelector('.at-margin').textContent).toBe('ingen margin');
    const ukjent = r({}); expect(ukjent.querySelector('.at-margin')).toBeNull(); expect(ukjent.querySelector('.at-rekker-ikke')).toBeNull();
    const nu = r({ ms: NÅ, min: 0 }); expect(nu.querySelector('.at-min').textContent).toBe('nå');
    const ank = r({ til: 'Stortinget', frammeMs: NÅ + 30 * 60000, fra: 'Mortensrud', gangMin: 10 }); expect(ank.querySelector('.at-ank').textContent).toBe('til Stortinget'); expect(ank.querySelector('.at-fra').textContent).toMatch(/fra Mortensrud · 10 min å gå/); expect(ank.querySelector('.at-klokke-ank').textContent).toMatch(/framme/);
  });
  it('kartfakta: stoppene bærer de to første avgangene (linje, minutter, rad-id) i oversiktstemaet — og ingen i andre temaer', async () => {
    const r = monter(); r.start(); await vent();
    const o = kartFakta(NÅ, { kart: { fokus: 'oversikt' } }).stopp[0]; expect(o.avg.length).toBeGreaterThanOrEqual(1); expect(o.avg.map(a => a.min)).toEqual([...o.avg.map(a => a.min)].sort((x, y) => x - y)); expect(o.avg[0]).toMatchObject({ linje: '300', min: 8 });   // tilbud: én brikke pr. modus (fiksturen har bare buss); uten tilbud ville to bussavganger vist expect(o.avg.every(a => typeof a.radId === 'string' && a.radId.length > 0)).toBe(true);
    expect(kartFakta(NÅ, { kart: { fokus: 'gå' } }).stopp[0].avg).toEqual([]);
    const D = _discoverTilstand(); D.stopp[0].rader = [...D.stopp[0].rader, { id: 'x1', linje: { code: '1' }, nesteMs: NÅ + 20 * 60000 }, { id: 'x2', linje: { code: '2' }, nesteMs: NÅ + 21 * 60000 }];
    expect(kartFakta(NÅ, { kart: { fokus: 'oversikt' } }).stopp[0].avg.map(a => a.radId).length).toBeLessThanOrEqual(3);   // høyst tre brikker pr. stopp
  });
  it('kartfakta: anbefalt avgang (fra modellen) markeres på stoppet; hver avgang bærer rekker og gå om', async () => {
    const r = monter(); r.start(); await vent();
    const første = [..._discoverTilstand().stopp[0].rader].sort((x, y) => x.nesteMs - y.nesteMs)[1].id;   // andre avgang på stoppet: ikke symbolets egen, men anbefalt → kommer med likevel
    const f = kartFakta(NÅ, { kart: { fokus: 'oversikt' }, neste: { kandidater: [{ anbefalt: true, knapper: [{ rad: første }] }] } }), s0 = f.stopp[0];
    expect(s0.anbefalt).toBe(true); expect(s0.avg.map(a => a.anbefalt)).toEqual([false, true]); expect(s0.avg.every(a => ['rekker', 'rekker-ikke', 'vet-ikke'].includes(a.rekker) && 'gåOm' in a)).toBe(true);
    expect(kartFakta(NÅ, { kart: { fokus: 'oversikt' } }).stopp[0].anbefalt).toBe(false);
  });
  it('kartfakta: tilbudet rundt deg — ett symbol pr. modus på nærmeste stopp, øvrige stopp foldes til stille prikker (høyst NØYTRALE_MAKS)', async () => {
    const r = monter(); r.start(); await vent();
    const f = kartFakta(NÅ, { kart: { fokus: 'oversikt' } });
    expect(Array.isArray(f.tilbud)).toBe(true); expect(new Set(f.tilbud.map(t => t.modus)).size).toBe(f.tilbud.length);
    for (const t of f.tilbud) expect(f.stopp.some(s => (s.tilbud || []).some(x => x.modus === t.modus))).toBe(true);
    expect(f.stopp.filter(s => s.nøytral).length).toBeLessThanOrEqual(8); expect(f.stopp.every(s => s.tilbud || s.anbefalt || s.nøytral)).toBe(true);
    expect(kartFakta(NÅ, { kart: { fokus: 'gå' } }).tilbud).toBeUndefined();   // bare i oversikten
  });
  it('kartfakta: brikkene følger symbolet — T-banen (anbefalt) tapes ikke mot to tidligere busser på samme stopp (rapportert: 73 og 71 tok plassen til T 3)', async () => {
    const r = monter(); r.start(); await vent();
    const D = _discoverTilstand(), s0 = D.stopp[0];
    s0.gangMin = 2; s0.rader = [{ id: 'bA', linje: { code: '73', modus: 'bus' }, nesteMs: NÅ + 60000 }, { id: 'bB', linje: { code: '71', modus: 'bus' }, nesteMs: NÅ + 120000 }, { id: 'tM', linje: { code: '3', modus: 'metro' }, nesteMs: NÅ + 10 * 60000 }];
    const f = kartFakta(NÅ, { kart: { fokus: 'oversikt' }, neste: { kandidater: [{ anbefalt: true, knapper: [{ rad: 'tM' }] }] } }), st = f.stopp.find(x => x.id === s0.id);
    expect(st.tilbud.map(t => t.modus).sort()).toEqual(['bus', 'metro']); expect(st.avg.map(a => a.radId)).toEqual(['bA', 'tM']);   // nærmeste buss + T-banen; bB (2. buss) er ikke med
    expect(st.avg.find(a => a.radId === 'tM')).toMatchObject({ anbefalt: true, linje: '3' }); expect(st.anbefalt).toBe(true);
  });
  it('«Mot sentrum» uten avganger den veien herfra er deaktivert og sier det; trykk lagrer ingen retning og åpner ikke flaten', async () => {
        const r = monter(); r.start(); await vent(); const mot = document.querySelector('[data-inngang=mot]'), hjem = document.querySelector('[data-inngang=hjem]');
    expect(mot.getAttribute('aria-disabled')).toBe('true'); expect(mot.textContent).toMatch(/ingen avganger herfra/); expect(hjem.getAttribute('aria-disabled')).toBeNull();
    mot.click(); await vent(); expect(localStorage.getItem('t.autoTavleRetning')).toBeNull();
  });
  it('felles knapper: hovedhandlingen er .cta-btn og de øvrige .cta-btn.secondary (ingen egen pillestil)', async () => {
    const r = monter(); r.start(); await vent(); document.querySelector('#rs-alt .rs-rad').click(); await vent();
    const k = [...document.querySelectorAll('#rs-neste .rs-knapp')]; expect(k.length).toBeGreaterThanOrEqual(2); expect(k[0].classList.contains('cta-btn')).toBe(true); expect(k[0].classList.contains('secondary')).toBe(false); expect(k.slice(1).every(x => x.classList.contains('cta-btn') && x.classList.contains('secondary'))).toBe(true);
    const css = require('node:fs').readFileSync('src/style/reise.css', 'utf8'); expect(css).not.toMatch(/#4285f4/); expect(css).toMatch(/var\(--map-you\)/); expect(css).not.toMatch(/\.rs-knapp\{[^}]*border-radius/);
  });
  it('Finn: nøyaktig én rad er merket «Anbefalt» (★), og raden viser reisetid-/direkte-teksten', async () => {
    const r = monter(); r.start(); await vent(); expect(document.querySelectorAll('#rs-alt .rs-rad .rs-anbefalt')).toHaveLength(1); expect(document.querySelector('#rs-alt .rs-rad--anbefalt .at-best')).toBeTruthy();
  });
  it('UNKNOWN: reise uten tider viser «vet ikke», aldri en gjettet fase', async () => { const r = med(10, { legs: [{ ...legsDemo()[0], depTime: null }] }); await vent(); expect(r.tilstand().situasjon).toBe('UNKNOWN'); });
});

describe('Reise: ro (GPS-usikkerhet skaper ikke omberegning eller kartbevegelse)', () => {
  it('60 posisjonsfikser med varierende nøyaktighet bygger ikke DOM på nytt og gir ett kart-tema', async () => {
    NÅ = T0 + 10 * 60000; sett({ posAt: NÅ - 1000 }); state.jny = { dest: 'Jernbanetorget', from: 'Bogerud', arrival: { time: iso(40), clk: '10:40' }, legs: legsDemo() };
    const oppdater = vi.fn(), temaer = new Set(); const r = monter({ lagKart: () => ({ oppdater: (f, k) => { oppdater(); temaer.add(k.tema); }, invalider() {}, sentrer() {} }) }); r.start(); await vent();
    const tittel = document.querySelector('#rs-neste .rs-neste-tittel'), forløp = document.querySelector('#rs-forløp .rs-etapper');
    for (let i = 0; i < 60; i++) { NÅ += 500; sett({ homeLL: { lat: 59.9 + (i % 7) * 0.00004, lon: 10.8 + (i % 5) * 0.00004 }, posAt: NÅ - 300, posAcc: 8 + (i % 9) * 4 }); r.tikk(); }
    expect(document.querySelector('#rs-neste .rs-neste-tittel')).toBe(tittel); expect(document.querySelector('#rs-forløp .rs-etapper')).toBe(forløp); expect(temaer.size).toBe(1); expect(oppdater).toHaveBeenCalled(); expect(r.tilstand().situasjon).toBe('ONBOARD');
  });
  it('avganger hentes ikke per tikk eller per posisjonsfiks: ett kall; nytt først etter oppfriskingsintervallet eller ved flytting over terskelen', async () => {
    const { fetchNearbyStops } = await import('../../src/api/stops.js'); fetchNearbyStops.mockClear();
    const r = monter(); r.start(); await vent(); const n0 = fetchNearbyStops.mock.calls.length; expect(n0).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < 30; i++) { NÅ += 1000; sett({ homeLL: { lat: 59.9 + (i % 5) * 0.00003, lon: 10.8 }, posAt: NÅ - 200 }); r.tikk(); await vent(); }
    expect(fetchNearbyStops.mock.calls.length).toBe(n0);   // 30 s og 30 fikser: ingen nye kall
    NÅ += 61_000; sett({ posAt: NÅ - 200 }); r.tikk(); await vent(); expect(fetchNearbyStops.mock.calls.length).toBe(n0 + 1);   // oppfriskingsintervallet er passert
    sett({ homeLL: { lat: 59.9 + 0.003, lon: 10.8 }, posAt: NÅ - 200 }); r.tikk(); await vent(); expect(fetchNearbyStops.mock.calls.length).toBe(n0 + 2);   // 330 m flytting: nytt kall
  });
  it('en grå (utløpt) posisjon endrer ikke situasjonen og viser ikke «rekker»', async () => {
    const r = monter(); r.start(); await vent(); document.querySelector('#rs-alt .rs-rad').click(); await vent(); sett({ posAt: NÅ - 10 * 60000 }); r.tegn(true); await vent();
    expect(r.tilstand().situasjon).toBe('SELECTED'); expect(document.getElementById('v-reise').textContent).not.toMatch(/Du rekker/); expect(document.querySelector('.rs-pos--grå')).toBeTruthy();
  });
  it('Reise starter ingen GPS-watcher og ingen timer (tikken kommer fra scheduler)', async () => {
    const w = vi.fn(); Object.defineProperty(navigator, 'geolocation', { value: { watchPosition: w, getCurrentPosition: vi.fn(), clearWatch: vi.fn() }, configurable: true }); const si = vi.spyOn(globalThis, 'setInterval');
    const r = monter(); r.start(); await vent(); r.tikk(); expect(w).not.toHaveBeenCalled(); expect(si).not.toHaveBeenCalled(); si.mockRestore();
  });
  it('oppbygning: kart, hodebrikke og bunnflate; neste handling og innganger i flatens topp, forløp og alternativer i innholdet', async () => {
    const r = monter(); r.start(); await vent(); expect([...document.querySelectorAll('#v-reise > *')].map(x => x.id)).toEqual(['rs-kart', 'rs-hode', 'rs-valgtsted', 'rs-topp', 'rs-innhold-grp']);
    expect([...document.querySelectorAll('#rs-topp > *')].map(x => x.id)).toEqual(['rs-hypotese', 'rs-innganger', 'rs-neste']); expect([...document.querySelectorAll('#rs-innhold-grp > *')].map(x => x.id)).toEqual(['rs-sammenlign', 'rs-foran', 'rs-forløp', 'rs-alt']);
  });

  it('TRINN 2: en avgang valgt i Auto/Rute (state.sel) følger med inn i Reise som valgt; «avvelg» står (ett forsøk per tur)', async () => {
    const r = monter(); r.start(); await vent();
    const rad = _discoverTilstand().stopp[0].rader[0]; state.sel = rad.call;   // slik Auto/Rute holder valget
    expect(r.tilstand().valgt).toBeNull();
    r.start(); await vent(); const t = r.tilstand();
    expect(t.situasjon).toBe('SELECTED'); expect(t.valgt && t.valgt.rad.id).toBe(rad.id); expect(state.jny).toBeNull();
    document.querySelector('[data-handling=avvelg]').click(); await vent(); expect(r.tilstand().valgt).toBeNull();
    r.start(); await vent(); expect(r.tilstand().valgt).toBeNull();
  });
});

describe('TRINN 4: «rekker ikke»-folden i DOM', () => {
  it('tegner <details> med antall når noe ikke rekkes; ingen fold uten slike', async () => {
    const r = monter(); r.start(); await vent();
    const f = document.querySelector('#rs-alt #rs-ikke'); const ant = f ? f.querySelectorAll('.rs-rad').length : 0;
    expect(f ? f.querySelector('summary').textContent : '').toBe(ant ? `${ant} ${ant === 1 ? 'avgang' : 'avganger'} du ikke rekker` : '');
  });
});

describe('TRINN 4: valgt avgang på kartet — linja og ÉN lapp ved enden', () => {
  it('SELECTED: formen går fra påstigning til valgt avstigning; mål bærer lapp «linje mot X · framme»; ingen reise startet', async () => {
    const r = monter(); r.start(); await vent();
    document.querySelector('#rs-alt .rs-rad').click(); await vent();
    const v = r.tilstand().valgt; expect(v).toBeTruthy();
    const f = kartFakta(NÅ, r.tilstand().modell, v);
    expect(f.formler).toHaveLength(1); expect(f.formler[0].length).toBeGreaterThanOrEqual(2); expect(f.mål.navn).toBe(v.tilNavn);
    expect(f.mål.lapp).toMatch(/^300 mot Jernbanetorget · framme \d\d:\d\d$/); expect(state.jny).toBeNull();
  });
  it('velger du et annet avstigningsstopp, flytter lappen og linja seg dit', async () => {
    const r = monter(); r.start(); await vent(); document.querySelector('#rs-alt .rs-rad').click(); await vent();
    const v = r.tilstand().valgt, ann = v.stopp.find((s, i) => i > 0 && s.navn !== v.tilNavn);
    const f1 = kartFakta(NÅ, r.tilstand().modell, v), f2 = kartFakta(NÅ, r.tilstand().modell, { ...v, tilNavn: ann.navn, ankomstMs: ann.ms });
    expect(f2.mål.navn).toBe(ann.navn); expect(f2.formler[0].length).toBeLessThan(f1.formler[0].length);
  });
});

describe('valgt-sted-spørsmålet og retningsord i Reise', () => {
  it('Reise har egen plass for «Gå tilbake til posisjonen din?» (delt komponent), skjult når det ikke er noe å spørre om', async () => {
    const r = monter(); r.start(); await vent();
    const e = document.querySelector('#rs-valgtsted'); expect(e).toBeTruthy(); expect(e.hidden).toBe(true); expect(e.textContent).toBe('');
    const kilde = (await import('node:fs')).readFileSync('src/views/reise/index.js', 'utf8'); expect(kilde).toMatch(/visValgtStedSpm\(sek\.valgtSted/);
  });
  it('RETNINGSORD: stopphodet sier «N min å gå · mot <retning>» når stoppet er langt nok unna', async () => {
    const { hvorErDu } = await import('../../src/geo.js'); state.homeLL = null; void hvorErDu().ll;   // ro-punktet (`_roLL`) nullstilles når GPS-en forsvinner; ellers følger det forrige tests posisjon
    sett({ homeLL: { lat: 59.9045, lon: 10.8 } }); const r = monter(); r.start(); await vent();
    const g = document.querySelector('#rs-neste .rs-stopplinje-gang'); expect(g ? g.textContent : '').toMatch(/min å gå · mot (nord|sør|øst|vest)/);
  });
});
