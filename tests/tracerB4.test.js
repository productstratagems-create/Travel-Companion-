/**
 * B4 mot det ekte opptaket (CI-run 46609831500; rapportert separat fra mock): progressivt søk med standardgrenser, Ranheim og Mortensrud, to hverdager + én lørdag.
 * Sammenlignes med B3-opptaket (utvalgsmodellen, sekvensielt, uten grenser) og med tre tidligere B4-iterasjoner (som begrunner standardgrensene).
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { dekningFeil } from '../src/pakker/utvalg.js';
import { tilSøkemodell, validerSøkemodell } from '../src/pakker/resultatmodell.js';
import { lagScenario } from '../src/pakker/scenario.js';
import { rapportB2 } from '../scratchpad/tracerPakker.mjs';

const les = f => JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/' + f)));
const b4 = les('live-b4-2026-12-01.json.gz'), b3 = les('live-utvalg-2026-12-01.json.gz'), seq = les('live-b4-sekvensiell-2026-12-01.json.gz'), samtidig3 = les('live-b4-samtidig3-2026-12-01.json.gz'), runder60 = les('live-b4-runder-60s-2026-12-01.json.gz');
const rader = r => r.kjøringer.filter(k => k.modus === 'progressiv').flatMap(k => k.startpunkter.map(s => ({ k, s })));
const alle = rader(b4), rad = (r, dato, navn) => rader(r).find(x => x.k.dato === dato && x.s.navn === navn).s;
const radB3 = (dato, navn) => b3.kjøringer.find(k => k.dato === dato).startpunkter.find(s => s.navn === navn);
const sek = ms => Math.round(ms / 100) / 10;

describe('B4-opptaket er ekte og dekker Ranheim og Mortensrud på to hverdager og en lørdag', () => {
  it('live, progressiv modus, onsdag 9.12, lørdag 12.12, tirsdag 15.12 × Mortensrud og Ranheim; standardgrenser (kall 400, tid 120 s, kandidater 48, samtidighet 4) og uendrede 90/60/480 og lunsj 6', () => {
    expect(b4.modus).toBe('live'); expect(alle).toHaveLength(6); expect(alle.map(x => x.k.dato + ' ' + x.k.ukedag + ' ' + x.s.navn)).toEqual(['2026-12-09 onsdag mortensrud', '2026-12-09 onsdag ranheim', '2026-12-12 lørdag mortensrud', '2026-12-12 lørdag ranheim', '2026-12-15 tirsdag mortensrud', '2026-12-15 tirsdag ranheim']);
    for (const { s } of alle) { expect(s.scenario.utvalg).toMatchObject({ maksKall: 400, maksTidMs: 120000, maksKandidater: 48, samtidighet: 4 }); expect(s.scenario.grenser).toMatchObject({ maksUtreiseMin: 90, maksVentMin: 60, maksTotalMin: 480 }); expect(s.scenario.lunsj.maksKontroll).toBe(6); }
    for (const k of b4.kjøringer) for (const x of Object.values(k.kall)) expect(x.feil).toBe(0);
  });
});

describe('kvalitet og sannferdighet er bevart', () => {
  it('samme antall gjennomførbare pakker som det ubegrensede B3-søket for hver start og dato (Ranheim ons 16, lør 18, tir 16; Mortensrud ons 7, lør 2, tir 7)', () => {
    const gj = s => s.pakker.filter(p => p.kontroll.ord === 'GJENNOMFØRBAR').length;
    for (const { k, s } of alle) expect(gj(s), k.dato + ' ' + s.navn).toBe(gj(radB3(k.dato, s.navn)));
    expect(alle.map(x => gj(x.s))).toEqual([7, 16, 2, 18, 7, 16]);
  });
  it('alle 6 søk har tilstand GJENNOMFØRBARE_FUNNET, ingen stoppet av en ressursgrense, og dekningen er UFULLSTENDIG med årsaker (budsjettene) — ikke «uttømt»', () => {
    for (const { s } of alle) { expect(s.tilstand).toBe('GJENNOMFØRBARE_FUNNET'); expect(s.stoppetAv).toBeNull(); expect(s.dekning.status).toBe('UFULLSTENDIG'); expect(s.dekning.ikkeUndersøkt.SØK_PÅGÅR).toBe(0); expect(s.dekning.pågår).toBe(false); expect(s.dekning.par.undersøkt).toBe(48); expect(dekningFeil(s.dekning)).toEqual([]); expect(s.dekning.ikkeUndersøkt.BUDSJETT_STOPP).toBeGreaterThan(0); }
  });
  it('søkemodellen bygget av hvert søk er gyldig (dekning, tilstand, første gjennomførbare, hver pakke)', () => {
    for (const { k, s } of alle) { const m = tilSøkemodell(s, { scenario: lagScenario({ ...s.scenario }), kjørt: k.kjørt }); expect(validerSøkemodell(m).feil, k.dato + ' ' + s.navn).toEqual([]); expect(m.førsteGjennomførbar).toEqual(s.første); expect(m.pågår).toBe(false); }
  });
});

describe('tid og kall til første gjennomførbare (målt, rutetid, live)', () => {
  const f = (dato, navn) => rad(b4, dato, navn).første;
  it('første pakke (uansett utfall) kommer etter 4–15 s; første GJENNOMFØRBARE etter 17–89 s og 52–287 kall', () => {
    expect(alle.map(x => sek(x.s.fremdrift[0].tidMs))).toEqual([9.6, 15.1, 3.9, 4.4, 4.2, 9.6]); expect(alle.map(x => sek(x.s.første.tidMs))).toEqual([16.6, 63.7, 88.6, 70, 20.9, 56.1]); expect(alle.map(x => x.s.første.kall)).toEqual([52, 138, 287, 151, 64, 134]);
    expect(alle.map(x => x.s.første.nr)).toEqual([3, 10, 37, 15, 4, 15]);
  });
  it('Mortensrud hverdager: første gjennomførbare etter ca. 17–21 s (3.–4. pakke, 52–64 kall); lørdag først etter 89 s (pakke 37) — de to gjennomførbare ligger sent i rekkefølgen', () => {
    expect(f('2026-12-09', 'mortensrud').nr).toBe(3); expect(f('2026-12-15', 'mortensrud').nr).toBe(4); expect(f('2026-12-12', 'mortensrud').nr).toBe(37);
  });
  it('Ranheim onsdag: første gjennomførbare etter 64 s (pakke 10, 138 kall) — før utvalgsmodellen var det 0', () => { expect(f('2026-12-09', 'ranheim')).toMatchObject({ nr: 10, kall: 138 }); expect(sek(f('2026-12-09', 'ranheim').tidMs)).toBe(63.7); });
  it('hele søket (48 pakker) tar 94–126 s og 308–338 nettverkskall; B3 (sekvensielt, samme budsjett) tok 2–3 ganger så lang tid for de samme søkene', () => {
    expect(alle.map(x => sek(x.s.tidMs))).toEqual([104.4, 125.5, 100.6, 119.4, 94.4, 101.9]); expect(alle.map(x => x.s.kostnad.kallTotalt)).toEqual([310, 331, 338, 323, 310, 308]);
    for (const { k, s } of alle) { const msB3 = Object.values(radB3(k.dato, s.navn).kostnad.ms).reduce((a, b) => a + b, 0); expect(s.tidMs, k.dato + ' ' + s.navn).toBeLessThan(msB3 * 0.75); }
  });
  it('kall per pakke er nå ca. 6,7 (B3: 11,7) — hurtigbufferen sparer 260–313 nettverkskall per søk (stedssøk 69–73 % treff)', () => {
    const kall = alle.reduce((a, x) => a + x.s.kostnad.kallTotalt, 0), pakker = alle.reduce((a, x) => a + x.s.pakker.length, 0); expect(Math.round((kall / pakker) * 10) / 10).toBe(6.7);
    for (const { s } of alle) { const c = s.kostnad.cache, spart = ['opplevelser', 'steder', 'gå', 'kollektiv'].reduce((a, x) => a + c[x].treff, 0); expect(spart).toBeGreaterThan(250); expect(spart).toBeLessThan(320); expect(c.opplevelser.treff).toBe(0); expect(c.steder.treff).toBeGreaterThan(0); expect(c.gå.treff).toBeGreaterThan(0); }
  });
});

describe('grensenes følsomhet (tre tidligere iterasjoner, samme datoer): grensene er ærlige, men for stramme grenser skjuler funn', () => {
  it('45 s / 250 kall / 24 kandidater (sekvensielt): søkene stoppet av GRENSE_TID, 3 av 6 uten gjennomførbar — og tilstanden var KUN_USIKRE_PAKKER, aldri «ingen gjennomførbar»', () => {
    const r = rader(seq); expect(r).toHaveLength(6); expect(r.filter(x => x.s.stoppetAv === 'GRENSE_TID')).toHaveLength(6); expect(r.filter(x => !x.s.første)).toHaveLength(3);
    for (const { s } of r) { expect(s.dekning.ikkeUndersøkt.GRENSE_TID).toBeGreaterThan(0); expect(s.dekning.status).toBe('UFULLSTENDIG'); expect(s.tilstand).not.toBe('INGEN_GJENNOMFØRBAR_PAKKE'); expect(dekningFeil(s.dekning)).toEqual([]); }
    expect(r.filter(x => !x.s.første).every(x => x.s.tilstand === 'KUN_USIKRE_PAKKER')).toBe(true);
  });
  it('samtidighet 3 (45 s): fortsatt 4 av 6 uten gjennomførbare — hver ressursgrense som stopper søket er synlig i dekningen', () => {
    const r = rader(samtidig3); expect(r.filter(x => !x.s.første)).toHaveLength(4); for (const { s } of r.filter(x => x.s.stoppetAv)) { expect(s.dekning.ikkeUndersøkt[s.stoppetAv]).toBeGreaterThan(0); expect(dekningFeil(s.dekning)).toEqual([]); }
  });
  it('rettferdige runder (60 s): 3 av 6 uten gjennomførbare innen 60 s; de første kom sent (Ranheim 51–89 s) — derfor er standard tidsgrense 120 s', () => {
    const r = rader(runder60); expect(r.filter(x => !x.s.første)).toHaveLength(3); const senest = Math.max(...rader(b4).map(x => x.s.første.tidMs)); expect(senest / 1000).toBeGreaterThan(60); expect(senest / 1000).toBeLessThan(120);
  });
});

describe('rapporten', () => { it('rapportB2 skriver B4-seksjonene (progressivt, hurtigbuffer) fra opptaket', () => { const md = rapportB2(b4); expect(md).toMatch(/## 11\. Progressivt søk/); expect(md).toMatch(/## 12\. Hurtigbuffer/); expect(md).toMatch(/GJENNOMFØRBARE_FUNNET/); }); });
