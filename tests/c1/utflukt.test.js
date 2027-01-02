/**
 * Utflukt U1: Oppdag → Turdetaljer → Gjennomførbarhet (src/views/pakker.js + utflukt/*) mot FAKTISKE søkPakker-hendelser (deterministiske kilder, ingen nett).
 * Skrevet for den nye flyten; erstatter testene for den gamle resultatlisten (omfang, kategorier og avbryt er flyttet, ikke fjernet).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { storage } from '../../src/storage.js';
import { lagPakkeSkjerm } from '../../src/views/pakker.js';
import { oppdaterOppdag, byggOppdag, UF } from '../../src/views/utflukt/oppdag.js';
import { forklaringsbokser } from '../../src/views/pakkerDom.js';
import { byggKort as protoKort } from '../../prototype/pakker/dom.js';
import { turFra, STATUS } from '../../src/pakker/turmodell.js';
import { visSøk, visPakke } from '../../src/pakker/visningsmodell.js';
import { scenario, START, kafé } from '../pakker/hjelp.js';
import { kilderMed, lagScenarier } from './scenarier.js';

const UBEGR = { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9 };
const stopp = (n, m0 = 3000) => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: m0 + 500 * i }));
const SC = { utvalg: { ...UBEGR, samtidighet: 1, målGjennomførbarePerRetning: 100, maksParPerRetning: 6 } };
const RÅ = /UFULLSTENDIG|UTTØMT|GRENSE_|BUDSJETT_|SØK_PÅGÅR|KILDE_FEILET|MÅL_NÅDD|[A-ZÆØÅ]{3,}_[A-ZÆØÅ_]{2,}|\bnull\b|undefined|NaN|\[object|%|prosent/;
let rot, minne;
const $ = id => document.getElementById(id);
beforeEach(() => { document.body.innerHTML = '<div id="rot"></div>'; rot = $('rot'); minne = []; });
const NÅ = () => Date.parse('2026-12-01T10:00:00Z');
const skjerm = (o = {}) => lagPakkeSkjerm(document, rot, { hentStart: () => ({ navn: 'Teststopp', lat: START.lat, lon: START.lon }), lagKilder: () => kilderMed(stopp(4)), nå: NÅ, scenarioVerdier: SC, lagring: { les: () => minne, skriv: l => { minne = l; } }, ...o });
const kilderUsikre = () => kilderMed(stopp(3), { stederVed: { A: [kafé('Ukjent', START, { rawHours: null })], P1: [], P2: [] } });

describe('Oppdag', () => {
  it('søket starter ikke av seg selv; tittel, undertittel, startsted, dato- og tidsvalg og «Finn dagsturer» finnes', () => {
    skjerm(); expect($('uf-tittel').textContent).toBe('Utflukt'); expect(rot.textContent).toContain(UF.under); expect($('uf-fra').textContent).toBe('Fra Teststopp'); expect($('uf-start').textContent).toBe(UF.start); expect($('uf-start').disabled).toBe(false);
    expect($('uf-dato').type).toBe('date');   // hvilken som helst dato (ikke lenger åtte faste valg) expect($('uf-tid').options.length).toBeGreaterThan(3); expect($('uf-statuslinje').hidden).toBe(true); expect(rot.querySelectorAll('.uf-kort').length).toBe(0);
  });
  it('uten kjent startpunkt: sier det, og Start er deaktivert (ingen gjetting)', () => { skjerm({ hentStart: () => null }); expect($('uf-fra').textContent).toBe(UF.ingenStart); expect($('uf-start').disabled).toBe(true); });
  it('etter HVER hendelse: kicker = visSøk-status, teller bare mens søket går (faktiske tall), aldri prosent/spinner; ferdig: «Søk på nytt» og ingen «ennå»', async () => {
    const sp = []; const s = skjerm({ etterSteg: ({ visning }) => sp.push({ v: visning, kicker: $('uf-kicker').textContent, teller: $('uf-teller').textContent, skjult: $('uf-teller').getAttribute('aria-hidden'), knapp: $('uf-start').textContent, tekst: rot.textContent }) }); await s.start();
    expect(sp.length).toBeGreaterThan(2);
    for (const x of sp) { expect(x.kicker).toBe(x.v.tilstand.status); expect(x.tekst).not.toMatch(RÅ); expect(x.skjult).toBe('true'); expect(rot.querySelector('progress, [role=progressbar], .spinner')).toBeNull();
      if (x.v.pågår) { expect(x.teller).toContain(`${x.v.oversikt.totalt} vurdert · ${x.v.oversikt.bekreftet} bekreftet`); expect(x.knapp).toBe(UF.avbryt); } else expect(x.teller).toBe(''); }
    expect($('uf-start').textContent).toBe(UF.pånytt); expect($('uf-kicker').textContent).toMatch(/^Søket (er ferdig|stoppet av)/); expect($('uf-teller').textContent).toBe('');
  });
  it('kort: ett pr. tur (ikke avviste), med navn, beskrivelse, varighet, antall opplevelser, matpause, transport og tydelig status — og motiv når bilde mangler', async () => {
    const s = skjerm(); await s.start(); const t = s.tilstand().turer, kort = [...rot.querySelectorAll('#uf-liste .uf-kort')];
    expect(kort.length).toBe(t.filter(x => x.status !== STATUS.AVVIST).length); expect(kort.length).toBeGreaterThan(1);
    const k = kort[0], tur = t.find(x => x.id === k.dataset.id);
    expect(k.querySelector('.uf-kort-lenke').textContent).toBe(tur.navn); expect(k.querySelector('.uf-kort-beskr').textContent).toBe(tur.beskrivelse); expect(k.querySelector('.uf-meta').textContent).toContain(tur.varighetTekst); expect(k.querySelector('.uf-meta').textContent).toContain('1 opplevelse'); expect(k.querySelector('.uf-meta').textContent).toContain('1 matpause');
    expect(k.querySelector('.uf-transport').textContent).toBe(tur.transport); expect(k.querySelector('.uf-status-tekst').textContent).toBe(UF.status[tur.status].tekst); expect(k.querySelector('.uf-bilde').dataset.bilde).toBe('motiv'); expect(k.querySelector('svg.uf-scene').getAttribute('aria-hidden')).toBe('true');
  });
  it('kort gjenbrukes mellom hendelser (stabil node-identitet), og sorteringen «anbefalt» setter gjennomførbare først', async () => {
    const noder = new Map(); let ok = true; const s = skjerm({ etterSteg: () => { for (const k of rot.querySelectorAll('#uf-liste .uf-kort')) { if (noder.has(k.dataset.id) && noder.get(k.dataset.id) !== k) ok = false; noder.set(k.dataset.id, k); } } }); await s.start();
    expect(ok).toBe(true); const rang = { gjennomførbar: 0, usikker: 1, kandidat: 2 }, st = [...rot.querySelectorAll('#uf-liste .uf-kort')].map(k => rang[k.dataset.status]); expect(st).toEqual([...st].sort((a, b) => a - b));
  });
  it('en kandidat (kjede ikke ferdig), en usikker og en gjennomførbar tur vises med hver sin status — og aldri som gjennomførbar uten motorens GJENNOMFØRBAR', async () => {
    const S = await lagScenarier(), { sorter } = await import('../../src/pakker/turmodell.js'), alle = sorter(['S1', 'S4', 'S5'].flatMap(k => S[k].modell.pakker.map(p => turFra(p, visPakke(p)))), 'anbefalt');
    byggOppdag(document, rot, { onTilbake() {}, onStartKnapp() {}, onDato() {}, onTid() {}, onFilter() {}, onSort() {}, onÅpne() {}, onÅpneLagret() {} });
    const v = visSøk(S.S4.modell); oppdaterOppdag(document, { turer: alle, filterValg: [], filter: null, sortering: 'anbefalt', v, kjorer: false, harStartet: true, oppsett: { start: 'X', datoer: [{ v: '2026-12-05', l: 'lørdag 5. desember' }], dato: '2026-12-05', tider: [{ v: 10, l: 'fra kl. 10' }], tid: 10 }, melding: null, lagrede: [], h: {} });
    const sett = new Set([...rot.querySelectorAll('.uf-kort')].map(k => k.dataset.status)); expect(sett).toEqual(new Set(['gjennomførbar', 'usikker', 'kandidat']));
    for (const k of rot.querySelectorAll('.uf-kort--kandidat')) expect(k.querySelector('.uf-status-tekst').textContent).toBe('Kandidat — ikke ferdig kontrollert');
  });
  it('filterchips vises bare når de skiller, med «Alle»; valgt filter markeres (aria-pressed) og tomt resultat sier det', () => {
    byggOppdag(document, rot, { onTilbake() {}, onStartKnapp() {}, onDato() {}, onTid() {}, onFilter: () => {}, onSort() {}, onÅpne() {}, onÅpneLagret() {} });
    const base = { turer: [], filter: null, sortering: 'anbefalt', v: null, kjorer: false, harStartet: false, oppsett: { start: 'X', datoer: [{ v: 'a', l: 'a' }], dato: 'a', tider: [{ v: 10, l: 'x' }], tid: 10 }, melding: null, lagrede: [], h: { onFilter() {} } };
    oppdaterOppdag(document, { ...base, filterValg: [] }); expect($('uf-filter').hidden).toBe(true);
    oppdaterOppdag(document, { ...base, filterValg: [{ id: 'natur', navn: 'Natur' }], turer: [{ id: 'x', status: 'gjennomførbar', navn: 'N', beskrivelse: 'b', typer: [], bilde: null, varighetTekst: '1 t', antallOpplevelser: 2, matpauser: 1, transport: 'Buss' }] });
    const chips = [...rot.querySelectorAll('.uf-chip')]; expect(chips.map(c => c.textContent)).toEqual(['Alle', 'Natur']); expect(chips[0].getAttribute('aria-pressed')).toBe('true');
    oppdaterOppdag(document, { ...base, filterValg: [{ id: 'natur', navn: 'Natur' }], filter: 'natur', turer: [], v: { pågår: false, tilstand: { status: 'Søket er ferdig', overskrift: 'x', tekst: 't' }, omfang: { linjer: [], stoppårsak: null, årsaker: [], merknader: [] }, oversikt: { totalt: 0, bekreftet: 0 } } });
    expect($('uf-tom').hidden).toBe(false); expect($('uf-tom').textContent).toBe('Ingen av turene passer dette filteret.');
  });
  it('tomt søkeresultat: sier det ærlig (aldri «ingen muligheter»), med omfanget under «Om søket»', async () => {
    const s = skjerm({ lagKilder: () => kilderMed(stopp(3), { kollektivMin: () => 117 }), scenarioVerdier: { utvalg: { ...UBEGR, maksParPerRetning: 2, målGjennomførbarePerRetning: 100 } } }); await s.start();
    expect($('uf-liste').children.length).toBe(0); expect($('uf-tom').hidden).toBe(false); expect($('uf-tom').textContent).toMatch(/Vi fant ingen gjennomførbare pakker/); expect(rot.textContent).not.toMatch(/ingen muligheter|alle muligheter/i); expect($('uf-om').hidden).toBe(false); expect($('uf-om-innhold').textContent.length).toBeGreaterThan(20);
  });
  it('feil ved oppstart (ugyldig scenario): ærlig melding, ikke et kast eller en tom skjerm', async () => {
    const s = skjerm({ scenarioVerdier: { utvalg: { maksKall: -5 } } }); await s.start(); expect($('uf-fra').textContent).toBe(UF.kunneIkkeStarte); expect($('uf-status').textContent).toBe(UF.kunneIkkeStarte); expect(s.tilstand().kjører).toBe(false);
  });
  it('feil fra datakilden (Entur): søket ender med en tilstand som sier det, uten turer som gjennomførbare', async () => {
    const s = skjerm({ lagKilder: () => kilderMed(stopp(4), { kollektiv: 'feil' }) }); await s.start();
    expect(rot.querySelectorAll('.uf-kort--gjennomførbar').length).toBe(0); expect($('uf-kicker').textContent).toMatch(/^Søket (er ferdig|stoppet)/);
  });
  it('Avbryt midt i søket: «Søket stoppet av deg», delresultatet beholdes, ingen «ennå»/«pågår», «Søk på nytt», og skjermlesermeldingen sier at ikke alt er undersøkt', async () => {
    let s_, avbrutt = false; s_ = skjerm({ lagKilder: () => kilderMed(stopp(6)), etterSteg: ({ turer }) => { if (turer.length >= 1 && !avbrutt) { avbrutt = true; s_.avbryt(); } } }); await s_.start();
    expect($('uf-kicker').textContent).toBe('Søket stoppet av deg'); expect(rot.querySelectorAll('#uf-liste .uf-kort').length).toBeGreaterThanOrEqual(1); expect($('uf-start').textContent).toBe(UF.pånytt); expect($('uf-teller').textContent).toBe('');
    expect($('uf-om-innhold').textContent).not.toMatch(/ennå|Søket pågår/i); expect($('uf-status').textContent).toMatch(/^Søket stoppet av deg/); expect($('uf-status').textContent).toMatch(/Ikke alt er undersøkt/);
  });
  it('skjermlesermeldingen er skjult for øyet, men et live-område, og har samme oversikt som overskriften', async () => {
    const s = skjerm(); expect($('uf-status').getAttribute('role')).toBe('status'); expect($('uf-status').closest('.pk-sr')).toBeTruthy(); await s.start(); const o = s.tilstand().visning.oversikt;
    expect($('uf-status').textContent).toContain(`${o.totalt} ${o.totalt === 1 ? 'pakke' : 'pakker'} vurdert: ${o.bekreftet} bekreftet gjennomførbare, ${o.usikre} mulige, men usikre, ${o.ikkeVurdertFerdig} kunne ikke vurderes ferdig, ${o.avviste} går ikke.`);
  });
});

describe('Bilde og motiv', () => {
  const B = { url: 'https://x/fjord.jpg', side: 'https://commons.wikimedia.org/wiki/File:Fjord.jpg', fotograf: 'Kari Foto', lisens: 'CC BY 4.0', lisensUrl: 'https://l' }, ro = () => new Promise(r => setTimeout(r, 5));
  it('med bilde: foto over motivet først når fotograf og lisens er kjent; bildet som ikke lastes faller tilbake til motivet, og krediteringen går med', async () => {
    const S = await lagScenarier(), p = JSON.parse(JSON.stringify(S.S1.modell.pakker.find(x => x.status.kode === 'GJENNOMFØRBAR'))); p.opplevelser[0].bildeFil = 'Fjord.jpg'; const tur = turFra(p, visPakke(p));
    const { byggBilde } = await import('../../src/views/utflukt/motiv.js'), linjer = []; const f = byggBilde(document, tur, { hent: async fil => fil === 'Fjord.jpg' ? B : null, onKreditt: l => linjer.push(l) });
    expect(f.dataset.bilde).toBe('motiv'); expect(f.querySelector('img')).toBeNull(); await ro();
    const img = f.querySelector('img'); expect(f.dataset.bilde).toBe('foto'); expect(img.getAttribute('src')).toBe(B.url); expect(img.getAttribute('alt')).toBe('');
    expect(linjer[0].textContent).toBe('Foto: Kari Foto · CC BY 4.0'); expect([...linjer[0].querySelectorAll('a')].map(a => a.getAttribute('href'))).toEqual([B.side, 'https://l']);
    img.dispatchEvent(new Event('error')); expect(f.querySelector('img')).toBeNull(); expect(f.dataset.bilde).toBe('motiv'); expect(f.querySelector('svg.uf-scene')).toBeTruthy(); expect(linjer[1]).toBeNull();
  });
  it('en tur lagret før filnavnet fulgte med: bildet finnes fra bildesiden', async () => {
    const { byggBilde } = await import('../../src/views/utflukt/motiv.js'), spurt = []; byggBilde(document, { bilde: { url: 'u', kreditering: 'Foto: Wikimedia Commons', side: 'https://commons.wikimedia.org/wiki/File:%C3%85s_kirke.jpg' } }, { hent: async f => { spurt.push(f); return B; } }); await ro(); expect(spurt).toEqual(['Ås_kirke.jpg']);
  });
  it('uten fotograf eller lisens, eller uten svar: motivet står', async () => {
    const { byggBilde } = await import('../../src/views/utflukt/motiv.js');
    for (const hent of [async () => null, async () => { throw new Error('nett'); }]) { const f = byggBilde(document, { bilde: { fil: 'x.jpg' } }, { hent }); await ro(); expect(f.querySelector('img')).toBeNull(); expect(f.dataset.bilde).toBe('motiv'); }
  });
  it('scenen er illustrert per opplevelsestype (ikke et foto): turrute og utfartsområde har ulike scener, og ukjent type gir standardscenen', async () => {
    const { scenenavn } = await import('../../src/views/utflukt/motiv.js'); expect(scenenavn({ typer: ['regional turrute'] })).not.toBe(scenenavn({ typer: ['utfartsområde'] })); expect(scenenavn({ typer: [] })).toBe('standard'); expect(scenenavn({})).toBe('standard');
  });
});

describe('Turdetaljer', () => {
  const åpneFørste = async (o = {}) => { const s = skjerm(o); await s.start(); const id = rot.querySelector('#uf-liste .uf-kort').dataset.id; rot.querySelector('#uf-liste .uf-kort-lenke').click(); return { s, id }; };
  it('et trykk på kortet åpner detaljene: bilde, navn, beskrivelse, varighet/opplevelser/matpauser og status', async () => {
    const { s, id } = await åpneFørste(); const tur = s.tilstand().turer.find(t => t.id === id);
    expect(s.tilstand().skjerm).toBe('detaljer'); expect($('uf-detalj-tittel').textContent).toBe(tur.navn); expect(rot.querySelector('.uf-detalj-beskr').textContent).toBe(tur.beskrivelse); expect(rot.querySelector('.uf-meta--detalj').textContent).toContain(tur.varighetTekst); expect(rot.querySelector('.uf-bilde')).toBeTruthy();
  });
  it('tidslinjen viser transport, gange, opplevelse og mat med ulike typer og etiketter, i kronologisk rekkefølge, med klokkeslett', async () => {
    const { s, id } = await åpneFørste(); const tur = s.tilstand().turer.find(t => t.id === id), rader = [...rot.querySelectorAll('.uf-tid-rad')];
    expect(rader.length).toBe(tur.tidslinje.length); expect(new Set(rader.map(r => r.dataset.type))).toEqual(new Set(['transport', 'gange', 'opplevelse', 'mat'])); for (const r of rader) { expect(r.querySelector('.uf-tid-type').textContent.length).toBeGreaterThanOrEqual(3); expect(r.querySelector('.uf-tid-ikon svg').getAttribute('aria-hidden')).toBe('true'); }
    const kl = rader.map(r => r.querySelector('.uf-tid-kl').textContent).filter(x => x !== '–'); expect([...kl].sort()).toEqual(kl);
  });
  it('ledd som ikke er beregnet er tomme i tidslinjen (stiplet klasse, «–» som klokke), aldri «00:00» eller et gjettet klokkeslett', async () => {
    const s = skjerm({ lagKilder: () => kilderMed(stopp(4), { steder: 'tom' }) }); await s.start(); const t = s.tilstand().turer.find(x => x.tidslinje.some(e => !e.bekreftet)); expect(t).toBeTruthy(); s.åpne(t.id);
    const rader = [...rot.querySelectorAll('.uf-tid-rad')]; expect(rader.length).toBe(t.tidslinje.length);
    t.tidslinje.forEach((e, i) => { expect(rader[i].classList.contains('uf-tid-rad--tomt'), 'rad ' + i).toBe(!e.bekreftet); expect(rader[i].querySelector('.uf-tid-kl').textContent, 'rad ' + i).toBe(e.klokke || '–'); });
    expect(rader.some(r => r.classList.contains('uf-tid-rad--tomt'))).toBe(true); expect(rot.textContent).not.toMatch(/00:00/);
  });
  it('veksle mellom tidslinje og kart: kartfanen monterer kartet (med turens pakke) i et eget panel; tilbake gir tidslinjen', async () => {
    const monterte = []; const { s } = await åpneFørste({ lagKart: (el, tur, p) => monterte.push({ el, tur, p }) });
    expect($('uf-fane-tidslinje').getAttribute('aria-selected')).toBe('true'); expect($('uf-panel-kart').hidden).toBe(true);
    $('uf-fane-kart').click(); expect(monterte.length).toBe(1); expect(monterte[0].el.id).toBe('uf-kart'); expect(monterte[0].p.opplevelser.length).toBe(1); expect($('uf-panel-kart').hidden).toBe(false); expect($('uf-panel-tidslinje').hidden).toBe(true); expect($('uf-fane-kart').getAttribute('aria-selected')).toBe('true');
    $('uf-fane-tidslinje').click(); expect($('uf-panel-tidslinje').hidden).toBe(false); void s;
  });
  it('lagre og fjerne lagring: tilstanden bevares, og den lagrede turen vises på Oppdag som «lagret — kontroller på nytt» og kan ikke startes', async () => {
    const { s, id } = await åpneFørste(); const tur = s.tilstand().turer.find(t => t.id === id);
    expect($('uf-lagre').getAttribute('aria-pressed')).toBe('false'); $('uf-lagre').click(); expect($('uf-lagre').getAttribute('aria-pressed')).toBe('true'); expect(minne.map(t => t.id)).toEqual([id]); expect(minne[0].kanStartes).toBe(false); expect(minne[0].lagretDato).toBeTruthy();
    $('uf-tilbake').click(); expect(s.tilstand().skjerm).toBe('oppdag'); expect($('uf-lagret').hidden).toBe(false); const lk = $('uf-lagret-liste').querySelector('.uf-kort'); expect(lk.querySelector('.uf-lagret-note').textContent).toMatch(/kontroller på nytt/);
    lk.querySelector('.uf-kort-lenke').click(); expect($('uf-detalj-tittel').textContent).toBe(tur.navn); $('uf-sjekk').click(); expect($('uf-startutflukt').disabled).toBe(true);
    $('uf-tilbake').click(); $('uf-tilbake').click(); expect(s.tilstand().skjerm).toBe('oppdag'); rot.querySelector('#uf-lagret-liste .uf-kort-lenke').click(); $('uf-lagre').click(); expect(minne.length).toBe(0);
  });
  it('tilbake-knappen går til oversikten, og oversikten har fortsatt turene', async () => {
    const { s } = await åpneFørste(); const n = s.tilstand().turer.length; $('uf-tilbake').click(); expect(s.tilstand().skjerm).toBe('oppdag'); expect(rot.querySelectorAll('#uf-liste .uf-kort').length).toBe(s.tilstand().turer.filter(t => t.status !== 'avvist').length); expect(n).toBeGreaterThan(1);
  });
  it('lange stedsnavn og beskrivelser brekker (overflow-wrap) og kuttes ikke: teksten er hel i DOM og CSS tillater brudd', async () => {
    const lang = 'Svært-langt-stedsnavn-uten-mellomrom-som-skal-brekke-riktig-på-smale-skjermer-'.repeat(3); const S = await lagScenarier(), p = JSON.parse(JSON.stringify(S.S1.modell.pakker.find(x => x.status.kode === 'GJENNOMFØRBAR'))); p.opplevelser[0].navn = lang; p.måltid.navn = lang;
    const tur = turFra(p, visPakke(p)); expect(tur.navn).toContain(lang); expect(tur.beskrivelse).toContain(lang); const fs = (await import('node:fs')).readFileSync('src/style/utflukt.css', 'utf8'); expect(fs).toMatch(/overflow-wrap:anywhere/); expect(fs).toMatch(/\.uf-kort-lenke\{all:unset/);
  });
});

describe('Gjennomførbarhet', () => {
  const åpneSjekk = async (o = {}, filter = () => true) => { const s = skjerm(o); await s.start(); const t = s.tilstand().turer.find(filter); s.åpne(t.id); $('uf-sjekk').click(); return { s, t }; };
  it('«Dette henger sammen»: én rad pr. kontroll (dit, gange, opplevelser, mat, hjem) pluss vær, med status og tegn; en gjennomførbar tur kan startes', async () => {
    const { t } = await åpneSjekk({}, x => x.status === STATUS.GJENNOMFØRBAR); const rader = [...rot.querySelectorAll('.uf-sjekk-rad')].map(r => r.dataset.nokkel);
    for (const n of ['dit', 'gange', 'opplevelser', 'mat', 'hjem']) expect(rader).toContain(n); expect(rader).not.toContain('vær'); expect($('uf-vær')).toBeTruthy(); expect(rot.querySelector('#uf-henger-h').textContent).toBe('Dette henger sammen'); expect($('uf-banner').className).toContain('uf-banner--gjennomførbar');
    expect($('uf-startutflukt').disabled).toBe(false); expect(t.kanStartes).toBe(true); for (const r of rot.querySelectorAll('.uf-sjekk-rad:not(.uf-sjekk-rad--vaer)')) expect(r.querySelector('.uf-sjekk-status').textContent).toMatch(/^(Bekreftet|Beregnet|Kontrollert)$/);
  });
  it('«Start utflukten» kaller start med turen og motorens pakke — bare når turen er gjennomførbar', async () => {
    const kall = []; const { t } = await åpneSjekk({ start: (tur, p) => kall.push({ tur, p }) }, x => x.status === STATUS.GJENNOMFØRBAR); $('uf-startutflukt').click(); expect(kall.length).toBe(1); expect(kall[0].tur.id).toBe(t.id); expect(kall[0].p.id).toBe(t.id);
  });
  it('ukjent åpningstid: turen er USIKKER, raden «Lunsj og åpningstid» er «Ikke bekreftet» med konkret forklaring, Start er avslått med forklaring, og ingenting er grønt', async () => {
    const { t } = await åpneSjekk({ lagKilder: kilderUsikre }, x => x.status === STATUS.USIKKER); expect(t.status).toBe(STATUS.USIKKER);
    const mat = rot.querySelector('.uf-sjekk-rad[data-nokkel="mat"]'); expect(mat.className).toContain('ikke-bekreftet'); expect(mat.dataset.kode).toMatch(/^ÅPNINGSTID_/); expect(mat.textContent).toMatch(/Ikke bekreftet/); expect(mat.querySelector('.uf-sjekk-forklaring').textContent).toMatch(/åpningstid/i);
    expect($('uf-banner').className).toContain('uf-banner--usikker'); expect($('uf-startutflukt').disabled).toBe(true); expect($('uf-startutflukt').getAttribute('aria-disabled')).toBe('true'); expect($('uf-kan-ikke').textContent).toMatch(/Kan ikke startes/); expect(rot.querySelector('.uf-banner--gjennomførbar')).toBeNull();
    expect(rot.querySelector('#uf-henger-h').textContent).toBe('Dette er ikke bekreftet'); expect(rot.querySelector('.pk-usikkert, .pk-mangler, .pk-kildefeil, .pk-ikkeberegnet')).toBeTruthy();   // detaljene (kategoriene) står under
  });
  it('kandidat (kjede ikke ferdig, f.eks. uten lunsjsteder): ikke grønn, Start avslått, «Mangler opplysninger» står under detaljer', async () => {
    const { t } = await åpneSjekk({ lagKilder: () => kilderMed(stopp(4), { steder: 'tom' }) }, x => x.status !== STATUS.GJENNOMFØRBAR && x.status !== STATUS.AVVIST); expect(t.kanStartes).toBe(false);
    expect($('uf-startutflukt').disabled).toBe(true); expect(rot.querySelector('.uf-banner--gjennomførbar')).toBeNull(); expect(rot.querySelector('.pk-mangler')).toBeTruthy();
  });
  it('vær: vises når det finnes (temperatur, nedbør, råd), og manglende vær sier det UTEN å gjøre turen usikker eller blokkere Start', async () => {
    const a = await åpneSjekk({ hentVær: async () => ({ ikon: '⛅', temp: 12, precip: 0.4, råd: 'lett jakke' }) }, x => x.status === STATUS.GJENNOMFØRBAR); await new Promise(r => setTimeout(r, 0));
    expect($('uf-vær-tekst').textContent).toBe('12° · nedbør 0,4 mm · lett jakke'); expect($('uf-startutflukt').disabled).toBe(false); void a;
    document.body.innerHTML = '<div id="rot"></div>'; rot = $('rot'); await åpneSjekk({ hentVær: async () => null }, x => x.status === STATUS.GJENNOMFØRBAR); await new Promise(r => setTimeout(r, 0));
    expect($('uf-vær-tekst').textContent).toMatch(/Værdata er ikke tilgjengelig/); expect($('uf-banner').className).toContain('gjennomførbar'); expect($('uf-startutflukt').disabled).toBe(false);
    document.body.innerHTML = '<div id="rot"></div>'; rot = $('rot'); await åpneSjekk({ hentVær: () => Promise.reject(new Error('nett')) }, x => x.status === STATUS.GJENNOMFØRBAR); await new Promise(r => setTimeout(r, 0)); expect($('uf-vær-tekst').textContent).toMatch(/ikke tilgjengelig/);
  });
  it('tilbake fra Gjennomførbarhet går til detaljene, og derfra til oversikten (hele forløpet)', async () => {
    const { s } = await åpneSjekk(); $('uf-tilbake').click(); expect(s.tilstand().skjerm).toBe('detaljer'); expect($('uf-detalj-tittel')).toBeTruthy(); $('uf-tilbake').click(); expect(s.tilstand().skjerm).toBe('oppdag');
  });
});

describe('Forklaringsboksene er de samme som i den godkjente prototypen (én definisjon, bundet av test)', () => {
  const tekst = k => [...k.querySelectorAll('*')].flatMap(e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim())).filter(Boolean);
  it('tekstnodene i boksene = tekstnodene i prototypens boksdel av kortet, for S1, S4, S5 og S7', async () => {
    const S = await lagScenarier();
    for (const id of ['S1', 'S4', 'S5', 'S7']) for (const p of visSøk(S[id].modell).pakker) { const d = document.createElement('div'); d.append(...forklaringsbokser(document, p)); const proto = protoKort(document, p), pb = [...proto.querySelectorAll('.pk-boks, .pk-avvistnotat')], dp = document.createElement('div'); dp.append(...pb.map(x => x.cloneNode(true)));
      expect(tekst(d), id).toEqual(tekst(dp)); }
  });
});

/* ── Pro-utseende (konseptbildet): piller, hero + rutenett, SVG-ikoner og -scener, kart og vær-kort. Skrevet FØR implementasjonen. ── */
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{23F1}\u{2615}\u{231A}]/u;
describe('Pro-utseende: Oppdag', () => {
  it('oppsettet er piller (ikon + innhold): startsted som fast pille, dato og tid som piller med et tilgjengelig, merket valg inni', () => {
    skjerm(); const piller = [...rot.querySelectorAll('.uf-oppsett .uf-pille')]; expect(piller.length).toBe(3);
    expect($('uf-fra').classList.contains('uf-pille')).toBe(true); expect($('uf-fra').querySelector('svg')).toBeTruthy(); expect($('uf-fra').textContent).toBe('Fra Teststopp'); expect($('uf-fra').querySelector('select')).toBeNull();
    for (const id of ['uf-dato', 'uf-tid']) { const s = $(id); expect(s.closest('.uf-pille')).toBeTruthy(); expect(s.closest('.uf-pille').querySelector('svg')).toBeTruthy(); expect(s.getAttribute('aria-label')).toBeTruthy(); }
  });
  it('første kort er hero, resten ligger i et rutenett (hero over hele bredden, to kolonner under)', async () => {
    const s = skjerm(); await s.start(); const kort = [...rot.querySelectorAll('#uf-liste .uf-kort')]; expect(kort.length).toBeGreaterThan(2);
    expect(kort[0].classList.contains('uf-kort--hero')).toBe(true); expect(kort.slice(1).every(k => !k.classList.contains('uf-kort--hero'))).toBe(true);
    const css = (await import('node:fs')).readFileSync('src/style/utflukt.css', 'utf8'); expect(css).toMatch(/\.uf-liste\{[^}]*display:grid[^}]*grid-template-columns:repeat\(2/); expect(css).toMatch(/\.uf-kort--hero\{[^}]*grid-column:1\s*\/\s*-1/);
  });
  it('filterchips har SVG-ikon, og sorteringen er en pille («Sorter: …») med et merket valg inni', () => {
    byggOppdag(document, rot, { onTilbake() {}, onStartKnapp() {}, onDato() {}, onTid() {}, onFilter() {}, onSort() {}, onÅpne() {}, onÅpneLagret() {} });
    oppdaterOppdag(document, { turer: [{ id: 'x', status: 'gjennomførbar', navn: 'N', beskrivelse: 'b', typer: ['turrute'], bilde: null, varighetTekst: '1 t', antallOpplevelser: 2, matpauser: 1, transport: 'Buss' }], filterValg: [{ id: 'natur', navn: 'Natur' }, { id: 'kultur', navn: 'Kultur' }, { id: 'rolig', navn: 'Rolig tempo' }], filter: null, sortering: 'anbefalt', v: null, kjorer: false, harStartet: false, oppsett: { start: 'X', datoer: [{ v: 'a', l: 'a' }], dato: 'a', tider: [{ v: 10, l: 'x' }], tid: 10 }, melding: null, lagrede: [], h: { onFilter() {} } });
    for (const c of rot.querySelectorAll('.uf-chip[data-filter]:not([data-filter=""])')) expect(c.querySelector('svg'), c.textContent).toBeTruthy();
    expect($('uf-sort').closest('.uf-pille')).toBeTruthy(); expect($('uf-sort').getAttribute('aria-label')).toBe('Sorter');
  });
});

describe('Pro-utseende: ikoner og scener er SVG, ikke emoji', () => {
  it('ingen emoji i teksten på noen av de tre skjermene (også når været har et emoji-ikon), og alle ikoner er SVG med aria-hidden', async () => {
    const s = skjerm({ hentVær: async () => ({ ikon: '⛅', temp: 12, precip: 0.4, råd: 'lett jakke' }) }); await s.start(); expect(rot.textContent).not.toMatch(EMOJI); expect(rot.querySelectorAll('svg').length).toBeGreaterThan(5);
    for (const x of rot.querySelectorAll('.uf-ikon')) { expect(x.tagName.toLowerCase()).toBe('svg'); expect(x.getAttribute('aria-hidden')).toBe('true'); expect(x.getAttribute('focusable')).toBe('false'); }
    rot.querySelector('#uf-liste .uf-kort-lenke').click(); expect(rot.textContent).not.toMatch(EMOJI); for (const r of rot.querySelectorAll('.uf-tid-ikon')) expect(r.querySelector('svg.uf-ikon')).toBeTruthy();
    $('uf-sjekk').click(); await new Promise(r => setTimeout(r, 0)); expect(rot.textContent).not.toMatch(EMOJI); expect($('uf-vær-tekst').textContent).toBe('12° · nedbør 0,4 mm · lett jakke');
  });
  it('bilde uten foto er en illustrert SVG-scene (ikke emoji), ulik per type, med unike gradient-id-er og aria-hidden', async () => {
    const { byggBilde, scenenavn } = await import('../../src/views/utflukt/motiv.js'); const a = byggBilde(document, { typer: ['regional turrute'] }), b = byggBilde(document, { typer: ['utfartsområde'] }), c = byggBilde(document, { typer: ['museum'] }), d = byggBilde(document, { typer: [] });
    document.body.append(a, b, c, d); const sv = [a, b, c, d].map(f => f.querySelector('svg.uf-scene')); for (const x of sv) { expect(x).toBeTruthy(); expect(x.getAttribute('aria-hidden')).toBe('true'); }
    expect(new Set(sv.map(x => x.dataset.scene)).size).toBe(4); expect([a, b, c, d].map(f => f.dataset.scene)).toEqual(['skog', 'fjord', 'by', 'standard']); expect(scenenavn({ typer: ['regional turrute'] })).toBe('skog');
    const ids = [...document.querySelectorAll('svg.uf-scene [id]')].map(e => e.id); expect(ids.length).toBeGreaterThan(3); expect(new Set(ids).size).toBe(ids.length); expect(a.textContent).toBe('');
  });
  it('ikonbiblioteket har alle navn visningene bruker, og et ukjent navn gir et nøytralt ikon (ingen kast)', async () => {
    const { ikon, IKONER, transportIkon } = await import('../../src/views/utflukt/ikoner.js'); for (const n of ['klokke', 'stjerne', 'kopp', 'buss', 'tog', 'gange', 'pin', 'bokmerke', 'hake', 'tilbake', 'sky', 'blad', 'bygning', 'kalender', 'spørsmål', 'info', 'chevron', 'tid', 'kart']) { expect(IKONER[n], n).toBeTruthy(); expect(ikon(document, n).querySelector('*')).toBeTruthy(); }
    expect(ikon(document, 'finnes-ikke').getAttribute('aria-hidden')).toBe('true'); expect(transportIkon('Buss 73')).toBe('buss'); expect(transportIkon('T-bane 4')).toBe('tog'); expect(transportIkon('Tog 838')).toBe('tog');
  });
});

describe('Pro-utseende: Turdetaljer og Gjennomførbarhet', () => {
  const åpne = async o => { const s = skjerm(o); await s.start(); s.åpne(rot.querySelector('#uf-liste .uf-kort').dataset.id); return s; };
  it('hero: tittel, beskrivelse og metarad ligger OVER bildet, sammen med runde tilbake- og lagre-knapper', async () => {
    await åpne(); const hode = rot.querySelector('.uf-detalj-hode'); for (const sel of ['#uf-detalj-tittel', '.uf-detalj-beskr', '.uf-meta--detalj', '#uf-tilbake', '#uf-lagre']) expect(hode.querySelector(sel), sel).toBeTruthy();
    expect(hode.querySelector('.uf-detalj-over')).toBeTruthy(); expect(hode.querySelectorAll('.uf-meta-ikon svg').length).toBeGreaterThan(1);
  });
  it('Gjennomførbarhet har kartkort øverst (monteres med motorens pakke), og været er et eget kort utenfor sjekklisten', async () => {
    const monterte = []; const s = await åpne({ lagKart: (el, tur, p) => monterte.push({ id: el.id, p }), hentVær: async () => ({ ikon: '', temp: 9, precip: 0, råd: 'jakke' }) }); s.gjennom(rot.querySelector('.uf-detalj-hode') ? s.tilstand().valgt.id : null);
    expect($('uf-kart-gf')).toBeTruthy(); expect(monterte.some(m => m.id === 'uf-kart-gf' && m.p && m.p.opplevelser.length === 1)).toBe(true); expect($('uf-vær').closest('.uf-sjekk')).toBeNull(); expect($('uf-vær').classList.contains('uf-vaer-kort')).toBe(true);
    expect([...rot.querySelectorAll('.uf-sjekk-rad')].map(r => r.dataset.nokkel)).not.toContain('vær');
  });
  it('sjekklisten har runde ikoner (hake/spørsmål som SVG) og vær-kortet har skyikon; Start er fortsatt bare aktiv for gjennomførbare', async () => {
    const s = await åpne({ lagKilder: kilderUsikre }); s.gjennom(s.tilstand().valgt.id); for (const t of rot.querySelectorAll('.uf-sjekk-tegn')) expect(t.querySelector('svg.uf-ikon')).toBeTruthy(); expect($('uf-vær').querySelector('svg.uf-ikon')).toBeTruthy();
    expect($('uf-startutflukten') || $('uf-startutflukt')).toBeTruthy(); expect($('uf-startutflukt').disabled).toBe(true); expect(rot.querySelector('.uf-banner--gjennomførbar')).toBeNull();
  });
});

/* ── Eget startsted og hvilken som helst dato (skrevet FØR implementasjonen) ── */
import { osloDato, osloMs } from '../../src/pakker/tid.js';
describe('Utflukt: brukeren velger startsted selv', () => {
  const STEDER = [{ label: 'Trondheim S, Trondheim', id: 'NSR:StopPlace:41742', lat: 63.436, lon: 10.399 }, { label: 'Storgata 1, Oslo', id: null, lat: 59.913, lon: 10.752 }];
  const sporKilder = () => { const sett = []; const k = kilderMed(stopp(4)); const orig = k.retninger; k.retninger = async (start, sc) => { sett.push({ start, sc }); return orig(start, sc); }; return { k, sett }; };
  const skriv = async (tekst) => { const i = $('uf-sted-input'); i.value = tekst; i.dispatchEvent(new Event('input')); await new Promise(r => setTimeout(r, 400)); };
  it('«Fra»-pillen er en knapp som åpner et søkepanel (aria-expanded/aria-controls); panelet har et merket søkefelt og en «nærmeste stasjon»-knapp', () => {
    skjerm(); const f = $('uf-fra'); expect(f.tagName).toBe('BUTTON'); expect(f.getAttribute('aria-expanded')).toBe('false'); expect(f.getAttribute('aria-controls')).toBe('uf-sted'); expect($('uf-sted').hidden).toBe(true);
    f.click(); expect($('uf-sted').hidden).toBe(false); expect(f.getAttribute('aria-expanded')).toBe('true'); expect($('uf-sted-input').getAttribute('aria-label') || document.querySelector('label[for="uf-sted-input"]')).toBeTruthy(); expect($('uf-sted-nærmeste')).toBeTruthy();
    f.click(); expect($('uf-sted').hidden).toBe(true);
  });
  it('å skrive viser forslag fra stedssøket, og et valg setter startstedet (tekst «Fra …»), lukker panelet og brukes i søket med valgt posisjon', async () => {
    const { k, sett } = sporKilder(); const søk = []; const s = skjerm({ lagKilder: () => k, finnSteder: async q => { søk.push(q); return STEDER; } }); $('uf-fra').click(); await skriv('trond');
    expect(søk).toEqual(['trond']); const forslag = [...document.querySelectorAll('#uf-sted-sugg .sugg-btn')]; expect(forslag.map(b => b.textContent)).toEqual(STEDER.map(x => x.label));
    forslag[1].click(); expect($('uf-fra-tekst').textContent).toBe('Fra Storgata 1, Oslo'); expect($('uf-sted').hidden).toBe(true); expect($('uf-fra').getAttribute('aria-expanded')).toBe('false');
    await s.start(); expect(sett.length).toBe(1); expect(sett[0].start.lat).toBeCloseTo(59.913, 3); expect(sett[0].start.lon).toBeCloseTo(10.752, 3); expect(sett[0].start.navn).toBe('Storgata 1, Oslo');
  });
  it('«Nærmeste stasjon» går tilbake til appens standard startsted', async () => {
    const { k, sett } = sporKilder(); const s = skjerm({ lagKilder: () => k, finnSteder: async () => STEDER }); $('uf-fra').click(); await skriv('tron'); document.querySelector('#uf-sted-sugg .sugg-btn').click(); expect($('uf-fra-tekst').textContent).toBe('Fra Trondheim S, Trondheim');
    $('uf-fra').click(); $('uf-sted-nærmeste').click(); expect($('uf-fra-tekst').textContent).toBe('Fra Teststopp'); await s.start(); expect(sett[0].start.lat).toBeCloseTo(START.lat, 4);
  });
  it('uten kjent startpunkt kan brukeren likevel velge selv: Start er først deaktivert og blir aktiv når et sted er valgt', async () => {
    const s = skjerm({ hentStart: () => null, finnSteder: async () => STEDER }); expect($('uf-start').disabled).toBe(true); expect($('uf-fra-tekst').textContent).toBe(UF.ingenStart);
    $('uf-fra').click(); await skriv('storg'); document.querySelectorAll('#uf-sted-sugg .sugg-btn')[1].click(); expect($('uf-start').disabled).toBe(false); await s.start(); expect(s.tilstand().turer.length).toBeGreaterThan(0);
  });
  it('Escape lukker panelet og gir fokus tilbake til pillen; stedssøk som feiler gir ingen forslag og ingen kast', async () => {
    skjerm({ finnSteder: async () => { throw new Error('nett'); } }); $('uf-fra').click(); await skriv('abc'); expect(document.querySelectorAll('#uf-sted-sugg .sugg-btn').length).toBe(0);
    $('uf-sted-input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); expect($('uf-sted').hidden).toBe(true); expect(document.activeElement).toBe($('uf-fra'));
  });
});

describe('Utflukt: oppsettet er låst mens søket går, og stedssøk som feiler gir ingen ubehandlet feil', () => {
  it('mens søket går er startsted, dato og starttid deaktivert og søkepanelet lukket; etter søket er de aktive igjen', async () => {
    const sett = []; const s = skjerm({ etterSteg: ({ visning }) => { if (visning.pågår) sett.push({ fra: $('uf-fra').disabled, dato: $('uf-dato').disabled, tid: $('uf-tid').disabled, panel: $('uf-sted').hidden }); } });
    $('uf-fra').click(); expect($('uf-sted').hidden).toBe(false); await s.start(); expect(sett.length).toBeGreaterThan(1); for (const x of sett) expect(x).toEqual({ fra: true, dato: true, tid: true, panel: true });
    expect($('uf-fra').disabled).toBe(false); expect($('uf-dato').disabled).toBe(false); expect($('uf-tid').disabled).toBe(false);
  });
  it('finnSteder gir [] når søket avvises, kaster eller svarer tomt (aldri en feil ut til feltet)', async () => {
    for (const f of [() => Promise.reject(new Error('nett')), () => { throw new Error('synk'); }, async () => undefined, async () => null]) { const s = skjerm({ finnSteder: f }); await expect(s.finnSteder('x')).resolves.toEqual([]); document.body.innerHTML = '<div id="rot"></div>'; rot = $('rot'); }
  });
  it('stedssøk som kaster eller avvises gir en tom forslagsliste uten ubehandlet løftefeil', async () => {
    const feil = []; const lytt = e => feil.push(e); process.on('unhandledRejection', lytt);
    try { skjerm({ finnSteder: () => Promise.reject(new Error('nett')) }); $('uf-fra').click(); const i = $('uf-sted-input'); i.value = 'abc'; i.dispatchEvent(new Event('input')); await new Promise(r => setTimeout(r, 500)); expect(feil).toEqual([]); expect(document.querySelectorAll('#uf-sted-sugg .sugg-btn').length).toBe(0); } finally { process.off('unhandledRejection', lytt); }
  });
});

describe('Utflukt: hvilken som helst dato', () => {
  const sporKilder = () => { const sett = []; const k = kilderMed(stopp(4)); const orig = k.retninger; k.retninger = async (start, sc) => { sett.push(sc); return orig(start, sc); }; return { k, sett }; };
  it('datovalget er en ekte datovelger (input type=date) med dagens dato som minimum og INGEN øvre grense; standard er neste lørdag', () => {
    skjerm(); const d = $('uf-dato'); expect(d.tagName).toBe('INPUT'); expect(d.type).toBe('date'); expect(d.min).toBe(osloDato(NÅ())); expect(d.max).toBe(''); expect(d.value).toBe('2026-12-05'); expect(d.closest('.uf-pille').querySelector('svg')).toBeTruthy(); expect(d.getAttribute('aria-label')).toBeTruthy();
  });
  it('en fjern dato (2027-06-15) brukes i søket: tidsrammen er den datoen, fra valgt starttid til 20:00 norsk tid', async () => {
    const { k, sett } = sporKilder(); const s = skjerm({ lagKilder: () => k }); const d = $('uf-dato'); d.value = '2027-06-15'; d.dispatchEvent(new Event('change')); $('uf-tid').value = '12'; $('uf-tid').dispatchEvent(new Event('change')); await s.start();
    expect(sett[0].dato).toBe('2027-06-15'); expect(sett[0].tidligst).toBe(osloMs(2027, 6, 15, 12, 0)); expect(sett[0].senest).toBe(osloMs(2027, 6, 15, 20, 0));
  });
  it('dagens dato og en dato før i dag: i dag er tillatt (tidligste tid er «nå» hvis starttiden er passert), og en tidligere dato settes til i dag — aldri en dato som ikke kan planlegges', async () => {
    const { k, sett } = sporKilder(); const s = skjerm({ lagKilder: () => k }); const d = $('uf-dato'); d.value = '2020-01-01'; d.dispatchEvent(new Event('change')); expect(d.value).toBe('2026-12-01'); await s.start(); expect(sett[0].dato).toBe('2026-12-01'); expect(sett[0].tidligst).toBeGreaterThanOrEqual(NÅ());
  });
  it('tom eller ugyldig dato (feltet tømt) ignoreres: forrige gyldige dato beholdes', async () => {
    const { k, sett } = sporKilder(); const s = skjerm({ lagKilder: () => k }); const d = $('uf-dato'); d.value = '2026-12-20'; d.dispatchEvent(new Event('change')); d.value = ''; d.dispatchEvent(new Event('change')); expect(d.value).toBe('2026-12-20'); await s.start(); expect(sett[0].dato).toBe('2026-12-20');
  });
});

describe('Utflukt: endret oppsett gjør resultatene utdaterte — og sier det', () => {
  it('etter et søk: endret dato, starttid eller sted viser «Oppsettet er endret …» og tilbake til samme verdi fjerner det; nytt søk fjerner det også', async () => {
    const s = skjerm(); expect($('uf-utdatert').hidden).toBe(true); await s.start(); expect($('uf-utdatert').hidden).toBe(true);
    const d = $('uf-dato'); d.value = '2026-12-12'; d.dispatchEvent(new Event('change')); expect($('uf-utdatert').hidden).toBe(false); expect($('uf-utdatert').textContent).toMatch(/Oppsettet er endret.*Søk på nytt/);
    d.value = '2026-12-05'; d.dispatchEvent(new Event('change')); expect($('uf-utdatert').hidden).toBe(true);
    $('uf-tid').value = '9'; $('uf-tid').dispatchEvent(new Event('change')); expect($('uf-utdatert').hidden).toBe(false); await s.start(); expect($('uf-utdatert').hidden).toBe(true);
  });
});

describe('Utflukt: skjulte deler er skjult (CSS) og oppsettet før søk viser ikke verktøy', () => {
  it('CSS lar `hidden` vinne over display-regler innenfor .uf, og verktøylinjen (filter/sortering) er skjult før det finnes turer', () => {
    const css = fs_.readFileSync('src/style/utflukt.css', 'utf8'); expect(css).toMatch(/\.uf \[hidden\]\{display:none!important\}/);
    skjerm(); expect($('uf-verktøy').hidden).toBe(true); expect($('uf-om').hidden).toBe(true); expect($('uf-utdatert').hidden).toBe(true); expect($('uf-sted').hidden).toBe(true);
  });
});
import fs_ from 'node:fs';

describe('Utflukt: variasjon (topp-N og type) er slått på, og kan overstyres', () => {
  it('søket bruker variasjonVindu 3 som standard i Utflukt, og en eksplisitt verdi vinner (motorens standard er 1)', async () => {
    const sett = []; const lag = () => { const k = kilderMed(stopp(4)); const o = k.retninger; k.retninger = async (st, sc) => { sett.push(sc.utvalg.variasjonVindu); return o(st, sc); }; return k; };
    await skjerm({ lagKilder: lag }).start(); document.body.innerHTML = '<div id="rot"></div>'; rot = $('rot');
    await skjerm({ lagKilder: lag, scenarioVerdier: { utvalg: { ...UBEGR, samtidighet: 1, variasjonVindu: 1 } } }).start(); expect(sett).toEqual([3, 1]);
  });
});

describe('Detaljark for opplevelse (leveranse 1)', () => {
  it('opplevelsene i tidslinjen er knapper; trykk åpner arket for riktig opplevelse, berik får den, Escape lukker og tidslinjen står igjen', async () => {
    const kall = []; const s = skjerm({ berik: async o => { kall.push(o.navn); return { ingress: { tekst: 'Om stedet.', url: 'https://no.wikipedia.org/wiki/X' }, bilde: null }; } });
    $('uf-antall-2').click(); await s.start(); const t = s.tilstand().turer.find(x => x.tidslinje.some(e => e.opplevelse)); s.åpne(t.id);
    const knapper = [...rot.querySelectorAll('.uf-tid-rad--opplevelse button.uf-tid-tittel--knapp')]; expect(knapper.length).toBe(t.tidslinje.filter(e => e.opplevelse).length);
    knapper[1].click(); await new Promise(r => setTimeout(r, 0));
    expect($('uf-ark')).toBeTruthy(); expect($('uf-ark-tittel').textContent).toBe(t.tidslinje.filter(e => e.opplevelse)[1].opplevelse.navn); expect(kall).toEqual([$('uf-ark-tittel').textContent]); expect(rot.textContent).toContain('Om stedet.');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); expect($('uf-ark')).toBeNull(); expect(rot.querySelector('.uf-tid')).toBeTruthy();
  });
});

describe('Navigasjon og kontekst (leveranse 2)', () => {
  it('hvert kollektivledd har «Vis i reiser»; trykk gir start(tur, pakke, etappeId, søktStart) for akkurat det leddet', async () => {
    const kall = []; const s = skjerm({ start: (...a) => kall.push(a) }); await s.start(); const t = s.tilstand().turer.find(x => x.tidslinje.filter(e => e.rute).length >= 2); s.åpne(t.id);
    const knapper = [...rot.querySelectorAll('.uf-tid-rute')]; expect(knapper.map(b => b.dataset.etappe)).toEqual(t.tidslinje.filter(e => e.rute).map(e => e.rute));
    expect(rot.querySelectorAll('.uf-tid-rad--gange .uf-tid-rute, .uf-tid-rad--opplevelse .uf-tid-rute').length).toBe(0);
    knapper[1].click(); expect(kall.length).toBe(1); expect(kall[0][0].id).toBe(t.id); expect(kall[0][2]).toBe(knapper[1].dataset.etappe); expect(kall[0][3]).toMatchObject({ navn: 'Teststopp', lat: START.lat });
  });
  it('trinnhistorikk: åpne og gjennomførbarhet gir én oppføring hver; tilbake går ett trinn via historikken; uten historikk går det direkte', async () => {
    const pushet = [], tilbake = []; const s = skjerm({ pushTrinn: t => { pushet.push(t); return true; }, backTrinn: () => tilbake.push(1) }); await s.start(); const t = s.tilstand().turer[0];
    s.åpne(t.id); expect(pushet).toEqual(['detaljer']); $('uf-sjekk').click(); expect(pushet).toEqual(['detaljer', 'gjennom']);
    $('uf-tilbake').click(); expect(tilbake.length).toBe(1);                      // via nav-historikken, ikke direkte
    s.trinn('detaljer'); expect(s.tilstand().skjerm).toBe('detaljer'); s.trinn('gjennom'); expect(s.tilstand().skjerm).toBe('gjennom'); s.trinn('oppdag'); expect(s.tilstand().skjerm).toBe('oppdag');
    const u = skjerm(); await u.start(); u.åpne(u.tilstand().turer[0].id); $('uf-tilbake').click(); expect(u.tilstand().skjerm).toBe('oppdag');
  });
  it('gjenopprettHistorikk (brikken): legger trinnene opp igjen etter hvilket trinn som er åpent; oppdag legger ingenting', async () => {
    const pushet = []; const s = skjerm({ pushTrinn: t => { pushet.push(t); return true; }, backTrinn: () => {} }); await s.start(); const t = s.tilstand().turer[0];
    s.gjenopprettHistorikk(); expect(pushet).toEqual([]); s.åpne(t.id); pushet.length = 0; s.gjenopprettHistorikk(); expect(pushet).toEqual(['detaljer']);
    $('uf-sjekk').click(); pushet.length = 0; s.gjenopprettHistorikk(); expect(pushet).toEqual(['detaljer', 'gjennom']);
  });
  it('backTrinn som svarer false (ingen trinnoppføring i historikken) gir direkte tilbake, ikke et tapt trykk', async () => {
    const s = skjerm({ pushTrinn: () => true, backTrinn: () => false }); await s.start(); s.åpne(s.tilstand().turer[0].id); $('uf-tilbake').click(); expect(s.tilstand().skjerm).toBe('oppdag');
  });
  it('frem og tilbake mellom Utflukt og reiser mister ingenting: filter, sortering, resultater og åpen tur står igjen', async () => {
    const s = skjerm(); await s.start(); const før = s.tilstand(); expect(før.turer.length).toBeGreaterThan(1);
    s.åpne(før.turer[0].id); s.trinn('oppdag'); s.trinn('detaljer'); const etter = s.tilstand();
    expect(etter.turer.map(x => x.id)).toEqual(før.turer.map(x => x.id)); expect(etter.valgt).toEqual({ id: før.turer[0].id, fraLagret: false }); expect(etter.harStartet).toBe(true); expect($('uf-detalj-tittel').textContent).toBe(før.turer[0].navn);
  });
});

describe('Antall opplevelser og lunsj (leveranse 3b)', () => {
  const sc = []; const kilderFor = () => kilderMed(stopp(4));
  it('standard er 2 opplevelser og lunsj på: gruppen er en radiogruppe, bryteren en switch, begge med riktig tilstand og tilgjengelige navn', () => {
    skjerm(); expect($('uf-antall-1').getAttribute('aria-checked')).toBe('true'); expect($('uf-antall-2').getAttribute('aria-checked')).toBe('false'); expect($('uf-antall-3').getAttribute('aria-checked')).toBe('false');
    expect(rot.querySelector('[role=radiogroup]').getAttribute('aria-labelledby')).toBe('uf-antall-etikett'); expect($('uf-lunsj').getAttribute('role')).toBe('switch'); expect($('uf-lunsj').getAttribute('aria-checked')).toBe('true'); expect($('uf-lunsj-tekst').textContent).toBe('Med lunsj');
  });
  it('valg endrer tilstanden; ugyldig antall ignoreres; bryteren veksler og teksten følger', () => {
    skjerm(); $('uf-antall-3').click(); expect($('uf-antall-3').getAttribute('aria-checked')).toBe('true'); expect($('uf-antall-2').getAttribute('aria-checked')).toBe('false');
    $('uf-antall-1').click(); expect($('uf-antall-1').getAttribute('aria-checked')).toBe('true'); $('uf-lunsj').click(); expect($('uf-lunsj').getAttribute('aria-checked')).toBe('false'); expect($('uf-lunsj-tekst').textContent).toBe('Uten lunsj'); $('uf-lunsj').click(); expect($('uf-lunsj-tekst').textContent).toBe('Med lunsj');
  });
  it('søket bruker valget: scenarioet får antallOpplevelser og måltid, og turene har riktig antall og lunsj', async () => {
    for (const [antall, lunsj] of [[1, true], [3, false], [2, true]]) {
      const s = skjerm(); $('uf-antall-' + antall).click(); if (!lunsj) $('uf-lunsj').click(); await s.start(); const t = s.tilstand();
      expect(t.modell.pakker.length).toBeGreaterThan(0); expect(t.modell.pakker.every(p => p.scenario.antallOpplevelser === antall && p.scenario.måltid === (lunsj ? 'lunsj' : 'ingen'))).toBe(true);
      expect(t.turer.length).toBeGreaterThan(0); expect(t.turer.every(x => x.antallOpplevelser === antall && x.matpauser === (lunsj ? 1 : 0))).toBe(true);
      expect(rot.querySelector('#uf-liste').textContent).toMatch(antall === 1 ? /1 opplevelse/ : new RegExp(antall + ' opplevelser'));
    }
  });
  it('endring etter søk gir «Oppsettet er endret» (som dato/tid) og at du er tilbake på samme oppsett fjerner den; under søk er valgene låst', async () => {
    const s = skjerm(); await s.start(); expect($('uf-utdatert').hidden).toBe(true); $('uf-antall-3').click(); expect($('uf-utdatert').hidden).toBe(false); $('uf-antall-1').click(); expect($('uf-utdatert').hidden).toBe(true);
    $('uf-lunsj').click(); expect($('uf-utdatert').hidden).toBe(false); $('uf-lunsj').click(); expect($('uf-utdatert').hidden).toBe(true);
    const u = skjerm({ lagKilder: () => { const k = kilderFor(); const o = k.retninger; k.retninger = async (...a) => { await new Promise(r => setTimeout(r, 30)); return o(...a); }; return k; } }); const p = u.start(); expect($('uf-antall-1').disabled).toBe(true); expect($('uf-lunsj').disabled).toBe(true); await p; expect($('uf-antall-1').disabled).toBe(false); void sc;
  });
  it('ingen tur skjules: ingen nye filter eller sortering avhenger av antallet, og turdetaljene viser riktig antall ledd', async () => {
    const s = skjerm(); $('uf-antall-3').click(); $('uf-lunsj').click(); await s.start(); const t = s.tilstand().turer.find(x => x.kanStartes); expect(t).toBeTruthy(); s.åpne(t.id);
    expect(rot.querySelectorAll('.uf-tid-rad--opplevelse').length).toBe(3); expect(rot.querySelectorAll('.uf-tid-rad--mat').length).toBe(0); expect(rot.querySelectorAll('.uf-tid-rute').length).toBe(4);
  });
});

import { byggOppslag } from '../../src/views/utflukt/oppslag.js';
describe('Åpningstid-oppslag (lenker der åpningstiden er ukjent)', () => {
  const med = o => () => kilderMed(stopp(4), { stederVed: { A: [{ ...kafé('Pizzabakeren Ulsrud', START, { rawHours: null }), ...o }], P1: [], P2: [] } });
  const turMedMat = async o => { const s = skjerm({ lagKilder: med(o) }); await s.start(); const t = s.tilstand().turer.find(x => x.sjekkliste.some(r => r.nøkkel === 'mat')); expect(t).toBeTruthy(); return { s, t }; };
  it('Gjennomførbarhet: under «Sjekk at stedet er åpent» står nettside, kart og telefon; eksterne lenker åpner i ny fane med noopener, telefon ikke', async () => {
    const { s, t } = await turMedMat({ website: 'https://pizzabakeren.no/ulsrud', phone: '+47 22 12 34 56' }); s.åpne(t.id); $('uf-sjekk').click();
    const rad = rot.querySelector('.uf-sjekk-rad[data-nokkel=mat]'), a = [...rad.querySelectorAll('.uf-oppslag a')]; expect(a.map(x => x.className.match(/--(\w+)/)[1])).toEqual(['nettside', 'kart', 'telefon']);
    expect(a[0].getAttribute('href')).toBe('https://pizzabakeren.no/ulsrud'); expect(a[1].getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Pizzabakeren%20Ulsrud%20/); expect(a[2].getAttribute('href')).toBe('tel:+4722123456');
    for (const x of a.slice(0, 2)) { expect(x.getAttribute('target')).toBe('_blank'); expect(x.getAttribute('rel')).toBe('noopener noreferrer'); expect(x.getAttribute('aria-label')).toMatch(/åpner i ny fane/); } expect(a[2].hasAttribute('target')).toBe(false);
    expect(rad.querySelector('.uf-sjekk-forklaring').compareDocumentPosition(rad.querySelector('.uf-oppslag')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();   // lenkene står UNDER forklaringen
  });
  it('Tidslinjen: lunsjleddet har samme lenker; andre ledd har ingen', async () => {
    const { s, t } = await turMedMat({}); s.åpne(t.id); expect(rot.querySelectorAll('.uf-tid-rad--mat .uf-oppslag a').length).toBe(1);   // uten nettside/telefon: bare kart
    expect(rot.querySelectorAll('.uf-tid-rad:not(.uf-tid-rad--mat):not(.uf-tid-rad--gange) .uf-oppslag').length).toBe(0);   // gange-leddene har egne handlinger (gangruta)
  });
  it('råtekst vises ordrett når åpningstiden ikke kan tolkes', async () => {
    const { s, t } = await turMedMat({ rawHours: 'Mo-Fr sunrise-sunset; PH off' }); s.åpne(t.id); $('uf-sjekk').click(); expect(rot.querySelector('.uf-sjekk-rad[data-nokkel=mat] .uf-oppslag-rå q').textContent).toBe('Mo-Fr sunrise-sunset; PH off');
  });
  it('åpningstid kjent og åpen: ingen oppslag', async () => {
    const s = skjerm({ lagKilder: () => kilderMed(stopp(4), { stederVed: { A: [kafé('Åpen', START, { rawHours: 'Mo-Su 08:00-22:00' })], P1: [], P2: [] } }) }); await s.start(); const t = s.tilstand().turer.find(x => x.kanStartes); s.åpne(t.id); $('uf-sjekk').click(); expect(rot.querySelectorAll('.uf-oppslag').length).toBe(0);
  });
  it('byggOppslag: null uten noe å vise; kart alene; telefon uten target', () => {
    expect(byggOppslag(document, [], null)).toBeNull(); expect(byggOppslag(document, undefined, '')).toBeNull();
    const k = byggOppslag(document, [{ type: 'kart', tekst: 'Se åpningstid i kart', href: 'https://www.google.com/maps/search/?api=1&query=x' }], null); expect(k.querySelectorAll('a')).toHaveLength(1); expect(k.querySelector('.uf-oppslag-rå')).toBeNull();
  });
});

describe('Spisestedark (lunsjen)', () => {
  const med = o => () => kilderMed(stopp(4), { stederVed: { A: [{ ...kafé('Asian Corner', START, { rawHours: 'Mo-Su 08:00-22:00' }), ...o }], P1: [], P2: [] } });
  const åpneTur = async o => { const s = skjerm({ lagKilder: med(o) }); await s.start(); const t = s.tilstand().turer.find(x => x.tidslinje.some(e => e.sted)); expect(t).toBeTruthy(); s.åpne(t.id); return t; };   // ukjent åpningstid gir en usikker tur (kanStartes = false): ikke krev den
  it('lunsjtittelen er en knapp; trykk åpner arket med navn, kjøkken, gange, åpningstid, egenskaper, adresse, lenker og kilde', async () => {
    await åpneTur({ type: 'restaurant', cuisine: 'asian', wheelchair: 'yes', outdoor: true, website: 'https://asiancorner.no', phone: '+47 55 12 34 56', address: 'Fjellveien 2' });
    const knapp = rot.querySelector('.uf-tid-rad--mat button.uf-tid-tittel--knapp'); expect(knapp.textContent).toBe('Asian Corner'); expect(knapp.getAttribute('aria-label')).toMatch(/vis detaljer om spisestedet/); knapp.click();
    expect($('uf-ark-tittel').textContent).toBe('Asian Corner'); const ark = $('uf-ark').textContent;
    expect(ark).toMatch(/asiatisk/); expect(ark).toMatch(/min å gå fra/); expect(ark).toMatch(/Åpent hele lunsjen/); expect(ark).toMatch(/Rullestolvennlig/); expect(ark).toMatch(/Uteservering/); expect(ark).toContain('Fjellveien 2'); expect(ark).toContain('Kilde: OpenStreetMap / Geoapify');
    const a = [...$('uf-ark').querySelectorAll('.uf-oppslag a')]; expect(a.map(x => x.className.match(/--(\w+)/)[1])).toEqual(['nettside', 'kart', 'telefon']); for (const x of a.slice(0, 2)) expect(x.getAttribute('rel')).toBe('noopener noreferrer');
  });
  it('sted med bare navn: ark med åpningstid og kartlenke, uten tomme rader eller «ukjent» for manglende felt', async () => {
    await åpneTur({}); rot.querySelector('.uf-tid-rad--mat button.uf-tid-tittel--knapp').click(); const ark = $('uf-ark');
    expect(ark.querySelectorAll('.uf-oppslag a')).toHaveLength(1); expect(ark.querySelector('.uf-egenskaper:not(.uf-hvorfor)')).toBeNull(); expect(ark.querySelector('.uf-hvorfor').textContent).toBe('Begrenset informasjon tilgjengelig'); /* v1.218.743: én ærlig linje i stedet for ingenting */ expect(ark.textContent).not.toMatch(/ukjent/i); expect(ark.querySelectorAll('li').length).toBeLessThanOrEqual(5);   // gange, opphold, åpningstid (+ ev. type)
  });
  it('ukjent åpningstid: arket sier det, viser råteksten ordrett og har kartlenken; Escape og lukkeknapp lukker; tidslinjen står igjen', async () => {
    await åpneTur({ rawHours: 'Mo-Fr sunrise-sunset; PH off' }); rot.querySelector('.uf-tid-rad--mat button.uf-tid-tittel--knapp').click();
    expect($('uf-ark').textContent).toMatch(/Åpningstid ukjent/); expect($('uf-ark').querySelector('.uf-oppslag-rå q').textContent).toBe('Mo-Fr sunrise-sunset; PH off');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); expect($('uf-ark')).toBeNull(); expect(rot.querySelector('.uf-tid')).toBeTruthy();
    rot.querySelector('.uf-tid-rad--mat button.uf-tid-tittel--knapp').click(); $('uf-ark-lukk').click(); expect($('uf-ark')).toBeNull();
  });
  it('andre ledd er uendret: opplevelsene åpner fortsatt sitt ark, og gange/transport har ingen tittelknapp', async () => {
    await åpneTur({}); expect(rot.querySelectorAll('.uf-tid-rad--opplevelse button.uf-tid-tittel--knapp').length).toBeGreaterThan(0); expect(rot.querySelectorAll('.uf-tid-rad--gange button.uf-tid-tittel--knapp, .uf-tid-rad--transport button.uf-tid-tittel--knapp').length).toBe(0);
  });
});

describe('Fortsett utflukten etter omlasting (leveranse: konteksten overlever en nettside)', () => {
  const kilder = o => () => kilderMed(stopp(4), { stederVed: { A: [{ ...kafé('Mamma Pizza', START, { rawHours: 'Mo-Su 08:00-22:00' }), website: 'https://mammapizza.no', phone: '+47 55 12 34 56', ...o }], P1: [], P2: [] } });
  const åpneMedArk = async (ekstra = {}) => { const lagret = []; const s = skjerm({ lagKilder: kilder(ekstra), fortsett: { lagre: x => lagret.push(JSON.parse(JSON.stringify(x))) } }); await s.start(); const t = s.tilstand().turer.find(x => x.tidslinje.some(e => e.sted)); s.åpne(t.id); return { s, t, lagret }; };
  it('trykk på ekstern lenke (nettside) eller ring lagrer synkront: oppsett, den åpne turen med pakke, trinn, fane og åpent ark — ikke resultatlisten', async () => {
    const { t, lagret } = await åpneMedArk(); rot.querySelector('.uf-tid-rad--mat button.uf-tid-tittel--knapp').click();
    const nett = $('uf-ark').querySelector('a[href="https://mammapizza.no/"]'); nett.addEventListener('click', e => e.preventDefault()); nett.click();
    expect(lagret).toHaveLength(1); expect(lagret[0]).toMatchObject({ valgt: { id: t.id, fraLagret: false }, trinn: 'detaljer', fane: 'tidslinje', ark: { type: 'mat', navn: 'Mamma Pizza' }, oppsett: { antall: 1, lunsj: true } });
    expect(lagret[0].pakke.id).toBe(t.id); expect(lagret[0].pakke.etapper.length).toBeGreaterThan(3); expect(Object.keys(lagret[0]).sort()).toEqual(['ark', 'fane', 'oppsett', 'pakke', 'trinn', 'valgt']);
    const tel = $('uf-ark').querySelector('a[href^="tel:"]'); tel.addEventListener('click', e => e.preventDefault()); tel.click(); expect(lagret).toHaveLength(2);
  });
  it('ingenting lagres uten åpen tur (Oppdag) og ikke for interne knapper', async () => {
    const lagret = []; const s = skjerm({ fortsett: { lagre: x => lagret.push(x) } }); await s.start(); s.lagreFortsett(); expect(lagret).toHaveLength(0);
    const t = s.tilstand().turer[0]; s.åpne(t.id); rot.querySelector('.uf-tid-tittel--knapp')?.click(); $('uf-sjekk').click(); expect(lagret).toHaveLength(0);   // «Sjekk» er en intern knapp
    s.lagreFortsett(); expect(lagret).toHaveLength(1); expect(lagret[0].trinn).toBe('gjennom');   // siden skjules mens turen er åpen
  });
  it('tilbake på Oppdag etter å ha sett på en tur: ingenting lagres (brukeren er ikke lenger «inne» i turen)', async () => {
    const lagret = []; const s = skjerm({ fortsett: { lagre: x => lagret.push(x) } }); await s.start(); s.åpne(s.tilstand().turer[0].id); $('uf-tilbake').click(); expect(s.tilstand().skjerm).toBe('oppdag'); s.lagreFortsett(); expect(lagret).toHaveLength(0);
  });
  it('REPRODUSERT: en ny skjerm (omlasting) står på Oppdag uten tur; gjenopprett(snapshot) gir samme tur, trinn og ark igjen', async () => {
    const { t, lagret } = await åpneMedArk(); rot.querySelector('.uf-tid-rad--mat button.uf-tid-tittel--knapp').click(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); rot.querySelector('.uf-tid-rad--mat button.uf-tid-tittel--knapp').click();
    const a = $('uf-ark').querySelector('a'); a.addEventListener('click', e => e.preventDefault()); a.click(); const snap = lagret[0];
    document.body.innerHTML = '<div id="rot"></div>'; rot = $('rot'); const kall = [];
    const ny = skjerm({ start: (...x) => kall.push(x) }); expect(ny.tilstand().skjerm).toBe('oppdag'); expect(ny.tilstand().turer).toHaveLength(0); expect($('uf-detalj-tittel')).toBeNull();   // slik står det i dag etter omlasting
    expect(ny.kanGjenopprette(snap)).toBe(true); expect(ny.gjenopprett(snap)).toBe(true);
    expect(ny.tilstand()).toMatchObject({ skjerm: 'detaljer', valgt: { id: t.id, fraLagret: false } }); expect($('uf-detalj-tittel').textContent).toBe(t.navn); expect($('uf-ark-tittel').textContent).toBe('Mamma Pizza');
    $('uf-ark-lukk').click(); rot.querySelector('.uf-tid-rute').click(); expect(kall).toHaveLength(1); expect(kall[0][1].id).toBe(t.id); expect(kall[0][2]).toBe('E1');   // «Vis i reiser» virker (pakken er med)
    $('uf-tilbake').click(); expect(ny.tilstand().skjerm).toBe('oppdag'); expect($('uf-start').textContent).toBe('Finn dagsturer');   // tilbake: Oppdag, ingen gamle resultater påstått
  });
  it('oppsettet gjenopprettes (dato, tid, antall, lunsj, startsted) og ugyldige verdier ignoreres', async () => {
    const { lagret } = await åpneMedArk(); const snap = { ...lagret.length ? lagret[0] : null }; void snap;
    const l = []; const s = skjerm({ lagKilder: kilder({}), fortsett: { lagre: x => l.push(JSON.parse(JSON.stringify(x))) } }); $('uf-antall-3').click(); $('uf-lunsj').click(); await s.start(); s.åpne(s.tilstand().turer[0].id); s.lagreFortsett();
    document.body.innerHTML = '<div id="rot"></div>'; rot = $('rot'); const ny = skjerm(); ny.gjenopprett({ ...l[0], oppsett: { ...l[0].oppsett, antall: 9, lunsj: 'x', dato: 'ikke-dato' } }); $('uf-tilbake').click();
    expect($('uf-antall-1').getAttribute('aria-checked')).toBe('true'); expect($('uf-lunsj').getAttribute('aria-checked')).toBe('true');
    // (ugyldige verdier ignorert: standard står)
    document.body.innerHTML = '<div id="rot"></div>'; rot = $('rot'); const ny2 = skjerm(); ny2.gjenopprett(l[0]); $('uf-tilbake').click();
    expect($('uf-antall-3').getAttribute('aria-checked')).toBe('true'); expect($('uf-lunsj').getAttribute('aria-checked')).toBe('false'); expect($('uf-fra').textContent).toMatch(/Teststopp/);
  });
  it('rutetidene er passert (kontroll.gyldigTil): turen står som «må sjekkes på nytt», ikke som bekreftet', async () => {
    const { lagret, s } = await åpneMedArk(); s.lagreFortsett(); const snap = JSON.parse(JSON.stringify(lagret[0] || { })); void snap;
    const l = []; const s2 = skjerm({ lagKilder: kilder({}), fortsett: { lagre: x => l.push(JSON.parse(JSON.stringify(x))) } }); await s2.start(); s2.åpne(s2.tilstand().turer.find(x => x.kanStartes).id); s2.lagreFortsett();
    const gammel = { ...l[0], pakke: { ...l[0].pakke, kontroll: { ...l[0].pakke.kontroll, gyldigTil: '2000-01-01T00:00:00.000Z' } } };
    document.body.innerHTML = '<div id="rot"></div>'; rot = $('rot'); const ny = skjerm(); ny.gjenopprett(gammel); expect(ny.tilstand().turer[0].kanStartes).toBe(false); expect(ny.tilstand().turer[0].status).not.toBe('gjennomførbar');
  });
  it('gjennomførbarhet-trinnet gjenopprettes; ugyldig snapshot gjenopprettes ikke og lar Oppdag stå', async () => {
    const l = []; const s = skjerm({ fortsett: { lagre: x => l.push(JSON.parse(JSON.stringify(x))) } }); await s.start(); s.åpne(s.tilstand().turer[0].id); $('uf-sjekk').click(); s.lagreFortsett();
    document.body.innerHTML = '<div id="rot"></div>'; rot = $('rot'); const ny = skjerm(); expect(ny.gjenopprett(l[0])).toBe(true); expect(ny.tilstand().skjerm).toBe('gjennom'); expect($('uf-banner')).toBeTruthy();
    document.body.innerHTML = '<div id="rot"></div>'; rot = $('rot'); const ny2 = skjerm(); for (const dårlig of [null, {}, { pakke: {} }, { pakke: { id: 'x', etapper: 'ikke-liste' } }]) { expect(ny2.kanGjenopprette(dårlig)).toBe(false); expect(ny2.gjenopprett(dårlig)).toBe(false); } expect(ny2.tilstand().skjerm).toBe('oppdag');
  });
});

import { gangRuter, turPunkter } from '../../src/views/utflukt/kart.js';
describe('Gangruta på kartet (Vis på kartet + Åpne i kartapp)', () => {
  const åpneTur = async (o = {}) => { const kart = []; const s = skjerm({ lagKart: (...a) => kart.push(a), ...o }); await s.start(); const t = s.tilstand().turer.find(x => x.tidslinje.some(e => e.gange && e.gange.rute)); expect(t).toBeTruthy(); s.åpne(t.id); return { s, t, kart }; };
  it('hvert gange-ledd med målt rute har «Vis på kartet» og «Åpne i kartapp» (ny fane, noopener); andre ledd har ingen', async () => {
    const { t } = await åpneTur(); const gange = [...rot.querySelectorAll('.uf-tid-rad--gange')], medRute = t.tidslinje.filter(e => e.gange && e.gange.rute).length;
    expect(gange.length).toBeGreaterThan(0); expect(rot.querySelectorAll('.uf-lenkeknapp--vis').length).toBe(medRute);
    const a = rot.querySelector('.uf-tid-rad--gange a.uf-lenkeknapp--gangrute'); expect(a.textContent).toBe('Åpne i kartapp'); expect(a.getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&origin=.*&destination=.*&travelmode=walking$/); expect(a.getAttribute('target')).toBe('_blank'); expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    expect(rot.querySelectorAll('.uf-tid-rad:not(.uf-tid-rad--gange) .uf-lenkeknapp--vis, .uf-tid-rad:not(.uf-tid-rad--gange) .uf-lenkeknapp--gangrute').length).toBe(0); expect(rot.textContent).toMatch(/Kartappen beregner sin egen rute og tid/);
  });
  it('«Vis på kartet» bytter til Kart-fanen og gir kartet akkurat det leddet som fokus; Tidslinje-fanen nullstiller fokus', async () => {
    const { t, kart } = await åpneTur(); const i = t.tidslinje.findIndex(e => e.gange && e.gange.rute); const knapp = rot.querySelectorAll('.uf-tid-rad')[i].querySelector('.uf-lenkeknapp--vis'); knapp.click();
    expect($('uf-fane-kart').getAttribute('aria-selected')).toBe('true'); expect(kart.at(-1)[3]).toEqual({ fokus: i, sted: null, stil: 'topo' }); expect($('uf-kart')).toBeTruthy();
    $('uf-fane-tidslinje').click(); $('uf-fane-kart').click(); expect(kart.at(-1)[3]).toEqual({ fokus: null, sted: null, stil: 'topo' });
  });
  it('gangRuter: bare ledd med målt rute; turPunkter: alle opplevelser (1–3) med lunsj etter første', async () => {
    const { t } = await åpneTur(); const r = gangRuter(t); expect(r.length).toBe(t.tidslinje.filter(e => e.gange && e.gange.rute).length); expect(r.every(x => x.rute.length >= 2 && Number.isFinite(x.rute[0][0]))).toBe(true);
    expect(gangRuter({ tidslinje: [{ gange: { rute: null } }, {}, { gange: { rute: [[1, 2], [3, 4]], meter: 5, min: 1 } }] })).toEqual([{ i: 2, rute: [[1, 2], [3, 4]], meter: 5, min: 1 }]); expect(gangRuter(null)).toEqual([]);
    const tre = { etapper: [{ fra: { lat: 1, lon: 1 }, type: 'kollektiv', rolle: 'utreise' }, { type: 'kollektiv', rolle: 'retur', til: { lat: 9, lon: 9 } }], opplevelser: [1, 2, 3].map(n => ({ navn: 'O' + n, koordinat: { lat: n, lon: n } })), måltid: { navn: 'M', koordinat: { lat: 5, lon: 5 } } };
    expect(turPunkter(tre).map(x => x.nøkkel)).toEqual(['start', 'opplevelse', 'lunsj', 'opplevelse', 'opplevelse', 'hjem']);
  });
  it('uten målt rute (null) finnes «Åpne i kartapp», men ingen «Vis på kartet» og ingen oppdiktet linje', async () => {
    const s = skjerm({ lagKart: () => {} }); await s.start(); const t = s.tilstand().turer[0]; const uten = { ...t, tidslinje: t.tidslinje.map(e => (e.gange ? { ...e, gange: { ...e.gange, rute: null } } : e)) };
    expect(gangRuter(uten)).toEqual([]); expect(uten.tidslinje.some(e => e.gange && e.gange.lenke)).toBe(true);
  });
});

import { byggDetaljer } from '../../src/views/utflukt/detaljer.js';
describe('Gange-handlinger uten målt rute (DOM)', () => {
  it('uten rute: ingen «Vis på kartet», men «Åpne i kartapp» står; uten lenke: ingen kartapp-handling', async () => {
    const s = skjerm(); await s.start(); const t = s.tilstand().turer[0], h = { onTilbake() {}, onLagre() {}, onSjekk() {}, onFane() {} };
    const uten = { ...t, tidslinje: t.tidslinje.map(e => (e.gange ? { ...e, gange: { ...e.gange, rute: null } } : e)) }; byggDetaljer(document, rot, uten, {}, h);
    expect(rot.querySelectorAll('.uf-lenkeknapp--vis')).toHaveLength(0); expect(rot.querySelectorAll('.uf-lenkeknapp--gangrute').length).toBeGreaterThan(0);
    const ingen = { ...t, tidslinje: t.tidslinje.map(e => (e.gange ? { ...e, gange: { ...e.gange, lenke: null } } : e)) }; byggDetaljer(document, rot, ingen, {}, h); expect(rot.querySelectorAll('.uf-lenkeknapp--gangrute')).toHaveLength(0); expect(rot.querySelectorAll('.uf-lenkeknapp--vis').length).toBeGreaterThan(0); expect(rot.textContent).not.toMatch(/Kartappen beregner/);
  });
});

describe('Opplevelser og lunsj: Vis på kartet + Åpne i kartapp', () => {
  const åpne = async (o = {}) => { const kart = []; const s = skjerm({ lagKart: (...a) => kart.push(a), ...o }); await s.start(); const t = s.tilstand().turer.find(x => x.tidslinje.some(e => e.opplevelse && e.opplevelse.koordinat) && x.tidslinje.some(e => e.sted)); expect(t).toBeTruthy(); s.åpne(t.id); return { s, t, kart }; };
  it('modellen: opplevelse og lunsj bærer koordinat og kartLenke fra samme data (navn + koordinat i lenken)', async () => {
    const { t } = await åpne(); for (const e of t.tidslinje.filter(x => x.opplevelse || x.sted)) { const x = e.opplevelse || e.sted; if (!x.koordinat) { expect(x.kartLenke).toBeNull(); continue; } const q = new URL(x.kartLenke.href).searchParams.get('query'); expect(q).toBe(`${x.navn} ${+x.koordinat.lat.toFixed(5)},${+x.koordinat.lon.toFixed(5)}`); expect(x.kartLenke.type).toBe('sted'); }
  });
  it('raden: «Vis på kartet» og «Åpne i kartapp» på hver opplevelse og lunsj med koordinat; ingen på andre rader', async () => {
    const { t } = await åpne(); const stedene = t.tidslinje.filter(e => (e.opplevelse || e.sted) && (e.opplevelse || e.sted).koordinat).length; expect(stedene).toBeGreaterThan(1);
    expect(rot.querySelectorAll('.uf-sted-handlinger .uf-lenkeknapp--stedvis')).toHaveLength(stedene); const a = rot.querySelector('.uf-sted-handlinger a.uf-lenkeknapp--sted'); expect(a.textContent).toBe('Åpne i kartapp'); expect(a.getAttribute('target')).toBe('_blank'); expect(a.getAttribute('rel')).toBe('noopener noreferrer'); expect(a.getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\/search\//);
    expect(rot.querySelectorAll('.uf-tid-rad--transport .uf-sted-handlinger, .uf-tid-rad--gange .uf-sted-handlinger')).toHaveLength(0);
  });
  it('«Vis på kartet» på en opplevelse: Kart-fanen med akkurat det stedet som fokus; Tidslinje-fanen nullstiller', async () => {
    const { t, kart } = await åpne(); const i = t.tidslinje.findIndex(e => e.opplevelse && e.opplevelse.koordinat); rot.querySelectorAll('.uf-tid-rad')[i].querySelector('.uf-sted-handlinger .uf-lenkeknapp--stedvis').click();
    expect($('uf-fane-kart').getAttribute('aria-selected')).toBe('true'); expect(kart.at(-1)[3]).toEqual({ fokus: null, sted: { nøkkel: 'opplevelse', navn: t.tidslinje[i].opplevelse.navn }, stil: 'topo' });
    $('uf-fane-tidslinje').click(); $('uf-fane-kart').click(); expect(kart.at(-1)[3]).toEqual({ fokus: null, sted: null, stil: 'topo' });
  });
  it('«Vis på kartet» på lunsjen gir nøkkel «lunsj»', async () => {
    const { t, kart } = await åpne(); const i = t.tidslinje.findIndex(e => e.sted && e.sted.koordinat); rot.querySelectorAll('.uf-tid-rad')[i].querySelector('.uf-sted-handlinger .uf-lenkeknapp--stedvis').click(); expect(kart.at(-1)[3].sted).toEqual({ nøkkel: 'lunsj', navn: t.tidslinje[i].sted.navn });
  });
  it('arkene: samme to handlinger; «Vis på kartet» lukker arket og viser kartet med stedet', async () => {
    const { t, kart } = await åpne({ berik: async () => null }); const i = t.tidslinje.findIndex(e => e.opplevelse && e.opplevelse.koordinat);
    rot.querySelectorAll('.uf-tid-rad')[i].querySelector('.uf-tid-tittel--knapp').click(); const ark = $('uf-ark'); expect(ark.querySelector('a.uf-lenkeknapp--sted').textContent).toBe('Åpne i kartapp'); ark.querySelector('.uf-lenkeknapp--stedvis').click();
    expect($('uf-ark')).toBeNull(); expect($('uf-fane-kart').getAttribute('aria-selected')).toBe('true'); expect(kart.at(-1)[3].sted).toEqual({ nøkkel: 'opplevelse', navn: t.tidslinje[i].opplevelse.navn });
    const j = t.tidslinje.findIndex(e => e.sted && e.sted.koordinat); $('uf-fane-tidslinje').click(); rot.querySelectorAll('.uf-tid-rad')[j].querySelector('.uf-tid-tittel--knapp').click(); const ma = $('uf-ark'); expect(ma.querySelector('a.uf-lenkeknapp--sted')).toBeTruthy(); ma.querySelector('.uf-lenkeknapp--stedvis').click(); expect(kart.at(-1)[3].sted.nøkkel).toBe('lunsj');
  });
  it('«Vis på kartet» fra arket nullstiller arkets tilstand: «fortsett»-snapshotet åpner ikke arket igjen ved retur', async () => {
    const lagret = []; const { s, t } = await åpne({ berik: async () => null, fortsett: { lagre: x => lagret.push(JSON.parse(JSON.stringify(x))) } }); const i = t.tidslinje.findIndex(e => e.opplevelse && e.opplevelse.koordinat), j = t.tidslinje.findIndex(e => e.sted && e.sted.koordinat);
    for (const rad of [i, j]) { $('uf-fane-tidslinje').click(); rot.querySelectorAll('.uf-tid-rad')[rad].querySelector('.uf-tid-tittel--knapp').click(); s.lagreFortsett(); expect(lagret.at(-1).ark).toBeTruthy(); $('uf-ark').querySelector('.uf-lenkeknapp--stedvis').click(); expect($('uf-ark')).toBeNull(); s.lagreFortsett(); expect(lagret.at(-1).ark).toBeNull(); expect(lagret.at(-1).fane).toBe('kart'); }
  });
  it('uten koordinat: ingen «Vis på kartet» og ingen kartapp-lenke, hverken på raden eller i arket', async () => {
    const s = skjerm({ lagKart: () => {} }); await s.start(); const t = s.tilstand().turer[0], h = { onTilbake() {}, onLagre() {}, onSjekk() {}, onFane() {} };
    const uten = { ...t, tidslinje: t.tidslinje.map(e => ({ ...e, ...(e.opplevelse ? { opplevelse: { ...e.opplevelse, koordinat: null, kartLenke: null } } : {}), ...(e.sted ? { sted: { ...e.sted, koordinat: null, kartLenke: null } } : {}) })) };
    byggDetaljer(document, rot, uten, {}, h); expect(rot.querySelectorAll('.uf-sted-handlinger')).toHaveLength(0);
    byggOpplevelseArk(document, rot, { navn: 'X', etikett: 'e', fakta: [], gåMin: null, oppholdMin: 0, åpning: null, koordinat: null, kartLenke: null }, { onKart() {} }); expect($('uf-ark').querySelector('.uf-lenkeknapp--stedvis, .uf-lenkeknapp--sted')).toBeNull();
    byggMatArk(document, rot, { navn: 'M', oppholdMin: 0, åpning: {}, egenskaper: [], lenker: [], koordinat: null, kartLenke: null }, { onKart() {} }); expect($('uf-ark').querySelector('.uf-lenkeknapp--stedvis, .uf-lenkeknapp--sted')).toBeNull();
  });
});
import { byggOpplevelseArk } from '../../src/views/utflukt/opplevelseark.js';
import { byggMatArk } from '../../src/views/utflukt/matark.js';

import { datoTekst, klokkeTekst } from '../../src/pakker/turmodell.js';
describe('Dato og vær på kortene, kreditt som ikke skjuler', () => {
  it('standard antall opplevelser er 1 (valg, søk og scenario)', async () => {
    const s = skjerm(); expect($('uf-antall-1').getAttribute('aria-checked')).toBe('true'); await s.start(); expect(s.tilstand().modell.pakker.every(p => p.scenario.antallOpplevelser === 1)).toBe(true);
  });
  it('datoTekst: «lør. 5. des.» i norsk tid; null uten gyldig tid', () => {
    expect(datoTekst(Date.parse('2026-12-05T09:00:00Z'))).toBe('lør. 5. des.'); expect(datoTekst(Date.parse('2026-12-05T23:30:00Z'))).toBe('søn. 6. des.');   // 00:30 norsk tid neste dag
    for (const x of [undefined, null, 'x', NaN]) expect(datoTekst(x)).toBeNull();
  });
  it('turen bærer datoen fra første etappes starttid; kortet og heroen viser den som første metapunkt', async () => {
    const s = skjerm({ hentVær: async () => null }); await s.start(); const t = s.tilstand().turer[0]; expect(t.dato).toMatch(/^\S+\. \d{1,2}\. \S+\.$/);
    expect(rot.querySelector('.uf-kort .uf-meta li').textContent).toContain(t.dato); s.åpne(t.id); expect(rot.querySelector('.uf-detalj-over .uf-meta li').textContent).toContain(t.dato);
  });
  it('uten dato: ingen datopunkt (ingen gjetting)', async () => {
    const s = skjerm({ hentVær: async () => null }); await s.start(); const t = { ...s.tilstand().turer[0], dato: null }; byggDetaljer(document, rot, t, {}, { onTilbake() {}, onLagre() {}, onSjekk() {}, onFane() {} }); expect(rot.querySelector('.uf-detalj-over .uf-meta').textContent).not.toMatch(/\d{1,2}\. \S+\./);
  });
  it('værkortet over tidslinja: viser datoen og værtekst fra hentVær (første opplevelses sted, turens starttid); «ikke tilgjengelig» uten svar', async () => {
    const kall = []; const s = skjerm({ hentVær: async (lat, lon, tid) => { kall.push([lat, lon, tid]); return { temp: 6.4, precip: 0.2, råd: 'lett jakke' }; } }); await s.start(); const t = s.tilstand().turer[0]; s.åpne(t.id);
    await new Promise(r => setTimeout(r, 0)); const kort = $('uf-vær-detalj').closest('.uf-vaer-kort'); expect(kort).toBeTruthy(); expect(kort.textContent).toContain(t.dato); expect(kort.textContent).toContain('6°'); expect(kort.textContent).toContain('nedbør 0,2 mm'); expect(kort.textContent).toContain('lett jakke');
    expect(kall).toHaveLength(1); const p = s.tilstand().modell.pakker.find(x => x.id === t.id); expect(kall[0][0]).toBe(p.opplevelser[0].koordinat.lat); expect(kall[0][2]).toBe(p.etapper[0].start);
    expect(rot.querySelector('.uf-vaer-kort').compareDocumentPosition($('uf-fane-tidslinje')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();   // over fanene/tidslinja
    document.body.innerHTML = '<div id="rot"></div>'; rot = $('rot'); const u = skjerm({ hentVær: async () => null }); await u.start(); u.åpne(u.tilstand().turer[0].id); await new Promise(r => setTimeout(r, 0)); expect($('uf-vær-detalj').textContent).toMatch(/ikke tilgjengelig/);
  });
  it('fanebytte bygger skjermen på nytt uten nytt værkall: værkortet er fylt igjen, og kallet gjøres bare én gang pr. tur', async () => {
    let n = 0; const s = skjerm({ hentVær: async () => { n++; return { temp: 3, precip: 0, råd: 'varm jakke' }; } }); await s.start(); s.åpne(s.tilstand().turer[0].id); await new Promise(r => setTimeout(r, 0));
    $('uf-fane-kart').click(); $('uf-fane-tidslinje').click(); await new Promise(r => setTimeout(r, 0)); expect(n).toBe(1); expect($('uf-vær-detalj').textContent).toContain('varm jakke');
  });
  it('et sent værsvar etter at brukeren har forlatt turen endrer ingenting', async () => {
    let ferdig; const s = skjerm({ hentVær: () => new Promise(r => { ferdig = r; }) }); await s.start(); s.åpne(s.tilstand().turer[0].id); $('uf-tilbake').click(); await new Promise(r => setTimeout(r, 0)); ferdig({ temp: 1, precip: 0, råd: 'x' }); await new Promise(r => setTimeout(r, 0)); expect($('uf-vær-detalj')).toBeNull();
  });
  it('fotokreditten står i tekstoverlegget (i flyten, under metaene), ikke oppå bildet', async () => {
    const s = skjerm({ hentVær: async () => null }); await s.start(); const t = { ...s.tilstand().turer[0], bilde: { fil: 'y.jpg' } };
    byggDetaljer(document, rot, t, {}, { onTilbake() {}, onLagre() {}, onSjekk() {}, onFane() {}, hentKreditt: async () => ({ url: 'https://x/y.jpg', side: 'https://s', fotograf: 'Ola', lisens: 'CC0' }) }); expect(rot.querySelector('.uf-kreditering')).toBeNull(); await new Promise(r => setTimeout(r, 5)); expect(rot.querySelector('.uf-kreditering').textContent).toBe('Foto: Ola · CC0'); const k = rot.querySelector('.uf-kreditering'); expect(k).toBeTruthy(); expect(k.closest('.uf-detalj-over')).toBeTruthy(); expect(k.closest('.uf-bilde')).toBeNull();
    expect(rot.querySelector('.uf-detalj-over .uf-meta').compareDocumentPosition(k) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(); expect(k.querySelector('a').getAttribute('rel')).toBe('noopener noreferrer');
  });
});

describe('Start og slutt på kortene', () => {
  it('klokkeTekst: HH:MM i norsk tid fra ms eller ISO; null uten gyldig tid', () => {
    expect(klokkeTekst(Date.parse('2026-12-05T09:15:00Z'))).toBe('10:15'); expect(klokkeTekst('2026-07-05T09:15:00Z')).toBe('11:15'); expect(klokkeTekst(Date.parse('2026-12-05T23:05:00Z'))).toBe('00:05');
    for (const x of [undefined, null, 'x', NaN]) expect(klokkeTekst(x)).toBeNull();
  });
  it('turen bærer start (første etappes start) og slutt (siste etappes slutt); kortet og heroen viser «start–slutt» foran varigheten', async () => {
    const s = skjerm({ hentVær: async () => null }); await s.start(); const t = s.tilstand().turer[0], p = s.tilstand().modell.pakker.find(x => x.id === t.id);
    expect(t.start).toBe(klokkeTekst(p.etapper[0].start)); expect(t.slutt).toBe(klokkeTekst(p.etapper.at(-1).slutt)); expect(t.start).toMatch(/^\d\d:\d\d$/); expect(t.slutt).toMatch(/^\d\d:\d\d$/);
    const tekst = `${t.start}–${t.slutt}`; expect(rot.querySelector('.uf-kort .uf-meta').textContent).toContain(tekst); s.åpne(t.id); expect(rot.querySelector('.uf-detalj-over .uf-meta').textContent).toContain(tekst);
  });
  it('uten start eller slutt: ingen oppdiktet tid, bare varigheten', async () => {
    const s = skjerm({ hentVær: async () => null }); await s.start(); const t = { ...s.tilstand().turer[0], start: null, slutt: null }; byggDetaljer(document, rot, t, {}, { onTilbake() {}, onLagre() {}, onSjekk() {}, onFane() {} });
    const m = rot.querySelector('.uf-detalj-over .uf-meta').textContent; expect(m).not.toMatch(/\d\d:\d\d/); expect(m).toContain(t.varighetTekst);
  });
});

describe('Kartstil: standard eller topografisk (Kartverket) på Utflukt-kartet', () => {
  beforeEach(() => { storage.remove('t.utfluktKartstil'); });
  it('Kart-fanen har en radiogruppe «Kartstil» (Standard / Topografisk); en tur uten natur-preg har standard valgt og kartet tegnes med stil «standard»', async () => {
    storage.set('t.utfluktKartstil', 'standard'); const kart = []; const s = skjerm({ lagKart: (...a) => kart.push(a), hentVær: async () => null }); await s.start(); s.åpne(s.tilstand().turer[0].id); $('uf-fane-kart').click();
    const g = rot.querySelector('#uf-panel-kart [role=radiogroup]'); expect(g.getAttribute('aria-label')).toBe('Kartstil'); const r = [...g.querySelectorAll('[role=radio]')]; expect(r.map(x => x.textContent)).toEqual(['Standard', 'Topografisk']);
    expect(r.map(x => x.getAttribute('aria-checked'))).toEqual(['true', 'false']); expect(kart.at(-1)[3].stil).toBe('standard'); expect(rot.querySelector('#uf-panel-kart').textContent).not.toMatch(/© Kartverket/);
  });
  it('«Topografisk» huskes, tegner kartet på nytt med stil «topo» (fokus beholdes) og viser kilde og dekning; «Standard» tilbake', async () => {
    storage.set('t.utfluktKartstil', 'standard'); const kart = []; const s = skjerm({ lagKart: (...a) => kart.push(a), hentVær: async () => null }); await s.start(); const t = s.tilstand().turer[0]; s.åpne(t.id);
    const i = t.tidslinje.findIndex(e => e.opplevelse && e.opplevelse.koordinat); rot.querySelectorAll('.uf-tid-rad')[i].querySelector('.uf-sted-handlinger .uf-lenkeknapp--stedvis').click();
    rot.querySelector('#uf-panel-kart [role=radio]:nth-child(2)').click(); expect(storage.get('t.utfluktKartstil')).toBe('topo'); expect(kart.at(-1)[3]).toEqual({ fokus: null, sted: { nøkkel: 'opplevelse', navn: t.tidslinje[i].opplevelse.navn }, stil: 'topo' });
    expect($('uf-fane-kart').getAttribute('aria-selected')).toBe('true'); expect([...rot.querySelectorAll('#uf-panel-kart [role=radio]')].map(x => x.getAttribute('aria-checked'))).toEqual(['false', 'true']);
    expect(rot.querySelector('#uf-panel-kart').textContent).toMatch(/© Kartverket.*dekker Norge/i);
    rot.querySelector('#uf-panel-kart [role=radio]:nth-child(1)').click(); expect(storage.get('t.utfluktKartstil')).toBe('standard'); expect(kart.at(-1)[3].stil).toBe('standard');
  });
  it('valget følger med til neste tur og neste åpning', async () => {
    storage.set('t.utfluktKartstil', 'topo'); const kart = []; const s = skjerm({ lagKart: (...a) => kart.push(a), hentVær: async () => null }); await s.start(); s.åpne(s.tilstand().turer[0].id); $('uf-fane-kart').click(); expect(kart.at(-1)[3].stil).toBe('topo');
  });
});

describe('Topografisk kart er standard for turrute-turer', () => {
  beforeEach(() => { storage.remove('t.utfluktKartstil'); });
  const åpneKart = async () => { const kart = []; const s = skjerm({ lagKart: (...a) => kart.push(a), hentVær: async () => null }); await s.start(); const t = s.tilstand().turer.find(x => x.filter.includes('natur')); expect(t).toBeTruthy(); s.åpne(t.id); $('uf-fane-kart').click(); return { kart, t }; };
  it('en turrute-tur åpner kartet med topo valgt og tegnet som topo, uten at noe er lagret; kilden står under kartet', async () => {
    const { kart } = await åpneKart(); expect(kart.at(-1)[3].stil).toBe('topo'); expect([...rot.querySelectorAll('#uf-panel-kart [role=radio]')].map(x => x.getAttribute('aria-checked'))).toEqual(['false', 'true']); expect(storage.get('t.utfluktKartstil')).toBeNull(); expect(rot.querySelector('#uf-panel-kart').textContent).toMatch(/© Kartverket/);
  });
  it('en annen tur (uten natur-preg) får standardkartet', async () => {
    const s = skjerm({ lagKart: () => {}, hentVær: async () => null }); await s.start(); const t = { ...s.tilstand().turer[0], filter: ['kultur'] }; byggDetaljer(document, rot, t, { fane: 'kart', kartstil: kartstilFor(t, lesKartstil()) }, { onTilbake() {}, onLagre() {}, onSjekk() {}, onFane() {} });
    expect([...rot.querySelectorAll('#uf-panel-kart [role=radio]')].map(x => x.getAttribute('aria-checked'))).toEqual(['true', 'false']);
  });
  it('brukerens valg «Standard» overstyrer og huskes', async () => {
    const { kart } = await åpneKart(); rot.querySelector('#uf-panel-kart [role=radio]:nth-child(1)').click(); expect(storage.get('t.utfluktKartstil')).toBe('standard'); expect(kart.at(-1)[3].stil).toBe('standard');
  });
});
import { kartstilFor, lesKartstil } from '../../src/views/utflukt/kartstil.js';

import { STED_SCORE } from '../../src/pakker/stedScoreFrø.js';
describe('Score: lagring teller, «Anbefalt» legger de mest lagrede øverst', () => {
  beforeEach(() => { storage.remove('t.utfluktScore'); });
  const lokal = () => { try { return JSON.parse(storage.get('t.utfluktScore') || '{}'); } catch { return {}; } };
  it('lagre gir +1 pr. sted i turen; fjerne lagring teller ikke; lagre igjen gir +1', async () => {
    const s = skjerm({ hentVær: async () => null }); await s.start(); const t = s.tilstand().turer[0]; expect(t.stedNøkler.length).toBeGreaterThan(0); s.åpne(t.id);
    $('uf-lagre').click(); for (const k of t.stedNøkler) expect(lokal()[k]).toBe(1);
    $('uf-lagre').click(); for (const k of t.stedNøkler) expect(lokal()[k]).toBe(1);   // fjernet: ingen endring
    $('uf-lagre').click(); for (const k of t.stedNøkler) expect(lokal()[k]).toBe(2);
  });
  it('kortrekkefølgen følger scoren: et høyt scoret sted flytter turen øverst (uten at gjennomførbarhet endres), og en tur uten score ligger som før', async () => {
    const første = skjerm({ hentVær: async () => null }); await første.start(); const rekkefølge = [...rot.querySelectorAll('.uf-kort')].map(k => k.dataset.id); expect(rekkefølge.length).toBeGreaterThan(1);
    const sist = første.tilstand().turer.find(x => x.id === rekkefølge.at(-1)); expect(sist.stedNøkler.length).toBeGreaterThan(0);
    document.body.innerHTML = '<div id="rot"></div>'; rot = $('rot'); storage.set('t.utfluktScore', JSON.stringify(Object.fromEntries(sist.stedNøkler.map(k => [k, 5]))));
    const andre = skjerm({ hentVær: async () => null }); await andre.start(); const ny = [...rot.querySelectorAll('.uf-kort')].map(k => k.dataset.id);
    const t0 = andre.tilstand().turer.find(x => x.id === ny[0]); expect(t0.stedNøkler.some(k => sist.stedNøkler.includes(k))).toBe(true); expect(ny.length).toBe(rekkefølge.length);
    expect(STED_SCORE).toBeTruthy();
  });
});
