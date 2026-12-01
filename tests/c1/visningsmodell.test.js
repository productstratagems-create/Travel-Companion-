/**
 * C1 stoppunkt 1: tekstmodellen (prototype/pakker/visningsmodell.js) mot elleve scenarier. Ingen DOM. Språkreglene er tester, ikke ønsker.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { visSøk, visPakke, visOmfang, visTilstand, alleTekster, rund, klokke, gruppeFor } from '../../prototype/pakker/visningsmodell.js';
import { validerSøkemodell } from '../../src/pakker/resultatmodell.js';
import { lagScenarier, progressivSekvens } from './scenarier.js';

let S, V;
beforeAll(async () => { S = await lagScenarier(); V = Object.fromEntries(Object.entries(S).map(([k, x]) => [k, visSøk(x.modell)])); }, 120000);
const tekst = k => alleTekster(V[k]).join(' ¦ ');

describe('scenariene er gyldige søkemodeller (ellers beviser språktestene ingenting)', () => {
  it('alle elleve validerer og har de forventede tilstandene', () => {
    for (const [k, x] of Object.entries(S)) expect(validerSøkemodell(x.modell).feil, k).toEqual([]);
    expect(Object.fromEntries(Object.entries(S).map(([k, x]) => [k, x.modell.tilstand]))).toEqual({ S1: 'GJENNOMFØRBARE_FUNNET', S2: 'GJENNOMFØRBARE_FUNNET', S3: 'GJENNOMFØRBARE_FUNNET', S4: 'KUN_USIKRE_PAKKER', S5: 'MANGLENDE_DATAGRUNNLAG', S6: 'API_FEIL', S7: 'KUN_USIKRE_PAKKER', S8: 'GJENNOMFØRBARE_FUNNET', S9: 'GJENNOMFØRBARE_FUNNET', S10: 'INGEN_GJENNOMFØRBAR_PAKKE', S11: 'SØK_UFULLSTENDIG' });
    expect(S.S7.modell.stoppetAv).toBe('GRENSE_TID'); expect(S.S8.modell.ressursbrudd).not.toBeNull(); expect(S.S10.modell.dekning.status).toBe('UTTØMT');
  });
});

describe('SPRÅKREGLER (gjelder alle elleve scenarier)', () => {
  it('R1: ingen prosent, ingen «alle muligheter», ingen «ingen muligheter», og «uttømt» bare ved uttømt dekning', () => {
    for (const k of Object.keys(S)) { const t = tekst(k); expect(t, k).not.toMatch(/%|prosent|dekningsgrad/i); expect(t, k).not.toMatch(/alle (mulige )?muligheter|ingen muligheter|fullstendig søk/i); if (k !== 'S10') expect(t, k).not.toMatch(/uttømt|alle kombinasjonene/i); }
  });
  it('R3: «ingen gjennomførbare» står bare med «i områdene og kombinasjonene vi undersøkte» — eller ved uttømt dekning med «alle kombinasjonene i søket» — og alltid sammen med omfang', () => {
    for (const [k, x] of Object.entries(S)) { const v = V[k], o = v.tilstand.overskrift.toLowerCase(); if (!/ingen gjennomførbare/.test(o)) continue; if (x.modell.dekning.status === 'UTTØMT') expect(v.tilstand.tekst).toMatch(/alle kombinasjonene i søket/); else expect(v.tilstand.overskrift).toMatch(/i områdene og kombinasjonene vi undersøkte/); expect(v.omfang.linjer.length, k).toBeGreaterThanOrEqual(2); }
  });
  it('R6: ingen interne koder eller tekniske statusord i teksten til brukeren', () => {
    for (const k of Object.keys(S)) expect(tekst(k), k).not.toMatch(/UFULLSTENDIG|UTTØMT|GRENSE_|BUDSJETT_|SØK_PÅGÅR|KILDE_FEILET|MÅL_NÅDD|[A-ZÆØÅ]{3,}_[A-ZÆØÅ_]{2,}|\bnull\b|undefined|NaN|\[object/);
    for (const k of Object.keys(S)) expect(tekst(k), k).not.toMatch(/kandidat|søkeområde|forkastet|kontrollert|provenanse|etappe|variant|\(er\)|\(r\)/i);   // ingen ingeniørspråk
  });
  it('R2: første setning bruker antall OPPSLÅTTE stoppesteder (ikke identifiserte), og hvert usikkert punkt har en konkret konsekvens (hva brukeren bør gjøre)', () => {
    for (const [k, x] of Object.entries(S)) { const n = x.modell.dekning.stopp.oppslått; if (n > 0) expect(V[k].omfang.linjer[0], k).toMatch(new RegExp(`fra ${n} stoppeste`)); for (const p of V[k].pakker) for (const u of p.usikkert) { expect(u.konsekvens.length, k).toBeGreaterThan(10); if (/åpningstid/i.test(u.tekst)) expect(u.konsekvens).toMatch(/åpent|åpningstid/i); } }
  });
  it('R2: omfanget er konkret og summerer: undersøkt + avvist + ikke undersøkt = identifiserte kombinasjoner, og stoppestedene står i første setning', () => {
    for (const [k, x] of Object.entries(S)) { const d = x.modell.dekning, o = V[k].omfang; expect(o.rader.undersøkt + o.rader.avvist + o.rader.ikkeUndersøkt, k).toBe(d.par.identifisert); expect(o.linjer[0], k).toMatch(/stoppested|Vi har ikke undersøkt noen/); }
  });
  it('R2: ufullstendig søk sier at flere gjenstår; uttømt søk sier at alle er undersøkt — men ikke når noen av dem feilet eller manglet data', () => {
    for (const [k, x] of Object.entries(S)) { const l = V[k].omfang.linjer.join(' '); const u = x.modell.dekning.utfall, hull = (u.API_FEIL || 0) + (u.MANGLENDE_DATAGRUNNLAG || 0) + (u.KREVER_NY_KONTROLL || 0); if (x.modell.dekning.status === 'UTTØMT' && !hull) expect(l).toMatch(/Alle kombinasjonene i søket er undersøkt/); else if (x.modell.dekning.status === 'UTTØMT') expect(l, k + ': uttømt men med feil/manglende data sier ikke «alle er undersøkt»').toMatch(/forsøkt vurdert, men ikke alle lot seg vurdere/); else expect(l, k).toMatch(/Flere kombinasjoner gjenstår|Søket er ikke avsluttet/); }
  });
  it('R4: API-feil og manglende datagrunnlag sies aldri som umulighet', () => {
    for (const k of ['S5', 'S6']) expect(tekst(k), k).not.toMatch(/umulig|ingen gjennomførbare/i); expect(V.S5.tilstand.tekst).toMatch(/Det betyr ikke at det ikke finnes noe/); expect(V.S6.tilstand.tekst).toMatch(/Det betyr ikke at det ikke finnes noe/);
  });
  it('R5: hver pakke har status, hva som er bekreftet og hva som er usikkert, og rutetid-/anslagsmerknad', () => {
    for (const [k, x] of Object.entries(S)) for (const p of V[k].pakker) { expect(p.merknader.join(' ')).toMatch(/rutetid, ikke sanntid/); expect(p.merknader.join(' ')).toMatch(/anslag/); expect(['bekreftet', 'usikker', 'avvist', 'utløpt', 'ikkeVurdert']).toContain(p.status.nivå); if (p.status.nivå === 'bekreftet') expect(p.usikkert, k).toEqual([]); if (p.status.nivå === 'usikker') expect(p.usikkert.length, k + ' ' + p.id).toBeGreaterThan(0); if (p.status.nivå === 'avvist') expect(p.hvorfor.length).toBeGreaterThan(0); }
  });
});

describe('S11 (konstruert): ingen funnet i det som ble undersøkt, men søket er ufullstendig — den sentrale formuleringen', () => {
  it('overskriften er scopet («i områdene og kombinasjonene vi undersøkte»), omfanget og budsjettårsaken følger, og det står at vi ikke har undersøkt alt', () => {
    expect(V.S11.tilstand.overskrift).toBe('Vi fant ingen gjennomførbare pakker i områdene og kombinasjonene vi undersøkte'); expect(V.S11.tilstand.tekst).toMatch(/Vi har ikke undersøkt alt/); expect(V.S11.omfang.linjer.join(' ')).toMatch(/Flere kombinasjoner gjenstår/);
    expect(V.S11.omfang.årsaker.map(a => a.tekst)).toContain('Vi vurderer bare et begrenset antall kombinasjoner i hver retning.'); expect(V.S11.omfang.uttømt).toBe(false); expect(tekst('S11')).not.toMatch(/alle kombinasjonene|uttømt/i);
  });
  it('en pågående søkemodell uten funn sier «Søker …», mens den samme modellen ferdig og ufullstendig sier den scopede formuleringen', () => {
    const m = JSON.parse(JSON.stringify(S.S11.modell)); m.pågår = true; m.dekning.pågår = true; expect(visSøk(m).tilstand.overskrift).not.toMatch(/Søker/); m.pakker = []; expect(visSøk(m).tilstand.overskrift).toBe('Søker …');
  });
});

describe('tekstkvalitet funnet ved gjennomlesing av de genererte tekstene', () => {
  it('stedsnavn skrives med stor forbokstav etter «fra»/«til» (startnavnet i modellen kan være små bokstaver)', () => { for (const k of Object.keys(S)) for (const p of V[k].pakker) for (const r of p.tidslinje) expect(r.tekst, k).not.toMatch(/(?<!bytte) (fra|til) (?!buss|trikk|tog|T-bane|båt|ferge|ekspressbuss|kollektiv|fly|kabelbane)[a-zæøå]/); });
  it('samme usikkerhet står bare én gang pr. pakke', () => { for (const k of Object.keys(S)) for (const p of V[k].pakker) { const t = p.usikkert.map(u => u.tekst); expect(new Set(t).size, k + ' ' + p.id).toBe(t.length); } });
  it('«N pakker funnet, men ingen er bekreftet» teller bare pakker som faktisk er usikre — ikke pakker der data manglet', () => {
    const u = S.S4.modell.dekning.utfall; expect(u.PAKKE_USIKKER).toBeGreaterThan(0); expect(u.MANGLENDE_DATAGRUNNLAG).toBeGreaterThan(0); expect(S.S4.modell.pakker.filter(p => p.status.kode === 'USIKKER').length).toBeGreaterThan(u.PAKKE_USIKKER);
    expect(V.S4.tilstand.overskrift).toBe('Ingen er bekreftet gjennomførbar'); expect(V.S4.tilstand.tekst).toContain(`${u.PAKKE_USIKKER} mulige, men usikre`);   // runde 6: overskriften teller ikke en delmengde expect(V.S4.omfang.linjer.join(' ')).toMatch(new RegExp('For ' + u.MANGLENDE_DATAGRUNNLAG + ' kombinasjoner manglet vi data'));
  });
  it('alle årsakskoder i de innspilte søkene har en egen brukertekst (ingen faller tilbake til den generiske «Noe i denne pakken er ikke bekreftet»)', () => {
    for (const k of ['S1', 'S2', 'S3', 'S4', 'S5', 'S7', 'S9']) for (const p of V[k].pakker) for (const u of p.usikkert) expect(u.tekst, k).not.toBe('Noe i denne pakken er ikke bekreftet.');
    expect(tekst('S4')).toMatch(/Vi fant ingen lunsjsteder i nærheten\./);
  });
});

describe('ufullstendig beregnede pakker viser ikke tall som ser ferdige ut', () => {
  it('uten komplett kjede: ingen samlet tid (aldri «0 min»), og statusen er «Kunne ikke vurderes helt», ikke «Mulig»', () => {
    for (const k of ['S5', 'S6', 'S4', 'S10']) for (const p of V[k].pakker) { const m = S[k].modell.pakker.find(x => x.id === p.id); if (m.sammendrag.kompletteKjeden) continue; expect(p.nøkkeltall.join(' '), k).not.toMatch(/Samlet tid|\b0 min/); expect(p.nøkkeltall[0]).toMatch(/ikke ferdig planlagt/); if (p.status.nivå === 'usikker') expect(p.status.tekst).toBe('Kunne ikke vurderes helt'); }
    expect(V.S6.pakker.every(p => p.status.tekst === 'Kunne ikke vurderes helt')).toBe(true);
  });
  it('med komplett kjede vises samlet tid og hjemkomst som før', () => { const p = V.S1.pakker.find(x => x.status.nivå === 'bekreftet'); expect(p.nøkkeltall[0]).toMatch(/^Samlet tid ca\. \d+ min/); });
});

describe('gruppeFor: kjeden som ikke er ferdig regnes som «ikke vurdert ferdig», selv uten feil/tomt-årsak', () => {
  it('ukjent-årsak + ufullstendig kjede → ikkeVurdertFerdig; samme årsak med komplett kjede → usikre', () => {
    const lag = u => { const p = JSON.parse(JSON.stringify(S.S4.modell.pakker.find(x => x.status.kode === 'USIKKER' && !x.status.ufullstendig))); p.status.årsaker = [{ klasse: 'ukjent', kode: 'ÅPNINGSTID_UKJENT_MÅLTID', etappe: 'M', forklaring: 'x' }]; p.status.ufullstendig = u; return p; };
    expect(gruppeFor(lag(true))).toBe('ikkeVurdertFerdig'); expect(gruppeFor(lag(false))).toBe('usikre');
  });
});

describe('RUNDE 3: gruppeteksten tilskriver ikke alle pakkene samme årsak', () => {
  const ÅRSAKSPÅSTAND = /data manglet|manglet data|mangler data|datakilde feilet|kilde feilet|feilet en datakilde/i;
  const ufullstendigUtenFeil = () => { const p = JSON.parse(JSON.stringify(S.S4.modell.pakker.find(x => x.status.kode === 'USIKKER' && !x.status.ufullstendig))); p.status.årsaker = [{ klasse: 'ukjent', kode: 'KJEDE_UFULLSTENDIG', etappe: 'E2', forklaring: 'x' }]; p.status.ufullstendig = true; p.ikkeKontrollert = []; return p; };
  it('en pakke med ufullstendig kjede uten feil-/tomt-årsak er «ikke vurdert ferdig», og søkets gruppetekst påstår ingen årsak (hverken manglende data eller kildefeil)', () => {
    const m = JSON.parse(JSON.stringify(S.S4.modell)); const p = ufullstendigUtenFeil(); m.pakker = [p]; m.dekning.utfall = { ...m.dekning.utfall, GJENNOMFØRBAR: 0, PAKKE_USIKKER: 0, MANGLENDE_DATAGRUNNLAG: 1, API_FEIL: 0, IKKE_GJENNOMFØRBAR: 0 }; m.tilstand = 'KUN_USIKRE_PAKKER';
    expect(gruppeFor(p)).toBe('ikkeVurdertFerdig'); const v = visTilstand(m); expect(v.tekst).toMatch(/1 kunne ikke vurderes ferdig/); expect(v.tekst).toMatch(/De som ikke ble vurdert ferdig/); expect(v.tekst).not.toMatch(ÅRSAKSPÅSTAND); expect(v.tekst).toMatch(/Det betyr ikke at de ikke går/);
  });
  it('gruppeteksten er den samme uansett årsak, og peker til pakkene og oversikten for det konkrete', () => {
    for (const k of ['S1', 'S4']) { const t = visTilstand(S[k].modell).tekst; expect(t, k).not.toMatch(ÅRSAKSPÅSTAND); }
    expect(visTilstand(S.S4.modell).tekst).toMatch(/hva som mangler står under hvert forslag og i oversikten over søket/);
  });
  it('hver «ikke vurdert ferdig»-pakke har minst én konkret forklaring — også når verken årsak eller «Ikke beregnet» finnes (nøytral reservelinje)', () => {
    for (const k of Object.keys(S)) for (const p of V[k].pakker.filter(x => x.gruppe === 'ikkeVurdertFerdig')) expect(p.usikkert.length + (p.ikkeBeregnetTekst ? 1 : 0) + (p.ikkeVurdertForklaring ? 1 : 0), k + ' ' + p.id).toBeGreaterThan(0);
    const v = visPakke(ufullstendigUtenFeil()); expect(v.gruppe).toBe('ikkeVurdertFerdig'); expect(v.ikkeVurdertForklaring).toBe('Vi fikk ikke vurdert hele dagen.'); expect(v.usikkert).toEqual([]);   // en ufullstendig vurdering er ikke en usikkerhet
  });
  it('gruppeteksten avhenger ikke av hvilke utfall dekningen har (API-feil, manglende data eller ingen av dem gir samme setning)', () => {
    const tekst = u => { const m = JSON.parse(JSON.stringify(S.S4.modell)); m.dekning.utfall = { ...m.dekning.utfall, ...u }; return visTilstand(m).tekst; };
    const base = tekst({}); expect(tekst({ API_FEIL: 7, MANGLENDE_DATAGRUNNLAG: 0 })).toBe(base); expect(tekst({ API_FEIL: 0, MANGLENDE_DATAGRUNNLAG: 9 })).toBe(base); expect(tekst({ API_FEIL: 3, MANGLENDE_DATAGRUNNLAG: 3, KREVER_NY_KONTROLL: 2 })).toBe(base);
  });
  it('reservelinjen «Vi fikk ikke vurdert hele dagen» legges bare til når det ikke finnes noen annen forklaring (ikke ved siden av «Ikke beregnet»)', () => {
    const p = ufullstendigUtenFeil(); p.status.årsaker = []; const e = p.etapper.find(x => x.id === 'E3'); e.status = 'tom'; e.datagrunnlag = 'ukjent'; e.årsak = { kode: 'TOMT_RESULTAT_ENTUR' };
    const v = visPakke(p); expect(v.ikkeBeregnetTekst).toMatch(/hjemreisen/); expect(v.usikkert).toEqual([]); expect(v.ikkeVurdertForklaring).toBeNull(); expect(v.gruppe).toBe('ikkeVurdertFerdig');
  });
  it('«Vi fikk ikke vurdert hele dagen» er en forklaring, aldri en usikkerhet: ikke i `usikkert` i noe scenario, og feltet er null utenfor «ikke vurdert ferdig»', () => {
    for (const k of Object.keys(S)) for (const p of V[k].pakker) { expect(p.usikkert.map(u => u.tekst), k).not.toContain('Vi fikk ikke vurdert hele dagen.'); if (p.gruppe !== 'ikkeVurdertFerdig') expect(p.ikkeVurdertForklaring, k + ' ' + p.gruppe).toBeNull(); }
  });
  it('en ikke-vurdert pakke med en konkret usikkerhet får IKKE reservelinjen i tillegg', () => {
    const p = ufullstendigUtenFeil(); p.status.årsaker = [{ klasse: 'ukjent', kode: 'ÅPNINGSTID_UKJENT_MÅLTID', etappe: 'M', forklaring: 'x' }]; const v = visPakke(p);
    expect(v.gruppe).toBe('ikkeVurdertFerdig'); expect(v.usikkert).toHaveLength(1); expect(v.usikkert[0].tekst).toMatch(/åpningstid/i); expect(v.ikkeVurdertForklaring).toBeNull();
  });
  it('KONTRAKT: konkret usikkerhet og «Ikke beregnet» KAN forekomme samtidig (de beskriver ulike forhold); reservelinjen er den som utelukker begge — og ingen forklaring klassifiseres som en annen', () => {
    const begge = []; for (const k of Object.keys(S)) for (const p of V[k].pakker) if (p.usikkert.length && p.ikkeBeregnetTekst) begge.push(k + ' ' + p.id);
    expect(begge.some(x => x.startsWith('S9')), 'S9 har pakker med både usikkerhet og «Ikke beregnet»').toBe(true);
    for (const k of Object.keys(S)) for (const p of V[k].pakker) {
      if (p.usikkert.length && p.ikkeBeregnetTekst) { expect(p.ikkeVurdertForklaring, k + ' ' + p.id).toBeNull(); expect(new Set([...p.usikkert.map(u => u.tekst), p.ikkeBeregnetTekst]).size).toBe(p.usikkert.length + 1); }
      for (const u of p.usikkert) expect(u.tekst, k).not.toMatch(/^Ikke beregnet|Vi fikk ikke vurdert hele dagen/);   // usikkerhet er bare usikkerhet
      if (p.ikkeBeregnetTekst) expect(p.ikkeBeregnetTekst).toMatch(/^Ikke beregnet: /);
      if (p.ikkeVurdertForklaring) expect(p.ikkeVurdertForklaring).toBe('Vi fikk ikke vurdert hele dagen.');
    }
    const h = (() => { const q = JSON.parse(JSON.stringify(S.S4.modell.pakker.find(x => x.status.kode === 'USIKKER'))); q.status.årsaker = [{ klasse: 'ukjent', kode: 'ÅPNINGSTID_UKJENT_MÅLTID', etappe: 'M', forklaring: 'x' }]; q.status.ufullstendig = true; const e = q.etapper.find(x => x.id === 'E3'); if (e) { e.status = 'tom'; e.datagrunnlag = 'ukjent'; e.årsak = { kode: 'TOMT_RESULTAT_ENTUR' }; } else q.ikkeKontrollert = [{ id: 'E3', type: 'kollektiv', datagrunnlag: 'ikke_kontrollert', grunn: 'x' }]; return visPakke(q); })();
    expect(h.usikkert).toHaveLength(1); expect(h.ikkeBeregnetTekst).toMatch(/hjemreisen/); expect(h.ikkeVurdertForklaring).toBeNull();
  });
  it('ingen forklaring gjentas, og reservelinjen står bare når det ikke finnes noen annen forklaring (ikke usikkerhet, ikke «Ikke beregnet»)', () => {
    for (const k of Object.keys(S)) for (const p of V[k].pakker.filter(x => x.gruppe === 'ikkeVurdertFerdig')) {
      const tekster = [...p.usikkert.map(u => u.tekst), p.ikkeBeregnetTekst, p.ikkeVurdertForklaring].filter(Boolean); expect(new Set(tekster).size, k + ' ' + p.id).toBe(tekster.length);
      if (p.ikkeVurdertForklaring) { expect(p.usikkert, k).toEqual([]); expect(p.ikkeBeregnetTekst, k).toBeNull(); }
    }
  });
  it('påstander om manglende data eller kildefeil står bare i omfangsteksten og bare når dekningen har slike utfall', () => {
    for (const [k, x] of Object.entries(S)) { const u = x.modell.dekning.utfall, l = V[k].omfang.linjer.join(' '); expect(/manglet vi data/.test(l), k).toBe(u.MANGLENDE_DATAGRUNNLAG + (u.KREVER_NY_KONTROLL || 0) > 0); expect(/feilet en datakilde/.test(l), k).toBe(u.API_FEIL > 0); }
  });
});

describe('robusthet mot nye årsakskoder og gjentakelser (håndlagde pakker)', () => {
  const pakke = () => { const p = JSON.parse(JSON.stringify(S.S4.modell.pakker.find(p => p.status.kode === 'USIKKER'))); p.ikkeKontrollert = []; return p; };
  it('en ukjent, fremtidig årsakskode gir en generisk tekst og lekker ALDRI modellens forklaringstekst', () => {
    const p = pakke(); p.status.årsaker = [{ klasse: 'ukjent', kode: 'NY_FREMTIDIG_KODE', etappe: 'M', forklaring: 'intern ingeniørtekst 0 kandidat(er)' }]; const v = visPakke(p);
    expect(v.usikkert).toEqual([{ tekst: 'Noe i denne pakken er ikke bekreftet.', konsekvens: 'Vurder dette før du velger.' }]); expect(JSON.stringify(v)).not.toMatch(/ingeniørtekst|kandidat|NY_FREMTIDIG/);
  });
  it('gjentatte årsaker med samme tekst vises én gang', () => {
    const p = pakke(), a = { klasse: 'ukjent', kode: 'ÅPNINGSTID_UKJENT_MÅLTID', etappe: 'M', forklaring: 'x' }; p.status.årsaker = [a, { ...a }, { ...a }]; expect(visPakke(p).usikkert).toHaveLength(1);
  });
  it('en pakke uten måltid og med etapper som ikke er beregnet gir tekster, ikke «null»', () => { const p = pakke(); p.måltid = null; for (const e of p.etapper) if (e.type === 'måltid') { e.status = 'tom'; e.start = null; e.slutt = null; e.varighetMin = null; e.årsak = { kode: 'TOMT_INGEN_LUNSJSTEDER' }; } const strenger = []; JSON.stringify(visPakke(p), (k, v) => { if (typeof v === 'string') strenger.push(v); return v; }); expect(strenger.join(' ¦ ')).not.toMatch(/null|undefined|NaN/); });
});

describe('scenario for scenario: det brukeren faktisk får se', () => {
  it('S1/S2/S3 (gjennomførbare funnet): antall, «så langt» eksisterer ikke når søket er ferdig, og dette er forslag fra det som ble undersøkt', () => {
    for (const k of ['S1', 'S2', 'S3']) { const n = S[k].modell.dekning.utfall.GJENNOMFØRBAR; expect(V[k].tilstand.overskrift).toBe(`${n} ${n === 1 ? 'gjennomførbar pakke' : 'gjennomførbare pakker'} funnet`); expect(V[k].tilstand.tekst).toMatch(/ikke alle mulige/); }
    expect(V.S3.førsteGjennomførbar.sekunder).toBeGreaterThan(80); expect(V.S2.førsteGjennomførbar.sekunder).toBeLessThan(25);
  });
  it('S1: en gjennomførbar pakke viser innhold, tidslinje med klokkeslett, nøkkeltall, hjemkomst og «bekreftet»; ingen usikre punkter', () => {
    const p = V.S1.pakker.find(x => x.status.nivå === 'bekreftet'); expect(p).toBeTruthy(); expect(p.status.tekst).toBe('Bekreftet gjennomførbar'); expect(p.innhold.length).toBe(3); expect(p.innhold[0]).toMatch(/^Først: /); expect(p.innhold[2]).toMatch(/^Lunsj: /);
    expect(p.tidslinje.length).toBeGreaterThanOrEqual(11); for (const r of p.tidslinje) { expect(r.klokke).toMatch(/^\d{2}:\d{2}$/); expect(r.tekst.length).toBeGreaterThan(5); }
    expect(p.tidslinje.some(r => /^Reis: /.test(r.tekst) && /ankomst \d{2}:\d{2}/.test(r.tekst))).toBe(true); expect(p.tidslinje.some(r => /^Hjemreise: /.test(r.tekst))).toBe(true); expect(p.nøkkeltall.join(' ')).toMatch(/hjemme \d{2}:\d{2}/); expect(p.bekreftet.length).toBeGreaterThan(0);
  });
  it('S4 (bare usikre): overskriften sier «ingen er bekreftet», og hver usikker pakke sier HVA som er usikkert og hva brukeren bør gjøre', () => {
    expect(V.S4.tilstand.overskrift).toBe('Ingen er bekreftet gjennomførbar');   // ferdig søk: ingen «ennå»
     const u = V.S4.pakker.filter(p => p.status.nivå === 'usikker'); expect(u.length).toBeGreaterThan(0); for (const p of u) for (const x of p.usikkert) { expect(x.tekst.length).toBeGreaterThan(10); expect(x.konsekvens).toMatch(/Sjekk|ikke fullstendig|Vurder|ikke bekreftet|ordne lunsj|velge en annen/); }
    expect(tekst('S4')).not.toMatch(/umulig/i);
  });
  it('S5 (manglende datagrunnlag) og S6 (API-feil) har hver sin overskrift og omfangslinje', () => {
    expect(V.S5.tilstand.overskrift).toBe('Vi mangler data for å vurdere pakkene'); expect(V.S6.tilstand.overskrift).toBe('Noe gikk galt med en datakilde'); expect(V.S6.tilstand.tekst).toMatch(/Prøv igjen/); expect(V.S6.omfang.linjer.join(' ')).toMatch(/feilet en datakilde/); expect(V.S5.omfang.linjer.join(' ')).toMatch(/manglet vi data/);
  });
  it('S7 (stoppet av tidsgrensen): stoppårsaken står i klartekst, «ingen gjennomførbare» er scopet, og det står at vi ikke har undersøkt alt', () => {
    expect(S.S7.modell.pakker.some(p => p.status.kode === 'GJENNOMFØRBAR')).toBe(false); expect(V.S7.omfang.stoppårsak).toBe('Søket ble stoppet av tidsgrensen.'); expect(V.S7.omfang.årsaker.map(a => a.tekst)).toContain('Søket ble stoppet av tidsgrensen.');
    expect(V.S7.tilstand.overskrift).toMatch(/KUN_USIKRE|usikre|ingen er bekreftet/i); expect(V.S7.omfang.setning).toMatch(/Flere kombinasjoner gjenstår/);
  });
  it('S8 (ressursbrudd): bruddet meldes som en merknad med tall, og søket er fortsatt ærlig ufullstendig', () => {
    expect(V.S8.omfang.merknader.join(' ')).toMatch(/Søket brukte \d+ oppslag mer enn grensen/); expect(V.S8.omfang.stoppårsak).toMatch(/oppslag/);
  });
  it('S9 (helligdagsregel): lunsjens usikkerhet forklares som en helligdagsregel, med råd om å sjekke', () => {
    const p = V.S9.pakker.find(x => x.usikkert.some(u => /helligdag/.test(u.tekst))); expect(p, 'pakke med helligdagsregel').toBeTruthy(); const u = p.usikkert.find(x => /helligdag/.test(x.tekst)); expect(u.tekst).toMatch(/regel vi ikke kan tolke/); expect(u.konsekvens).toMatch(/helligdag/);
  });
  it('S10 (uttømt, konstruert): bare her sies «alle kombinasjonene i søket er undersøkt» sammen med «ingen gjennomførbare»', () => {
    expect(V.S10.tilstand).toEqual({ status: 'Søket er ferdig', overskrift: 'Vi fant ingen gjennomførbare pakker', tekst: expect.stringMatching(/alle kombinasjonene i søket/) }); expect(V.S10.omfang.uttømt).toBe(true); expect(V.S10.pakker.every(p => p.status.nivå === 'avvist' && p.hvorfor.length > 0)).toBe(true);
  });
  it('avviste pakker sier hvorfor (grensene og tallene), ikke bare «går ikke»', () => {
    const p = V.S10.pakker[0]; expect(p.hvorfor.join(' ')).toMatch(/Utreisen tar for lang tid \(\d+ min, grensen er 90 min\)/);
  });
});

describe('progressiv visning (konstruert strøm): ærlig underveis', () => {
  it('etter retningssøket: «Søker …» og ingen «ingen funnet»; så fortløpende pakker med «så langt»; til slutt ferdig uten «pågår»', async () => {
    const seq = await progressivSekvens(), v = seq.map(x => visSøk(x.modell));
    expect(v[0].tilstand.overskrift).toBe('Søker …'); expect(v[0].omfang.merknader.join(' ')).toMatch(/Søket pågår/); expect(alleTekster(v[0]).join(' ')).not.toMatch(/ingen gjennomførbare/i);
    const midt = v.filter((x, i) => seq[i].type === 'pakke' && x.pågår); expect(midt.length).toBeGreaterThan(1); for (const x of midt) { expect(x.pågår).toBe(true); expect(x.omfang.setning).not.toMatch(/Alle kombinasjonene i søket er undersøkt/); expect(alleTekster(x).join(' ')).not.toMatch(/%|alle (mulige )?muligheter|ingen muligheter|uttømt/i); }
    expect(midt.some(x => /så langt/.test(x.tilstand.overskrift))).toBe(true); const sist = v.at(-1); expect(sist.pågår).toBe(false); expect(sist.tilstand.overskrift).not.toMatch(/så langt/);
    for (let i = 1; i < v.length; i++) expect(v[i].pakker.length).toBeGreaterThanOrEqual(v[i - 1].pakker.length);
  });
  it('antall undersøkte kombinasjoner i teksten vokser fortløpende og stemmer med modellen', async () => {
    const seq = await progressivSekvens(); let forrige = -1; for (const x of seq) { const v = visOmfang(x.modell); expect(v.rader.undersøkt).toBe(x.modell.dekning.par.undersøkt); expect(v.rader.undersøkt).toBeGreaterThanOrEqual(forrige); forrige = v.rader.undersøkt; }
  });
});

describe('KORRIGERING 2: bekreftelser er pr. reiseetappe — ikke en global påstand', () => {
  it('ingen global «Avganger og ankomst er hentet fra rutedata»; i stedet én linje pr. beregnet reiseetappe med rolle og steder', () => {
    for (const k of Object.keys(S)) for (const p of V[k].pakker) expect(p.bekreftet.join(' '), k).not.toMatch(/Avganger og ankomst er hentet/);
    const p = V.S1.pakker.find(x => x.status.nivå === 'bekreftet'); const reiser = p.bekreftet.filter(x => /beregnet med rutedata/.test(x)); expect(reiser).toHaveLength(3);
    expect(reiser[0]).toMatch(/^Utreisen fra .+ til .+ er beregnet med rutedata\.$/); expect(reiser[1]).toMatch(/^Reisen videre fra .+ til .+ er beregnet med rutedata\.$/); expect(reiser[2]).toMatch(/^Hjemreisen fra .+ til .+ er beregnet med rutedata\.$/);
    expect(p.ikkeBeregnet).toEqual([]);
  });
  it('delvis beregnede pakker bekrefter BARE det som er beregnet og lister resten som «Ikke beregnet»: S4 (bare utreisen), S6 (ingenting), S10 (utreisen avvist)', () => {
    for (const k of ['S4', 'S5', 'S6', 'S10', 'S11']) for (const p of V[k].pakker) {
      const m = S[k].modell.pakker.find(x => x.id === p.id), ok = m.etapper.filter(e => e.type === 'kollektiv' && e.status === 'ok').length;
      expect(p.bekreftet.filter(x => /beregnet med rutedata/.test(x)).length, k + ' ' + p.id).toBe(ok);
      if (!m.sammendrag.kompletteKjeden) { expect(p.ikkeBeregnet.length, k + ' ' + p.id).toBeGreaterThan(0); expect(p.ikkeBeregnetTekst).toMatch(/^Ikke beregnet: /); }
    }
    const s4 = V.S4.pakker.find(p => p.gruppe === 'ikkeVurdertFerdig' && p.ikkeBeregnet.includes('lunsjen')); expect(s4, 'S4 har pakker uten lunsj').toBeTruthy(); expect(s4.ikkeBeregnetTekst).toMatch(/lunsjen/);
  });
  it('en pakke der hjemreisen ikke er beregnet sier «hjemreisen» i «Ikke beregnet», og påstår ikke at hjemreisen er bekreftet', () => {
    const p = JSON.parse(JSON.stringify(S.S1.modell.pakker.find(x => x.status.kode === 'GJENNOMFØRBAR'))); const e3 = p.etapper.find(e => e.id === 'E3'); e3.status = 'tom'; e3.datagrunnlag = 'ukjent'; e3.årsak = { kode: 'TOMT_RESULTAT_ENTUR' }; p.status.kode = 'USIKKER'; p.status.årsaker = [{ klasse: 'tomt', kode: 'TOMT_RESULTAT_ENTUR', etappe: 'E3', forklaring: 'x' }]; p.sammendrag.kompletteKjeden = false;
    const v = visPakke(p); expect(v.ikkeBeregnetTekst).toMatch(/hjemreisen/); expect(v.bekreftet.join(' ')).not.toMatch(/Hjemreisen fra/); expect(v.bekreftet.join(' ')).toMatch(/Utreisen fra/);
  });
});

describe('KORRIGERING 3: pakkene grupperes riktig, og tallene i overskriften er tallene som vises', () => {
  const tall = k => { const u = S[k].modell.dekning.utfall; return { bekreftet: u.GJENNOMFØRBAR, usikre: u.PAKKE_USIKKER, ikkeVurdertFerdig: u.MANGLENDE_DATAGRUNNLAG + u.API_FEIL + (u.KREVER_NY_KONTROLL || 0), avviste: u.IKKE_GJENNOMFØRBAR }; };
  it('gruppestørrelsene er lik dekningens utfall i alle elleve scenarier, og summen er antall pakker', () => {
    for (const k of Object.keys(S)) { const g = V[k].grupper; expect({ bekreftet: g.bekreftet.length, usikre: g.usikre.length, ikkeVurdertFerdig: g.ikkeVurdertFerdig.length, avviste: g.avviste.length }, k).toEqual(tall(k)); expect(V[k].pakker.length).toBe(S[k].modell.pakker.length); }
  });
  it('hver pakke har nøyaktig én gruppe, og «ikke vurdert ferdig» kalles aldri «Mulig, men noe er usikkert»', () => {
    for (const k of Object.keys(S)) for (const p of V[k].pakker) { expect(['bekreftet', 'usikre', 'ikkeVurdertFerdig', 'avviste'], k).toContain(p.gruppe); if (p.gruppe === 'ikkeVurdertFerdig') expect(p.status.tekst).toBe('Kunne ikke vurderes helt'); if (p.gruppe === 'usikre') expect(p.status.tekst).toBe('Mulig, men noe er usikkert'); }
  });
  it('S4: overskriften teller bare de ekte usikre pakkene, og de som ikke kunne vurderes står i en egen setning med eget tall — ikke blandet inn', () => {
    const g = V.S4.grupper, u = S.S4.modell.dekning.utfall; expect(g.usikre.length).toBe(u.PAKKE_USIKKER); expect(g.ikkeVurdertFerdig.length).toBe(u.MANGLENDE_DATAGRUNNLAG); expect(V.S4.tilstand.overskrift).toBe('Ingen er bekreftet gjennomførbar'); expect(V.S4.tilstand.tekst).toContain(`${g.usikre.length} mulige, men usikre`); expect(V.S4.tilstand.tekst).toContain(`${g.ikkeVurdertFerdig.length} kunne ikke vurderes ferdig`);
    expect(V.S4.tilstand.tekst).toMatch(/Det betyr ikke at de ikke går/);
  });
  it('gjennomførbare-overskriften teller bare bekreftede, og nevner de øvrige gruppene separat når de finnes', () => {
    for (const k of ['S1', 'S2', 'S3', 'S8', 'S9']) { const n = V[k].grupper.bekreftet.length; expect(V[k].tilstand.overskrift).toMatch(new RegExp('^' + n + ' ')); }
    expect(V.S1.tilstand.tekst).toMatch(/kunne ikke vurderes ferdig|usikre/);
  });
  it('avviste pakker sier at ÉN avgjørende begrensning er nok, og at resten av dagen da ikke er beregnet (når den ikke er det)', () => {
    for (const k of ['S10', 'S11']) for (const p of V[k].pakker.filter(x => x.gruppe === 'avviste')) { const m = S[k].modell.pakker.find(x => x.id === p.id); if (!m.sammendrag.kompletteKjeden) expect(p.avvistNotat, k).toBe('Pakken går ikke på grunn av dette. Resten av dagen er derfor ikke beregnet.'); else expect(p.avvistNotat ?? null).toBeNull(); }
    expect(V.S10.pakker.some(p => p.avvistNotat)).toBe(true);
  });
});

describe('hjelpefunksjoner', () => {
  it('rund(): «over» bare når tallet faktisk er større; eksakte grensepunkt skrives eksakt (100, 250, 1 000, 28 000)', () => {
    expect(rund(7)).toBe('7'); expect(rund(99)).toBe('99'); expect(rund(100)).toBe('100'); expect(rund(101)).toBe('over 100'); expect(rund(250)).toBe('250'); expect(rund(251)).toBe('over 250'); expect(rund(999)).toBe('over 990');
    expect(rund(1000)).toBe('1 000'); expect(rund(1001)).toBe('over 1 000'); expect(rund(28000)).toBe('28 000'); expect(rund(28530)).toBe('over 28 000'); expect(rund(196438)).toBe('over 190 000'); expect(rund(190000)).toBe('190 000');
  });
  it('rund(): egenskap for mange n — tallet i teksten er aldri større enn n, «over» betyr strengt mindre, og uten «over» er tallet nøyaktig n', () => {
    for (const n of [...Array.from({ length: 400 }, (_, i) => i + 1), 1000, 1001, 1234, 9999, 10000, 10001, 99999, 100000, 123456, 987654]) {
      const t = rund(n), tall = Number(t.replace(/[^\d]/g, '')), over = /^over /.test(t); expect(tall, String(n)).toBeLessThanOrEqual(n); if (over) expect(tall, String(n)).toBeLessThan(n); else expect(tall, String(n)).toBe(n);
    }
  });
  it('klokkeslett vises i norsk tid (Europe/Oslo), 24 timer', () => { expect(klokke('2026-12-05T09:05:00.000Z')).toBe('10:05'); expect(klokke('2026-06-05T09:05:00.000Z')).toBe('11:05'); });
  it('visPakke og visSøk er rene: samme søkemodell gir samme tekster (og modellen endres ikke)', () => { const m = S.S1.modell, før = JSON.stringify(m); expect(JSON.stringify(visSøk(m))).toBe(JSON.stringify(visSøk(m))); expect(JSON.stringify(m)).toBe(før); expect(visPakke(m.pakker[0]).overskrift.length).toBeGreaterThan(3); });
  it('visTilstand håndterer alle seks tilstandene uten å kaste', () => { const m = JSON.parse(JSON.stringify(S.S1.modell)); for (const t of ['GJENNOMFØRBARE_FUNNET', 'KUN_USIKRE_PAKKER', 'API_FEIL', 'MANGLENDE_DATAGRUNNLAG', 'INGEN_GJENNOMFØRBAR_PAKKE', 'SØK_UFULLSTENDIG']) { m.tilstand = t; const v = visTilstand(m); expect(v.overskrift.length).toBeGreaterThan(5); expect(v.tekst.length).toBeGreaterThan(5); } });
});

/* ── RUNDE 6 (funn fra stoppunkt 2): kategorier, tall og søkestatus ───────────────────────────────────────────────
 * Skrevet FØR rettelsen og feilet mot den (se docs/c1-stoppunkt1.md, «Runde 6»). Årsaksklassen i modellen avgjør kategorien:
 *   feil → kildefeil · tomt → mangler · ukjent → usikkert · brudd → hvorfor · kjeden ikke ferdig → ikkeBeregnet. */
describe('RUNDE 6 A1: årsaksklassen avgjør kategorien (ikke tekstmønsteret)', () => {
  const årsakerAv = m => m.pakker.flatMap(p => p.status.årsaker.filter(a => a.kode !== 'KJEDE_UFULLSTENDIG').map(a => ({ p, ...a })));
  it('funnene finnes i scenariene (ellers beviser testen ingenting): både tomt og ukjent forekommer', () => {
    const k = new Set(Object.values(S).flatMap(x => årsakerAv(x.modell).map(a => a.klasse)));
    expect(k.has('tomt')).toBe(true); expect(k.has('ukjent')).toBe(true);
  });
  it('hver pakke: antall tomt-forklaringer havner i «mangler», feil i «kildefeil», ukjent i «usikkert» — og ingen krysser', () => {
    for (const [navn, x] of Object.entries(S)) for (const p of x.modell.pakker) {
      const v = visPakke(p), ut = ['feil', 'tomt', 'ukjent'].map(kl => new Set(p.status.årsaker.filter(a => a.klasse === kl && a.kode !== 'KJEDE_UFULLSTENDIG').map(a => a.kode)));
      expect(v.kildefeil.length > 0, navn + ' kildefeil').toBe(ut[0].size > 0); expect(v.mangler.length > 0, navn + ' mangler').toBe(ut[1].size > 0); expect(v.usikkert.length > 0, navn + ' usikkert').toBe(ut[2].size > 0);
      expect(v.usikkert.map(u => u.tekst).join(' '), navn).not.toMatch(/Vi fant ingen|ikke et lunsjsted|Vi fikk ikke avgangsdata/);
    }
  });
  it('S4: «Vi fant ingen lunsjsteder…» står under «Mangler», ikke under «Usikkert»', () => {
    const tomt = V.S4.pakker.filter(p => p.mangler.some(m => /ingen lunsjsteder|lunsjsted som passer/.test(m.tekst)));
    expect(tomt.length).toBeGreaterThan(0); for (const p of tomt) expect(p.usikkert.some(u => /lunsjsted/.test(u.tekst) && /Vi fant/.test(u.tekst))).toBe(false);
  });
  it('reserveforklaringen («Vi fikk ikke vurdert hele dagen») står bare når ingen av de fire forklaringsformene finnes', () => {
    for (const k of Object.keys(S)) for (const p of V[k].pakker) if (p.ikkeVurdertForklaring) { expect(p.usikkert.length + p.mangler.length + p.kildefeil.length, k).toBe(0); expect(p.ikkeBeregnetTekst, k).toBeNull(); }
  });
});

describe('RUNDE 6 A2: oversikten og tallene er de samme overalt', () => {
  const tall = s => (s.match(/\d+/g) || []).map(Number);
  it('oversikt = gruppetallene, og totalt = alle pakkene', () => {
    for (const k of Object.keys(S)) { const o = V[k].oversikt, g = V[k].grupper; expect(o, k).toEqual({ totalt: V[k].pakker.length, bekreftet: g.bekreftet.length, usikre: g.usikre.length, ikkeVurdertFerdig: g.ikkeVurdertFerdig.length, avviste: g.avviste.length }); }
  });
  it('hvert tall i overskrift og brødtekst er et gruppetall eller totalt — og overskriften teller aldri en delmengde uten benevnelse', () => {
    for (const k of Object.keys(S)) { const o = V[k].oversikt, lov = new Set(Object.values(o)); for (const n of tall(V[k].tilstand.overskrift + ' ' + V[k].tilstand.tekst)) expect(lov.has(n), `${k}: ${n}`).toBe(true); }
    for (const k of ['S4', 'S7']) expect(V[k].tilstand.overskrift, k).not.toMatch(/^\d+ pakke/);
  });
  it('S7 (stoppet): overskriften teller ikke «3», brødteksten har alle gruppene med samme tall som gruppeoverskriftene', () => {
    const v = V.S7, o = v.oversikt; expect(v.tilstand.overskrift).toBe('Ingen er bekreftet gjennomførbar');
    for (const [g, n] of [['bekreftet', o.bekreftet], ['usikre', o.usikre], ['ikkeVurdertFerdig', o.ikkeVurdertFerdig], ['avviste', o.avviste]]) { expect(v.gruppeOverskrifter[g]).toMatch(new RegExp(`\\(${n}\\)$`)); expect(v.tilstand.tekst).toContain(String(n)); }
    expect(v.tilstand.tekst).toContain(`${o.totalt} pakker vurdert`);
  });
  it('S4 (ferdig, bare usikre) og GJENNOMFØRBARE_FUNNET: de benevnte delmengdene er riktige', () => {
    expect(V.S1.tilstand.overskrift).toBe(`${V.S1.oversikt.bekreftet} gjennomførbare pakker funnet`);
    expect(V.S4.tilstand.overskrift).toBe('Ingen er bekreftet gjennomførbar');
  });
});

describe('RUNDE 6 A3: «ennå» bare mens søket pågår, og søkestatus står i overskriftsområdet', () => {
  it('ingen «ennå» i noen ferdig eller stoppet tilstand', () => { for (const k of Object.keys(S)) expect(V[k].tilstand.overskrift + ' ' + V[k].tilstand.tekst, k).not.toMatch(/ennå/i); });
  it('tilstand.status: stoppet → «Søket stoppet …» med årsaken; ferdig → «Søket er ferdig»; pågår → «Søket pågår»', () => {
    expect(V.S7.tilstand.status).toBe('Søket stoppet av tidsgrensen'); expect(V.S1.tilstand.status).toMatch(/^Søket (er ferdig|stoppet)/);
    for (const k of Object.keys(S)) expect(V[k].tilstand.status, k).toMatch(V[k].omfang.stoppårsak ? /^Søket stoppet av /: /^Søket er ferdig$/);
    expect(visSøk({ ...S.S1.modell, pågår: true }).tilstand.status).toBe('Søket pågår');
  });
  it('«ennå» tilbake i KUN_USIKRE mens søket pågår', () => { expect(visSøk({ ...S.S4.modell, pågår: true }).tilstand.overskrift).toBe('Ingen er bekreftet gjennomførbar ennå'); });
});

describe('UI-integrasjon: brukeren avbryter søket (inndata til visningslaget; søkemodellen er uendret)', () => {
  const avbrutt = m => ({ ...m, pågår: false, avbruttAvBruker: true });
  it('status «Søket stoppet av deg», aldri «ennå» og aldri «Søket pågår»; omfanget sier at ikke alt er undersøkt', () => {
    for (const k of ['S1', 'S4', 'S7']) { const v = visSøk(avbrutt({ ...S[k].modell, pågår: true })); expect(v.tilstand.status, k).toBe('Søket stoppet av deg'); expect(v.tilstand.overskrift + ' ' + v.tilstand.tekst, k).not.toMatch(/ennå|Søket pågår/i); expect(v.omfang.merknader.join(' '), k).not.toMatch(/Søket pågår/); expect(alleTekster(v).join(' '), k).not.toMatch(/Søket pågår|pågår fortsatt/); }
  });
  it('mid i søket: det som ikke er undersøkt heter «Du stoppet søket …», ikke «Søket pågår fortsatt»', async () => {
    const sek = await progressivSekvens(), mid = sek.find(x => x.type === 'pakke' && x.modell.pågår).modell; expect(mid.dekning.ikkeUndersøkt.SØK_PÅGÅR).toBeGreaterThan(0);
    const v = visSøk(avbrutt(mid)); expect(v.omfang.årsaker.map(a => a.tekst)).toContain('Du stoppet søket før alt var undersøkt.'); expect(alleTekster(v).join(' ')).not.toMatch(/Søket pågår|pågår fortsatt|ennå/i);
  });
  it('uten avbrudd er statusen som før (pågår / ferdig / stoppet av grense)', () => { expect(visSøk({ ...S.S1.modell, pågår: true }).tilstand.status).toBe('Søket pågår'); expect(V.S7.tilstand.status).toBe('Søket stoppet av tidsgrensen'); expect(V.S1.tilstand.status).toBe('Søket er ferdig'); });
  it('et avbrutt søk uten pakker sier ikke «ingen muligheter», og nevner at ikke alt er undersøkt', () => { const v = visSøk(avbrutt({ ...S.S11.modell, pakker: [], pågår: true })); expect(alleTekster(v).join(' ')).not.toMatch(/ingen muligheter|alle muligheter/i); expect(v.tilstand.tekst).toMatch(/ikke undersøkt alt/); });
});

describe('Pen Utflukt: dagsforløp (strukturerte nøkler, ingen ny ordlyd) er bundet til tidslinja', () => {
  const alle = () => Object.keys(S).flatMap(k => V[k].pakker.map(p => ({ k, p })));
  const klokkeRad = (p, start) => p.tidslinje.find(t => t.tekst.startsWith(start));
  it('hver pakke har dagsforløp i rekkefølgen avreise → opplevelse → (lunsj) → opplevelse → hjemme, med nøkkel, klokke|null og bekreftet', () => {
    for (const { k, p } of alle()) { const d = p.dagsforløp; expect(Array.isArray(d), k).toBe(true); const n = d.map(x => x.nøkkel); expect(n[0], k).toBe('avreise'); expect(n.at(-1), k).toBe('hjemme'); expect(n.filter(x => x === 'opplevelse'), k).toHaveLength(2); expect(n.filter(x => x === 'lunsj').length, k).toBeLessThanOrEqual(1);
      const iO = n.indexOf('opplevelse'), iO2 = n.lastIndexOf('opplevelse'); expect(iO < iO2, k).toBe(true); if (n.includes('lunsj')) expect(iO < n.indexOf('lunsj') && n.indexOf('lunsj') < iO2, k).toBe(true);
      for (const x of d) { expect(typeof x.bekreftet, k).toBe('boolean'); expect(x.klokke === null || /^\d\d:\d\d$/.test(x.klokke), k).toBe(true); if (!x.bekreftet) expect(x.klokke, k + ' ikke bekreftet ⇒ ingen klokke (aldri gjettet)').toBeNull(); } }
  });
  it('klokkeslettene er de samme som i tidslinja og nøkkeltallene (én definisjon, ikke to)', () => {
    for (const { k, p } of alle()) { const d = p.dagsforløp, av = d[0], ops = d.filter(x => x.nøkkel === 'opplevelse'), lu = d.find(x => x.nøkkel === 'lunsj'), hj = d.at(-1);
      if (av.klokke) expect(p.tidslinje[0].klokke, k).toBe(av.klokke);
      ops.forEach((o, i) => { if (o.klokke) { const r = p.tidslinje.filter(t => t.tekst.startsWith('Opplevelse: '))[i]; expect(r && r.klokke, k).toBe(o.klokke); } });
      if (lu && lu.klokke) expect(klokkeRad(p, 'Lunsj på').klokke, k).toBe(lu.klokke);
      if (hj.klokke) expect(p.nøkkeltall.join(' '), k).toContain('hjemme ' + hj.klokke); }
  });
  it('opplevelsene bærer sin type (det eksisterende ordet, f.eks. «regional turrute»); ikke beregnet ledd har klokke null og bekreftet false', () => {
    const typer = new Set(alle().flatMap(({ p }) => p.dagsforløp.filter(x => x.nøkkel === 'opplevelse').map(x => x.type))); expect(typer.size).toBeGreaterThan(0); for (const t of typer) expect(t, 'type').toMatch(/turrute|utfartsområde|museum|[a-zæøå ]{3,}/);
    const ikke = alle().filter(({ p }) => p.ikkeBeregnet.length); expect(ikke.length).toBeGreaterThan(0); for (const { p } of ikke) expect(p.dagsforløp.some(x => !x.bekreftet && x.klokke === null)).toBe(true);
  });
  it('dagsforløpet legger ikke til ny ordlyd: alle strengene i feltet er nøkler, klokkeslett eller opplevelsestyper som allerede står i pakken', () => {
    for (const { k, p } of alle()) { const kjent = new Set(['avreise', 'opplevelse', 'lunsj', 'hjemme', ...p.dagsforløp.map(x => x.klokke).filter(Boolean)]); for (const x of p.dagsforløp) { expect(kjent.has(x.nøkkel), k).toBe(true); if (x.type) expect(p.innhold.join(' '), k).toContain(x.type); } }
  });
});
