/**
 * Tracer (scratchpad/tracerPakker.mjs) og innspilte LIVE-resultater. Rapportert separat fra mock-testene (tests/pakker/*).
 * B0-opptaket (CI-run 46528272126) valideres på nytt med B0-vilkår (ingen realismegrenser); B1-opptaket legges til etter live-kjøringen.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { valider } from '../src/pakker/valider.js';
import { vurderGrenser } from '../src/pakker/grenser.js';
import { STANDARD_GRENSER } from '../src/pakker/konstanter.js';
import { sammendragMd } from '../scratchpad/tracerPakker.mjs';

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
