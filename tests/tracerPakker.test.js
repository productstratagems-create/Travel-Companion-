/**
 * Tracer (scratchpad/tracerPakker.mjs) og innspilte LIVE-resultater. Rapportert separat fra mock-testene (tests/pakker/*).
 * B0-opptaket (CI-run 46528272126) valideres på nytt med B0-vilkår (ingen realismegrenser); B1-opptaket legges til etter live-kjøringen.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { valider } from '../src/pakker/valider.js';
import { vurderGrenser } from '../src/pakker/grenser.js';
import { STANDARD_GRENSER, KJEDE } from '../src/pakker/konstanter.js';
import { sammendragMd } from '../scratchpad/tracerPakker.mjs';

const b1 = JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/live-b1-2026-11-30.json.gz')));
const b0 = JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/live-2026-11-30.json.gz')));

describe('B0-opptaket (ekte CI-kjøring 30.11.) valideres på nytt av B1-valideringen', () => {
  it('uten realismegrenser (B0-vilkår) gir de ekte etappene samme status og årsakskoder som B0 — B1 endrer ikke grunnreglene', () => {
    const t = Date.parse(b0.kjørt);
    for (const s of b0.startpunkter) for (const p of s.pakker) {
      const k = valider(p.etapper, { nå: t, søkt: t, senest: s.ramme.senest, maksGangMin: s.ramme.maksGangMin });
      expect(k.ord, s.navn + ' ' + p.id).toBe(p.kontroll.ord);
      for (const kl of ['brudd', 'feil', 'tomt', 'ukjent']) expect(k[kl].map(x => x.kode).sort(), s.navn + ' ' + kl).toEqual(p.kontroll[kl].map(x => x.kode).sort());
    }
  });
  it('B1-realismegrensene ville ha flagget de urealistiske B0-pakkene: utreise 116 og 500 min, ventetid 77 og 119 min, total 501 og 1068 min — og ingen av de brukbare', () => {
    const treff = { utreise: [], vent: [], total: [] }, brukbareFlagget = [];
    for (const s of b0.startpunkter) for (const p of s.pakker) {
      const g = vurderGrenser(p.etapper, STANDARD_GRENSER);
      for (const b of g.brudd) treff[b.grense.navn].push(Math.round(b.grense.verdiMin));
      const brukbar = p.etapper.length === 11 && p.etapper[10].status === 'ok' && Math.round((p.etapper[10].slutt - p.etapper[0].start) / 60000) < 410 && p.kontroll.ord !== 'IKKE GJENNOMFØRBAR';
      if (brukbar && g.brudd.length) brukbareFlagget.push(s.navn);
    }
    expect(treff.utreise.sort((a, b) => a - b)).toEqual([116, 500]); expect(treff.vent.sort((a, b) => a - b)).toEqual([77, 119]); expect(treff.total.sort((a, b) => a - b)).toEqual([501, 1068]);
    expect(brukbareFlagget).toEqual([]);
  });
  it('tallene dokumentasjonen oppgir for B0 stemmer med opptaket (12 pakker: 0/10/2, 87 etapper: 79 ok, 8 tom, 0 feil)', () => {
    const pakker = b0.startpunkter.flatMap(s => s.pakker), etapper = pakker.flatMap(p => p.etapper), ord = o => pakker.filter(p => p.kontroll.ord === o).length;
    expect([ord('GJENNOMFØRBAR'), ord('USIKKER'), ord('IKKE GJENNOMFØRBAR'), ord('KREVER NY KONTROLL')]).toEqual([0, 10, 2, 0]);
    expect(['ok', 'tom', 'feil', 'ukjent'].map(x => etapper.filter(e => e.status === x).length)).toEqual([79, 8, 0, 0]);
    expect(fs.readFileSync('docs/pakker.md', 'utf8')).toMatch(/79 ok, 8 tom, 0 feil, 0 ukjent/);
  });
});

describe('B0-sammendraget kan fortsatt skrives av den nye traceren (uten nett)', () => {
  it('sammendragMd leser et B0-resultat uten å krasje og nevner begrensningene', () => {
    const md = sammendragMd(b0);
    expect(md).toMatch(/arriveBy/); expect(md).toMatch(/scenarioantakelser — ikke målt eller bekreftet/);
  });
});

describe('B0 er isolert fortsatt: workflowen leser bare repoet og committer ingenting', () => {
  it('workflow_dispatch, contents: read, ingen skriving', () => {
    const y = fs.readFileSync('.github/workflows/pakker-live.yml', 'utf8');
    expect(y).toMatch(/workflow_dispatch/); expect(y).toMatch(/contents: read/); expect(y).not.toMatch(/git (commit|push)|contents: write|add-and-commit/);
  });
});

describe('B1-opptaket (ekte CI-kjøring, run 46533594871; rapportert separat fra mock)', () => {
  const pakker = b1.startpunkter.flatMap(s => s.pakker), etapper = pakker.flatMap(p => p.etapper);
  it('er en ekte B1-kjøring: live, 4 startpunkter, 12 pakker, scenario med standardgrenser og lunsjområder', () => {
    expect(b1.modus).toBe('live'); expect(b1.versjon).toBe('B1'); expect(b1.startpunkter.map(s => s.navn)).toEqual(['mortensrud', 'nesttun', 'ranheim', 'tretten']); expect(pakker).toHaveLength(12);
    for (const s of b1.startpunkter) { expect(s.scenario.grenser).toEqual(STANDARD_GRENSER); expect(s.scenario.lunsj.områder).toEqual(['opplevelse', 'holdeplass1', 'holdeplass2']); expect(s.scenario.provenanse.overstyrt).toEqual([]); }
  });
  it('valideringen kjørt på nytt mot de innspilte ekte etappene (med scenarioets grenser og kjedevariant) gir samme status og årsakskoder', () => {
    const tid = Date.parse(b1.kjørt);
    for (const s of b1.startpunkter) for (const p of s.pakker) {
      const k = valider(p.etapper, { nå: tid, søkt: tid, senest: s.scenario.senest, maksGangMin: s.scenario.maksGangMin, grenser: s.scenario.grenser, kjede: KJEDE[p.variant], retur: p.retur, avbrutt: p.avbrutt });
      expect(k.ord, s.navn + ' ' + p.id).toBe(p.kontroll.ord);
      for (const kl of ['brudd', 'feil', 'tomt', 'ukjent']) expect(k[kl].map(x => x.kode).sort(), s.navn + ' ' + kl).toEqual(p.kontroll[kl].map(x => x.kode).sort());
    }
  });
  it('tallene dokumentasjonen oppgir for B1 stemmer med opptaket (12 pakker: 2/7/3/0, 74 etapper: 69 ok, 5 tom, 0 feil, 5 komplette kjeder)', () => {
    const ord = o => pakker.filter(p => p.kontroll.ord === o).length;
    expect([ord('GJENNOMFØRBAR'), ord('USIKKER'), ord('IKKE GJENNOMFØRBAR'), ord('KREVER NY KONTROLL')]).toEqual([2, 7, 3, 0]);
    expect(etapper).toHaveLength(74); expect(['ok', 'tom', 'feil', 'ukjent'].map(x => etapper.filter(e => e.status === x).length)).toEqual([69, 5, 0, 0]);
    expect(pakker.filter(p => p.etapper.length === 11)).toHaveLength(5);
    expect(fs.readFileSync('docs/pakker.md', 'utf8')).toMatch(/\| \*\*GJENNOMFØRBAR\*\* \| 0 \| \*\*2\*\* \|/);
  });
  it('de gjennomførbare pakkene er ekte kjeder: alle etapper ok, kronologisk, lunsj åpen, funnet ved stopp 2 (ikke ved opplevelsen), retur innenfor rammen', () => {
    const g = b1.startpunkter.flatMap(s => s.pakker.filter(p => p.kontroll.ord === 'GJENNOMFØRBAR').map(p => ({ s, p })));
    expect(g).toHaveLength(2);
    for (const { s, p } of g) {
      expect(p.etapper.map(e => e.id)).toEqual(KJEDE[p.variant]); expect(p.etapper.every(e => e.status === 'ok')).toBe(true);
      for (let i = 1; i < p.etapper.length; i++) expect(p.etapper[i].start).toBeGreaterThanOrEqual(p.etapper[i - 1].slutt);
      expect(p.lunsj.valgt.åpning).toBe('åpen'); expect(p.lunsj.valgt.områder.map(o => o.type)).toEqual(['holdeplass2']); expect(p.variant).toBe('V3');
      expect(p.etapper.find(e => e.id === 'E3').slutt).toBeLessThanOrEqual(s.scenario.senest); expect(p.retur.valgt.innenforRamme).toBe(true);
      expect(p.kontroll.brudd.concat(p.kontroll.feil, p.kontroll.tomt, p.kontroll.ukjent)).toEqual([]);
    }
  });
  it('proveniens: hvert resultat bærer grenser, lunsjtelling per område, kontrollforsøk og returens forespørsler/valg, og begrensningen er eksplisitt', () => {
    for (const p of pakker) {
      expect(p.kontroll.grenser.length).toBeGreaterThan(0); expect(p.lunsj.kandidatTelling.map(t => t.id)).toEqual(['A', 'P1', 'P2']);
      for (const t of p.lunsj.kandidatTelling) expect(t.funnet).toBe(t.nye + t.duplikater);
      expect(p.kontroll.retursøk).toMatchObject({ arriveBy: false, uttømmende: false, optimalisert: false });
      if (p.retur) { expect(p.retur.forespurt).toHaveLength(4); expect(p.retur.begrensning.uttømmende).toBe(false); expect(p.retur.alternativer.length).toBe(p.retur.antallAlternativer); }
    }
  });
  it('realismegrensene avbrøt de urealistiske pakkene etter E1 (bekreftet overskridelse, ingen videre kall) — og ingen brukbar pakke ble flagget', () => {
    const avbrutt = pakker.filter(p => p.avbrutt);
    expect(avbrutt.map(p => p.avbrutt.kode)).toEqual(['AVBRUTT_UTREISE_FOR_LANG', 'AVBRUTT_UTREISE_FOR_LANG']); for (const p of avbrutt) { expect(p.etapper.map(e => e.id)).toEqual(['E1']); expect(p.kontroll.brudd.map(b => b.kode)).toContain('BRUDD_UTREISE_FOR_LANG'); }
    for (const p of pakker.filter(p => p.kontroll.ord === 'GJENNOMFØRBAR')) expect(p.kontroll.grenser.every(g => g.status === 'innenfor')).toBe(true);
  });
  it('en seksjon i dokumentasjonen sammenligner B0 og B1 og lister nye/uløste begrensninger', () => {
    const d = fs.readFileSync('docs/pakker.md', 'utf8');
    for (const r of [/Nye og fortsatt uløste begrensninger/, /46533594871/, /46528272126/, /Anbefalt neste steg/, /B2/, /Sushi NamNam/]) expect(d).toMatch(r);
  });
});

/* ── B2-opptaket (ekte CI-kjøring, run 46536840903): 4 datoer × 4 startpunkter × standard/analyse. Rapportert separat fra mock. ── */
import { tilModell, validerModell } from '../src/pakker/resultatmodell.js';
import { poster, repeterbarhet, sveipGrenser, kontrollgrenseAnalyse, pakkeKlasse } from '../src/pakker/analyse.js';
import { rapportB2 } from '../scratchpad/tracerPakker.mjs';

const b2 = JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/live-b2-2026-11-30.json.gz')));
const std = b2.kjøringer.filter(k => k.modus === 'standard'), ana = b2.kjøringer.filter(k => k.modus === 'analyse');

describe('B2-opptaket: er en ekte, flerdatos live-kjøring', () => {
  it('live, 4 datoer (1 hverdag + 3 lørdager), 4 startpunkter, begge moduser, uten API-feil', () => {
    expect(b2.modus).toBe('live'); expect(b2.versjon).toBe('B2'); expect(b2.miljø.tz).toBe('Europe/Oslo');
    expect(std.map(k => k.dato + ' ' + k.ukedag)).toEqual(['2026-12-05 lørdag', '2026-12-09 onsdag', '2026-12-12 lørdag', '2026-12-19 lørdag']); expect(ana).toHaveLength(4);
    for (const k of b2.kjøringer) { expect(k.startpunkter.map(s => s.navn)).toEqual(['mortensrud', 'nesttun', 'ranheim', 'tretten']); for (const x of Object.values(k.kall)) expect(x.feil).toBe(0); }
  });
  it('analysemodus har grenser av og kontrollgrense 20; standardmodus har standardgrensene og kontrollgrense 6', () => {
    expect(std[0].startpunkter[0].scenario.grenser).toEqual(STANDARD_GRENSER); expect(std[0].startpunkter[0].scenario.lunsj.maksKontroll).toBe(6); expect(ana[0].startpunkter[0].scenario.lunsj.maksKontroll).toBe(20); expect(ana[0].startpunkter[0].scenario.grenser.maksVentMin).toBe(1e6);
  });
});

describe('B2-opptaket: repeterbarhet (hovedspørsmålet)', () => {
  const r = repeterbarhet(poster(std)), finn = (start, retn) => r.filter(x => x.nøkkel.startsWith(start + '|' + retn + '|') && x.gjennomførbare > 0);
  it('Nesttun nordvest (Sushi NamNam) er gjennomførbar på alle 4 datoer, også hverdagen', () => {
    const n = finn('nesttun', 'nordvest').filter(x => x.alltGjennomførbar); expect(n).toHaveLength(1); expect(n[0]).toMatchObject({ antallDatoer: 4, gjennomførbare: 4 });
  });
  it('Ranheim nordvest er gjennomførbar på alle 3 lørdager og finnes IKKE på hverdagen (ingen pakke for de stoppene, ikke «brudd»)', () => {
    const n = finn('ranheim', 'nordvest'); expect(n).toHaveLength(1); expect(n[0]).toMatchObject({ antallDatoer: 3, gjennomførbare: 3, alltGjennomførbar: true }); expect(Object.keys(n[0].datoer).sort()).toEqual(['2026-12-05', '2026-12-12', '2026-12-19']);
  });
  it('Mortensrud og Tretten gir ingen gjennomførbar pakke på noen dato (samme resultat som B1)', () => {
    expect(r.filter(x => /^(mortensrud|tretten)\|/.test(x.nøkkel) && x.gjennomførbare > 0)).toEqual([]);
    for (const k of std) for (const s of k.startpunkter.filter(x => /mortensrud|tretten/.test(x.navn))) expect(s.pakker.some(p => p.kontroll.ord === 'GJENNOMFØRBAR')).toBe(false);
  });
  it('totalt 8 gjennomførbare av 48 pakker i standardmodus; de 8 er de to ovennevnte (4 + 3 + én ekstra Nesttun-pakke på hverdagen)', () => {
    const ps = std.flatMap(k => k.startpunkter.flatMap(s => s.pakker)), ord = o => ps.filter(p => p.kontroll.ord === o).length;
    expect(ps).toHaveLength(48); expect([ord('GJENNOMFØRBAR'), ord('USIKKER'), ord('IKKE GJENNOMFØRBAR'), ord('KREVER NY KONTROLL')]).toEqual([8, 19, 21, 0]);
  });
});

describe('B2-opptaket: realismegrensene (90/60/480) holdt mot tre datoer', () => {
  const sv = Object.fromEntries(sveipGrenser(poster(ana)).map(x => [x.navn, x]));
  it('standard-grensene anvendt på analysedata gir samme antall GJENNOMFØRBARE (8) som standardkjøringen; USIKKER/IKKE avviker (17/23 mot 19/21) fordi analysemodus kontrollerer opptil 20 lunsjkandidater og ikke avbryter på grenser', () => { expect([sv.standard.tellinger['GJENNOMFØRBAR'], sv.standard.tellinger['USIKKER'], sv.standard.tellinger['IKKE GJENNOMFØRBAR']]).toEqual([8, 17, 23]); });
  it('utreisegrensen 90 min har margin: Nesttun (72 min) faller først ved 60, og 75–90 gir identiske tall', () => {
    expect(sv['maksUtreiseMin=75'].tellinger).toEqual(sv.standard.tellinger); expect(sv['maksUtreiseMin=60'].ekskludert.every(x => x.startsWith('nesttun|nordvest'))).toBe(true); expect(sv['maksUtreiseMin=60'].tellinger['GJENNOMFØRBAR']).toBe(3);
  });
  it('totalgrensen 480 har margin: alle gjennomførbare er 288–376 min, og 420–600 gir identiske tall', () => { expect(sv['maksTotalMin=420'].tellinger).toEqual(sv.standard.tellinger); expect(sv['maksTotalMin=600'].tellinger).toEqual(sv.standard.tellinger); expect(sv['maksTotalMin=360'].tellinger['GJENNOMFØRBAR']).toBe(3); });
  it('ventegrensen 60 er ikke bærende i dette utvalget: 30–90 gir identiske tall (først 120 slipper inn én)', () => { for (const g of [30, 45, 90]) expect(sv['maksVentMin=' + g].tellinger).toEqual(sv.standard.tellinger); expect(sv['maksVentMin=120'].inkludert).toHaveLength(1); });
  it('uten grenser: 4 flere «gjennomførbare» (hverdagsreiser med utreise 91–117 min eller total 490–524 min) — dette er hva grensene stenger ute', () => { expect(sv['ingen grenser'].inkludert).toHaveLength(4); expect(sv['ingen grenser'].ekskludert).toEqual([]); });
});

describe('B2-opptaket: lunsj — behovsstyring og kontrollgrensen 6', () => {
  const kg = kontrollgrenseAnalyse(poster(ana)), g = Object.fromEntries(kg.perGrense.map(x => [x.grense, x]));
  it('kontrollgrensen 6 skjuler ingen åpen kandidat i dette utvalget; grensen 3 ville skjult én', () => { expect(g[6].skjultÅpen).toEqual([]); expect(g[20].skjultÅpen).toEqual([]); expect(g[3].skjultÅpen).toHaveLength(1); expect(g[6].åpenFunnet).toBeGreaterThanOrEqual(g[3].åpenFunnet); });
  it('behovsstyringen sparer lunsjsøk: standardmodus søkte lunsj i færre pakker enn det fantes pakker', () => {
    const sparte = std.flatMap(k => k.startpunkter.flatMap(s => s.pakker)).filter(p => p.lunsj && !p.lunsj.søkt).length; expect(sparte).toBe(14);
  });
  it('alle pakker uten lunsjsøk er avbrutt/avvist FØR lunsjen (aldri søkt lunsj for en allerede avvist pakke)', () => {
    for (const k of std) for (const s of k.startpunkter) for (const p of s.pakker.filter(x => x.lunsj && !x.lunsj.søkt)) { expect(p.lunsj.stederKall, p.id).toBe(0); expect(p.etapper.some(e => e.id === 'M'), p.id).toBe(false); }
  });
});

describe('B2-opptaket: helligdagsregler er ukjent, aldri åpent', () => {
  it('«ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID» i de ekte dataene stammer fra PH-regelen, og pakken er USIKKER', () => {
    const ps = std.flatMap(k => k.startpunkter.flatMap(s => s.pakker)).filter(p => p.kontroll.ukjent.some(u => u.kode === 'ÅPNINGSTID_IKKE_TOLKBAR_MÅLTID'));
    expect(ps.length).toBeGreaterThan(0); for (const p of ps) { expect(p.kontroll.ord).toBe('USIKKER'); const m = p.etapper.find(e => e.id === 'M'); expect(m.åpningstid.status).toBe('ukjent'); expect(m.åpningstid.ukjentGrunn).toBe('HELLIGDAGSREGEL'); }
  });
});

describe('B2-opptaket: fire utfallsklasser holdes adskilt og rapporten kan skrives på nytt', () => {
  it('Mortensrud: «mangler datagrunnlag» (tomt Entur-svar/ingen lunsj som passer) er ikke «ingen pakke» og ikke «brudd»', () => {
    const ps = std.flatMap(k => k.startpunkter.filter(s => s.navn === 'mortensrud').flatMap(s => s.pakker)), kl = new Set(ps.map(pakkeKlasse)); expect(kl.has('MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL')).toBe(true); expect(kl.has('GJENNOMFØRBAR')).toBe(false);
  });
  it('rapportB2 gir en rapport med alle sju seksjoner og uten krasj', () => { const md = rapportB2(b2); for (const n of [1, 2, 3, 4, 5, 6, 7]) expect(md).toMatch(new RegExp('## ' + n + '\\.')); expect(md).toMatch(/Nesttun|nesttun/); });
});

describe('Resultatmodellen bygget av ekte B2-pakker (eksempelfiksturer)', () => {
  const s = std[0].startpunkter.find(x => x.navn === 'nesttun');
  const bygg = o => tilModell(s.pakker.find(p => p.kontroll.ord === o), { scenario: s.scenario, kjørt: std[0].kjørt });
  const les = f => JSON.parse(fs.readFileSync('tests/fixtures/pakker/' + f, 'utf8'));
  it('gjennomførbar eksempelmodell: lagret fiksturen er identisk med det modellen bygger av opptaket, og validerer', () => {
    const m = les('modell-eksempel-gjennomforbar.json'); expect(m).toEqual(JSON.parse(JSON.stringify(bygg('GJENNOMFØRBAR')))); expect(validerModell(m).ok).toBe(true);
    expect(m.status).toMatchObject({ kode: 'GJENNOMFØRBAR', intern: 'confirmed', årsaker: [] }); expect(m.sammendrag.kompletteKjeden).toBe(true); expect(m.måltid.navn).toBe('Sushi NamNam');
  });
  it('usikker eksempelmodell: lagret fiksturen er identisk, validerer, og usikkerheten er maskinlesbar (ukjent åpningstid på måltidet)', () => {
    const m = les('modell-eksempel-usikker.json'); expect(m).toEqual(JSON.parse(JSON.stringify(bygg('USIKKER')))); expect(validerModell(m).ok).toBe(true);
    expect(m.status).toMatchObject({ kode: 'USIKKER', intern: 'unknown' }); expect(m.status.årsaker).toEqual([{ klasse: 'ukjent', kode: 'ÅPNINGSTID_UKJENT_MÅLTID', etappe: 'M', forklaring: expect.any(String) }]); expect(m.måltid.åpningstid.status).toBe('ukjent');
  });
  it('alle 48 ekte standardpakker lar seg gjøre om til gyldige modeller (inkl. avbrutte, tomme og med API-trøbbel)', () => {
    let n = 0; for (const k of std) for (const sp of k.startpunkter) for (const p of sp.pakker) { const v = validerModell(tilModell(p, { scenario: sp.scenario, kjørt: k.kjørt })); expect(v.feil, sp.navn + ' ' + p.id).toEqual([]); n++; } expect(n).toBe(48);
  });
});

describe('B2: workflowen er manuell igjen (midlertidig push-trigger fjernet)', () => {
  it('bare workflow_dispatch, ingen push/pull_request-trigger', () => {
    const y = fs.readFileSync('.github/workflows/pakker-live.yml', 'utf8'); expect(y).toMatch(/workflow_dispatch/); expect(y).not.toMatch(/^\s*push:/m); expect(y).not.toMatch(/pull_request/);
  });
});
