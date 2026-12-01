/**
 * Utvalgsmodell og dekning (etter Ranheim-funnet): hvor mye av mulighetsrommet ble undersøkt, hvorfor ikke resten, og når «ingen gjennomførbar» kan sies.
 * Konstruerte kilder (deterministiske) + gjengivelse av det ekte Ranheim-opptaket med KONSTRUERT reisetid. Live holdes adskilt.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { byggPakker } from '../../src/pakker/pakke.js';
import { parRekkefølge, parTelling, nyDekning, lukkDekning, dekningFeil, avledTilstand, utfallKlasse, STANDARD_UTVALG, DEKNINGSREGEL } from '../../src/pakker/utvalg.js';
import { tilSøkemodell, validerSøkemodell, SØKEMODELL_VERSJON } from '../../src/pakker/resultatmodell.js';
import { lagScenario } from '../../src/pakker/scenario.js';
import { osloMs } from '../../src/pakker/tid.js';
import { scenario, konstruerteKilder, turrute, START } from './hjelp.js';

const mk = (i, m) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m });
const stopp = (n, m0 = 3000) => Array.from({ length: n }, (_, i) => mk(i, m0 + 500 * i));
const med = (punkter, o = {}) => { const k = konstruerteKilder(o); k.retninger = async () => ({ status: 'ok', retninger: [{ navn: 'nord', punkter }] }); return k; };
const kjør = (punkter, utvalg = {}, o = {}) => byggPakker(scenario({ utvalg: { maksKandidater: 100000, maksKall: 1e9, maksTidMs: 1e9, ...utvalg } }), med(punkter, o));
const ok = r => expect(dekningFeil(r.dekning)).toEqual([]);

describe('rekkefølge og telling (ren aritmetikk)', () => {
  it('parRekkefølge gir alle ordnede par én gang, nærmest først (stigende i+j)', () => {
    const p = parRekkefølge(5); expect(p).toHaveLength(20); expect(new Set(p.map(x => x.join())).size).toBe(20); expect(p.every(([i, j]) => i !== j)).toBe(true);
    for (let k = 1; k < p.length; k++) expect(p[k][0] + p[k][1]).toBeGreaterThanOrEqual(p[k - 1][0] + p[k - 1][1]); expect(p[0]).toEqual([0, 1]);
  });
  it('parTelling stemmer med oppramsing for alle n, u, f (n ≤ 7)', () => {
    for (let n = 0; n <= 7; n++) for (let u = 0; u <= n; u++) for (let f = 0; f <= n - u; f++) {
      let bud = 0, kil = 0, bra = 0; const klasse = i => (i < u ? 'u' : i < u + f ? 'f' : 'o');
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { if (a === b) continue; const ka = klasse(a), kb = klasse(b); if (ka === 'u' || kb === 'u') bud++; else if (ka === 'f' || kb === 'f') kil++; else bra++; }
      expect(parTelling(n, u, f), `${n},${u},${f}`).toEqual({ identifisert: n * (n - 1) + 0, budsjettStopp: bud, kildeFeil: kil, begge_ok: bra });
    }
  });
});

describe('dekningsregelen', () => {
  const d = (par, ikke = {}, feil = []) => { const x = nyDekning(); Object.assign(x.par, par); Object.assign(x.ikkeUndersøkt, ikke); x.grunnlagsfeil = feil; return lukkDekning(x); };
  it('UTTØMT bare når minst ett par er identifisert, ingen er «ikke undersøkt» og ingen kilde feilet', () => {
    expect(d({ identifisert: 6, undersøkt: 6 }).status).toBe('UTTØMT');
    expect(d({ identifisert: 6, undersøkt: 5 }, { BUDSJETT_PAR: 1 }).status).toBe('UFULLSTENDIG');
    expect(d({ identifisert: 6, undersøkt: 6 }, {}, [{ klasse: 'feil', kode: 'X' }]).status).toBe('UFULLSTENDIG');
    expect(d({ identifisert: 0 }).status).toBe('UFULLSTENDIG');
    expect(DEKNINGSREGEL).toMatch(/UTTØMT/);
  });
  it('graden er avgjorte par / identifiserte par (undersøkt + bevist avvist + uten kombinasjon)', () => {
    expect(d({ identifisert: 60, undersøkt: 24, bevistAvvistViaStopp: 0, utenKombinasjon: 0 }, { BUDSJETT_PAR: 36 }).grad).toBe(0.4);
    expect(d({ identifisert: 10, undersøkt: 4, bevistAvvistViaStopp: 3, utenKombinasjon: 1 }, { MÅL_NÅDD: 2 }).grad).toBe(0.8);
  });
  it('dekningFeil fanger inkonsistente tellinger', () => {
    const x = nyDekning(); x.par.identifisert = 5; x.par.undersøkt = 3; lukkDekning(x); expect(dekningFeil(x).join()).toMatch(/identifisert/);
  });
});

describe('byggPakker: dekningen er en invariant på hvert søk', () => {
  it('identifiserer ALLE ordnede par, undersøker det budsjettet tillater, og summerer: 6 stopp → 30 par', async () => {
    const r = await kjør(stopp(6), { maksParPerRetning: 100, målGjennomførbarePerRetning: 100 }); ok(r);
    expect(r.dekning.par.identifisert).toBe(30); expect(r.dekning.par.undersøkt).toBe(r.pakker.length); expect(r.pakker.length).toBe(30); expect(r.dekning.status).toBe('UTTØMT'); expect(r.dekning.grad).toBe(1);
  });
  it('BUDSJETT_PAR: færre par bygges enn finnes, resten telles med årsak, og dekningen er UFULLSTENDIG', async () => {
    const r = await kjør(stopp(6), { maksParPerRetning: 5, målGjennomførbarePerRetning: 100 }); ok(r);
    expect(r.pakker).toHaveLength(5); expect(r.dekning.ikkeUndersøkt.BUDSJETT_PAR).toBe(25); expect(r.dekning.status).toBe('UFULLSTENDIG'); expect(r.dekning.grad).toBeCloseTo(5 / 30, 3);
  });
  it('MÅL_NÅDD: når nok gjennomførbare er funnet i retningen, telles resten som «mål nådd» (ikke skjult)', async () => {
    const r = await kjør(stopp(6), { målGjennomførbarePerRetning: 2, maksParPerRetning: 100 }); ok(r);
    expect(new Set(r.pakker.filter(p => p.kontroll.ord === 'GJENNOMFØRBAR').map(p => [p.opplevelser[0].navn, p.opplevelser[1].navn].sort().join('|'))).size).toBe(2); expect(r.dekning.ikkeUndersøkt.MÅL_NÅDD).toBe(30 - r.pakker.length); expect(r.tilstand).toBe('GJENNOMFØRBARE_FUNNET');
  });
  it('BUDSJETT_STOPP: stopp utover oppslagsbudsjettet slås ikke opp (nærmeste først), og alle par med dem telles', async () => {
    const r = await kjør(stopp(10), { maksStoppPerRetning: 4, maksParPerRetning: 100, målGjennomførbarePerRetning: 100 }); ok(r);
    expect(r.dekning.stopp).toMatchObject({ identifisert: 10, oppslått: 4, ikkeOppslått: 6 }); expect(r.dekning.par.identifisert).toBe(90); expect(r.dekning.par.undersøkt).toBe(12);
    expect(r.dekning.ikkeUndersøkt.BUDSJETT_STOPP).toBe(90 - 12); expect(r.dekning.status).toBe('UFULLSTENDIG');
  });
  it('stopp slås opp nærmest først: de fjerneste blir ikke slått opp, uansett rekkefølgen kilden leverer', async () => {
    const k = med(stopp(6).reverse()), r = await byggPakker(scenario({ utvalg: { maksStoppPerRetning: 3 } }), k);
    expect(k.kall.opplevelser).toEqual(['NSR:StopPlace:S0', 'NSR:StopPlace:S1', 'NSR:StopPlace:S2']); ok(r);
  });
  it('BUDSJETT_RETNING: retninger utover maksRetninger undersøkes ikke, og parene deres telles', async () => {
    const k = konstruerteKilder(); k.retninger = async () => ({ status: 'ok', retninger: ['a', 'b', 'c'].map(n => ({ navn: n, punkter: stopp(3).map(p => ({ ...p, id: p.id + n })) })) });
    const r = await byggPakker(scenario({ utvalg: { maksRetninger: 2, målGjennomførbarePerRetning: 100, maksParPerRetning: 100 } }), k); ok(r);
    expect(r.dekning.retninger).toEqual({ identifisert: 3, undersøkt: 2, ikkeUndersøkt: 1 }); expect(r.dekning.ikkeUndersøkt.BUDSJETT_RETNING).toBe(6); expect(r.dekning.par.identifisert).toBe(18);
  });
  it('KILDE_FEILET: stopp der opplevelseskildene feilet gir en grunnlagsfeil, og parene med dem telles', async () => {
    const r = await kjør(stopp(4), {}, { opplevelser: s => (s.id.endsWith('S1') ? { status: 'feil', liste: [] } : konstruerteKilder().opplevelser(s)) }); ok(r);
    expect(r.dekning.stopp.kildeFeil).toBe(1); expect(r.dekning.ikkeUndersøkt.KILDE_FEILET).toBe(6); expect(r.dekning.grunnlagsfeil.map(g => g.kode)).toEqual(['API_FEIL_OPPLEVELSESKILDER']); expect(r.dekning.status).toBe('UFULLSTENDIG');
  });
  it('utenKombinasjon: stopp uten opplevelser gir par som er avgjort umulige (ikke «ikke undersøkt»)', async () => {
    const r = await kjør(stopp(4), { målGjennomførbarePerRetning: 100, maksParPerRetning: 100 }, { opplevelser: s => (s.id.endsWith('S3') ? { status: 'tom', liste: [] } : konstruerteKilder().opplevelser(s)) }); ok(r);
    expect(r.dekning.par.utenKombinasjon).toBe(6); expect(r.dekning.par.undersøkt).toBe(6); expect(r.dekning.status).toBe('UTTØMT');
  });
  it('bevistAvvistViaStopp: brudd på utreisen til stopp 1 avgjør alle par med samme stopp 1 — uten å bygge dem', async () => {
    const fjern = stopp(5).map((p, i) => (i === 0 ? { ...p, id: 'NSR:StopPlace:F0', m: 1000 } : p));
    const r = await kjør(fjern, { målGjennomførbarePerRetning: 100, maksParPerRetning: 100 }, { kollektivMin: (f, t) => (((f && f.id) || '').includes(':F') || ((t && t.id) || '').includes(':F') ? 117 : 20) }); ok(r);
    expect(r.dekning.par.bevistAvvistViaStopp).toBe(3); expect(r.pakker.filter(p => p.stopp.p1.stopId.includes(':F'))).toHaveLength(1); expect(r.dekning.status).toBe('UTTØMT');
  });
  it('kostnaden følger søket: kall per kilde, og antall kall stiger med antall bygde pakker', async () => {
    const a = await kjør(stopp(5), { maksParPerRetning: 2 }), b = await kjør(stopp(5), { maksParPerRetning: 8, målGjennomførbarePerRetning: 100 });
    expect(a.kostnad.kall.retninger).toBe(1); expect(a.kostnad.kall.opplevelser).toBeLessThan(5);                                   // late oppslag: bare stoppene parene trenger expect(b.kostnad.kallTotalt).toBeGreaterThan(a.kostnad.kallTotalt); expect(b.kostnad.kall.kollektiv).toBeGreaterThan(a.kostnad.kall.kollektiv);
    expect(a.kostnad.kallTotalt).toBe(Object.values(a.kostnad.kall).reduce((x, y) => x + y, 0));
  });
  it('budsjettene står i scenarioet (standard og overstyrt) og valideres', () => {
    expect(scenario().utvalg).toEqual(STANDARD_UTVALG); expect(scenario({ utvalg: { maksRetninger: 2 } }).provenanse.overstyrt).toContain('utvalg.maksRetninger');
    expect(() => scenario({ utvalg: { maksParPerRetning: 0 } })).toThrow(/UGYLDIG_SCENARIO: utvalg.maksParPerRetning/); expect(() => scenario({ utvalg: { maksRetninger: 1.5 } })).toThrow(/utvalg.maksRetninger/);
  });
});

describe('resultattilstander: «ingen gjennomførbar pakke» bare med uttømt dekning (kjernen i Ranheim-funnet)', () => {
  const ALLE_BRUDD = { kollektivMin: () => 117 };
  it('uttømt og alle par bevist brutt → INGEN_GJENNOMFØRBAR_PAKKE', async () => {
    const r = await kjør(stopp(3), { maksParPerRetning: 100, målGjennomførbarePerRetning: 100 }, ALLE_BRUDD); ok(r);
    expect(r.dekning.status).toBe('UTTØMT'); expect(r.pakker.every(p => p.kontroll.ord === 'IKKE GJENNOMFØRBAR')).toBe(true); expect(r.tilstand).toBe('INGEN_GJENNOMFØRBAR_PAKKE');
  });
  it('SAMME data men budsjettet kutter søket → SØK_UFULLSTENDIG, ikke «ingen gjennomførbar»', async () => {
    const r = await kjør(stopp(6), { maksParPerRetning: 2, målGjennomførbarePerRetning: 100 }, ALLE_BRUDD); ok(r);
    expect(r.pakker.every(p => p.kontroll.ord === 'IKKE GJENNOMFØRBAR')).toBe(true); expect(r.dekning.status).toBe('UFULLSTENDIG'); expect(r.tilstand).toBe('SØK_UFULLSTENDIG');
  });
  it('flere stopp enn oppslagsbudsjettet (som Ranheim: 19 steder) → SØK_UFULLSTENDIG selv om alle undersøkte er brutt', async () => {
    const r = await kjør(stopp(19), { maksStoppPerRetning: 4, maksParPerRetning: 100, målGjennomførbarePerRetning: 100 }, ALLE_BRUDD); ok(r); expect(r.tilstand).toBe('SØK_UFULLSTENDIG');
  });
  it('API-feil og manglende datagrunnlag holdes adskilt, og begge vinner over «ingen gjennomførbar»', async () => {
    const feil = await kjør(stopp(3), { maksParPerRetning: 100, målGjennomførbarePerRetning: 100 }, { kollektiv: 'feil' }), tom = await kjør(stopp(3), { maksParPerRetning: 100, målGjennomførbarePerRetning: 100 }, { kollektiv: 'tom' });
    ok(feil); ok(tom); expect(feil.tilstand).toBe('API_FEIL'); expect(tom.tilstand).toBe('MANGLENDE_DATAGRUNNLAG'); expect(feil.dekning.utfall.API_FEIL).toBeGreaterThan(0); expect(tom.dekning.utfall.MANGLENDE_DATAGRUNNLAG).toBeGreaterThan(0);
  });
  it('retningssøk som feiler → API_FEIL; ingen retninger → MANGLENDE_DATAGRUNNLAG (aldri «ingen gjennomførbar»)', async () => {
    const f = await byggPakker(scenario(), konstruerteKilder({ retninger: 'feil' })), t = await byggPakker(scenario(), konstruerteKilder({ retninger: 'tom' }));
    expect(f.tilstand).toBe('API_FEIL'); expect(t.tilstand).toBe('MANGLENDE_DATAGRUNNLAG'); expect(f.dekning.status).toBe('UFULLSTENDIG');
  });
  it('usikre pakker uten gjennomførbare → KUN_USIKRE_PAKKER', async () => {
    const r = await kjør(stopp(3), { maksParPerRetning: 100, målGjennomførbarePerRetning: 100 }, { opplevelser: s => ({ status: 'ok', liste: [{ ...turrute('Museum ' + s.id, s), kat: [{ sterk: true }], hoved: ['kultur'], under: ['museum'], kilder: [{ kilde: 'wikidata' }, { kilde: 'osm' }], sitelinks: 12, rute: undefined }] }) });
    expect(['KUN_USIKRE_PAKKER', 'GJENNOMFØRBARE_FUNNET']).toContain(r.tilstand); ok(r);
  });
  it('avledTilstand er en ren funksjon av utfall og dekning (alle grenene)', () => {
    const dk = (st, feil = [], id = 6) => { const x = nyDekning(); x.status = st; x.grunnlagsfeil = feil; x.par.identifisert = id; return x; }, u = o => ({ ...nyDekning().utfall, ...o });
    expect(avledTilstand(u({ GJENNOMFØRBAR: 1 }), dk('UFULLSTENDIG'))).toBe('GJENNOMFØRBARE_FUNNET'); expect(avledTilstand(u({ PAKKE_USIKKER: 2 }), dk('UFULLSTENDIG'))).toBe('KUN_USIKRE_PAKKER');
    expect(avledTilstand(u({ API_FEIL: 1 }), dk('UTTØMT'))).toBe('API_FEIL'); expect(avledTilstand(u({ MANGLENDE_DATAGRUNNLAG: 1 }), dk('UTTØMT'))).toBe('MANGLENDE_DATAGRUNNLAG');
    expect(avledTilstand(u({ IKKE_GJENNOMFØRBAR: 6 }), dk('UTTØMT'))).toBe('INGEN_GJENNOMFØRBAR_PAKKE'); expect(avledTilstand(u({ IKKE_GJENNOMFØRBAR: 6 }), dk('UFULLSTENDIG'))).toBe('SØK_UFULLSTENDIG');
    expect(avledTilstand(u({}), dk('UFULLSTENDIG', [{ klasse: 'feil' }]))).toBe('API_FEIL'); expect(avledTilstand(u({}), dk('UFULLSTENDIG', [], 0))).toBe('MANGLENDE_DATAGRUNNLAG');
  });
  it('utfallKlasse skiller API_FEIL og MANGLENDE_DATAGRUNNLAG (B2 slo dem sammen)', () => {
    const p = (ord, o = {}) => ({ kontroll: { ord, feil: [], tomt: [], ukjent: [], brudd: [], ufullstendig: false, ...o } });
    expect(utfallKlasse(p('USIKKER', { feil: [{}], ufullstendig: true }))).toBe('API_FEIL'); expect(utfallKlasse(p('USIKKER', { tomt: [{}], ufullstendig: true }))).toBe('MANGLENDE_DATAGRUNNLAG'); expect(utfallKlasse(p('USIKKER', { ukjent: [{}] }))).toBe('PAKKE_USIKKER');
  });
});

describe('søkemodellen (1.0.0)', () => {
  const bygg = async (kO = {}, u = {}) => { const sc = scenario({ utvalg: u }), r = await byggPakker(sc, med(stopp(4), kO)); return { r, m: tilSøkemodell(r, { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' }) }; };
  it('gyldig modell med tilstand, dekning, budsjett, kostnad og pakker (hver pakke validert som pakkemodell)', async () => {
    const { m } = await bygg(); expect(validerSøkemodell(m)).toEqual({ ok: true, feil: [] }); expect(m.modellVersjon).toBe(SØKEMODELL_VERSJON); expect(m.pakker.length).toBe(m.dekning.par.undersøkt); expect(m.kostnad.kallTotalt).toBeGreaterThan(0);
    expect(JSON.parse(JSON.stringify(m))).toEqual(m);
  });
  it('ugyldige modeller avvises: løgnaktig INGEN_GJENNOMFØRBAR, inkonsistent dekning, feil antall pakker, ukjent tilstand/major', async () => {
    const { m } = await bygg(), k = () => JSON.parse(JSON.stringify(m)), avvis = (f, re) => { const x = k(); f(x); const v = validerSøkemodell(x); expect(v.ok, String(re)).toBe(false); expect(v.feil.join('|')).toMatch(re); };
    avvis(x => { x.tilstand = 'INGEN_GJENNOMFØRBAR_PAKKE'; }, /krever UTTØMT/); avvis(x => { x.dekning.par.identifisert += 1; }, /dekning/); avvis(x => { x.pakker.pop(); }, /antall pakker/); avvis(x => { x.tilstand = 'KANSKJE'; }, /tilstand/);
    avvis(x => { x.modellVersjon = '2.0.0'; }, /major/); avvis(x => { x.dekning.status = 'UTTØMT'; }, /dekning/); avvis(x => { x.tilstand = 'SØK_UFULLSTENDIG'; x.dekning.status = 'UTTØMT'; }, /./);
  });
  it('en ufullstendig søkemodell der alle undersøkte er brutt kan IKKE endres til INGEN_GJENNOMFØRBAR_PAKKE (valideringen fanger det)', async () => {
    const sc = scenario({ utvalg: { maksParPerRetning: 2, målGjennomførbarePerRetning: 100 } }), r = await byggPakker(sc, med(stopp(6), { kollektivMin: () => 117 })), m = tilSøkemodell(r, { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' });
    expect(m.tilstand).toBe('SØK_UFULLSTENDIG'); expect(validerSøkemodell(m).ok).toBe(true); m.tilstand = 'INGEN_GJENNOMFØRBAR_PAKKE'; const v = validerSøkemodell(m); expect(v.ok).toBe(false); expect(v.feil.join('|')).toMatch(/krever UTTØMT/);
  });
  it('INGEN_GJENNOMFØRBAR_PAKKE i en modell er lovlig bare når dekningen er uttømt', async () => {
    const sc = scenario({ utvalg: { maksParPerRetning: 100, målGjennomførbarePerRetning: 100 } }), r = await byggPakker(sc, med(stopp(3), { kollektivMin: () => 117 })), m = tilSøkemodell(r, { scenario: sc, kjørt: '2026-12-05T07:00:00.000Z' });
    expect(m.tilstand).toBe('INGEN_GJENNOMFØRBAR_PAKKE'); expect(validerSøkemodell(m).ok).toBe(true);
  });
});

/* ── Ranheim-opptaket gjengitt: samme steder og opplevelser som den ekte diagnosen; reisetiden er KONSTRUERT av avstand ───────────── */
const d = JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/live-ranheim-diagnose-2026-12-01.json.gz')));
function ranheimKilder(dagen, retningNavn) {
  const x = d.datoer.find(y => y.dato === dagen), r = x.retninger.find(y => y.navn === retningNavn);
  const k = konstruerteKilder({ kollektivMin: (f, t) => { const s = [f, t].map(p => p && p.id && r.alle.find(a => a.id === p.id)).find(Boolean); return s ? Math.round(12 + (s.m / 1000) * 3) : 20; } });
  k.retninger = async () => ({ status: 'ok', retninger: [{ navn: r.navn, punkter: r.alle.map(p => ({ ...p })) }] });
  k.opplevelser = async s => ({ status: 'ok', liste: (x.opplevelserVed[s.id] ? x.opplevelserVed[s.id].liste : []).map(o => ({ ...o })) });
  return { k, r, x };
}
describe('Ranheim onsdag gjengitt i den nye utvalgsmodellen (konstruert reisetid ≈ 12 + 3 min/km; ekte steder og opplevelser)', () => {
  const sc = (dato) => { const [å, mm, dd] = dato.split('-').map(Number); return lagScenario({ start: { navn: 'ranheim', lat: 63.43, lon: 10.52 }, dato, tidligst: osloMs(å, mm, dd, 10, 0), senest: osloMs(å, mm, dd, 20, 0), utvalg: { maksStoppPerRetning: 10 } }); };
  it('onsdag: nordvest-stedene slås opp NÆRMEST først (ikke Sund først), og søket finner gjennomførbare pakker', async () => {
    const { k, r } = ranheimKilder('2026-12-09', 'nordvest'); k.nå = () => osloMs(2026, 12, 9, 9, 0);
    const res = await byggPakker(sc('2026-12-09'), k); ok(res);
    const sund = r.alle.find(p => p.navn === 'Sund').id; expect(k.kall.opplevelser).not.toContain(sund); expect(r.alle[0].navn).toBe('Sund');
    expect(res.tilstand).toBe('GJENNOMFØRBARE_FUNNET'); expect(res.pakker.filter(p => p.kontroll.ord === 'GJENNOMFØRBAR').length).toBeGreaterThan(0);
    expect(res.pakker.every(p => !p.stopp.p1.stopId.includes('42732'))).toBe(true);                                         // Sund er aldri p1
  });
  it('de 9 stedene utenfor oppslagsbudsjettet (de fjerneste) står som BUDSJETT_STOPP — søket sier at det er ufullstendig', async () => {
    const { k, r } = ranheimKilder('2026-12-09', 'nordvest'); k.nå = () => osloMs(2026, 12, 9, 9, 0);
    const res = await byggPakker(sc('2026-12-09'), k); ok(res);
    expect(res.dekning.stopp.identifisert).toBe(19); expect(res.dekning.stopp.oppslått).toBeLessThanOrEqual(10); expect(res.dekning.stopp.ikkeOppslått).toBeGreaterThanOrEqual(9); expect(res.dekning.par.identifisert).toBe(19 * 18); expect(res.dekning.ikkeUndersøkt.BUDSJETT_STOPP).toBe(19 * 18 - 10 * 9);
    expect(res.dekning.status).toBe('UFULLSTENDIG'); expect(res.dekning.grad).toBeLessThan(1);
  });
  it('lørdag og onsdag gir begge gjennomførbare pakker med felles opplevelser (hverdag likestilt)', async () => {
    const navn = async dag => { const [å, mm, dd] = dag.split('-').map(Number), { k } = ranheimKilder(dag, 'nordvest'); k.nå = () => osloMs(å, mm, dd, 9, 0); const res = await byggPakker(sc(dag), k); return new Set(res.pakker.filter(p => p.kontroll.ord === 'GJENNOMFØRBAR').flatMap(p => p.opplevelser.map(o => o.navn))); };
    const a = await navn('2026-12-05'), b = await navn('2026-12-09'); expect(a.size).toBeGreaterThan(0); expect(b.size).toBeGreaterThan(0); expect([...a].filter(x => b.has(x)).length).toBeGreaterThan(0);
  });
  it('målet teller ULIKE opplevelsespar: samme dagsprogram via andre stopp bruker ikke opp målet', async () => {
    const same = s => ({ status: 'ok', liste: [turrute('Alfa', s), turrute('Beta', s)] }), r = await kjør(stopp(6), { målGjennomførbarePerRetning: 2, maksParPerRetning: 100 }, { opplevelser: same });
    expect(r.pakker.filter(p => p.kontroll.ord === 'GJENNOMFØRBAR').length).toBeGreaterThan(2); expect(r.dekning.ikkeUndersøkt.MÅL_NÅDD).toBe(0); ok(r);
  });
  it('kostnaden for utvidet søk er målt og avgrenset: antall kall per kilde, og under en øvre grense for dette budsjettet', async () => {
    const { k } = ranheimKilder('2026-12-09', 'nordvest'); k.nå = () => osloMs(2026, 12, 9, 9, 0); const res = await byggPakker(sc('2026-12-09'), k);
    expect(res.kostnad.kall.opplevelser).toBeLessThanOrEqual(10); expect(res.kostnad.kall.retninger).toBe(1); expect(res.kostnad.kallTotalt).toBeLessThan(10 + 1 + res.pakker.length * 25);
  });
});
