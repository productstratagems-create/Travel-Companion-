// Leveranse 3a: planleggeren for 1–3 opplevelser og lunsj av/på. Standard (2 + lunsj) er dekket av de eksisterende testene (uendret grønne).
import { describe, it, expect } from 'vitest';
import { planlegg } from '../../src/pakker/planlegg.js';
import { kjedeFor } from '../../src/pakker/konstanter.js';
import { scenario, konstruerteKilder, STOPP, turrute } from './hjelp.js';

const valgFor = n => ({ p1: STOPP[0], p2: STOPP[1], p3: STOPP[2], A: turrute('A', STOPP[0]), B: turrute('B', STOPP[1]), C: turrute('C', STOPP[2]), lunsj: undefined });
async function kjør(o, k = konstruerteKilder(), valg = null) {
  const sc = scenario(o), v = valg || valgFor(sc.antallOpplevelser); const lunsjKilde = async () => { const st = await k.steder({ id: 'A', type: 'opplevelse', ...v.A }, 800); return { kandidater: (st.steder || []).map(s => ({ sted: s, områder: [{ type: 'opplevelse' }], kilder: ['osm'], rawHours: s.rawHours })), telling: [], feilOmråder: [] }; };
  return planlegg(sc, { ...v, lunsj: lunsjKilde }, { kollektiv: k.kollektiv, gå: k.gå });
}
const ids = r => r.etapper.map(e => e.id);

describe('scenario: antall og måltid', () => {
  it('standard er 2 + lunsj; gyldige verdier 1–3 og lunsj/ingen; alt annet kaster', () => {
    expect(scenario()).toMatchObject({ antallOpplevelser: 2, måltid: 'lunsj' }); expect(scenario({ antallOpplevelser: 3, måltid: 'ingen' })).toMatchObject({ antallOpplevelser: 3, måltid: 'ingen' });
    for (const a of [0, 4, 1.5, '2', null]) if (a !== null) expect(() => scenario({ antallOpplevelser: a })).toThrow(/antallOpplevelser/); expect(() => scenario({ måltid: 'frokost' })).toThrow(/måltid/);
  });
});
describe('planlegg: kjeden følger kjedeFor for hver kombinasjon', () => {
  for (const antall of [1, 2, 3]) for (const lunsj of [true, false]) {
    it(`${antall} opplevelse(r), lunsj ${lunsj ? 'på' : 'av'}: etappene er nøyaktig kjeden, alle ok, retur fra siste stopp`, async () => {
      const r = await kjør({ antallOpplevelser: antall, måltid: lunsj ? 'lunsj' : 'ingen' });
      expect(ids(r)).toEqual([...r.kjede]); expect(r.kjede).toEqual(kjedeFor({ antall, lunsj, variant: r.variant })); expect(r.etapper.every(e => e.status === 'ok')).toBe(true);
      const e3 = r.etapper.find(e => e.id === 'E3'), sist = [STOPP[0], STOPP[1], STOPP[2]][antall - 1]; expect(e3.fra.stopId).toBe(sist.id);
      expect(r.etapper.filter(e => e.type === 'opphold').map(e => e.detalj.navn)).toEqual(['A', 'B', 'C'].slice(0, antall)); expect(r.etapper.some(e => e.type === 'måltid')).toBe(lunsj);
    });
  }
  it('kronologien er sammenhengende i alle kombinasjoner (hver etappe starter ved forrige slutt eller senere)', async () => {
    for (const antall of [1, 2, 3]) { const r = await kjør({ antallOpplevelser: antall }); for (let i = 1; i < r.etapper.length; i++) expect(r.etapper[i].start).toBeGreaterThanOrEqual(r.etapper[i - 1].slutt); }
  });
  it('lunsj av: ingen stedssøk og ingen lunsjkall i det hele tatt', async () => {
    const k = konstruerteKilder(); let n = 0; const sc = scenario({ måltid: 'ingen' }), v = { ...valgFor(2), lunsj: async () => { n++; return { kandidater: [] }; } };
    const r = await planlegg(sc, v, { kollektiv: k.kollektiv, gå: k.gå }); expect(n).toBe(0); expect(k.kall.steder).toHaveLength(0); expect(r.lunsj.søkt).toBe(false); expect(r.etapper.some(e => e.id === 'M')).toBe(false);
  });
  it('3 opplevelser: feiler hopp 2 (E4), stopper kjeden presist der; tidligere etapper står', async () => {
    const k = konstruerteKilder(); let kall = 0, orig = k.kollektiv; k.kollektiv = async (...a) => { kall++; if (kall === 3) return { status: 'feil', feil: 'x' }; return orig(...a); };   // E1, E2, E4(feil)
    const r = await kjør({ antallOpplevelser: 3, måltid: 'ingen' }, k); expect(ids(r)).toEqual(['E1', 'G1', 'O1', 'G2', 'E2', 'G3', 'O2', 'G4', 'E4']); expect(r.etapper.at(-1).status).toBe('feil'); expect(r.etapper.some(e => e.id === 'E3')).toBe(false);
  });
});

// ── Hele søket (byggPakker) ──
import { byggPakker } from '../../src/pakker/pakke.js';
import { tilSøkemodell, validerSøkemodell } from '../../src/pakker/resultatmodell.js';
import { dekningFeil, permTall, turRekkefølge, parRekkefølge } from '../../src/pakker/utvalg.js';
import { kilderMed } from '../c1/scenarier.js';
import { START } from './hjelp.js';
const stoppN = n => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: 3000 + 500 * i }));
const UBEGR = { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9, maksParPerRetning: 6, målGjennomførbarePerRetning: 100 };

describe('hele søket for 1–3 opplevelser', () => {
  for (const antall of [1, 2, 3]) for (const lunsj of [true, false]) {
    it(`${antall} opplevelse(r), lunsj ${lunsj ? 'på' : 'av'}: pakker bygges, kjede/roller/tittel/id stemmer, modellen validerer, dekningen er konsistent`, async () => {
      const sc = scenario({ antallOpplevelser: antall, måltid: lunsj ? 'lunsj' : 'ingen', utvalg: UBEGR }), res = await byggPakker(sc, kilderMed(stoppN(4)));
      expect(res.pakker.length).toBeGreaterThan(0); expect(dekningFeil(res.dekning)).toEqual([]);
      const m = tilSøkemodell(res, { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' }); expect(validerSøkemodell(m).feil).toEqual([]);
      for (const p of res.pakker) { expect(p.antall).toBe(antall); expect(p.medLunsj).toBe(lunsj); expect(p.opplevelser.length).toBe(antall); expect(new Set(p.opplevelser.map(o => o.navn)).size).toBe(antall);
        expect(new Set(p.etapper.map(e => e.id)).size).toBe(p.etapper.length); expect(p.etapper.map(e => e.id)).toEqual(p.kjede.slice(0, p.etapper.length)); expect(p.id.split('-').length).toBeGreaterThanOrEqual(antall + 1); expect(p.tittel.includes('lunsj')).toBe(lunsj); }
      const mp = m.pakker.find(p => p.status.kode === 'GJENNOMFØRBAR'); if (mp) { expect(mp.opplevelser.map(o => o.rolle)).toEqual(['A', 'B', 'C'].slice(0, antall)); expect(mp.måltid === null).toBe(!lunsj); expect(mp.ikkeKontrollert).toEqual([]); }
      expect(m.pakker.every(p => p.scenario.antallOpplevelser === antall && p.scenario.måltid === (lunsj ? 'lunsj' : 'ingen'))).toBe(true);
    });
  }
  it('dekningen: identifisert = antall ordnede n-tupler (n·(n−1)·… ) for hver K, og tellingen for K = 2 er uendret', async () => {
    for (const antall of [1, 2, 3]) { const res = await byggPakker(scenario({ antallOpplevelser: antall, utvalg: UBEGR }), kilderMed(stoppN(5))); expect(res.dekning.par.identifisert).toBe(permTall(5, antall)); expect(dekningFeil(res.dekning)).toEqual([]); }
    expect(permTall(5, 1)).toBe(5); expect(permTall(5, 2)).toBe(20); expect(permTall(5, 3)).toBe(60); expect(permTall(2, 3)).toBe(0);
  });
  it('turRekkefølge: K = 2 er parRekkefølge uendret; K = 1 og 3 gir alle ordnede tupler nærmest først, uten gjentakelse', () => {
    expect(turRekkefølge(5, 2)).toEqual(parRekkefølge(5)); expect(turRekkefølge(4, 1)).toEqual([[0], [1], [2], [3]]);
    const t3 = turRekkefølge(5, 3); expect(t3.length).toBe(60); expect(new Set(t3.map(t => t.join(','))).size).toBe(60); expect(t3[0]).toEqual([0, 1, 2]); expect(t3.every(t => new Set(t).size === 3)).toBe(true);
    const sum = t => t.reduce((a, b) => a + b, 0); for (let i = 1; i < t3.length; i++) expect(sum(t3[i])).toBeGreaterThanOrEqual(sum(t3[i - 1]));
  });
  it('lunsj av gir færre nettverkskall enn lunsj på (ingen stedssøk), (3 opplevelser sammenlignes ikke: måles, se docs)', async () => {
    const kall = async (antall, lunsj) => { const k = kilderMed(stoppN(4)); const r = await byggPakker(scenario({ antallOpplevelser: antall, måltid: lunsj ? 'lunsj' : 'ingen', utvalg: UBEGR }), k); return { totalt: r.kostnad.kallTotalt, steder: k.kall.steder.length, pakker: r.pakker.length, perPakke: r.kostnad.kallTotalt / r.pakker.length }; };
    const på = await kall(2, true), av = await kall(2, false), tre = await kall(3, true);
    expect(av.steder).toBe(0); expect(på.steder).toBeGreaterThan(0); expect(av.totalt).toBeLessThan(på.totalt); expect(tre.totalt).toBeGreaterThan(0);   // Kostnaden for 3 vs 2 er MÅLT i docs (ikke antatt): hurtigbufferen gjør at ekstra stopp ikke gir proporsjonalt flere kall på fikstur.
  });
  it('for få stopp for antallet: ingen pakke og en forklarende årsak (ikke en krasj)', async () => {
    const res = await byggPakker(scenario({ antallOpplevelser: 3, utvalg: UBEGR }), kilderMed(stoppN(2))); expect(res.pakker).toHaveLength(0); expect(res.forsøk.some(f => f.utfall === 'ingen_pakke')).toBe(true);
  });
});

import { kallPerPakkeFor, KALL_PER_PAKKE_MAKS } from '../../src/pakker/pakke.js';
describe('kallreservasjon per antall opplevelser', () => {
  it('2 (og 1) = 25 som før; 3 = 38; en tre-opplevelsestur reserverer mer og stoppes av en kallgrense som to-opplevelsesturen klarer', async () => {
    expect(kallPerPakkeFor(2)).toBe(KALL_PER_PAKKE_MAKS); expect(kallPerPakkeFor(1)).toBe(KALL_PER_PAKKE_MAKS); expect(kallPerPakkeFor(3)).toBe(38);
    const u = { maksKall: 30, maksTidMs: 1e9, maksKandidater: 1e9, maksParPerRetning: 6, målGjennomførbarePerRetning: 100 };
    const to = await byggPakker(scenario({ antallOpplevelser: 2, utvalg: u }), kilderMed(stoppN(4))), tre = await byggPakker(scenario({ antallOpplevelser: 3, utvalg: u }), kilderMed(stoppN(4)));
    expect(to.pakker.length).toBeGreaterThan(0); expect(tre.pakker).toHaveLength(0); expect(tre.stoppetAv).toBe('GRENSE_KALL');
  });
});

import { turKombinasjon } from '../../src/pakker/sammensetning.js';
describe('skjerpet: V3 ved én opplevelse, lunsj av med «alltid», og tre ulike attraksjoner', () => {
  it('1 opplevelse: en lunsjkandidat som bare finnes nær «stopp 2» gir ingen V3 — lunsjen får tomt-utfall i stedet', async () => {
    const k = konstruerteKilder(), sc = scenario({ antallOpplevelser: 1 }), v = { ...valgFor(1), lunsj: async () => ({ kandidater: [{ sted: { name: 'Kafé', lat: STOPP[1].lat + 0.001, lon: STOPP[1].lon + 0.001 }, områder: [{ type: 'holdeplass2' }], kilder: ['osm'], rawHours: 'Mo-Su 09:00-22:00' }], telling: [], feilOmråder: [] }) };
    const r = await planlegg(sc, v, { kollektiv: k.kollektiv, gå: k.gå }); expect(r.variant).toBe('V1'); const m = r.etapper.find(e => e.id === 'M'); expect(m.status).toBe('tom'); expect(r.etapper.some(e => e.id === 'E3')).toBe(false);
  });
  it('lunsj av med søk = «alltid»: heller ikke da noe stedssøk', async () => {
    const k = kilderMed(stoppN(4)); await byggPakker(scenario({ måltid: 'ingen', lunsj: { søk: 'alltid' }, utvalg: UBEGR }), k); expect(k.kall.steder).toHaveLength(0);
  });
  it('turKombinasjon: tre ulike attraksjoner selv når alle stopp ligger nær de samme stedene; n = 1 og 2 gir riktig antall', () => {
    const mk = (n, kat) => ({ navn: n, lat: 63, lon: 10, luft: 100, kat: kat || [], hoved: ['natur'], under: ['turrute'], kilder: ['x'], rute: { type: 'Fotrute', betydning: '2' } });
    const liste = ['X', 'Y', 'Z'].map(n => mk(n)), ved = new Map(stoppN(3).map(s => [s.id, { status: 'ok', liste }]));
    const k3 = turKombinasjon(stoppN(3), ved), k2 = turKombinasjon(stoppN(2), ved), k1 = turKombinasjon(stoppN(1), ved);
    expect(new Set(k3.opplevelser.map(o => o.navn)).size).toBe(3); expect(k2.opplevelser).toHaveLength(2); expect(k1.opplevelser).toHaveLength(1); expect(k3.C).toBe(k3.opplevelser[2]);
    expect(turKombinasjon(stoppN(3), new Map(stoppN(3).map(s => [s.id, { status: 'ok', liste: liste.slice(0, 2) }])))).toBeNull();   // bare to ulike attraksjoner finnes: ingen tre-tur
  });
});
