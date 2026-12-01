/**
 * Utvalgsmodellen mot det ekte opptaket (CI-run 46593049336; rapportert separat fra mock): 4 datoer (lør 5.12, ons 9.12, lør 12.12, tir 15.12) × 4 startpunkter, standardbudsjett.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { dekningFeil } from '../src/pakker/utvalg.js';
import { tilSøkemodell, validerSøkemodell } from '../src/pakker/resultatmodell.js';
import { avkastning } from '../src/pakker/analyse.js';
import { lagScenario } from '../src/pakker/scenario.js';
import { rapportB2 } from '../scratchpad/tracerPakker.mjs';

const les = f => JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/' + f)));
const r = les('live-utvalg-2026-12-01.json.gz'), b2 = les('live-b2-2026-11-30.json.gz');
const alle = r.kjøringer.flatMap(k => k.startpunkter.map(s => ({ k, s })));
const rad = (dato, navn) => alle.find(x => x.k.dato === dato && x.s.navn === navn).s;

describe('utvalgsopptaket er ekte, har hverdager og er konsistent', () => {
  it('live, standardmodus, 4 datoer med to hverdager (ons 9.12, tir 15.12), 16 start/dato-kombinasjoner, standardbudsjett', () => {
    expect(r.modus).toBe('live'); expect(r.kjøringer.map(k => k.dato + ' ' + k.ukedag)).toEqual(['2026-12-05 lørdag', '2026-12-09 onsdag', '2026-12-12 lørdag', '2026-12-15 tirsdag']); expect(alle).toHaveLength(16);
    for (const { s } of alle) { expect(s.scenario.utvalg).toMatchObject({ maksRetninger: 4, maksStoppPerRetning: 8, maksParPerRetning: 12, målGjennomførbarePerRetning: 4 }); expect(s.scenario.grenser).toMatchObject({ maksUtreiseMin: 90, maksVentMin: 60, maksTotalMin: 480 }); expect(s.scenario.lunsj.maksKontroll).toBe(6); }
    for (const k of r.kjøringer) for (const x of Object.values(k.kall)) expect(x.feil).toBe(0);
  });
  it('dekningen er konsistent for alle 16 søk (identifisert = undersøkt + avgjort + ikke undersøkt; utfall = pakker)', () => {
    for (const { k, s } of alle) { expect(dekningFeil(s.dekning), k.dato + ' ' + s.navn).toEqual([]); expect(s.pakker.length).toBe(s.dekning.par.undersøkt); }
  });
  it('dekningen er UFULLSTENDIG i alle 16 søk: mulighetsrommet (alle ordnede stoppar per retning) er 17 000–230 000 par, og grad < 1 % — «ingen gjennomførbar» kan aldri sies her', () => {
    for (const { s } of alle) { expect(s.dekning.status).toBe('UFULLSTENDIG'); expect(s.dekning.grad).toBeLessThan(0.01); expect(s.dekning.par.identifisert).toBeGreaterThan(17000); expect(s.tilstand).not.toBe('INGEN_GJENNOMFØRBAR_PAKKE'); }
  });
  it('årsakene til ikke-undersøkt er budsjettene (retning, stopp, par) og mål nådd — ingen kilde feilet', () => {
    for (const { s } of alle) { expect(s.dekning.grunnlagsfeil).toEqual([]); expect(s.dekning.ikkeUndersøkt.KILDE_FEILET).toBe(0); expect(s.dekning.ikkeUndersøkt.BUDSJETT_STOPP).toBeGreaterThan(0); }
  });
});

describe('repeterbarhet og hverdager med den nye utvalgsmodellen', () => {
  it('Nesttun og Ranheim har GJENNOMFØRBARE_FUNNET på alle 4 datoer, også onsdag og tirsdag (Ranheim onsdag: 16 gjennomførbare pakker, før 0)', () => {
    for (const d of ['2026-12-05', '2026-12-09', '2026-12-12', '2026-12-15']) for (const n of ['nesttun', 'ranheim']) expect(rad(d, n).tilstand, d + ' ' + n).toBe('GJENNOMFØRBARE_FUNNET');
    const ons = rad('2026-12-09', 'ranheim'); expect(ons.pakker.filter(p => p.kontroll.ord === 'GJENNOMFØRBAR')).toHaveLength(16); expect(ons.pakker.some(p => p.retning === 'nordvest' && p.kontroll.ord === 'GJENNOMFØRBAR')).toBe(true);
    expect(b2.kjøringer.find(k => k.dato === '2026-12-09' && k.modus === 'standard').startpunkter.find(s => s.navn === 'ranheim').pakker.filter(p => p.kontroll.ord === 'GJENNOMFØRBAR')).toHaveLength(0);
  });
  it('Tretten hverdag: onsdag KUN_USIKRE_PAKKER, tirsdag MANGLENDE_DATAGRUNNLAG — og begge UFULLSTENDIG; aldri «ingen gjennomførbar»', () => {
    expect(rad('2026-12-09', 'tretten').tilstand).toBe('KUN_USIKRE_PAKKER'); expect(rad('2026-12-15', 'tretten').tilstand).toBe('MANGLENDE_DATAGRUNNLAG');
    for (const d of ['2026-12-09', '2026-12-15']) expect(rad(d, 'tretten').dekning.status).toBe('UFULLSTENDIG');
  });
  it('tilstandene per start/dato (16): ingen er INGEN_GJENNOMFØRBAR_PAKKE eller SØK_UFULLSTENDIG, 14 har gjennomførbare', () => {
    const t = alle.map(x => x.s.tilstand); expect(t.filter(x => x === 'GJENNOMFØRBARE_FUNNET')).toHaveLength(14); expect(t.filter(x => x === 'KUN_USIKRE_PAKKER')).toHaveLength(1); expect(t.filter(x => x === 'MANGLENDE_DATAGRUNNLAG')).toHaveLength(1);
  });
  it('Mortensrud: gjennomførbare pakker finnes nå (lør 2, hverdag 7), men først som pakke nr. 9 i retningen sør — et budsjett på 8 ville skjult dem', () => {
    expect(rad('2026-12-05', 'mortensrud').pakker.filter(p => p.kontroll.ord === 'GJENNOMFØRBAR')).toHaveLength(2); expect(rad('2026-12-09', 'mortensrud').pakker.filter(p => p.kontroll.ord === 'GJENNOMFØRBAR')).toHaveLength(7);
    const av = avkastning(alle.map(x => x.s)); expect(av.senesteFørste).toBe(9); expect(av.førsteGjennomførbare.find(x => x.start === 'mortensrud' && x.retning === 'sør').posisjon).toBe(9);
  });
});

describe('kostnad for utvidet søk (målt)', () => {
  const sum = (f) => alle.reduce((a, x) => a + f(x.s), 0);
  it('7581 kall for 648 pakker over 16 søk (474 per søk, 11,7 per pakke); B2 brukte 548 kall for 48 pakker (11,4 per pakke) — kostnaden følger antall pakker, ikke noe skjult', () => {
    expect(sum(s => s.kostnad.kallTotalt)).toBe(7581); expect(sum(s => s.pakker.length)).toBe(648);
    const kallB2 = b2.kjøringer.filter(k => k.modus === 'standard').reduce((a, k) => a + Object.values(k.kall).reduce((x, c) => x + c.n, 0), 0); expect(kallB2).toBe(548);
    expect(Math.round((7581 / 648) * 10) / 10).toBe(11.7); expect(Math.round((548 / 48) * 10) / 10).toBe(11.4);
  });
  it('tiden: ca. 49 minutter samlet kallvarighet (ca. 185 s per søk, sekvensielt) — tungt som produktoppførsel; krever progressivt søk (ikke gjort)', () => {
    const ms = sum(s => Object.values(s.kostnad.ms).reduce((a, b) => a + b, 0)); expect(Math.round(ms / 1000 / 60)).toBe(49); expect(Math.max(...alle.map(x => Object.values(x.s.kostnad.ms).reduce((a, b) => a + b, 0))) / 1000).toBeLessThan(300);
  });
  it('avkastningen: 12 pakker per retning gir 53 ulike gjennomførbare opplevelsespar, 8 gir 36, 4 gir 20 — budsjettet 12 beholdes (lavere skjuler muligheter)', () => {
    const av = avkastning(alle.map(x => x.s)); expect(av.perK).toEqual({ 2: 12, 4: 20, 6: 36, 8: 36, 12: 53 });
  });
});

describe('søkemodellen bygget av ekte søk', () => {
  it('alle 16 søk gir gyldige søkemodeller (dekning, tilstand og hver pakke validert), og er ren JSON', () => {
    for (const { k, s } of alle) { const m = tilSøkemodell(s, { scenario: lagScenario({ ...s.scenario, utvalg: { ...s.scenario.utvalg, maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9 } })   /* B3 kjørte uten ressursgrenser */, kjørt: k.kjørt }); const v = validerSøkemodell(m); expect(v.feil, k.dato + ' ' + s.navn).toEqual([]); expect(JSON.parse(JSON.stringify(m))).toEqual(m); }
  });
  it('rapportB2 skriver dekning, kostnad og avkastning fra opptaket', () => { const md = rapportB2(r); expect(md).toMatch(/## 8\. Dekning/); expect(md).toMatch(/## 9\. Kostnad/); expect(md).toMatch(/## 10\. Avkastning/); expect(md).toMatch(/SØK|GJENNOMFØRBARE_FUNNET/); });
});
