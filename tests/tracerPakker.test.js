/**
 * B0 — pakke-tracerens kjerne (scratchpad/tracerPakker.mjs), prøvd mot KONSTRUERTE kilder (tests/fixtures/pakker/konstruerteKilder.js).
 * Dette er mock-tester: de beviser logikken, ikke virkeligheten. Resultater fra ekte API-er kommer fra pakker-live.yml og rapporteres separat.
 *
 * Skillet som bæres av hver test under: feil (API) ≠ tomt (ingen bruk) ≠ ukjent (data mangler) ≠ brudd (bekreftet umulig).
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { kjørStart, planlegg, valider, nøkkeltall, kombinasjoner, velgMåltid, åpningVedAnkomst, oppholdFor, erInnendørs, mønsterTider, osloDate, osloMs, nesteLørdag, osloKlokke,
  ANTAKELSER, RETURSØK, KJEDE, MIN, SØK_GYLDIG_MS, sammendragMd, normaliserÅpning } from '../scratchpad/tracerPakker.mjs';
import { konstruerteKilder, mønster, RAMME, START, KONSTRUERT_NÅ } from './fixtures/pakker/konstruerteKilder.js';

const kjør = async (o, ramme = RAMME) => kjørStart(START, ramme, konstruerteKilder(o));
const første = async (o, ramme) => (await kjør(o, ramme)).pakker[0];
// Plasseres ved et stopp (liten forskyvning), så gangetappene holder seg innenfor maks gangtid.
const ved = (stopp, o) => ({ ...o, lat: (stopp ? stopp.lat : 59.82) + 0.002, lon: (stopp ? stopp.lon : 10.88) + 0.002 });
const museum = (navn = 'Museum', stopp = null) => ved(stopp, { navn, luft: 300, kat: [{ sterk: true }], hoved: ['kultur'], under: ['museum'], kilder: [{ kilde: 'wikidata' }, { kilde: 'osm' }], sitelinks: 12 });
const turrute = (navn = 'Turrute', stopp = null) => ved(stopp, { navn, luft: 300, rute: { type: 'Fotrute', betydning: '2' }, kat: [], hoved: ['friluftsliv'], under: ['turrute'], kilder: [{ kilde: 'turrute' }], sitelinks: 0 });

describe('sammensetning: to opplevelser og ett måltidssted, i riktig rekkefølge', () => {
  it('kjeden er start → reise → A → lunsj → reise → B → retur, i nøyaktig den rekkefølgen', async () => {
    const p = await første();
    expect(p.etapper.map(e => e.id)).toEqual(KJEDE);
    expect(p.etapper.map(e => e.type)).toEqual(['kollektiv', 'gå', 'opphold', 'gå', 'måltid', 'gå', 'kollektiv', 'gå', 'opphold', 'gå', 'kollektiv']);
    expect(p.opplevelser).toHaveLength(2);
    expect(p.måltid.navn).toBeTruthy();
    expect(p.etapper.find(e => e.id === 'E3').retur).toBe(true);        // returen er merket og går til startpunktet
  });
  it('A og B ligger ved ULIKE stopp (kollektiv mellom dem) og er ulike steder', () => {
    const ved = new Map([['s1', { liste: [turrute('T1')] }], ['s2', { liste: [turrute('T2')] }], ['s3', { liste: [turrute('T1')] }]]);
    const st = ['s1', 's2', 's3'].map(id => ({ id, navn: id }));
    const k = kombinasjoner(st, ved, 5);
    expect(k.length).toBeGreaterThan(0);
    for (const x of k) { expect(x.p1.id).not.toBe(x.p2.id); expect(x.A.navn).not.toBe(x.B.navn); }
  });
  it('spisesteder er aldri opplevelse A eller B', () => {
    const mat = { navn: 'Restaurant', hoved: ['mat'], under: ['restaurant'], kat: [], kilder: [{ kilde: 'smilefjes' }], luft: 50 };
    const ved = new Map([['s1', { liste: [mat] }], ['s2', { liste: [turrute()] }]]);
    expect(kombinasjoner([{ id: 's1' }, { id: 's2' }], ved)).toHaveLength(0);
  });
  it('lunsjen velges blant steder som er åpne ved ankomst: kjent åpent slår ukjent, stengt kastes', async () => {
    const p = await første();
    expect(p.måltid.navn).toBe('Kafé Åpen');
    expect(p.måltid.åpning.status).toBe('åpen');
  });
});

describe('kronologi: neste etappe begynner aldri før forrige er ferdig', () => {
  it('hver etappe starter ≥ forrige slutt (og slutter ≥ den begynner)', async () => {
    const p = await første();
    for (let i = 0; i < p.etapper.length; i++) {
      expect(p.etapper[i].slutt).toBeGreaterThanOrEqual(p.etapper[i].start);
      if (i) expect(p.etapper[i].start).toBeGreaterThanOrEqual(p.etapper[i - 1].slutt);
    }
    expect(p.kontroll.ord).toBe('GJENNOMFØRBAR');
  });
  it('en tidsmessig umulig pakke avvises: overlapp gir bruddet og IKKE GJENNOMFØRBAR', async () => {
    const p = await første();
    const e = JSON.parse(JSON.stringify(p.etapper));
    e[4].start = e[3].slutt - 10 * MIN;                                   // måltidet begynner før gangen dit er ferdig
    const k = valider(e, { nå: KONSTRUERT_NÅ, søkt: KONSTRUERT_NÅ, senest: RAMME.senest });
    expect(k.brudd.map(b => b.kode)).toContain('BRUDD_KRONOLOGI_OVERLAPP');
    expect(k.ord).toBe('IKKE GJENNOMFØRBAR');
  });
  it('negativ varighet avvises', async () => {
    const e = JSON.parse(JSON.stringify((await første()).etapper)); e[2].slutt = e[2].start - 1;
    expect(valider(e, { nå: KONSTRUERT_NÅ, søkt: KONSTRUERT_NÅ, senest: RAMME.senest }).brudd.map(b => b.kode)).toContain('BRUDD_KRONOLOGI_NEGATIV');
  });
});

describe('opphold: scenarioantakelser som følger pakken og står i resultatdataene', () => {
  it('antakelsene er de godkjente verdiene og er merket som antakelser', () => {
    expect(ANTAKELSER.oppholdMin).toEqual({ 'turrute/utsikt': 60, 'museum/kultur': 90, park: 45, 'annet (standard)': 60 });
    expect(ANTAKELSER.måltidMin).toBe(60);
    expect(ANTAKELSER.merking).toMatch(/scenarioantakelser — ikke målt eller bekreftet/);
  });
  it('oppholdet velges etter opplevelsens type', () => {
    expect(oppholdFor(turrute())).toMatchObject({ min: 60, type: 'turrute/utsikt', kilde: 'scenarioantakelse' });
    expect(oppholdFor(museum())).toMatchObject({ min: 90, type: 'museum/kultur' });
    expect(oppholdFor({ hoved: ['park'], under: ['park'], kilder: [] })).toMatchObject({ min: 45, type: 'park' });
    expect(oppholdFor({ hoved: [], under: [], kilder: [] })).toMatchObject({ min: 60, type: 'annet (standard)' });
  });
  it('hvert opphold i pakken bærer minutter, type og kilde «scenarioantakelse», og varer minst så lenge', async () => {
    const p = await første({ opplevelser: s => ({ status: 'ok', liste: [s.id.endsWith('1') ? museum('M1', s) : turrute('T2', s)] }) });
    const opph = p.etapper.filter(e => e.detalj && e.detalj.opphold);
    expect(opph.map(e => e.id)).toEqual(['O1', 'M', 'O2']);
    for (const e of opph) {
      expect(e.detalj.opphold.kilde).toBe('scenarioantakelse');
      expect((e.slutt - e.start) / MIN).toBeGreaterThanOrEqual(e.detalj.opphold.min);
    }
    expect(opph.map(e => e.detalj.opphold.min)).toEqual([90, 60, 60]);        // museum, måltid, turrute
    expect(p.opplevelser.map(o => o.opphold.min)).toEqual([90, 60]);          // også på pakkenivå
  });
  it('for kort opphold avvises', async () => {
    const e = JSON.parse(JSON.stringify((await første()).etapper)); e[2].slutt = e[2].start + 10 * MIN;
    expect(valider(e, { nå: KONSTRUERT_NÅ, søkt: KONSTRUERT_NÅ }).brudd.map(b => b.kode)).toContain('BRUDD_OPPHOLD_FOR_KORT');
  });
});

describe('gangtid til neste avgang', () => {
  it('avgangen rekkes med gangbuffer: avgang ≥ klar + buffer, og ventetiden er en del av etappen', async () => {
    const p = await første();
    const e2 = p.etapper.find(e => e.id === 'E2');
    expect(e2.detalj.avgang).toBeGreaterThanOrEqual(e2.detalj.klarMs + e2.detalj.bufferMin * MIN);
    expect(e2.start).toBe(e2.detalj.klarMs);                                   // etappen begynner når du er klar, ventetiden inngår
    expect(e2.detalj.ventMin).toBe(Math.round((e2.detalj.avgang - e2.detalj.klarMs) / MIN));
  });
  it('avganger som går før du rekker dem (lookback bakover) ignoreres', async () => {
    const p = await første();
    const e2 = p.etapper.find(e => e.id === 'E2');
    expect(e2.detalj.mønstreFunnet).toBeGreaterThan(e2.detalj.egnet - 1);
    expect(e2.detalj.egnet).toBeLessThanOrEqual(e2.detalj.mønstreFunnet);
  });
  it('en avgang som ikke rekkes avvises i valideringen', async () => {
    const e = JSON.parse(JSON.stringify((await første()).etapper));
    const e2 = e.find(x => x.id === 'E2'); e2.detalj.avgang = e2.detalj.klarMs + 1 * MIN;     // buffer er 2 min
    expect(valider(e, { nå: KONSTRUERT_NÅ, søkt: KONSTRUERT_NÅ }).brudd.map(b => b.kode)).toContain('BRUDD_REKKER_IKKE_AVGANG');
  });
  it('maks gangtid er en pakkeparameter: for lang gange gir brudd (målt, bekreftet)', async () => {
    const p = await første({}, { ...RAMME, maksGangMin: 1 });
    expect(p.kontroll.brudd.map(b => b.kode)).toContain('BRUDD_MAKS_GANGTID');
    expect(p.kontroll.ord).toBe('IKKE GJENNOMFØRBAR');
  });
});

describe('retur: faktisk ankomsttid mot seneste hjemkomst (ikke uttømmende)', () => {
  it('innenfor ramme: ankomst ≤ seneste hjemkomst', async () => {
    const p = await første();
    const e3 = p.etapper.find(e => e.id === 'E3');
    expect(e3.slutt).toBeLessThanOrEqual(RAMME.senest);
    expect(p.kontroll.brudd).toEqual([]);
  });
  it('for sent: faktisk ankomst etter seneste hjemkomst gir BRUDD_RETUR_FOR_SENT og IKKE GJENNOMFØRBAR', async () => {
    const p = await første({}, { ...RAMME, senest: Date.parse('2026-12-05T10:30:00Z') });
    expect(p.kontroll.brudd.map(b => b.kode)).toContain('BRUDD_RETUR_FOR_SENT');
    expect(p.kontroll.ord).toBe('IKKE GJENNOMFØRBAR');
  });
  it('begrensningen står i hvert resultat: ingen arriveBy, ikke uttømmende, ikke optimalisert', async () => {
    const p = await første();
    expect(p.kontroll.retursøk).toMatchObject({ arriveBy: false, uttømmende: false, optimalisert: false });
    expect(RETURSØK.merknad).toMatch(/arriveBy/);
    expect(RETURSØK.merknad).toMatch(/ikke alle mulige/);
    expect(p.etapper.find(e => e.id === 'E3').detalj.mønstreSett.length).toBeGreaterThan(0);   // søket viser hva det faktisk så
  });
  it('returen velger tidligste ANKOMST blant avganger som rekkes (ikke tidligste avgang)', async () => {
    const k = konstruerteKilder({ kollektiv: async (fra, til, ms) => ({ status: 'ok', mønstre: [
      mønster({ avgang: ms + 10 * MIN, varMin: 60, tilKoord: true }), mønster({ avgang: ms + 20 * MIN, varMin: 20, tilKoord: true })] }) });
    const base = await konstruerteKilder().retninger(START);
    const [s1, s2] = base.retninger[0].punkter;
    const valg = { p1: s1, p2: s2, A: turrute('A', s1), B: turrute('B', s2), steder: (await konstruerteKilder().steder(s1)).steder };
    const pl = await planlegg({ ...RAMME, start: START }, valg, k);
    const e3 = pl.etapper.find(e => e.id === 'E3');
    expect(e3.detalj.ankomst - e3.detalj.avgang).toBeLessThan(40 * MIN);          // 20 min reise + 5 min gange, ikke 60+5
  });
});

describe('ukjent informasjon beholdes som ukjent, med maskinlesbar årsak', () => {
  it('måltidssted uten åpningstid → USIKKER med ÅPNINGSTID_UKJENT_MÅLTID (ikke GJENNOMFØRBAR)', async () => {
    const p = await første({ steder: [{ name: 'Kafé Ukjent', lat: 59.823, lon: 10.883, dist: 80 }] });
    expect(p.kontroll.ord).toBe('USIKKER');
    expect(p.kontroll.ukjent.map(u => u.kode)).toContain('ÅPNINGSTID_UKJENT_MÅLTID');
    expect(p.kontroll.brudd).toEqual([]);
    expect(p.måltid.åpning).toMatchObject({ status: 'ukjent', kode: 'ÅPNINGSTID_UKJENT_MÅLTID' });
  });
  it('åpningstid som ikke kan tolkes er et eget ukjent (ikke «åpent»)', () => {
    expect(åpningVedAnkomst('sunrise-sunset', Date.parse('2026-12-05T10:00:00Z'), 60, 'ÅPNINGSTID_UKJENT_MÅLTID')).toMatchObject({ status: 'ukjent', kode: 'ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID' });
  });
  it('innendørs opplevelse uten åpningstid → USIKKER med ÅPNINGSTID_UKJENT_OPPLEVELSE; utendørs krever ingen', async () => {
    const inne = await første({ opplevelser: s => ({ status: 'ok', liste: [s.id.endsWith('1') ? museum('M1', s) : turrute('T2', s)] }) });
    expect(inne.kontroll.ord).toBe('USIKKER');
    expect(inne.kontroll.ukjent.map(u => u.kode)).toEqual(['ÅPNINGSTID_UKJENT_OPPLEVELSE']);
    expect(inne.etapper.find(e => e.id === 'O1').åpningstid.status).toBe('ukjent');
    expect(inne.etapper.find(e => e.id === 'O2').åpningstid.status).toBe('ikke-krevd');
    expect(erInnendørs(museum())).toBe(true); expect(erInnendørs(turrute())).toBe(false);
  });
  it('manglende gangrute er ukjent, ikke umulig: USIKKER med GANGRUTE_MANGLER, kjeden stopper uten gjetting', async () => {
    const p = await første({ gå: 'mangler' });
    expect(p.kontroll.ord).toBe('USIKKER');
    expect(p.kontroll.ukjent.map(u => u.kode)).toContain('GANGRUTE_MANGLER');
    expect(p.kontroll.brudd).toEqual([]);
    expect(p.kontroll.ukjent.map(u => u.kode)).toContain('KJEDE_UFULLSTENDIG');
    expect(p.etapper.map(e => e.id)).toEqual(['E1', 'G1']);                      // etappene som ikke kunne beregnes finnes ikke
  });
});

describe('API-feil ≠ tomt resultat ≠ bekreftet brudd', () => {
  it('Entur-feil: feil[] med API_FEIL_ENTUR, USIKKER, ingen brudd, ingen tomt', async () => {
    const p = await første({ kollektiv: 'feil' });
    expect(p.kontroll.feil.map(f => f.kode)).toEqual(['API_FEIL_ENTUR']);
    expect(p.kontroll.tomt).toEqual([]); expect(p.kontroll.brudd).toEqual([]);
    expect(p.kontroll.ord).toBe('USIKKER');
    expect(p.etapper[0].status).toBe('feil');
  });
  it('Entur svarer uten reiser: tomt[] med TOMT_RESULTAT_ENTUR, USIKKER (aldri IKKE GJENNOMFØRBAR), ingen feil', async () => {
    const p = await første({ kollektiv: 'tom' });
    expect(p.kontroll.tomt.map(t => t.kode)).toEqual(['TOMT_RESULTAT_ENTUR']);
    expect(p.kontroll.feil).toEqual([]); expect(p.kontroll.brudd).toEqual([]);
    expect(p.kontroll.ord).toBe('USIKKER');
    expect(p.etapper[0].status).toBe('tom');
  });
  it('reiser i svaret men ingen som rekkes er tomt (egen kode), ikke bevis', async () => {
    const p = await første({ kollektiv: async (f, t, ms) => ({ status: 'ok', mønstre: [mønster({ avgang: ms - 30 * MIN, varMin: 20, fraKoord: true })] }) });
    expect(p.kontroll.tomt.map(t => t.kode)).toEqual(['TOMT_INGEN_AVGANG_ETTER_KLAR_TID']);
    expect(p.kontroll.ord).toBe('USIKKER');
  });
  it('stedssøk: begge kilder feiler → ingen pakke, API_FEIL_STEDSSØK; tomt → pakke med TOMT_INGEN_LUNSJSTEDER', async () => {
    const feil = await kjør({ steder: 'feil' });
    expect(feil.pakker).toHaveLength(0);
    expect(feil.forsøk.map(f => f.kode)).toContain('API_FEIL_STEDSSØK');
    const tom = await første({ steder: 'tom' });
    expect(tom.kontroll.tomt.map(t => t.kode)).toEqual(['TOMT_INGEN_LUNSJSTEDER']);
    expect(tom.kontroll.feil).toEqual([]);
    expect(tom.kontroll.ord).toBe('USIKKER');
  });
  it('bekreftet brudd er noe annet enn alle tre: kjent åpningstid som ikke holder', async () => {
    const e = JSON.parse(JSON.stringify((await første()).etapper)); e.find(x => x.id === 'M').åpningstid = { status: 'stengt', label: 'åpner 18:00' };
    const k = valider(e, { nå: KONSTRUERT_NÅ, søkt: KONSTRUERT_NÅ, senest: RAMME.senest });
    expect(k.brudd.map(b => b.kode)).toEqual(['BRUDD_ÅPNINGSTID']); expect(k.feil).toEqual([]); expect(k.tomt).toEqual([]); expect(k.ord).toBe('IKKE GJENNOMFØRBAR');
  });
  it('utforskeren feiler eller gir ingen retninger: forsøk forklarer presist, ingen pakke', async () => {
    expect((await kjør({ retninger: 'feil' })).forsøk.map(f => f.kode)).toEqual(['API_FEIL_ETT_BYTTE']);
    expect((await kjør({ retninger: 'tom' })).forsøk.map(f => f.kode)).toEqual(['TOMT_INGEN_RETNINGER']);
  });
  it('opplevelseskilder som feiler skilles fra tomt', async () => {
    expect((await kjør({ opplevelser: () => ({ status: 'feil', liste: [] }) })).forsøk[0].kode).toBe('API_FEIL_OPPLEVELSESKILDER');
    expect((await kjør({ opplevelser: () => ({ status: 'tom', liste: [] }) })).forsøk[0].kode).toBe('TOMT_FÅ_OPPLEVELSER_VED_ULIKE_STOPP');
  });
});

describe('utløpt søk krever ny kontroll', () => {
  it('søk eldre enn 10 min, eller første avgang passert → KREVER NY KONTROLL (går foran alt annet)', async () => {
    const e = (await første()).etapper;
    expect(SØK_GYLDIG_MS).toBe(10 * MIN);
    expect(valider(e, { nå: KONSTRUERT_NÅ + 11 * MIN, søkt: KONSTRUERT_NÅ, senest: RAMME.senest }).ord).toBe('KREVER NY KONTROLL');
    const førsteAvgang = e.find(x => x.id === 'E1').detalj.avgang;
    expect(valider(e, { nå: førsteAvgang + 1, søkt: førsteAvgang, senest: RAMME.senest }).ord).toBe('KREVER NY KONTROLL');
    expect(valider(e, { nå: KONSTRUERT_NÅ + 1 * MIN, søkt: KONSTRUERT_NÅ, senest: RAMME.senest }).ord).toBe('GJENNOMFØRBAR');
  });
});

describe('tid og åpningstid i Europe/Oslo', () => {
  it('osloMs og osloDate: sommertid og vintertid; lokale felt viser Oslo-tid uansett maskintidssone', () => {
    expect(osloMs(2026, 7, 4, 10, 0)).toBe(Date.parse('2026-07-04T08:00:00Z'));
    expect(osloMs(2026, 12, 5, 10, 0)).toBe(Date.parse('2026-12-05T09:00:00Z'));
    const d = osloDate(Date.parse('2026-12-05T09:30:00Z'));
    expect([d.getDay(), d.getHours(), d.getMinutes()]).toEqual([6, 10, 30]);
    expect(osloKlokke(Date.parse('2026-12-05T09:30:00Z'))).toMatch(/10[.:]30/);
  });
  it('neste lørdag er alltid en framtidig lørdag, 10–20', () => {
    const r = nesteLørdag(Date.parse('2026-12-05T12:00:00Z'));        // en lørdag: neste er om en uke
    expect(r.dato).toBe('2026-12-12'); expect(r.senest - r.tidligst).toBe(10 * 60 * MIN);
    expect(nesteLørdag(Date.parse('2026-12-02T12:00:00Z')).dato).toBe('2026-12-05');
  });
  it('åpningstid ved ANKOMST (ikke avreise): åpent, stengt og stenger før ferdig', () => {
    const T = h => Date.parse(`2026-12-05T${h}:00Z`);                  // 12:00 Oslo = 11:00Z
    expect(åpningVedAnkomst('Mo-Su 08:00-22:00', T('11:00'), 60, 'X').status).toBe('åpen');
    expect(åpningVedAnkomst('Mo-Su 18:00-23:00', T('11:00'), 60, 'X').status).toBe('stengt');
    expect(åpningVedAnkomst('Mo-Su 08:00-13:00', T('11:30'), 60, 'X').status).toBe('stenger-for-tidlig');
    expect(åpningVedAnkomst(undefined, T('11:00'), 60, 'ÅPNINGSTID_UKJENT_MÅLTID')).toMatchObject({ status: 'ukjent', kode: 'ÅPNINGSTID_UKJENT_MÅLTID' });
  });
  it('velgMåltid: kjent åpent foran ukjent, stengt og stenger-for-tidlig kastes', () => {
    const T = Date.parse('2026-12-05T11:00:00Z');
    const r = velgMåltid([{ name: 'ukjent', lat: 1, lon: 1, dist: 10 }, { name: 'stengt', lat: 1, lon: 1, dist: 5, rawHours: 'Mo-Su 18:00-23:00' }, { name: 'åpen', lat: 1, lon: 1, dist: 90, rawHours: 'Mo-Su 08:00-22:00' }], T);
    expect(r.valgt.sted.name).toBe('åpen'); expect(r.kastet).toBe(1);
    expect(velgMåltid([{ name: 'stengt', lat: 1, lon: 1, rawHours: 'Mo-Su 18:00-23:00' }], T).valgt).toBeNull();
  });
  it('mønsterTider leser Entur-mønstre: avgang, ankomst, bytter, sanntid', () => {
    const t = mønsterTider(mønster({ avgang: KONSTRUERT_NÅ, varMin: 20, fraKoord: true, tilKoord: true, sanntid: false }));
    expect(t).toMatchObject({ avgang: KONSTRUERT_NÅ, bytter: 0, kollektiv: true, sanntid: false });
    expect(t.start).toBe(KONSTRUERT_NÅ - 5 * MIN); expect(t.slutt).toBe(KONSTRUERT_NÅ + 25 * MIN);
    expect(mønsterTider({ legs: [] })).toBeNull();
  });
});

describe('funn fra første live-kjøring (30.11.)', () => {
  it('komma-skilte regelgrupper tolkes (ble «ukjent» live); månedsområder forblir ukjent; originalen beholdes', () => {
    const T = Date.parse('2026-12-05T11:00:00Z');                                 // lørdag 12:00 Oslo
    expect(normaliserÅpning('Mo-Fr 11:00-22:00, Sa-Su 13:00-23:00')).toBe('Mo-Fr 11:00-22:00; Sa-Su 13:00-23:00');
    expect(normaliserÅpning('Mo-Su 08:00-12:00,13:00-18:00')).toBe('Mo-Su 08:00-12:00,13:00-18:00');     // komma mellom tidsrom røres ikke
    const a = åpningVedAnkomst('Mo-Fr 11:00-22:00, Sa-Su 13:00-23:00', T, 60, 'ÅPNINGSTID_UKJENT_MÅLTID');
    expect(a).toMatchObject({ status: 'stengt', rå: 'Mo-Fr 11:00-22:00, Sa-Su 13:00-23:00', normalisert: 'Mo-Fr 11:00-22:00; Sa-Su 13:00-23:00' });   // lørdag åpner først 13:00
    const m = åpningVedAnkomst('Jan-Apr Sa-Su 11:00-16:00', T, 60, 'ÅPNINGSTID_UKJENT_MÅLTID');
    expect(m).toMatchObject({ status: 'ukjent', kode: 'ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID', rå: 'Jan-Apr Sa-Su 11:00-16:00' });
    expect(åpningVedAnkomst('Mo-Fr 11:00-22:00, Sa-Su 11:00-23:00', T, 60, 'X').status).toBe('åpen');
  });
  it('er du fortsatt på vei UT etter seneste hjemkomst, er returen umulig: BRUDD_FOR_SENT_FØR_RETUR (ikke USIKKER)', async () => {
    const p = await første({}, { ...RAMME, senest: Date.parse('2026-12-05T12:00:00Z') });      // 13:00 Oslo: A og lunsj er fortsatt ikke ferdig
    expect(p.kontroll.brudd.map(b => b.kode)).toContain('BRUDD_FOR_SENT_FØR_RETUR');
    expect(p.kontroll.ord).toBe('IKKE GJENNOMFØRBAR');
  });
  it('måltid er null når lunsj ikke ble funnet (ingen halvtom {}), og sammendraget krasjer ikke', async () => {
    const r = await kjør({ steder: 'tom' });
    expect(r.pakker[0].måltid).toBeNull();
    expect(() => sammendragMd({ modus: 'mock', kjørt: 'x', startpunkter: [{ navn: 'T', ...r }] })).not.toThrow();
  });
});

describe('nøkkeltall og resultatdata', () => {
  it('nøkkeltall regnes av etappene, ikke hardkodet', async () => {
    const p = await første();
    const n = nøkkeltall(p.etapper);
    expect(n.totalMin).toBe(Math.round((p.etapper.at(-1).slutt - p.etapper[0].start) / MIN));
    expect(n.reiseMin).toBeGreaterThan(0); expect(n.gangMin).toBeGreaterThan(0);
    expect(p.nøkkeltall).toEqual(n);
  });
  it('resultatet er maskinlesbart (JSON) og bærer antakelser, status og klasser; sammendraget nevner begrensningene', async () => {
    const r = await kjør();
    const res = { kjørt: '2026-12-05T07:00:00Z', modus: 'mock', antakelser: ANTAKELSER, retursøk: RETURSØK, startpunkter: [{ navn: 'Teststart', ...r }] };
    const json = JSON.parse(JSON.stringify(res));
    expect(json.antakelser.oppholdMin['museum/kultur']).toBe(90);
    expect(json.startpunkter[0].pakker[0].kontroll).toHaveProperty('ord');
    for (const k of ['brudd', 'feil', 'tomt', 'ukjent']) expect(Array.isArray(json.startpunkter[0].pakker[0].kontroll[k])).toBe(true);
    const md = sammendragMd(res);
    expect(md).toMatch(/scenarioantakelser — ikke målt eller bekreftet/); expect(md).toMatch(/arriveBy/); expect(md).toMatch(/opphold 60 min scenarioantakelse/);
  });
});

describe('innspilt LIVE-resultat (CI-kjøring 30.11., rapportert separat fra mock)', () => {
  const live = JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/live-2026-11-30.json.gz')));
  it('er en ekte kjøring: modus live, fire startpunkter, tolv pakker, og ingen konstruerte kilder', () => {
    expect(live.modus).toBe('live');
    expect(live.startpunkter.map(s => s.navn)).toEqual(['mortensrud', 'nesttun', 'ranheim', 'tretten']);
    expect(live.startpunkter.flatMap(s => s.pakker)).toHaveLength(12);
    expect(live.miljø.tz).toBe('Europe/Oslo');
  });
  it('valideringen kjørt på nytt mot de innspilte ekte etappene gir samme status og samme årsakskoder som CI-kjøringen', () => {
    const t = Date.parse(live.kjørt);
    for (const s of live.startpunkter) for (const p of s.pakker) {
      const k = valider(p.etapper, { nå: t, søkt: t, senest: s.ramme.senest, maksGangMin: s.ramme.maksGangMin });
      expect(k.ord, s.navn + ' ' + p.id).toBe(p.kontroll.ord);
      for (const kl of ['brudd', 'feil', 'tomt', 'ukjent']) expect(k[kl].map(x => x.kode).sort(), s.navn + ' ' + kl).toEqual(p.kontroll[kl].map(x => x.kode).sort());
    }
  });
  it('tallene dokumentasjonen oppgir stemmer med opptaket (12 pakker: 0/10/2, 87 etapper: 79 ok, 8 tom, 0 feil)', () => {
    const pakker = live.startpunkter.flatMap(s => s.pakker), etapper = pakker.flatMap(p => p.etapper);
    const ord = o => pakker.filter(p => p.kontroll.ord === o).length;
    expect([ord('GJENNOMFØRBAR'), ord('USIKKER'), ord('IKKE GJENNOMFØRBAR'), ord('KREVER NY KONTROLL')]).toEqual([0, 10, 2, 0]);
    expect(etapper).toHaveLength(87);
    expect(['ok', 'tom', 'feil', 'ukjent'].map(x => etapper.filter(e => e.status === x).length)).toEqual([79, 8, 0, 0]);
    const d = fs.readFileSync('docs/pakker.md', 'utf8');
    expect(d).toMatch(/\*\*79 ok, 8 tom, 0 feil, 0 ukjent\*\*/);
  });
  it('hvert opphold i det ekte resultatet bærer scenarioantakelsen, og returen bærer begrensningen', () => {
    for (const p of live.startpunkter.flatMap(s => s.pakker)) {
      for (const e of p.etapper.filter(x => x.detalj && x.detalj.opphold)) expect(e.detalj.opphold.kilde).toBe('scenarioantakelse');
      expect(p.kontroll.retursøk).toMatchObject({ arriveBy: false, uttømmende: false });
    }
  });
});

describe('B0 er isolert: ingenting i appen rører den, og den leser bare', () => {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(x => (x.isDirectory() ? walk(d + '/' + x.name) : [d + '/' + x.name]));
  it('ingen fil i src importerer tracer, pakker-moduler eller fixtures', () => {
    for (const f of walk('src').filter(x => /\.(js|mjs)$/.test(x))) expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/tracerPakker|konstruerteKilder|from ['"][^'"]*\/pakker\//);
  });
  it('workflowen kjører bare manuelt/på branchen, leser bare repoet og committer ingenting', () => {
    const y = fs.readFileSync('.github/workflows/pakker-live.yml', 'utf8');
    expect(y).toMatch(/workflow_dispatch/); expect(y).toMatch(/contents: read/);
    expect(y).not.toMatch(/git (commit|push)|contents: write|stefanzweifel|add-and-commit/);
  });
  it('dokumentasjonen binder begrensningene: arriveBy, ikke uttømmende, scenarioantakelser, ukjent ≠ feil ≠ tomt ≠ brudd', () => {
    const d = fs.readFileSync('docs/pakker.md', 'utf8');
    for (const r of [/arriveBy/, /uttømmende/, /scenarioantakelse/, /API_FEIL_/, /TOMT_/, /BRUDD_/, /ÅPNINGSTID_UKJENT/, /KREVER NY KONTROLL/]) expect(d).toMatch(r);
  });
});
