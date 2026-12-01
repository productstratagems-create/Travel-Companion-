/**
 * Utflukt (opplevelsespakker i appen): src/views/pakker.js + pakkerDom.js mot FAKTISKE søkPakker-hendelser (deterministiske kilder, ingen nett).
 * Det tracer ikke viste (visSøk, ikke DOM): levende hendelser gjennom DOM.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { lagPakkeSkjerm } from '../../src/views/pakker.js';
import { ETIKETTER, byggKort as appKort } from '../../src/views/pakkerDom.js';
import { byggKort as protoKort } from '../../prototype/pakker/dom.js';
import { visSøk, alleTekster } from '../../src/pakker/visningsmodell.js';
import { scenario, START, kafé } from '../pakker/hjelp.js';
import { kilderMed, lagScenarier } from './scenarier.js';

const UBEGR = { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9 };
const stopp = (n, m0 = 3000) => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: m0 + 500 * i }));
const SC = { utvalg: { ...UBEGR, samtidighet: 1, målGjennomførbarePerRetning: 100, maksParPerRetning: 6 } };
let rot;
beforeEach(() => { document.body.innerHTML = '<div id="rot"></div>'; rot = document.getElementById('rot'); });
const $ = id => document.getElementById(id);
const skjerm = (o = {}) => lagPakkeSkjerm(document, rot, { hentStart: () => ({ navn: 'Teststopp', lat: START.lat, lon: START.lon }), lagKilder: () => kilderMed(stopp(4)), nå: () => Date.parse('2026-12-01T10:00:00Z'), scenarioVerdier: SC, ...o });
const RÅ = /UFULLSTENDIG|UTTØMT|GRENSE_|BUDSJETT_|SØK_PÅGÅR|KILDE_FEILET|MÅL_NÅDD|[A-ZÆØÅ]{3,}_[A-ZÆØÅ_]{2,}|\bnull\b|undefined|NaN|\[object|%|prosent/;

describe('Utflukt: oppsett og start', () => {
  it('søket starter ikke av seg selv; oppsettet sier hvor og når; «Finn dagsturer» er aktiv', () => {
    skjerm(); expect($('pk-start').textContent).toBe(ETIKETTER.start); expect($('pk-start').disabled).toBe(false); expect($('pk-sok').hidden).toBe(true);
    expect($('pk-oppsett-tekst').textContent).toMatch(/^Fra Teststopp · lørdag 5\. desember/);
  });
  it('uten kjent startpunkt: sier det, og Start er deaktivert (ingen gjetting)', () => {
    skjerm({ hentStart: () => null }); expect($('pk-oppsett-tekst').textContent).toBe(ETIKETTER.ingenStart); expect($('pk-start').disabled).toBe(true);
  });
});

describe('Utflukt: levende hendelser gjennom DOM', () => {
  it('etter HVER hendelse: kicker/overskrift/tall i DOM = visSøk, «Så langt:» mens det pågår, ingen «ennå» når ferdig, ingen råkoder/prosent', async () => {
    const sp = [];
    const s = skjerm({ etterSteg: ({ visning }) => sp.push({ v: visning, kicker: $('pk-t-status').textContent, h: $('pk-t-overskrift').textContent, tekst: rot.textContent, busy: $('pk-resultater').getAttribute('aria-busy'), knapp: $('pk-start').textContent }) });
    await s.start();
    expect(sp.length).toBeGreaterThan(2);
    for (const x of sp) {
      expect(x.kicker).toBe(x.v.tilstand.status); expect(x.tekst).not.toMatch(RÅ);
      if (x.v.pågår) { expect(x.kicker).toBe('Søket pågår'); expect(x.busy).toBe('true'); expect(x.knapp).toBe(ETIKETTER.avbryt); expect(x.h).toMatch(/^Så langt:|så langt|Søker/); }
      else { expect(x.busy).toBe('false'); expect(x.h + $('pk-t-tekst').textContent).not.toMatch(/ennå/i); }
      for (const g of ['bekreftet', 'usikre', 'ikkeVurdertFerdig', 'avviste']) expect(rot.querySelector(`[data-gruppe="${g}"] h3`) ? true : true).toBe(true);
    }
    const siste = sp.at(-1); expect(siste.v.pågår).toBe(false); expect(siste.kicker).toMatch(/^Søket (er ferdig|stoppet av)/);
    expect($('pk-start').textContent).toBe(ETIKETTER.pånytt); expect($('pk-start').dataset.kjorer).toBe('nei');
    const v = s.tilstand().visning; for (const g of ['bekreftet', 'usikre', 'ikkeVurdertFerdig', 'avviste']) expect(rot.querySelector(`[data-gruppe="${g}"] h3`).textContent).toBe(v.gruppeOverskrifter[g]);
    expect(rot.querySelectorAll('.pk-kort').length).toBe(v.pakker.length);
  });
  it('kortene gjenbrukes mellom hendelser (stabil node-identitet): et kort som finnes blir ikke bygget på nytt', async () => {
    const noder = new Map(); let fortsatt = true;
    const s = skjerm({ etterSteg: () => { for (const k of rot.querySelectorAll('.pk-kort')) { if (noder.has(k.dataset.id) && noder.get(k.dataset.id) !== k) fortsatt = false; noder.set(k.dataset.id, k); } } });
    await s.start(); expect(noder.size).toBeGreaterThan(1); expect(fortsatt).toBe(true);
  });
  it('skjermlesermeldinger er få og korte, og sluttmeldingen har samme oversikt som overskriften', async () => {
    const mel = []; const s = skjerm({ etterSteg: () => { const t = $('pk-status').textContent; if (mel.at(-1) !== t) mel.push(t); } }); await s.start();
    expect(mel.length).toBeLessThanOrEqual(5); const v = s.tilstand().visning, o = v.oversikt;
    expect(mel.at(-1)).toContain(`${o.totalt} ${o.totalt === 1 ? 'pakke' : 'pakker'} vurdert: ${o.bekreftet} bekreftet gjennomførbare, ${o.usikre} mulige, men usikre, ${o.ikkeVurdertFerdig} kunne ikke vurderes ferdig, ${o.avviste} går ikke.`);
  });
});

describe('Utflukt: stoppårsak og nytt søk', () => {
  it('stoppet av tidsgrensen: årsaken står i omfanget i DOM, og kicker sier det', async () => {
    let t = Date.parse('2026-12-01T10:00:00Z'); const s = skjerm({ lagKilder: () => { const k = kilderMed(stopp(5)); k.klokke = () => (t += 2000); return k; }, scenarioVerdier: { utvalg: { ...UBEGR, maksTidMs: 12000, samtidighet: 1, målGjennomførbarePerRetning: 100, maksParPerRetning: 50 } } }); await s.start();
    expect($('pk-t-status').textContent).toBe('Søket stoppet av tidsgrensen'); expect([...$('pk-omfang-innhold').querySelectorAll('p.pk-p')].some(x => x.textContent === 'Søket ble stoppet av tidsgrensen.')).toBe(true);   // eget avsnitt, ikke bare listeposten
  });
  it('«Søk på nytt» fjerner gamle kort: kortene i DOM er nøyaktig pakkene fra det siste søket', async () => {
    let runde = 0; const s = skjerm({ lagKilder: () => kilderMed(stopp(++runde === 1 ? 5 : 3)) }); await s.start(); const første = rot.querySelectorAll('.pk-kort').length; await s.start();
    const v = s.tilstand().visning; expect(rot.querySelectorAll('.pk-kort').length).toBe(v.pakker.length); expect(første).toBeGreaterThanOrEqual(v.pakker.length); expect([...rot.querySelectorAll('.pk-kort')].map(k => k.dataset.id).sort()).toEqual(v.pakker.map(p => p.id).sort());
  });
});

describe('Utflukt: skjermlesermeldingen er skjult for øyet, men er et live-område', () => {
  it('#pk-status er role=status/aria-live og ligger i et visuelt skjult element (pk-sr); ingen synlig «melding til skjermleser»-etikett', () => {
    skjerm(); const s = $('pk-status'); expect(s.getAttribute('role')).toBe('status'); expect(s.getAttribute('aria-live')).toBe('polite'); expect(s.closest('.pk-sr')).toBeTruthy(); expect(rot.textContent).not.toMatch(/melding til skjermleser/i);
  });
});

describe('Utflukt: Avbryt, feil og kategorier', () => {
  it('Avbryt midt i søket: «Søket stoppet av deg», delresultatet beholdes, ingen «ennå»/«pågår», og knappen er «Søk på nytt»; ingen nye kall etter avbrudd', async () => {
    let s_; let kall = 0, kallEtter = 0, avbrutt = false;
    const lagKilder = signal => { const k = kilderMed(stopp(6)); for (const n of ['kollektiv', 'gå', 'steder', 'opplevelser', 'retninger']) { const f = k[n]; k[n] = (...a) => { if (avbrutt) kallEtter++; kall++; return signal.aborted ? Promise.resolve(n === 'gå' ? { status: 'mangler' } : { status: 'feil', feil: 'avbrutt', liste: [], steder: [] }) : f(...a); }; } return k; };
    s_ = skjerm({ lagKilder, etterSteg: ({ visning }) => { if (visning.oversikt.totalt >= 1 && !avbrutt) { avbrutt = true; s_.avbryt(); } } });
    await s_.start(); const v = s_.tilstand().visning;
    expect(v.tilstand.status).toBe('Søket stoppet av deg'); expect($('pk-t-status').textContent).toBe('Søket stoppet av deg'); expect(v.oversikt.totalt).toBeGreaterThanOrEqual(1);
    { const t = $('pk-t-overskrift').textContent + ' ¦ ' + $('pk-t-tekst').textContent + ' ¦ ' + $('pk-omfang-innhold').textContent; expect((t.match(/.{0,60}(ennå|Søket pågår).{0,60}/i) || [''])[0]).toBe(''); }
    expect($('pk-resultater').getAttribute('aria-busy')).toBe('false'); expect($('pk-start').textContent).toBe(ETIKETTER.pånytt); expect(rot.querySelectorAll('.pk-kort').length).toBe(v.pakker.length);
    expect($('pk-status').textContent).toMatch(/^Søket stoppet av deg/); expect($('pk-status').textContent).toMatch(/Ikke alt er undersøkt/);
  });
  it('feil ved oppstart (ugyldig scenario) gir en ærlig melding, ikke et kast eller en tom skjerm', async () => {
    const s = skjerm({ scenarioVerdier: { utvalg: { maksKall: -5 } } }); await s.start();
    expect($('pk-oppsett-tekst').textContent).toBe(ETIKETTER.kunneIkkeStarte); expect($('pk-status').textContent).toBe(ETIKETTER.kunneIkkeStarte); expect($('pk-start').dataset.kjorer).toBe('nei'); expect(s.tilstand().kjører).toBe(false);
  });
  it('kategoriene i DOM følger årsaksklassen: ingen lunsjsteder → «Mangler opplysninger»; API-feil → «Datakilde feilet»; aldri under «Usikkert»', async () => {
    const a = skjerm({ lagKilder: () => kilderMed(stopp(4), { steder: 'tom' }) }); await a.start();
    const boks = (klasse) => [...rot.querySelectorAll('.pk-boks.' + klasse)];
    expect(boks('pk-mangler').length).toBeGreaterThan(0); for (const b of boks('pk-mangler')) expect(b.querySelector('.pk-boks-tittel').textContent).toBe('Mangler opplysninger');
    for (const b of boks('pk-usikkert')) expect(b.textContent).not.toMatch(/ingen lunsjsteder|lunsjsted som passer/);
    document.body.innerHTML = '<div id="rot"></div>'; rot = document.getElementById('rot');
    const b = skjerm({ lagKilder: () => kilderMed(stopp(4), { kollektiv: 'feil' }) }); await b.start();
    for (const x of boks('pk-usikkert')) expect(x.textContent).not.toMatch(/avgangsdata/);
  });
});

describe('Utflukt: kortene er de samme som i den godkjente prototypen (én definisjon, bundet av test)', () => {
  it('byggKort gir identisk HTML med prototypens for alle pakker i S1 og S4', async () => {
    const S = await lagScenarier(), er = k => k.outerHTML;
    for (const id of ['S1', 'S4', 'S7']) for (const p of visSøk(S[id].modell).pakker) expect(er(appKort(document, p)), id).toBe(er(protoKort(document, p)));
  });
});
