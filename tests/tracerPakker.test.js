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
