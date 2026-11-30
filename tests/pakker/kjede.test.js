/**
 * Kjeden fra ende til ende (src/pakker/pakke.js + planlegg.js + valider.js) mot KONSTRUERTE kilder — ikke live.
 * Bærer: sammensetning, kronologi, opphold, gangtid til avgang, retur, ukjent åpningstid, manglende gangrute/forbindelse, feil ≠ tomt ≠ ukjent ≠ brudd,
 * og B1: lunsj fra flere søkeområder, faktisk gangtid, retur fra flere vinduer og realismegrenser.
 */
import { describe, it, expect } from 'vitest';
import { byggPakker } from '../../src/pakker/pakke.js';
import { valider } from '../../src/pakker/valider.js';
import { planlegg } from '../../src/pakker/planlegg.js';
import { kombinasjoner } from '../../src/pakker/sammensetning.js';
import { oppholdFor, erInnendørs } from '../../src/pakker/opphold.js';
import { KJEDE, ANTAKELSER, MIN, SØK_GYLDIG_MS } from '../../src/pakker/konstanter.js';
import { canCatch } from '../../src/reiseberegning.js';
import { scenario, konstruerteKilder, mønster, STOPP, kafé, turrute, museum, START, KONSTRUERT_NÅ } from './hjelp.js';

const kjør = (kilderO = {}, scO = {}) => byggPakker(scenario(scO), konstruerteKilder(kilderO));
const første = async (kilderO, scO) => (await kjør(kilderO, scO)).pakker[0];
const koder = (p, k) => p.kontroll[k].map(x => x.kode);

describe('sammensetning: to opplevelser og ett måltid, i riktig rekkefølge', () => {
  it('kjeden er start → reise → A → lunsj → stopp 1 → reise → B → retur (V1), i nøyaktig den rekkefølgen', async () => {
    const p = await første();
    expect(p.variant).toBe('V1');
    expect(p.etapper.map(e => e.id)).toEqual(KJEDE.V1);
    expect(p.etapper.map(e => e.type)).toEqual(['kollektiv', 'gå', 'opphold', 'gå', 'måltid', 'gå', 'kollektiv', 'gå', 'opphold', 'gå', 'kollektiv']);
    expect(p.opplevelser).toHaveLength(2); expect(p.måltid.navn).toBeTruthy(); expect(p.etapper.find(e => e.id === 'E3').retur).toBe(true);
    expect(p.kontroll.ord).toBe('GJENNOMFØRBAR');
  });
  it('A og B ligger ved ULIKE stopp og er ulike steder; spisesteder er aldri opplevelse', () => {
    const ved = new Map([['s1', { liste: [turrute('T1', STOPP[0])] }], ['s2', { liste: [turrute('T2', STOPP[1])] }], ['s3', { liste: [turrute('T1', STOPP[2])] }]]);
    for (const x of kombinasjoner([{ id: 's1' }, { id: 's2' }, { id: 's3' }], ved, 5)) { expect(x.p1.id).not.toBe(x.p2.id); expect(x.A.navn).not.toBe(x.B.navn); }
    const mat = { navn: 'R', hoved: ['mat'], under: ['restaurant'], kat: [], kilder: [{ kilde: 'smilefjes' }], luft: 50 };
    expect(kombinasjoner([{ id: 's1' }, { id: 's2' }], new Map([['s1', { liste: [mat] }], ['s2', { liste: [turrute('T', STOPP[1])] }]]))).toHaveLength(0);
  });
  it('lunsjen velges blant steder som er åpne ved ankomst: kjent åpent slår ukjent, stengt kastes', async () => {
    const p = await første();
    expect(p.måltid.navn).toBe('Kafé Åpen'); expect(p.måltid.åpning.status).toBe('åpen');
    // Kontrollert i rekkefølge (kjent åpningstid først, nærmest først): første åpne aksepteres, resten trenger ikke kontrolleres.
    expect(p.lunsj.forsøk[0]).toMatchObject({ navn: 'Kafé Åpen', utfall: 'akseptert_åpen' }); expect(p.lunsj.kandidatTelling[0]).toMatchObject({ id: 'A', funnet: 3 });
  });
});

describe('kronologi: neste etappe begynner aldri før forrige er ferdig', () => {
  it('hver etappe starter ≥ forrige slutt', async () => {
    const p = await første();
    for (let i = 1; i < p.etapper.length; i++) expect(p.etapper[i].start).toBeGreaterThanOrEqual(p.etapper[i - 1].slutt);
  });
  it('en tidsmessig umulig pakke avvises: overlapp og negativ varighet', async () => {
    const e = JSON.parse(JSON.stringify((await første()).etapper)); e[4].start = e[3].slutt - 10 * MIN;
    const k = valider(e, { nå: KONSTRUERT_NÅ, søkt: KONSTRUERT_NÅ, senest: scenario().senest });
    expect(k.brudd.map(b => b.kode)).toContain('BRUDD_KRONOLOGI_OVERLAPP'); expect(k.ord).toBe('IKKE GJENNOMFØRBAR');
    const n = JSON.parse(JSON.stringify((await første()).etapper)); n[2].slutt = n[2].start - 1;
    expect(valider(n, { nå: KONSTRUERT_NÅ, søkt: KONSTRUERT_NÅ }).brudd.map(b => b.kode)).toContain('BRUDD_KRONOLOGI_NEGATIV');
  });
});

describe('opphold: scenarioantakelser som følger pakken og står i resultatdataene', () => {
  it('antakelsene er de godkjente verdiene og er merket som antakelser', () => {
    expect(ANTAKELSER.oppholdMin).toEqual({ 'turrute/utsikt': 60, 'museum/kultur': 90, park: 45, 'annet (standard)': 60 }); expect(ANTAKELSER.måltidMin).toBe(60);
    expect(ANTAKELSER.merking).toMatch(/scenarioantakelser — ikke målt eller bekreftet/);
    expect(oppholdFor(museum('M', STOPP[0]))).toMatchObject({ min: 90, type: 'museum/kultur', kilde: 'scenarioantakelse' }); expect(oppholdFor({ hoved: ['park'], under: ['park'], kilder: [] })).toMatchObject({ min: 45, type: 'park' });
  });
  it('hvert opphold bærer min, type og kilde «scenarioantakelse», og varer minst så lenge; også på pakkenivå', async () => {
    const p = await første({ opplevelser: s => ({ status: 'ok', liste: [s.id.endsWith('1') ? museum('M1', s) : turrute('T2', s)] }) });
    const opph = p.etapper.filter(e => e.detalj && e.detalj.opphold);
    expect(opph.map(e => [e.id, e.detalj.opphold.min, e.detalj.opphold.kilde])).toEqual([['O1', 90, 'scenarioantakelse'], ['M', 60, 'scenarioantakelse'], ['O2', 60, 'scenarioantakelse']]);
    for (const e of opph) expect((e.slutt - e.start) / MIN).toBeGreaterThanOrEqual(e.detalj.opphold.min);
    expect(p.opplevelser.map(o => o.opphold.min)).toEqual([90, 60]);
  });
  it('for kort opphold avvises', async () => {
    const e = JSON.parse(JSON.stringify((await første()).etapper)); e[2].slutt = e[2].start + 10 * MIN;
    expect(valider(e, { nå: KONSTRUERT_NÅ, søkt: KONSTRUERT_NÅ }).brudd.map(b => b.kode)).toContain('BRUDD_OPPHOLD_FOR_KORT');
  });
});

describe('gangtid til neste avgang', () => {
  it('avgangen rekkes med gangbuffer (samme definisjon som canCatch), og ventetiden inngår i etappen', async () => {
    const e2 = (await første()).etapper.find(e => e.id === 'E2');
    expect(canCatch(e2.detalj.avgang, e2.detalj.bufferMin, e2.detalj.klarMs)).toBe(true); expect(e2.start).toBe(e2.detalj.klarMs);
  });
  it('en avgang som ikke rekkes avvises; maks gangtid er en pakkeparameter', async () => {
    const e = JSON.parse(JSON.stringify((await første()).etapper)); const e2 = e.find(x => x.id === 'E2'); e2.detalj.avgang = e2.detalj.klarMs + 1 * MIN;
    expect(valider(e, { nå: KONSTRUERT_NÅ, søkt: KONSTRUERT_NÅ }).brudd.map(b => b.kode)).toContain('BRUDD_REKKER_IKKE_AVGANG');
    const p = await første({}, { maksGangMin: 1 }); expect(p.kontroll.ord).not.toBe('GJENNOMFØRBAR');
  });
});

describe('retur: faktisk ankomsttid mot seneste hjemkomst, flere søkevinduer', () => {
  it('innenfor ramme, og returen ble valgt fra flere søk (ikke bare første returnerte)', async () => {
    const p = await første();
    const e3 = p.etapper.find(e => e.id === 'E3');
    expect(e3.slutt).toBeLessThanOrEqual(scenario().senest); expect(p.retur.forespurt).toHaveLength(4); expect(p.retur.begrensning).toMatchObject({ arriveBy: false, uttømmende: false, optimalisert: false });
  });
  it('et alternativ fra et senere søkevindu som passer innenfor rammen slår første returnerte', async () => {
    // Returen (til = startkoordinat uten id): første vindu gir en langsom reise som ankommer for sent, et senere vindu en rask.
    const kol = async (fra, til, ms, n) => {
      if (til.id || !fra.id) return konstruerteKilder().kollektiv(fra, til, ms, n);
      const vindu = Math.round((ms - (Date.parse('2026-12-05T09:00:00Z'))) / MIN);                   // bare for å skille søkene
      void vindu; return { status: 'ok', mønstre: [ms < KLARMS() + 30 * MIN ? mønster({ avgang: ms + 5 * MIN, varMin: 600, tilKoord: true }) : mønster({ avgang: ms + 5 * MIN, varMin: 30, tilKoord: true })] };
    };
    let KLAR = null; const KLARMS = () => KLAR;
    const k = konstruerteKilder({ kollektiv: async (f, t, ms, n) => { if (!t.id && f.id && KLAR == null) KLAR = ms - 2 * MIN; return kol(f, t, ms, n); } });
    const p = (await byggPakker(scenario(), k)).pakker[0];
    expect(p.retur.førsteReturnerteErValgt).toBe(false);
    expect(p.kontroll.brudd).toEqual([]); expect(p.kontroll.ord).toBe('GJENNOMFØRBAR');
    expect(p.retur.alternativer.some(a => a.vurdering.utfall === 'FORKASTET_ANKOMMER_ETTER_SENESTE')).toBe(true);
  });
  it('alle returalternativer kommer for sent → BRUDD_RETUR_FOR_SENT med proveniens (ikke uttømmende)', async () => {
    const k = konstruerteKilder({ kollektiv: async (f, t, ms, n) => (!t.id && f.id ? { status: 'ok', mønstre: [mønster({ avgang: ms + 5 * MIN, varMin: 500, tilKoord: true })] } : konstruerteKilder().kollektiv(f, t, ms, n)) });
    const p = (await byggPakker(scenario(), k)).pakker[0];
    expect(koder(p, 'brudd')).toContain('BRUDD_RETUR_FOR_SENT'); expect(p.kontroll.ord).toBe('IKKE GJENNOMFØRBAR');
    expect(p.retur.valgt.innenforRamme).toBe(false); expect(p.kontroll.retursøk).toMatchObject({ arriveBy: false, uttømmende: false, optimalisert: false });
  });
  it('et retursøk som feiler gir feil (API_FEIL_ENTUR), ikke brudd, og tomt gir tomt', async () => {
    const feil = (await byggPakker(scenario(), konstruerteKilder({ kollektiv: async (f, t, ms, n) => (!t.id && f.id ? { status: 'feil', feil: 'HTTP 503' } : konstruerteKilder().kollektiv(f, t, ms, n)) }))).pakker[0];
    expect(koder(feil, 'feil')).toEqual(['API_FEIL_ENTUR']); expect(feil.kontroll.brudd).toEqual([]); expect(feil.kontroll.ord).toBe('USIKKER');
    const tom = (await byggPakker(scenario(), konstruerteKilder({ kollektiv: async (f, t, ms, n) => (!t.id && f.id ? { status: 'ok', mønstre: [] } : konstruerteKilder().kollektiv(f, t, ms, n)) }))).pakker[0];
    expect(koder(tom, 'tomt')).toEqual(['TOMT_RESULTAT_ENTUR']); expect(tom.kontroll.brudd).toEqual([]); expect(tom.kontroll.feil).toEqual([]);
  });
});

describe('lunsj fra flere søkeområder (B1)', () => {
  const nær = (p, navn, o = {}) => kafé(navn, p, o);
  const Apos = { lat: STOPP[0].lat + 0.002, lon: STOPP[0].lon + 0.002 };      // opplevelse A (turrute ved stopp 1), se hjelp.js
  const rundtA = (navn, dLat, o = {}) => kafé(navn, Apos, { dLat, dLon: 0, ...o });
  it('lunsjsted funnet ved HOLDEPLASSEN men ikke ved opplevelsen: pakken blir komplett, og området står i resultatet', async () => {
    const p = await første({ stederVed: { A: [], P1: [nær(STOPP[0], 'Stoppkafé')], P2: [] } });
    expect(p.kontroll.ord).toBe('GJENNOMFØRBAR'); expect(p.måltid.navn).toBe('Stoppkafé');
    expect(p.lunsj.valgt).toMatchObject({ navn: 'Stoppkafé', variant: 'V1' }); expect(p.lunsj.valgt.områder.map(o => o.type)).toEqual(['holdeplass1']);
    expect(p.lunsj.kandidatTelling.map(t => [t.id, t.status, t.funnet])).toEqual([['A', 'tom', 0], ['P1', 'ok', 1], ['P2', 'tom', 0]]);
  });
  it('B0-tilfellet (bare søk rundt opplevelsen, ingenting funnet) ga tomt; nå finner søket rundt stopp 2 en lunsj etter reisen dit (V3)', async () => {
    const b0 = await første({ stederVed: { A: [], P1: [], P2: [] } });
    expect(b0.etapper.find(e => e.id === 'M')).toMatchObject({ status: 'tom', detalj: { kode: 'TOMT_INGEN_LUNSJSTEDER' } });
    const p = await første({ stederVed: { A: [], P1: [], P2: [nær(STOPP[1], 'Knutepunktkafé')] } });
    expect(p.variant).toBe('V3'); expect(p.etapper.map(e => e.id)).toEqual(KJEDE.V3);
    expect(p.lunsj.valgt.områder.map(o => o.type)).toEqual(['holdeplass2']); expect(p.kontroll.ord).toBe('GJENNOMFØRBAR');
    const e = Object.fromEntries(p.etapper.map(x => [x.id, x]));
    expect(e.M.start).toBeGreaterThanOrEqual(e.E2.slutt + e.G3.detalj.gangMin * MIN); expect(e.G4.fra.navn).toBe('Knutepunktkafé');     // lunsj → B
    for (let i = 1; i < p.etapper.length; i++) expect(p.etapper[i].start).toBeGreaterThanOrEqual(p.etapper[i - 1].slutt);
  });
  it('samme spisested funnet fra flere områder telles som duplikat og slås sammen; kildeidentitet og åpningstid beholdes', async () => {
    const delt = nær(STOPP[0], 'Delt Kafé', { osmId: 'n/777', dLat: 0.0003, dLon: 0 });
    const p = await første({ stederVed: { A: [delt], P1: [{ ...delt }], P2: [] } });
    expect(p.lunsj.kandidatTelling.find(t => t.id === 'P1')).toMatchObject({ funnet: 1, nye: 0, duplikater: 1 });
    expect(p.lunsj.valgt.kilder).toEqual([{ område: 'A', osmId: 'n/777' }, { område: 'P1', osmId: 'n/777' }]); expect(p.lunsj.valgt.rawHours).toBe('Mo-Su 08:00-22:00');
    expect(p.lunsj.valgt.områder.map(o => o.id)).toEqual(['A', 'P1']);
  });
  it('FAKTISK gangtid (Valhalla) brukes: gangminuttene i kjeden kommer fra ruta, ikke fra avstanden', async () => {
    const p = await første({ gå: (fra, til) => ({ status: 'ok', m: 1000, polylinje: [[fra.lat, fra.lon], [til.lat, til.lon]] }) });
    const g2 = p.etapper.find(e => e.id === 'G2'); expect(g2.detalj.gangM).toBe(1000); expect(g2.detalj.gangMin).toBe(Math.ceil(1000 / 83.33)); expect(g2.slutt - g2.start).toBe(g2.detalj.gangMin * MIN);
    expect(p.lunsj.valgt.gåInnMin).toBe(g2.detalj.gangMin);
  });
  it('luftlinje er ikke gangtilgang: nærmeste kandidat uten gangrute forkastes (GANGRUTE_MANGLER) og neste brukes', async () => {
    const nærmest = rundtA('Nærmest uten rute', 0.0003);
    const p = await første({ stederVed: { A: [nærmest, rundtA('Lenger med rute', 0.002)] },
      gå: (fra, til) => ((fra.name || fra.navn) === 'Nærmest uten rute' || (til.name || til.navn) === 'Nærmest uten rute' ? { status: 'mangler' } : { status: 'ok', m: 300, polylinje: [] }) });
    expect(p.lunsj.forsøk.find(f => f.navn === 'Nærmest uten rute')).toMatchObject({ utfall: 'forkastet', grunn: 'GANGRUTE_MANGLER' }); expect(p.måltid.navn).toBe('Lenger med rute');
  });
  it('alle kandidater uten gangrute: lunsj er UKJENT (GANGRUTE_MANGLER_LUNSJ), ikke tomt og ikke brudd', async () => {
    const p = await første({ gå: (fra, til) => ((fra.name || fra.navn || '').startsWith('Kafé') || (til.name || til.navn || '').startsWith('Kafé') || (til.name || '').startsWith('Rest') ? { status: 'mangler' } : { status: 'ok', m: 300, polylinje: [] }) });
    expect(p.etapper.find(e => e.id === 'M')).toMatchObject({ status: 'ukjent', detalj: { kode: 'GANGRUTE_MANGLER_LUNSJ' } }); expect(p.kontroll.ord).toBe('USIKKER'); expect(p.kontroll.brudd).toEqual([]);
  });
  it('scenarioets maksimale gangtid respekteres, også for lunsj; en lang gangrute forkastes selv om luftlinjen er kort', async () => {
    const p = await første({ gå: (fra, til) => ({ status: 'ok', m: (til.name || '').startsWith('Kafé') || (til.name || '').startsWith('Rest') ? 2000 : 300, polylinje: [] }) });       // 2000 m = 24 min > 15
    expect(p.lunsj.forsøk.filter(f => f.grunn === 'GANG_FOR_LANG').length).toBeGreaterThan(0); expect(p.etapper.find(e => e.id === 'M')).toMatchObject({ status: 'tom', detalj: { kode: 'TOMT_INGEN_LUNSJ_SOM_PASSER' } });
    const strengt = await første({ gå: () => ({ status: 'ok', m: 700, polylinje: [] }) }, { maksGangMin: 8 });        // 700 m = 9 min > 8
    expect(strengt.etapper.some(e => e.status === 'tom' || e.status === 'ukjent') || strengt.kontroll.ord !== 'GJENNOMFØRBAR').toBe(true);
  });
  it('lunsjstedet må passe i kjeden: stengt ved ankomst, stenger før måltidet er ferdig, ukjent format', async () => {
    const p = await første({ stederVed: { A: [rundtA('Åpner senere', 0.0002, { rawHours: 'Mo-Su 18:00-23:00' }), rundtA('Stenger snart', 0.0004, { rawHours: 'Mo-Su 08:00-12:30' }), rundtA('Passer', 0.0008, { rawHours: 'Mo-Fr 11:00-22:00, Sa-Su 11:00-22:00' })] } });
    expect(Object.fromEntries(p.lunsj.forsøk.map(f => [f.navn, f.grunn || f.utfall]))).toMatchObject({ 'Åpner senere': 'STENGT_VED_ANKOMST', 'Stenger snart': 'STENGER_FØR_MÅLTID_FERDIG', Passer: 'akseptert_åpen' });
    expect(p.måltid.navn).toBe('Passer'); expect(p.måltid.åpning).toMatchObject({ status: 'åpen', normalisert: 'Mo-Fr 11:00-22:00; Sa-Su 11:00-22:00' });
  });
  it('alle stengt ved ankomst: tomt (TOMT_INGEN_LUNSJ_SOM_PASSER), ikke brudd; kontrollgrensen begrenser antall gangrutekall', async () => {
    const mange = Array.from({ length: 8 }, (_, i) => nær(STOPP[0], 'Stengt ' + i, { rawHours: 'Mo-Su 18:00-23:00', osmId: 'n/' + i, dLat: 0.0002 * (i + 1), dist: 50 + i }));
    const p = await første({ stederVed: { A: mange } }, { lunsj: { maksKontroll: 3 } });
    expect(p.etapper.find(e => e.id === 'M')).toMatchObject({ status: 'tom', detalj: { kode: 'TOMT_INGEN_LUNSJ_SOM_PASSER' } }); expect(p.kontroll.brudd).toEqual([]);
    expect(p.lunsj.kontrollert).toBe(3); expect(p.lunsj.forsøk.filter(f => f.utfall === 'ikke_kontrollert')).toHaveLength(5);
  });
  it('kjent åpent foran ukjent åpningstid; kun ukjent → USIKKER med maskinlesbar årsak', async () => {
    const p = await første({ stederVed: { A: [nær(STOPP[0], 'Ukjent nær', { rawHours: undefined, dist: 10 }), nær(STOPP[0], 'Åpen lenger', { dist: 300, dLat: 0.002 })] } });
    expect(p.måltid.navn).toBe('Åpen lenger');
    const u = await første({ stederVed: { A: [nær(STOPP[0], 'Bare ukjent', { rawHours: 'Jan-Apr "vår"' })] } });
    expect(u.kontroll.ord).toBe('USIKKER'); expect(koder(u, 'ukjent')).toEqual(['ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID']); expect(u.måltid.åpning).toMatchObject({ status: 'ukjent', rå: 'Jan-Apr "vår"' });
  });
  it('lunsjsøk der ett område feiler men andre gir sted: pakken lages; alle feiler: pakken stopper ved lunsjen med feil (API_FEIL_STEDSSØK, B2: ikke lenger «ingen pakke»); noen feiler og ingenting passer: feil, ikke tomt', async () => {
    expect((await første({ stederVed: { A: 'feil', P1: [nær(STOPP[0], 'Ok kafé')], P2: [] } })).kontroll.ord).toBe('GJENNOMFØRBAR');
    const alle = (await første({ steder: 'feil' })); expect(alle.etapper.find(e => e.id === 'M')).toMatchObject({ status: 'feil', detalj: { kode: 'API_FEIL_STEDSSØK' } }); expect(koder(alle, 'feil')).toEqual(['API_FEIL_STEDSSØK']); expect(alle.kontroll.ord).toBe('USIKKER');
    const delvis = await første({ stederVed: { A: 'feil', P1: [], P2: [] } });
    expect(delvis.etapper.find(e => e.id === 'M')).toMatchObject({ status: 'feil', detalj: { kode: 'API_FEIL_STEDSSØK' } }); expect(koder(delvis, 'feil')).toEqual(['API_FEIL_STEDSSØK']); expect(delvis.kontroll.tomt).toEqual([]);
  });
  it('områdene kan velges i scenarioet; bare de valgte søkes', async () => {
    const k = konstruerteKilder(); await byggPakker(scenario({ lunsj: { områder: ['opplevelse'] } }), k);
    expect([...new Set(k.kall.steder.map(s => s.id))]).toEqual(['A']); expect(k.kall.steder.every(s => s.radius === 600)).toBe(true);
  });
});

describe('realismegrenser i kjeden (B1)', () => {
  it('for lang utreise: bruddet står, planleggingen avbrytes (ingen videre kall), og avbruddet er sporbart', async () => {
    const k = konstruerteKilder({ kollektivMin: (fra) => (fra.id ? 20 : 116) });
    const p = (await byggPakker(scenario(), k)).pakker[0];
    expect(koder(p, 'brudd')).toContain('BRUDD_UTREISE_FOR_LANG'); expect(p.kontroll.ord).toBe('IKKE GJENNOMFØRBAR');
    expect(p.avbrutt).toMatchObject({ kode: 'AVBRUTT_UTREISE_FOR_LANG', etappe: 'E1' }); expect(p.etapper.map(e => e.id)).toEqual(['E1']);
    expect(k.kall.gå).toHaveLength(0);
  });
  it('for lang ventetid på stopp→stopp avbryter og gir BRUDD_VENTETID_FOR_LANG', async () => {
    const k = konstruerteKilder({ kollektiv: async (f, t, ms, n) => (f.id && t.id ? { status: 'ok', mønstre: [mønster({ avgang: ms + 90 * MIN, varMin: 20, fra: 'a', til: 'b' })] } : konstruerteKilder().kollektiv(f, t, ms, n)) });
    const p = (await byggPakker(scenario(), k)).pakker[0];
    expect(koder(p, 'brudd')).toContain('BRUDD_VENTETID_FOR_LANG'); expect(p.avbrutt.kode).toBe('AVBRUTT_VENTETID_FOR_LANG');
  });
  it('grenser overstyres per scenario: samme kilder, strengere grense → brudd; romsligere → GJENNOMFØRBAR', async () => {
    expect((await første({ kollektivMin: (fra) => (fra.id ? 20 : 100) })).kontroll.ord).toBe('IKKE GJENNOMFØRBAR');
    expect((await første({ kollektivMin: (fra) => (fra.id ? 20 : 100) }, { grenser: { maksUtreiseMin: 120 } })).kontroll.ord).toBe('GJENNOMFØRBAR');
    expect((await første({}, { grenser: { maksTotalMin: 200 } })).kontroll.brudd.map(b => b.kode)).toContain('BRUDD_TOTALVARIGHET_FOR_LANG');
  });
  it('API-feil og tomt resultat på E1 er ikke grensebrudd', async () => {
    for (const [o, kode, klasse] of [['feil', 'API_FEIL_ENTUR', 'feil'], ['tom', 'TOMT_RESULTAT_ENTUR', 'tomt']]) {
      const p = await første({ kollektiv: o });
      expect(koder(p, klasse)).toEqual([kode]); expect(p.kontroll.brudd).toEqual([]); expect(p.kontroll.grenser.find(g => g.navn === 'utreise').status).toBe('ikke_vurdert'); expect(p.kontroll.ord).toBe('USIKKER');
    }
  });
});

describe('ukjent informasjon beholdes som ukjent, med maskinlesbar årsak', () => {
  it('innendørs opplevelse uten åpningstid → USIKKER med ÅPNINGSTID_UKJENT_OPPLEVELSE; utendørs krever ingen', async () => {
    const p = await første({ opplevelser: s => ({ status: 'ok', liste: [s.id.endsWith('1') ? museum('M1', s) : turrute('T2', s)] }) });
    expect(p.kontroll.ord).toBe('USIKKER'); expect(koder(p, 'ukjent')).toEqual(['ÅPNINGSTID_UKJENT_OPPLEVELSE']);
    expect(p.etapper.find(e => e.id === 'O1').åpningstid.status).toBe('ukjent'); expect(p.etapper.find(e => e.id === 'O2').åpningstid.status).toBe('ikke-krevd'); expect(erInnendørs(museum('x', STOPP[0]))).toBe(true);
  });
  it('manglende gangrute er ukjent, ikke umulig: kjeden stopper uten gjetting', async () => {
    const p = await første({ gå: 'mangler' });
    expect(p.kontroll.ord).toBe('USIKKER'); expect(koder(p, 'ukjent')).toContain('GANGRUTE_MANGLER'); expect(p.kontroll.brudd).toEqual([]); expect(p.etapper.map(e => e.id)).toEqual(['E1', 'G1']);
  });
});

describe('API-feil ≠ tomt resultat ≠ bekreftet brudd', () => {
  it('Entur-feil → feil[]; Entur uten reiser → tomt[]; aldri brudd', async () => {
    const f = await første({ kollektiv: 'feil' }), t = await første({ kollektiv: 'tom' });
    expect(koder(f, 'feil')).toEqual(['API_FEIL_ENTUR']); expect(f.kontroll.tomt).toEqual([]); expect(koder(t, 'tomt')).toEqual(['TOMT_RESULTAT_ENTUR']); expect(t.kontroll.feil).toEqual([]);
    for (const p of [f, t]) { expect(p.kontroll.brudd).toEqual([]); expect(p.kontroll.ord).toBe('USIKKER'); }
  });
  it('reiser i svaret, men ingen som rekkes: tomt med egen kode', async () => {
    const p = await første({ kollektiv: async (f, t, ms) => ({ status: 'ok', mønstre: [mønster({ avgang: ms - 30 * MIN, varMin: 20, fraKoord: true })] }) });
    expect(koder(p, 'tomt')).toEqual(['TOMT_INGEN_AVGANG_ETTER_KLAR_TID']);
  });
  it('utforskeren/opplevelseskildene: feil og tomt skilles i forsøk', async () => {
    expect((await kjør({ retninger: 'feil' })).forsøk.map(f => f.kode)).toEqual(['API_FEIL_ETT_BYTTE']); expect((await kjør({ retninger: 'tom' })).forsøk.map(f => f.kode)).toEqual(['TOMT_INGEN_RETNINGER']);
    expect((await kjør({ opplevelser: () => ({ status: 'feil', liste: [] }) })).forsøk[0].kode).toBe('API_FEIL_OPPLEVELSESKILDER'); expect((await kjør({ opplevelser: () => ({ status: 'tom', liste: [] }) })).forsøk[0].kode).toBe('TOMT_FÅ_OPPLEVELSER_VED_ULIKE_STOPP');
  });
  it('bekreftet brudd er noe annet enn alle tre: kjent åpningstid som ikke holder', async () => {
    const e = JSON.parse(JSON.stringify((await første()).etapper)); e.find(x => x.id === 'M').åpningstid = { status: 'stengt', label: 'åpner 18:00' };
    const k = valider(e, { nå: KONSTRUERT_NÅ, søkt: KONSTRUERT_NÅ, senest: scenario().senest });
    expect(k.brudd.map(b => b.kode)).toEqual(['BRUDD_ÅPNINGSTID']); expect(k.feil).toEqual([]); expect(k.tomt).toEqual([]); expect(k.ord).toBe('IKKE GJENNOMFØRBAR');
  });
  it('bevist for sent før retur: fortsatt på vei ut etter seneste hjemkomst', async () => {
    const p = await første({}, { senest: Date.parse('2026-12-05T12:00:00Z') }); expect(koder(p, 'brudd')).toContain('BRUDD_FOR_SENT_FØR_RETUR'); expect(p.kontroll.ord).toBe('IKKE GJENNOMFØRBAR');
  });
  it('utløpt søk krever ny kontroll (går foran alt annet)', async () => {
    const e = (await første()).etapper; expect(SØK_GYLDIG_MS).toBe(10 * MIN);
    expect(valider(e, { nå: KONSTRUERT_NÅ + 11 * MIN, søkt: KONSTRUERT_NÅ, senest: scenario().senest }).ord).toBe('KREVER NY KONTROLL');
    expect(valider(e, { nå: KONSTRUERT_NÅ + 1 * MIN, søkt: KONSTRUERT_NÅ, senest: scenario().senest, kjede: KJEDE.V1 }).ord).toBe('GJENNOMFØRBAR');
  });
});

describe('planlegg er ren mot injiserte kilder', () => {
  it('kaller bare kilder.kollektiv og kilder.gå (ingen andre kilder trengs)', async () => {
    const k = konstruerteKilder(); const sc = scenario();
    const valg = { p1: STOPP[0], p2: STOPP[1], A: turrute('A', STOPP[0]), B: turrute('B', STOPP[1]), lunsj: { kandidater: [], telling: [], feilOmråder: [] } };
    const r = await planlegg(sc, valg, { kollektiv: k.kollektiv, gå: k.gå });
    expect(r.etapper.find(e => e.id === 'M').detalj.kode).toBe('TOMT_INGEN_LUNSJSTEDER'); expect(r.lunsj.kandidater).toBe(0);
  });
});
