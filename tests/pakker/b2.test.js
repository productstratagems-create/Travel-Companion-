/**
 * B2: behovsstyrt lunsjsøk, helligdager (PH/SH forblir ukjent), analyse (grenser, kontrollgrense, repeterbarhet, utfallsklasser) og resultatmodellen (versjonert skjermkontrakt).
 * Mock/fixtures — ikke live. Live-opptak testes i tests/tracerPakker.test.js.
 */
import { describe, it, expect } from 'vitest';
import { byggPakker } from '../../src/pakker/pakke.js';
import { planlegg } from '../../src/pakker/planlegg.js';
import { åpningVedMåltid, tolkÅpning, ukjentGrunn } from '../../src/pakker/apning.js';
import { grenseverdier, sveipGrenser, kontrollgrenseAnalyse, repeterbarhet, pakkeKlasse, startKlasse, ordMed, SVEIP } from '../../src/pakker/analyse.js';
import { tilModell, validerModell, MODELL_VERSJON, STATUS_INTERN } from '../../src/pakker/resultatmodell.js';
import { lagScenario } from '../../src/pakker/scenario.js';
import { STANDARD_GRENSER } from '../../src/pakker/konstanter.js';
import { osloMs } from '../../src/pakker/tid.js';
import { scenario, konstruerteKilder, STOPP, turrute, museum, kafé, lagPost, lagKjede, MIN, START, RAMME_VERDIER } from './hjelp.js';

const kjør = (kO = {}, sO = {}) => byggPakker(scenario(sO), konstruerteKilder(kO));
const første = async (kO, sO) => (await kjør(kO, sO)).pakker[0];

describe('behovsstyrt lunsjsøk: søk først når videre planlegging har en reell mulighet', () => {
  it('komplett pakke: lunsjsøket kjøres (3 områder) og er registrert i resultatet', async () => {
    const k = konstruerteKilder(), p = (await byggPakker(scenario(), k)).pakker[0];
    expect(p.lunsj).toMatchObject({ søkt: true, stederKall: 3 }); expect(k.kall.steder.map(s => s.id).filter((x, i, a) => a.indexOf(x) === i)).toEqual(['A', 'P1', 'P2']); expect(p.kontroll.ord).toBe('GJENNOMFØRBAR');
  });
  it('avvist på utreisetid: INGEN stedssøk og ingen gangrutekall, og avbruddet er sporbart', async () => {
    const k = konstruerteKilder({ kollektivMin: fra => (fra.id ? 20 : 116) }), p = (await byggPakker(scenario(), k)).pakker[0];
    expect(p.avbrutt.kode).toBe('AVBRUTT_UTREISE_FOR_LANG'); expect(p.lunsj).toMatchObject({ søkt: false, stederKall: 0, kandidatTelling: [] }); expect(k.kall.steder).toHaveLength(0); expect(k.kall.gå).toHaveLength(0);
  });
  it('avvist på maks gangtid (G1 over grensen): bruddet står, ingen stedssøk', async () => {
    const k = konstruerteKilder({ gå: () => ({ status: 'ok', m: 2000, polylinje: [] }) }), p = (await byggPakker(scenario(), k)).pakker[0];       // 24 min > 15
    expect(p.avbrutt).toMatchObject({ kode: 'AVBRUTT_MAKS_GANGTID', etappe: 'G1' }); expect(p.kontroll.brudd.map(b => b.kode)).toContain('BRUDD_MAKS_GANGTID'); expect(p.kontroll.ord).toBe('IKKE GJENNOMFØRBAR'); expect(k.kall.steder).toHaveLength(0);
  });
  it('E1 feiler/tom: ingen stedssøk (feilen og tomt-svaret står på etappen)', async () => {
    for (const o of ['feil', 'tom']) { const k = konstruerteKilder({ kollektiv: o }), p = (await byggPakker(scenario(), k)).pakker[0]; expect(p.lunsj.søkt).toBe(false); expect(k.kall.steder).toHaveLength(0); }
  });
  it('lunsj.søk = «alltid» gir B1-oppførselen (søk før planlegging) — sammenligningen viser hvor mange kall behovsstyringen sparer', async () => {
    const lat = konstruerteKilder({ kollektivMin: fra => (fra.id ? 20 : 116) }), tidlig = konstruerteKilder({ kollektivMin: fra => (fra.id ? 20 : 116) });
    await byggPakker(scenario(), lat); await byggPakker(scenario({ lunsj: { søk: 'alltid' } }), tidlig);
    expect(lat.kall.steder.length).toBe(0); expect(tidlig.kall.steder.length).toBeGreaterThan(0); expect(tidlig.kall.steder.length % 3).toBe(0);
  });
  it('planlegg kaller lunsjfunksjonen nøyaktig én gang, og først når kjeden har nådd lunsjen', async () => {
    const k = konstruerteKilder(); let n = 0;
    const valg = { p1: STOPP[0], p2: STOPP[1], A: turrute('A', STOPP[0]), B: turrute('B', STOPP[1]), lunsj: async () => { n++; return { kandidater: [], telling: [], feilOmråder: [] }; } };
    await planlegg(scenario(), valg, { kollektiv: k.kollektiv, gå: k.gå }); expect(n).toBe(1);
    n = 0; await planlegg(scenario(), valg, { kollektiv: konstruerteKilder({ kollektiv: 'feil' }).kollektiv, gå: k.gå }); expect(n).toBe(0);
  });
  it('lat søk endrer ikke utfallet: samme status og etapper som med «alltid» for en pakke som når lunsjen', async () => {
    const a = await første({}, { lunsj: { søk: 'behovsstyrt' } }), b = await første({}, { lunsj: { søk: 'alltid' } });
    expect(a.kontroll.ord).toBe(b.kontroll.ord); expect(a.etapper.map(e => [e.id, e.start, e.slutt])).toEqual(b.etapper.map(e => [e.id, e.start, e.slutt]));
  });
  it('kontrollgrensen: hvert forsøk bærer sin plass (nr), og ukontrollerte kandidater husker om åpningstid var kjent', async () => {
    const mange = Array.from({ length: 8 }, (_, i) => kafé('Stengt ' + i, { lat: STOPP[0].lat + 0.002, lon: STOPP[0].lon + 0.002 }, { rawHours: i === 7 ? null : 'Mo-Su 18:00-23:00', dist: 100 + i, osmId: 'n/' + i, dLat: 0.0002 * (i + 1), dLon: 0 }));
    const p = await første({ stederVed: { A: mange } }, { lunsj: { maksKontroll: 3 } });
    expect(p.lunsj.forsøk.filter(f => f.nr != null).map(f => f.nr)).toEqual([1, 2, 3]); const ik = p.lunsj.forsøk.filter(f => f.utfall === 'ikke_kontrollert');
    expect(ik).toHaveLength(5); expect(ik.every(f => f.nr === null && typeof f.åpningstidKjent === 'boolean')).toBe(true); expect(ik.some(f => f.åpningstidKjent === false)).toBe(true);
  });
  it('lunsj.søk må være «behovsstyrt» eller «alltid»', () => { expect(() => lagScenario({ start: START, ...RAMME_VERDIER, lunsj: { søk: 'kanskje' } })).toThrow(/UGYLDIG_SCENARIO: lunsj.søk/); expect(scenario().lunsj.søk).toBe('behovsstyrt'); });
});

describe('helligdager: PH og SH forblir ukjent (ingen pålitelig kalender)', () => {
  const lør = osloMs(2026, 12, 5, 12), jul = osloMs(2026, 12, 24, 12), vanlig = osloMs(2026, 12, 8, 12);
  const PH = ['Mo-Fr 10:00-18:00; PH off', 'Mo-Th 14:00-22:00; Fr,Sa 14:00-23:00; PH,Su 13:00-22:00', 'Mo-Su 10:00-20:00; PH 12:00-16:00', 'Mo-Fr 08:00-16:00; SH off', 'PH off'];
  it.each(PH)('«%s» er ukjent på alle datoer — aldri åpent, aldri stengt, med grunn HELLIGDAGSREGEL', raw => {
    for (const ms of [lør, jul, vanlig]) { const r = åpningVedMåltid(raw, ms, 60); expect(r.status).toBe('ukjent'); expect(r.årsak).toBe('FORMAT'); expect(r.ukjentGrunn).toBe('HELLIGDAGSREGEL'); expect(r.rå).toBe(raw); }
  });
  it('en dato som ikke er helligdag bekrefter heller ikke åpent (en vanlig tirsdag kl. 12 i en «PH off»-streng)', () => { expect(åpningVedMåltid('Mo-Su 08:00-22:00; PH off', vanlig, 60).status).toBe('ukjent'); });
  it('ukjentGrunn skiller helligdag fra soloppgang og annet format', () => {
    expect(ukjentGrunn('PH,Su 13:00-22:00')).toBe('HELLIGDAGSREGEL'); expect(ukjentGrunn('sunrise-sunset')).toBe('SOLSTAND'); expect(ukjentGrunn('Dec 24 off')).toBe('ANNET_FORMAT'); expect(ukjentGrunn(undefined)).toBe('ANNET_FORMAT');
    expect(tolkÅpning('Mo-Fr 08:00-16:00; PH off')).toMatchObject({ ok: false, årsak: 'FORMAT', uttrykk: 'PH off' });
  });
  it('uten PH/SH bekreftes fortsatt (regel mot overforsiktighet) og strukturerte tider følger resultatet', () => {
    const r = åpningVedMåltid('Mo-Su 08:00-22:00', lør, 60); expect(r.status).toBe('åpen'); expect(r.åpenTilMs).toBe(osloMs(2026, 12, 5, 22, 0));
    expect(åpningVedMåltid('Mo-Su 18:00-23:00', lør, 60)).toMatchObject({ status: 'stengt', åpnerMs: osloMs(2026, 12, 5, 18, 0) });
    expect(åpningVedMåltid('Mo-Su 08:00-12:30', lør, 60)).toMatchObject({ status: 'stenger-for-tidlig', stengerMs: osloMs(2026, 12, 5, 12, 30) });
  });
  it('en pakke med lunsjsted som har PH-regel blir USIKKER med ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID og grunn HELLIGDAGSREGEL i modellen', async () => {
    const p = await første({ stederVed: { A: [kafé('PH-kafé', { lat: STOPP[0].lat + 0.002, lon: STOPP[0].lon + 0.002 }, { rawHours: 'Mo-Su 08:00-22:00; PH off' })] } });
    expect(p.kontroll.ord).toBe('USIKKER'); expect(p.kontroll.ukjent.map(u => u.kode)).toEqual(['ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID']);
    const m = tilModell(p, { scenario: scenario(), kjørt: new Date().toISOString() }); expect(m.måltid.åpningstid).toMatchObject({ status: 'ukjent', årsak: 'FORMAT', ukjentGrunn: 'HELLIGDAGSREGEL' }); expect(validerModell(m).ok).toBe(true);
  });
});

describe('analyse: realismegrenser sveipet over flere pakker (analysemodus)', () => {
  const ps = [lagPost('nesttun|nordvest|a|b', '2026-12-05', { e1Min: 53, ventE2: 29, ventE3: 52 }), lagPost('nesttun|nord|c|d', '2026-12-05', { e1Min: 116 }),
    lagPost('tretten|sør|e|f', '2026-12-05', { ventE2: 77 }), lagPost('ranheim|sør|g|h', '2026-12-05', { padMin: 200 })];
  const id = (n) => `${n}@2026-12-05`;
  it('grenseverdiene leses fra etappene', () => { const v = grenseverdier(ps[0].pakke.etapper); expect(v.utreiseMin).toBe(53); expect(v.ventMaksMin).toBe(52); expect(v.komplett).toBe(true); expect(v.totalMin).toBeGreaterThan(300); });
  it('standard gir én gjennomførbar; hver brutt pakke har sin egen bruddkode', () => {
    expect(ordMed(ps[0], STANDARD_GRENSER).ord).toBe('GJENNOMFØRBAR');
    expect(ordMed(ps[1], STANDARD_GRENSER).brudd.map(b => b.kode)).toEqual(['BRUDD_UTREISE_FOR_LANG']); expect(ordMed(ps[2], STANDARD_GRENSER).brudd.map(b => b.kode)).toEqual(['BRUDD_VENTETID_FOR_LANG']);
    expect(ordMed(ps[3], STANDARD_GRENSER).brudd.map(b => b.kode)).toEqual(['BRUDD_TOTALVARIGHET_FOR_LANG']);
  });
  it('alternative grenser inkluderer og ekskluderer de forventede pakkene (rett under, på og over)', () => {
    const r = Object.fromEntries(sveipGrenser(ps).map(x => [x.navn, x]));
    expect(r.standard.tellinger['GJENNOMFØRBAR']).toBe(1); expect(r['ingen grenser'].tellinger['GJENNOMFØRBAR']).toBe(4);
    expect(r['maksUtreiseMin=120'].inkludert).toEqual([id('nesttun|nord|c|d')]); expect(r['maksUtreiseMin=90'].inkludert).toEqual([]);
    expect(r['maksUtreiseMin=45'].ekskludert).toEqual([id('nesttun|nordvest|a|b')]); expect(r['maksUtreiseMin=60'].ekskludert).toEqual([]);                 // 53 min er under 60, over 45
    expect(r['maksVentMin=90'].inkludert).toEqual([id('tretten|sør|e|f')]); expect(r['maksVentMin=45'].ekskludert).toEqual([id('nesttun|nordvest|a|b')]);     // ventetid 52
    expect(r['maksTotalMin=600'].inkludert).toEqual([id('ranheim|sør|g|h')]); expect(r['maksTotalMin=300'].ekskludert).toEqual([id('nesttun|nordvest|a|b')]);
    expect(Object.keys(r).length).toBe(2 + Object.values(SVEIP).flat().length);
  });
});

describe('analyse: kontrollgrensen for lunsjkandidater', () => {
  const med = (navn, forsøk, søkt = true) => lagPost(navn, '2026-12-05', {}, { lunsj: { søkt, forsøk, kandidater: forsøk.length } });
  const f = (nr, utfall) => ({ nr, utfall, navn: 'k' + nr });
  const ps = [med('a|x|1|2', [f(1, 'forkastet'), f(2, 'akseptert_åpen')]), med('b|x|1|2', [...[1, 2, 3, 4, 5, 6, 7].map(n => f(n, 'forkastet')), f(8, 'akseptert_åpen')]),
    med('c|x|1|2', [f(1, 'forkastet'), f(2, 'forkastet')]), med('d|x|1|2', [f(1, 'forkastet'), f(2, 'forkastet'), f(3, 'akseptert_åpningstid_ukjent')]), med('e|x|1|2', [], false)];
  it('hvor mange får åpen kandidat ved hver grense, og hvilke skjules av grensen 6 men ville funnet en ved 20', () => {
    const r = kontrollgrenseAnalyse(ps), g = Object.fromEntries(r.perGrense.map(x => [x.grense, x]));
    expect(r.pakker).toBe(4);                                                                  // pakken uten lunsjsøk teller ikke
    expect(g[3]).toMatchObject({ åpenFunnet: 1, bareUkjent: 1, ingen: 2 }); expect(g[6]).toMatchObject({ åpenFunnet: 1, bareUkjent: 1, ingen: 2 }); expect(g[10]).toMatchObject({ åpenFunnet: 2, bareUkjent: 1, ingen: 1 });
    expect(g[6].skjultÅpen).toEqual(['b|x|1|2@2026-12-05']); expect(g[20].skjultÅpen).toEqual([]); expect(g[3].skjultÅpen).toEqual(['b|x|1|2@2026-12-05']);
  });
});

describe('analyse: repeterbarhet og de fire utfallsklassene', () => {
  const ord = (o) => ({ kontroll: { ord: o, feil: [], tomt: [], ukjent: [], brudd: [], ufullstendig: false } });
  it('samme pakke på tvers av datoer: antall gjennomførbare og om den alltid er det', () => {
    const p = (n, d, o) => ({ nøkkel: n, dato: d, pakke: ord(o) });
    const r = repeterbarhet([p('x', 'd1', 'GJENNOMFØRBAR'), p('x', 'd2', 'GJENNOMFØRBAR'), p('x', 'd3', 'USIKKER'), p('y', 'd1', 'GJENNOMFØRBAR'), p('y', 'd2', 'GJENNOMFØRBAR')]);
    expect(r.find(x => x.nøkkel === 'x')).toMatchObject({ antallDatoer: 3, gjennomførbare: 2, alltGjennomførbar: false }); expect(r.find(x => x.nøkkel === 'y')).toMatchObject({ gjennomførbare: 2, alltGjennomførbar: true }); expect(r[0].nøkkel).toBe('x');
  });
  it('utfallsklasser: ingen pakke · pakke usikker · gjennomførbar · API-feil/manglende datagrunnlag (+ brudd og utløpt)', () => {
    const k = (ord, o = {}) => ({ kontroll: { ord, feil: [], tomt: [], ukjent: [], brudd: [], ufullstendig: false, ...o } });
    expect(pakkeKlasse(k('GJENNOMFØRBAR'))).toBe('GJENNOMFØRBAR'); expect(pakkeKlasse(k('IKKE GJENNOMFØRBAR'))).toBe('IKKE_GJENNOMFØRBAR'); expect(pakkeKlasse(k('KREVER NY KONTROLL'))).toBe('KREVER_NY_KONTROLL');
    expect(pakkeKlasse(k('USIKKER', { ukjent: [{ kode: 'ÅPNINGSTID_UKJENT_MÅLTID' }] }))).toBe('PAKKE_USIKKER');                       // komplett kjede, bare åpningstid ukjent
    expect(pakkeKlasse(k('USIKKER', { feil: [{ kode: 'API_FEIL_ENTUR' }], ufullstendig: true }))).toBe('MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL');
    expect(pakkeKlasse(k('USIKKER', { tomt: [{ kode: 'TOMT_INGEN_LUNSJSTEDER' }], ufullstendig: true }))).toBe('MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL');
    expect(startKlasse([], [])).toBe('INGEN_PAKKE'); expect(startKlasse([], [{ kode: 'API_FEIL_ETT_BYTTE' }])).toBe('MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL');
    expect(startKlasse([k('USIKKER', { ukjent: [{}] }), k('GJENNOMFØRBAR')])).toBe('GJENNOMFØRBAR'); expect(startKlasse([k('USIKKER', { ukjent: [{}] }), k('IKKE GJENNOMFØRBAR')])).toBe('PAKKE_USIKKER');
  });
  it('reelle mock-pakker havner i riktig klasse', async () => {
    expect(pakkeKlasse(await første())).toBe('GJENNOMFØRBAR');
    expect(pakkeKlasse(await første({ opplevelser: s => ({ status: 'ok', liste: [s.id.endsWith('1') ? museum('M1', s) : turrute('T2', s)] }) }))).toBe('PAKKE_USIKKER');
    expect(pakkeKlasse(await første({ kollektiv: 'feil' }))).toBe('MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL'); expect(pakkeKlasse(await første({ steder: 'tom' }))).toBe('MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL');
  });
});

describe('resultatmodellen (versjonert skjermkontrakt)', () => {
  const ctx = () => ({ scenario: scenario(), kjørt: '2026-12-05T07:00:00.000Z' });
  const mod = async (kO, sO) => tilModell(await første(kO, sO), { ...ctx(), scenario: scenario(sO) });
  const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
  it('gjennomførbar pakke: gyldig modell, versjon, kontrolltidspunkt og gyldighet, status og komplett kjede', async () => {
    const m = await mod(); expect(validerModell(m)).toEqual({ ok: true, feil: [] });
    expect(m.modell).toBe('opplevelsespakke'); expect(m.modellVersjon).toBe(MODELL_VERSJON); expect(MODELL_VERSJON).toBe('1.5.0');   // gangruta på kartet: gå.rute (bevisst minor-økning; 1.4.0 var måltid.profil, 1.3.0 kontakt, 1.2.0 gangtrappen, 1.1.0 1–3 opplevelser)
    expect(m.status).toMatchObject({ kode: 'GJENNOMFØRBAR', intern: 'confirmed', årsaker: [], ufullstendig: false }); expect(m.ikkeKontrollert).toEqual([]); expect(m.sammendrag.kompletteKjeden).toBe(true);
    expect(Date.parse(m.kontroll.gyldigTil) - Date.parse(m.kontroll.kontrollert)).toBe(10 * MIN); expect(m.etapper.every(e => e.datagrunnlag === 'bekreftet')).toBe(true);
  });
  it('dekker kravene: scenario og startpunkt, opplevelser og måltid, kronologisk tidsplan, kollektiv/gange, opphold som antakelser, tall, status, årsaker, proveniens', async () => {
    const m = await mod();
    expect(m.scenario.startpunkt).toMatchObject({ navn: 'Teststart' }); expect(m.scenario.grenser).toEqual(STANDARD_GRENSER); expect(m.scenario.antakelser.merking).toMatch(/scenarioantakelser/);
    expect(m.opplevelser.map(o => o.rolle)).toEqual(['A', 'B']); expect(m.opplevelser.every(o => o.opphold.kilde === 'scenarioantakelse' && o.grunnlag.kode === 'REGIONAL_TURRUTE')).toBe(true); expect(m.måltid).toMatchObject({ navn: 'Kafé Åpen' }); expect(m.måltid.åpningstid.status).toBe('åpen');
    expect(m.etapper.map(e => e.nr)).toEqual(m.etapper.map((_, i) => i + 1)); for (let i = 1; i < m.etapper.length; i++) expect(Date.parse(m.etapper[i].start)).toBeGreaterThanOrEqual(Date.parse(m.etapper[i - 1].slutt));
    expect(m.etapper.filter(e => e.type === 'kollektiv').map(e => e.rolle)).toEqual(['utreise', 'mellom', 'retur']); expect(m.etapper.find(e => e.type === 'gå').gå).toMatchObject({ meter: expect.any(Number), minutter: expect.any(Number) });
    expect(m.etapper.filter(e => e.opphold).every(e => e.opphold.kilde === 'scenarioantakelse')).toBe(true);
    const s = m.sammendrag; expect(s.totalMin).toBeGreaterThan(0); expect(s.reiseMin).toBeGreaterThan(0); expect(s.gangMin).toBeGreaterThan(0); expect(s.oppholdMin).toBe(180); expect(s.bytter).toBe(0); expect(s.ventMin).toBeGreaterThanOrEqual(0);
    expect(m.proveniens.begrensninger).toEqual(expect.arrayContaining(['TRIPGQL_STØTTER_IKKE_ARRIVEBY', 'RETURSØK_IKKE_UTTØMMENDE', 'OPPHOLDSTIDER_ER_SCENARIOANTAKELSER', 'TIDER_ER_RUTETID_IKKE_SANNTID'].slice(0, 3)));
    expect(m.proveniens.retur.forespurt).toHaveLength(4); expect(m.proveniens.lunsj).toMatchObject({ søkt: true, stederKall: 3 }); expect(m.proveniens.returBegrensning).toEqual({ arriveBy: false, uttømmende: false, optimalisert: false });
  });
  it('sammendraget regnes av etappene: total = første start → siste slutt; reise + gange + opphold + (ikke-etappe-tid) er konsistent', async () => {
    const m = await mod(), a = m.etapper[0], z = m.etapper.at(-1);
    expect(m.sammendrag.totalMin).toBe(Math.round(((Date.parse(z.slutt) - Date.parse(a.start)) / MIN) * 10) / 10);
    expect(Math.round((m.sammendrag.reiseMin + m.sammendrag.gangMin + m.sammendrag.oppholdMin) * 10) / 10).toBeCloseTo(m.sammendrag.totalMin, 0);
  });
  it('usikker pakke (innendørs, åpningstid ukjent): USIKKER med årsak (klasse ukjent), og etappens åpningstid er ukjent med kode', async () => {
    const m = await mod({ opplevelser: s => ({ status: 'ok', liste: [s.id.endsWith('1') ? museum('M1', s) : turrute('T2', s)] }) });
    expect(validerModell(m).ok).toBe(true); expect(m.status).toMatchObject({ kode: 'USIKKER', intern: 'unknown' }); expect(m.status.årsaker).toEqual([{ klasse: 'ukjent', kode: 'ÅPNINGSTID_UKJENT_OPPLEVELSE', etappe: 'O1', forklaring: expect.any(String) }]);
    expect(m.etapper.find(e => e.id === 'O1').åpningstid).toMatchObject({ status: 'ukjent', kode: 'ÅPNINGSTID_UKJENT_OPPLEVELSE' }); expect(m.opplevelser[0].innendørs).toBe(true); expect(m.opplevelser[0].åpningstid.status).toBe('ukjent');
  });
  it('avbrutt/ufullstendig pakke: etappene som ikke ble beregnet står som ikkeKontrollert med grunn, og bruddet er klasse «brudd»', async () => {
    const m = tilModell(await første({ kollektivMin: fra => (fra.id ? 20 : 116) }), ctx());
    expect(validerModell(m).ok).toBe(true); expect(m.etapper.map(e => e.id)).toEqual(['E1']); expect(m.ikkeKontrollert.map(x => x.id)).toEqual(['G1', 'O1', 'G2', 'M', 'G3', 'E2', 'G4', 'O2', 'G5', 'E3']);
    expect(m.ikkeKontrollert.every(x => x.datagrunnlag === 'ikke_kontrollert' && x.grunn === 'AVBRUTT_UTREISE_FOR_LANG')).toBe(true); expect(m.ikkeKontrollert[0].type).toBe('gå'); expect(m.status.avbrutt).toEqual({ kode: 'AVBRUTT_UTREISE_FOR_LANG', etappe: 'E1' });
    expect(m.status.kode).toBe('IKKE GJENNOMFØRBAR'); expect(m.status.årsaker.some(a => a.klasse === 'brudd' && a.kode === 'BRUDD_UTREISE_FOR_LANG')).toBe(true); expect(m.sammendrag.kompletteKjeden).toBe(false);
  });
  it('feil, tomt og ukjent holdes adskilt (klasse) og etappen er datagrunnlag «ukjent» med årsakskode', async () => {
    const f = await mod({ kollektiv: 'feil' }), t = await mod({ kollektiv: 'tom' }), u = await mod({ gå: 'mangler' });
    expect(f.status.årsaker.find(a => a.kode === 'API_FEIL_ENTUR').klasse).toBe('feil'); expect(t.status.årsaker.find(a => a.kode === 'TOMT_RESULTAT_ENTUR').klasse).toBe('tomt'); expect(u.status.årsaker.find(a => a.kode === 'GANGRUTE_MANGLER').klasse).toBe('ukjent');
    for (const m of [f, t, u]) { expect(validerModell(m).ok).toBe(true); expect(m.etapper.at(-1)).toMatchObject({ datagrunnlag: 'ukjent' }); expect(m.etapper.at(-1).årsak.kode).toBeTruthy(); expect(m.status.kode).toBe('USIKKER'); }
  });
  it('lunsjen mangler: måltid er null, M-etappen er tomt, og lunsjproveniensen sier hvor mange områder som ble søkt', async () => {
    const m = await mod({ steder: 'tom' }); expect(m.måltid).toBeNull(); expect(m.etapper.find(e => e.id === 'M')).toMatchObject({ status: 'tom', årsak: { kode: 'TOMT_INGEN_LUNSJSTEDER' } }); expect(m.proveniens.lunsj.kandidatTelling.map(t => t.id)).toEqual(['A', 'P1', 'P2']); expect(validerModell(m).ok).toBe(true);
  });
  it('modellen er presentasjonsnøytral: ingen farger/ikoner/etiketter/stiler, alle tider er ISO-UTC, og den er ren JSON (rundtur uendret og deterministisk)', async () => {
    const m = await mod(), json = JSON.stringify(m);
    expect(JSON.parse(json)).toEqual(m); expect(JSON.stringify(await mod())).toBe(json);
    const nøkler = new Set(); const gå = (o) => { if (Array.isArray(o)) o.forEach(gå); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { nøkler.add(k); gå(v); } }; gå(m);
    for (const k of nøkler) expect(k, 'presentasjonsnøkkel ' + k).not.toMatch(/farge|color|colour|ikon|icon|emoji|css|style|stil|bredde|høyde|font|label|visning|skjerm/i);
    const tider = []; const sk = (o, sti = '') => { if (typeof o === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(o)) tider.push(o); else if (Array.isArray(o)) o.forEach(x => sk(x, sti)); else if (o && typeof o === 'object') Object.values(o).forEach(x => sk(x, sti)); }; sk(m);
    expect(tider.length).toBeGreaterThan(20); for (const t of tider) expect(t).toMatch(ISO);
  });
  it('kodene er maskinlesbare store-bokstavs-strenger, og grunnlag har både kode og etikett (etikett er domene, ikke visning)', async () => {
    const m = await mod({ opplevelser: s => ({ status: 'ok', liste: [s.id.endsWith('1') ? museum('M1', s) : turrute('T2', s)] }) });
    for (const a of m.status.årsaker) expect(a.kode).toMatch(/^[A-ZÆØÅ_]+$/); expect(m.opplevelser.map(o => o.grunnlag.kode)).toEqual(['OMTALT_STED', 'REGIONAL_TURRUTE'].map((k, i) => m.opplevelser[i].grunnlag.kode)); for (const o of m.opplevelser) expect(o.grunnlag.kode).toMatch(/^[A-ZÆØÅ_]+$/);
  });
  it('status.kode og intern status er konsistente med opsjonsmodellens bekreftelsestatus', () => { expect(STATUS_INTERN).toEqual({ GJENNOMFØRBAR: 'confirmed', USIKKER: 'unknown', 'IKKE GJENNOMFØRBAR': 'not_feasible', 'KREVER NY KONTROLL': 'not_checked' }); });
});

describe('validerModell avviser ugyldige modeller (hver regel en test)', () => {
  const grunn = async () => tilModell(await første(), { scenario: scenario(), kjørt: '2026-12-05T07:00:00.000Z' });
  const klon = o => JSON.parse(JSON.stringify(o));
  const avvis = async (endre, regex) => { const m = klon(await grunn()); endre(m); const r = validerModell(m); expect(r.ok, regex.toString()).toBe(false); expect(r.feil.join(' | ')).toMatch(regex); };
  it('versjon, major og påkrevde felt', async () => {
    await avvis(m => { m.modellVersjon = '2.0.0'; }, /major/); await avvis(m => { m.modellVersjon = 'x'; }, /semver/); await avvis(m => { m.modell = 'annet'; }, /modell må være/); await avvis(m => { delete m.id; }, /id mangler/);
    await avvis(m => { m.kontroll.gyldigTil = m.kontroll.kontrollert; }, /gyldigTil/); await avvis(m => { m.scenario.tidssone = 'UTC'; }, /scenario/); await avvis(m => { m.scenario.grenser.maksVentMin = 0; }, /grenser/); await avvis(m => { delete m.scenario.antakelser; }, /antakelser/);
  });
  it('opplevelser, måltid og etapper', async () => {
    await avvis(m => { m.opplevelser.length = 0; }, /én til tre opplevelser/); await avvis(m => { m.opplevelser.push({ ...m.opplevelser[0], rolle: 'C' }, { ...m.opplevelser[0], rolle: 'D' }); }, /én til tre opplevelser/); await avvis(m => { m.opplevelser[1].rolle = 'A'; }, /opplevelse: rolle/); expect(validerModell(await grunn()).ok).toBe(true); await avvis(m => { m.opplevelser[0].opphold.kilde = 'målt'; }, /scenarioantakelse/); await avvis(m => { m.måltid.åpningstid.status = 'kanskje'; }, /måltid/);
    await avvis(m => { m.etapper[3].start = m.etapper[2].start; }, /kronologi/); await avvis(m => { m.etapper[1].datagrunnlag = 'ukjent'; }, /datagrunnlag/); await avvis(m => { m.etapper[0].type = 'fly'; }, /type, status/); await avvis(m => { m.etapper[0].datagrunnlag = 'kanskje'; }, /datagrunnlag må være gyldige/); await avvis(m => { m.etapper[1].id = m.etapper[0].id; }, /unik/);
    await avvis(m => { delete m.etapper[1].gå; }, /gangdetaljer/); await avvis(m => { m.etapper[0].rolle = 'x'; }, /kollektivdetaljer/); await avvis(m => { m.etapper[2].opphold.kilde = 'målt'; }, /scenarioantakelse/);
    await avvis(m => { m.etapper[1].status = 'feil'; m.etapper[1].datagrunnlag = 'ukjent'; }, /årsakskode/); await avvis(m => { m.ikkeKontrollert.push({ id: m.etapper[0].id, type: 'kollektiv', datagrunnlag: 'ikke_kontrollert', grunn: 'x' }); }, /ikkeKontrollert/);
  });
  it('status og proveniens: kode/intern, GJENNOMFØRBAR uten årsaker, brudd bare med IKKE GJENNOMFØRBAR, returbegrensningen', async () => {
    await avvis(m => { m.status.intern = 'unknown'; }, /konsistente/); await avvis(m => { m.status.årsaker.push({ klasse: 'ukjent', kode: 'X' }); }, /GJENNOMFØRBAR kan ikke ha årsaker/); await avvis(m => { m.status.årsaker.push({ klasse: 'støy', kode: 'X' }); }, /klasse/);
    await avvis(m => { m.status.kode = 'IKKE GJENNOMFØRBAR'; m.status.intern = 'not_feasible'; }, /krever minst én brudd/); await avvis(m => { m.proveniens.returBegrensning.uttømmende = true; }, /returbegrensningen/); await avvis(m => { m.sammendrag.kompletteKjeden = false; }, /komplett kjede/);
    await avvis(m => { m.status.kode = 'USIKKER'; m.status.intern = 'unknown'; m.status.årsaker.push({ klasse: 'brudd', kode: 'BRUDD_X' }); }, /brudd-årsak/);
  });
  it('en konsument ignorerer ukjente felt (minor-versjoner): ekstra felt og høyere minor godtas', async () => {
    const m = klon(await grunn()); m.modellVersjon = '1.7.2'; m.nyttFelt = { a: 1 }; m.etapper[0].enAnnenNyhet = true; expect(validerModell(m)).toEqual({ ok: true, feil: [] });
  });
  it('ikke-objekter avvises', () => { for (const x of [null, undefined, 5, 'x']) expect(validerModell(x).ok).toBe(false); });
});
