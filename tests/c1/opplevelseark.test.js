// Leveranse 1: detaljark for opplevelser. Rekkefølge: modell → ark → kontroller.
import { describe, it, expect, vi } from 'vitest';
import { JSDOM } from 'jsdom';
import { turFra } from '../../src/pakker/turmodell.js';
import { visPakke } from '../../src/pakker/visningsmodell.js';
import { byggOpplevelseArk } from '../../src/views/utflukt/opplevelseark.js';
import { lagScenarier } from './scenarier.js';

const dok = () => new JSDOM('<body><div id="r"></div></body>').window.document;
const bygg = (p, v) => turFra(p, v);
async function gjennomførbar() { const S = await lagScenarier(); const p = JSON.parse(JSON.stringify(S.S1.modell.pakker.find(x => x.status.kode === 'GJENNOMFØRBAR'))); return p; }
const visFor = async p => { const { visSøk } = await import('../../src/pakker/visningsmodell.js'); void visSøk; return visPakke(p); };

describe('modell: opplevelsesdata på tidslinjen', () => {
  it('hver opphold-etappe bærer sin opplevelse (navn, etikett, gange, opphold, åpning); andre etapper har null', async () => {
    const p = await gjennomførbar(), t = bygg(p, await visFor(p)), rader = t.tidslinje.filter(e => e.opplevelse);
    expect(rader.length).toBe(p.opplevelser.length);
    rader.forEach((e, i) => { expect(e.opplevelse.navn).toBe(p.opplevelser[i].navn); expect(e.opplevelse.etikett).toBe(p.opplevelser[i].grunnlag.etikett); expect(e.opplevelse.oppholdMin).toBeGreaterThan(0); });
    expect(t.tidslinje.filter(e => !e.opplevelse && e.type === 'opplevelse')).toEqual([]);
    expect(t.tidslinje.filter(e => e.type !== 'opplevelse').every(e => e.opplevelse === null)).toBe(true);
  });
  it('gange vises bare når gå-etappen er beregnet (ikke-beregnet gir ingen påstått gangtid)', async () => {
    const p = await gjennomførbar(), i = p.etapper.findIndex(e => e.type === 'opphold'); expect(p.etapper[i - 1].type).toBe('gå');
    expect(bygg(p, await visFor(p)).tidslinje[i].opplevelse.gåMin).toBeGreaterThan(0);
    p.etapper[i - 1].status = 'ikke beregnet'; expect(bygg(p, await visFor(p)).tidslinje[i].opplevelse.gåMin).toBeNull();
  });
  it('wikiTittel, qid og bildeFil følger med additivt; uten dem er feltene fraværende', async () => {
    const p = await gjennomførbar(); p.opplevelser[0].wikiTittel = 'Nidarosdomen'; p.opplevelser[0].qid = 'Q1'; delete p.opplevelser[1].wikiTittel;
    const r = bygg(p, await visFor(p)).tidslinje.filter(e => e.opplevelse);
    expect(r[0].opplevelse).toMatchObject({ wikiTittel: 'Nidarosdomen', qid: 'Q1' }); expect('wikiTittel' in r[1].opplevelse).toBe(false);
  });
});

const O = { navn: 'Testfossen', etikett: 'foss', fakta: ['Wikidata'], gåMin: 7, gåFra: 'Stoppet', oppholdMin: 45, åpning: { status: 'ukjent' }, wikiTittel: 'Testfossen' };
describe('arket', () => {
  it('viser det kjente umiddelbart, deretter kreditert bilde og ingress med «les mer»', async () => {
    const d = dok(), rot = d.getElementById('r'); let løs; const berik = vi.fn(() => new Promise(r => { løs = r; }));
    const a = byggOpplevelseArk(d, rot, O, { berik });
    expect(d.getElementById('uf-ark-tittel').textContent).toBe('Testfossen'); expect(rot.textContent).toMatch(/7 min å gå fra Stoppet/); expect(rot.textContent).toMatch(/Åpningstid ukjent/); expect(rot.textContent).toMatch(/Henter bilde/);
    løs({ ingress: { tekst: 'En foss.', url: 'https://no.wikipedia.org/wiki/Testfossen' }, bilde: { url: 'https://x/y.jpg', fotograf: 'Kari', lisens: 'CC BY-SA 4.0', side: 'https://commons/x' } }); await a.ferdig;
    expect(rot.querySelector('img').getAttribute('src')).toBe('https://x/y.jpg'); expect(rot.textContent).toMatch(/Foto: Kari, CC BY-SA 4.0/); expect(rot.textContent).toMatch(/En foss\./);
    expect(rot.querySelector('a[href^="https://no.wikipedia.org"]').textContent).toMatch(/Les mer/); expect(berik).toHaveBeenCalledWith(O);
  });
  it('henting feiler eller gir null: det kjente står, ingen bilde, ingen feilmelding, ingen «les mer»', async () => {
    for (const berik of [() => Promise.reject(new Error('x')), () => Promise.resolve(null), () => Promise.resolve({ ingress: null, bilde: null })]) {
      const d = dok(), rot = d.getElementById('r'), a = byggOpplevelseArk(d, rot, O, { berik }); await a.ferdig;
      expect(rot.querySelector('img')).toBeNull(); expect(rot.querySelector('a')).toBeNull(); expect(rot.textContent).toMatch(/ikke mer tekst/); expect(rot.textContent).toMatch(/Testfossen/);
    }
  });
  it('åpen/stengt sies, og Escape og lukkeknapp lukker', async () => {
    const d = dok(), rot = d.getElementById('r'), onLukk = vi.fn();
    byggOpplevelseArk(d, rot, { ...O, åpning: { status: 'åpen' } }, { berik: () => null, onLukk }); expect(rot.textContent).toMatch(/Åpent når du kommer/);
    d.dispatchEvent(new d.defaultView.KeyboardEvent('keydown', { key: 'Escape' })); expect(rot.querySelector('#uf-ark')).toBeNull(); expect(onLukk).toHaveBeenCalledTimes(1);
    byggOpplevelseArk(d, rot, O, { berik: () => null, onLukk }); rot.querySelector('#uf-ark-lukk').click(); expect(rot.querySelector('#uf-ark')).toBeNull();
  });
  it('lukket før svaret: sent svar skriver ikke i et fjernet ark', async () => {
    const d = dok(), rot = d.getElementById('r'); let løs; const a = byggOpplevelseArk(d, rot, O, { berik: () => new Promise(r => { løs = r; }) });
    const ark = rot.querySelector('#uf-ark'); a.lukk(); løs({ ingress: { tekst: 'x', url: 'u' }, bilde: { url: 'https://x/y.jpg', fotograf: 'K', lisens: 'CC0', side: null } }); await a.ferdig;
    expect(rot.querySelector('#uf-ark')).toBeNull(); expect(ark.querySelector('img')).toBeNull(); expect(ark.querySelector('a')).toBeNull();   // det fjernede arket er urørt
  });
});

describe('gjennom motoren: wikiTittel og qid når fram til turen, og validerer', () => {
  it('byggPakker → tilSøkemodell → turFra; uten feltene er de fraværende (aldri null/tom)', async () => {
    const { byggPakker } = await import('../../src/pakker/pakke.js'), { tilSøkemodell, validerSøkemodell } = await import('../../src/pakker/resultatmodell.js'), { scenario: sc, START } = await import('../pakker/hjelp.js'), { kilderMed } = await import('./scenarier.js');
    const stopp = [0, 1, 2].map(i => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: 3000 + 500 * i })), k = kilderMed(stopp), orig = k.opplevelser;
    k.opplevelser = async (...a) => { const r = await orig(...a); return { ...r, liste: r.liste.map(o => ({ ...o, wikiTittel: 'Tittel ' + o.navn, qid: 'Q' + o.navn.length })) }; };
    const s = sc({ utvalg: { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9, maksParPerRetning: 3 } }), m = tilSøkemodell(await byggPakker(s, k), { scenario: s, kjørt: '2026-12-05T07:00:00.000Z' });
    expect(validerSøkemodell(m).feil).toEqual([]);
    const o = m.pakker.flatMap(p => p.opplevelser); expect(o.length).toBeGreaterThan(0); expect(o.every(x => x.wikiTittel === 'Tittel ' + x.navn && /^Q\d+$/.test(x.qid))).toBe(true);
    const t = turFra(m.pakker[0], visPakke(m.pakker[0])).tidslinje.filter(e => e.opplevelse); expect(t.every(e => e.opplevelse.wikiTittel && e.opplevelse.qid)).toBe(true);
    const u = tilSøkemodell(await byggPakker(s, kilderMed(stopp)), { scenario: s, kjørt: '2026-12-05T07:00:00.000Z' }); expect(u.pakker.flatMap(p => p.opplevelser).some(x => 'wikiTittel' in x || 'qid' in x)).toBe(false);
  });
});

import fs from 'node:fs';
describe('lukkeknappen skjuler aldri tittelen (rapportert: pilen lå over «Rondanestien» uten bilde)', () => {
  it('uten bilde står knappen i flyten over tittelen (CSS-regel bundet), og med bilde ligger den over bildet', async () => {
    const css = fs.readFileSync('src/style/utflukt.css', 'utf8');
    expect(css).toMatch(/\.uf-ark-lukk\{position:absolute/); expect(css).toMatch(/\.uf-ark-bilde\[data-tilstand=ingen\]~\.uf-ark-lukk\{position:static/); expect(css).toMatch(/\.uf-ark-bilde\[data-tilstand=ingen\]\{display:none\}/);
    const d = dok(), rot = d.getElementById('r'), a = byggOpplevelseArk(d, rot, O, { berik: () => null }); await a.ferdig;
    const bilde = rot.querySelector('.uf-ark-bilde'); expect(bilde.getAttribute('data-tilstand')).toBe('ingen'); expect(bilde.nextElementSibling.id).toBe('uf-ark-lukk');   // knappen følger rett etter bildeboksen: sibling-regelen treffer
  });
});

describe('arket: åpningstid ukjent gir kartlenke (bare det vi har)', () => {
  it('lenker vises under faktaene når opplevelsen har dem; ingen oppslag uten lenker', async () => {
    const d = dok(), rot = d.getElementById('r'); const a = byggOpplevelseArk(d, rot, { ...O, lenker: [{ type: 'kart', tekst: 'Se åpningstid i kart', href: 'https://www.google.com/maps/search/?api=1&query=Testfossen' }] }, { berik: () => null }); await a.ferdig;
    const l = rot.querySelector('.uf-oppslag a'); expect(l.getAttribute('href')).toContain('google.com/maps'); expect(l.getAttribute('rel')).toBe('noopener noreferrer'); expect(l.getAttribute('target')).toBe('_blank');
    const d2 = dok(), rot2 = d2.getElementById('r'); await byggOpplevelseArk(d2, rot2, O, { berik: () => null }).ferdig; expect(rot2.querySelector('.uf-oppslag')).toBeNull();
  });
});
