/**
 * U1: turmodell.js (ren presentasjon over søkemodellens pakke + visPakke). Status, tidslinje, sjekkliste, filter og sortering.
 * Skrevet FØR implementasjonen. Ingen pakkelogikk i UI: alt avledes fra feltene motoren allerede har.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { turFra, klokkeTekst, hm, STATUS, tilFilter, sorter, SORTERINGER, FILTER, transportEtiketter } from '../src/pakker/turmodell.js';
import { visPakke } from '../src/pakker/visningsmodell.js';
import { lagScenarier } from './c1/scenarier.js';

let S; beforeAll(async () => { S = await lagScenarier(); }, 120000);
const klone = o => JSON.parse(JSON.stringify(o));
const turer = (k) => S[k].modell.pakker.map(p => turFra(p, visPakke(p)));
const førsteMed = (k, f) => { const p = S[k].modell.pakker.find(f); return p ? klone(p) : null; };
const bygg = p => turFra(p, visPakke(p));

describe('hm: varighet som «4 t 20 min»', () => {
  it('formaterer minutter, runder til hele minutter og håndterer null', () => { expect(hm(260)).toBe('4 t 20 min'); expect(hm(45)).toBe('45 min'); expect(hm(120)).toBe('2 t'); expect(hm(59.6)).toBe('1 t'); expect(hm(null)).toBeNull(); });
});

describe('status: tre visninger som aldri blandes', () => {
  it('GJENNOMFØRBAR i motoren → «gjennomførbar»; USIKKER (komplett kjede) → «usikker»; kjeden ikke ferdig → «kandidat»; avvist → «avvist»', () => {
    const alle = Object.keys(S).flatMap(k => turer(k).map((t, i) => ({ k, t, p: S[k].modell.pakker[i] })));
    for (const { k, t, p } of alle) {
      const v = visPakke(p), forventet = p.status.kode === 'GJENNOMFØRBAR' ? STATUS.GJENNOMFØRBAR : v.gruppe === 'avviste' ? STATUS.AVVIST : v.gruppe === 'usikre' ? STATUS.USIKKER : STATUS.KANDIDAT;
      expect(t.status, k + ' ' + p.id).toBe(forventet);
    }
    const sett = new Set(alle.map(x => x.t.status)); for (const s of [STATUS.GJENNOMFØRBAR, STATUS.USIKKER, STATUS.KANDIDAT]) expect(sett.has(s), 'dekket ' + s).toBe(true);
  });
  it('en kandidat (kjede ikke ferdig) er aldri «gjennomførbar» selv om utreisen er bekreftet, og har ingen samlet varighet', () => {
    const t = turer('S4').concat(turer('S5')).find(x => x.status === STATUS.KANDIDAT); expect(t).toBeTruthy(); expect(t.varighetMin).toBeNull(); expect(t.varighetTekst).toBeNull(); expect(t.kanStartes).toBe(false);
  });
  it('bare gjennomførbare kan startes; usikre og kandidater kan ikke', () => {
    for (const k of Object.keys(S)) for (const t of turer(k)) expect(t.kanStartes, k).toBe(t.status === STATUS.GJENNOMFØRBAR);
  });
});

describe('kortets fakta', () => {
  it('navn, beskrivelse, antall opplevelser og matpauser, varighet og transport kommer fra motorens felt', () => {
    const p = S.S1.modell.pakker.find(x => x.status.kode === 'GJENNOMFØRBAR'), t = bygg(p);
    expect(t.navn).toBe(visPakke(p).overskrift); expect(t.antallOpplevelser).toBe(2); expect(t.matpauser).toBe(p.måltid ? 1 : 0); expect(t.varighetMin).toBe(Math.round(p.sammendrag.totalMin)); expect(t.varighetTekst).toBe(hm(p.sammendrag.totalMin));
    expect(t.beskrivelse).toContain(p.måltid.navn); for (const o of p.opplevelser) expect(t.beskrivelse.toLowerCase()).toContain(o.grunnlag.etikett.toLowerCase()); expect(t.transport).toMatch(/gange/i);
  });
  it('transportetiketter: modus → norsk ord, uten duplikater, med «gange» sist når det finnes gange', () => {
    expect(transportEtiketter([{ type: 'kollektiv', kollektiv: { linjer: [{ modus: 'bus' }, { modus: 'rail' }, { modus: 'bus' }] } }, { type: 'gå' }])).toBe('Buss, tog og gange');
    expect(transportEtiketter([{ type: 'kollektiv', kollektiv: { linjer: [{ modus: 'metro' }] } }])).toBe('T-bane'); expect(transportEtiketter([{ type: 'kollektiv', kollektiv: { linjer: [{ modus: 'ukjentmodus' }] } }])).toBe('Kollektiv');
  });
  it('bilde: bare når motoren har bildeFil, som Commons-adresse med kreditering; ellers null (motiv brukes)', () => {
    const p = klone(S.S1.modell.pakker.find(x => x.status.kode === 'GJENNOMFØRBAR')); expect(bygg(p).bilde).toBeNull();
    p.opplevelser[0].bildeFil = 'Test bilde.jpg'; const b = bygg(p).bilde; expect(b.url).toBe('https://commons.wikimedia.org/wiki/Special:FilePath/Test%20bilde.jpg?width=800'); expect(b.kreditering).toBe('Foto: Wikimedia Commons'); expect(b.side).toBe('https://commons.wikimedia.org/wiki/File:Test_bilde.jpg');
  });
});

describe('tidslinje: transport, gange, opplevelse og mat er ulike typer, i kronologisk rekkefølge', () => {
  it('hvert element har type, klokke og tekst fra visPakke.tidslinje (én definisjon); typene dekker alle fire', () => {
    const p = S.S1.modell.pakker.find(x => x.status.kode === 'GJENNOMFØRBAR'), t = bygg(p), v = visPakke(p);
    expect(t.tidslinje.length).toBe(v.tidslinje.length); t.tidslinje.forEach((e, i) => { expect(e.klokke).toBe(v.tidslinje[i].klokke); expect(e.tekst).toBe(v.tidslinje[i].tekst); expect(['transport', 'gange', 'opplevelse', 'mat']).toContain(e.type); });
    expect(new Set(t.tidslinje.map(e => e.type))).toEqual(new Set(['transport', 'gange', 'opplevelse', 'mat']));
    const tider = t.tidslinje.map(e => e.klokke).filter(Boolean); expect([...tider].sort()).toEqual(tider);
  });
  it('et ledd som ikke er beregnet er markert (bekreftet false) — aldri presentert som bekreftet', () => {
    const t = turer('S5').find(x => x.tidslinje.some(e => !e.bekreftet)); expect(t).toBeTruthy(); for (const e of t.tidslinje.filter(e => !e.bekreftet)) expect(e.tekst).toBeTruthy();
  });
});

describe('sjekklisten «Dette henger sammen»', () => {
  const rad = (t, n) => t.sjekkliste.find(r => r.nøkkel === n);
  it('en gjennomførbar tur har seks rader (dit, gange, opplevelser, mat, hjem) alle bekreftet/beregnet, uten forklaring om mangler', () => {
    const t = turer('S1').find(x => x.status === STATUS.GJENNOMFØRBAR); const nøkler = t.sjekkliste.map(r => r.nøkkel); for (const n of ['dit', 'gange', 'opplevelser', 'mat', 'hjem']) expect(nøkler, n).toContain(n);
    for (const r of t.sjekkliste) expect(['bekreftet', 'beregnet', 'kontrollert']).toContain(r.status);
  });
  it('manglende returkontroll: hjem-raden er «ikke bekreftet» og turen er ikke gjennomførbar', () => {
    const p = førsteMed('S1', x => x.status.kode === 'GJENNOMFØRBAR'); const r = p.etapper.filter(e => e.type === 'kollektiv').at(-1); r.status = 'feil'; r.datagrunnlag = 'ukjent'; p.status = { ...p.status, kode: 'USIKKER', årsaker: [{ klasse: 'feil', kode: 'API_FEIL_ENTUR', etappe: r.id, forklaring: null }] };
    const t = bygg(p); expect(rad(t, 'hjem').status).toBe('ikke-bekreftet'); expect(rad(t, 'hjem').kode).toBe('API_FEIL_ENTUR'); expect(t.status).not.toBe(STATUS.GJENNOMFØRBAR); expect(t.kanStartes).toBe(false);
  });
  it('ukjent åpningstid (kafé): mat-raden er «ikke bekreftet» med maskinlesbar kode og konkret forklaring; turen er usikker', () => {
    const t = turer('S4').find(x => x.status === STATUS.USIKKER && x.sjekkliste.some(r => r.nøkkel === 'mat' && r.status === 'ikke-bekreftet')); expect(t).toBeTruthy(); const r = rad(t, 'mat'); expect(r.kode).toMatch(/^ÅPNINGSTID_/); expect(r.forklaring).toMatch(/åpningstid/i); expect(t.kanStartes).toBe(false);
  });
  it('manglende gangrute: gange-raden er «ikke bekreftet» (GANGRUTE_MANGLER), og gangtid beregnes ikke fra luftlinje', () => {
    const p = førsteMed('S1', x => x.status.kode === 'GJENNOMFØRBAR'); const g = p.etapper.find(e => e.type === 'gå'); g.status = 'ukjent'; g.datagrunnlag = 'ukjent'; delete g.gå; p.status = { ...p.status, kode: 'USIKKER', årsaker: [{ klasse: 'ukjent', kode: 'GANGRUTE_MANGLER', etappe: g.id, forklaring: null }] };
    const t = bygg(p); expect(rad(t, 'gange').status).toBe('ikke-bekreftet'); expect(rad(t, 'gange').kode).toBe('GANGRUTE_MANGLER'); expect(rad(t, 'gange').forklaring).toMatch(/gangruten/i); expect(t.status).toBe(STATUS.USIKKER);
  });
  it('kandidat uten transportgrunnlag: «dit» er ikke bekreftet, turen er kandidat og kan ikke startes', () => {
    const p = klone(S.S5.modell.pakker[0]); const e1 = p.etapper.find(e => e.id === 'E1'); if (e1) { e1.status = 'tom'; e1.datagrunnlag = 'ukjent'; } p.status = { ...p.status, kode: 'KREVER NY KONTROLL', årsaker: [{ klasse: 'tomt', kode: 'TOMT_RESULTAT_ENTUR', etappe: 'E1', forklaring: null }] };
    const t = bygg(p); expect(rad(t, 'dit').status).toBe('ikke-bekreftet'); expect(t.status).toBe(STATUS.KANDIDAT); expect(t.kanStartes).toBe(false);
  });
  it('vær legges til av visningen og påvirker aldri status: sjekklisten fra turmodellen har ingen værrad som kan gjøre turen usikker', () => {
    const t = turer('S1').find(x => x.status === STATUS.GJENNOMFØRBAR); expect(t.sjekkliste.some(r => r.nøkkel === 'vær')).toBe(false); expect(t.kanStartes).toBe(true);
  });
});

describe('filter og sortering (forklarbare regler, ingen ny motor)', () => {
  it('Natur = opplevelsestypene turrute/utfartsområde; Rolig tempo = lite gange og høyst ett bytte; filter uten treff eller som treffer alt vises ikke', () => {
    const alle = turer('S1'); const f = tilFilter(alle); const kjent = Object.keys(FILTER); for (const id of f.map(x => x.id)) expect(kjent).toContain(id);
    for (const t of alle) expect(t.filter.includes('natur')).toBe(t.typer.every(x => /turrute|utfartsområde/.test(x)));
    expect(tilFilter([{ filter: ['natur'] }, { filter: ['natur'] }]).map(x => x.id)).toEqual([]);   // treffer alt → ingen nytte
    expect(tilFilter([{ filter: ['natur'] }, { filter: [] }]).map(x => x.id)).toEqual(['natur']);
  });
  it('sortering: anbefalt = gjennomførbare først, så kortest; alle regler er navngitt og forklart', () => {
    const alle = [...turer('S1'), ...turer('S4')]; const a = sorter(alle, 'anbefalt'); const rank = { [STATUS.GJENNOMFØRBAR]: 0, [STATUS.USIKKER]: 1, [STATUS.KANDIDAT]: 2, [STATUS.AVVIST]: 3 };
    for (let i = 1; i < a.length; i++) expect(rank[a[i - 1].status] <= rank[a[i].status]).toBe(true);
    const g = a.filter(x => x.status === STATUS.GJENNOMFØRBAR); for (let i = 1; i < g.length; i++) expect(g[i - 1].varighetMin <= g[i].varighetMin).toBe(true);
    for (const s of SORTERINGER) { expect(s.id && s.navn && s.forklaring).toBeTruthy(); } expect(SORTERINGER.map(s => s.id)).toEqual(['anbefalt', 'kortest', 'minstReise', 'flest']);
    const k = sorter(alle.filter(x => x.varighetMin != null), 'kortest'); for (let i = 1; i < k.length; i++) expect(k[i - 1].varighetMin <= k[i].varighetMin).toBe(true);
    const f = sorter(alle, 'flest'); for (let i = 1; i < f.length; i++) expect(f[i - 1].antallOpplevelser >= f[i].antallOpplevelser).toBe(true);
  });
  it('avviste turer vises ikke i listene (sortering utelater dem)', () => { const a = sorter([...turer('S10'), ...turer('S1')], 'anbefalt'); expect(a.some(x => x.status === STATUS.AVVIST)).toBe(false); });
});

describe('søkemodellen bærer bildefilnavnet (additivt) fra kilden, og bare når det finnes', () => {
  it('tilSøkemodell tar med bildeFil fra opplevelsen; modellen validerer fortsatt; uten bildeFil er feltet fraværende', async () => {
    const { byggPakker } = await import('../src/pakker/pakke.js'), { tilSøkemodell, validerSøkemodell } = await import('../src/pakker/resultatmodell.js'), { scenario: sc, START } = await import('./pakker/hjelp.js'), { kilderMed } = await import('./c1/scenarier.js');
    const stopp = [0, 1, 2].map(i => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: 3000 + 500 * i })), k = kilderMed(stopp), orig = k.opplevelser;
    k.opplevelser = async (...a) => { const r = await orig(...a); return { ...r, liste: r.liste.map((o, i) => (i === 0 ? { ...o, bildeFil: 'Fjord.jpg' } : o)) }; };
    const s = sc({ utvalg: { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9, maksParPerRetning: 3 } }), m = tilSøkemodell(await byggPakker(s, k), { scenario: s, kjørt: '2026-12-05T07:00:00.000Z' });
    expect(validerSøkemodell(m).feil).toEqual([]); const med = m.pakker.flatMap(p => p.opplevelser).filter(o => o.bildeFil); expect(med.length).toBeGreaterThan(0); expect(med.every(o => o.bildeFil === 'Fjord.jpg')).toBe(true);
    const uten = tilSøkemodell(await byggPakker(s, kilderMed(stopp)), { scenario: s, kjørt: '2026-12-05T07:00:00.000Z' }); expect(uten.pakker.flatMap(p => p.opplevelser).some(o => 'bildeFil' in o)).toBe(false);   // uten bilde: feltet er fraværende (aldri null/tom)
  });
});

describe('start og slutt: bare når kjeden er komplett (som varigheten)', () => {
  it('komplett kjede: start/slutt fra første og siste etappe; ufullstendig kjede: ingen oppdiktet tid', () => {
    const p = klone(S.S1.modell.pakker.find(x => x.sammendrag.kompletteKjeden === true)); const t = bygg(p);
    expect(t.start).toBe(klokkeTekst(p.etapper[0].start)); expect(t.slutt).toBe(klokkeTekst(p.etapper.at(-1).slutt)); expect(t.start).not.toBeNull();
    p.sammendrag.kompletteKjeden = false; const u = bygg(p); expect(u.start).toBeNull(); expect(u.slutt).toBeNull(); expect(u.varighetTekst).toBeNull();
  });
});
