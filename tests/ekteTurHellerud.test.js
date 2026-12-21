// EKTE TUR (2026-12-21, linje 3 Mortensrud → Jernbanetorget): appen slapp låsen
// ved Hellerud (`sluppet:avstigning`) mens brukeren satt på til Jernbanetorget.
// KARAKTERISERING, ikke rettelse: testen låser fast hva koden gjør i dag, slik
// at en senere rettelse (produktbeslutning) må snu den med vilje.
// Fra loggen kan ikke avgjøres hva skjermen viste; kun at låsen ble sluppet.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { oppdaterLås, gikkAvVedStopp } from '../src/api/ombordLaas.js';

const logg = JSON.parse(gunzipSync(readFileSync('simulering/ekte/mortensrud-jernbanetorget-2026-12-21.json.gz')));
const fasit = JSON.parse(readFileSync('simulering/ekte/fasit.json', 'utf8'));
const SJ = fasit.fasit.turId;
const k = { nøkkel: SJ, linje: '3', call: logg.kall[SJ].call };
const bilde = logg.bilder.find(b => b.t === fasit.kjente.tidMs);
const fiks = { lat: bilde.p[0], lon: bilde.p[1], acc: bilde.p[2], at: bilde.p[3] };

describe('ekte tur: Hellerud', () => {
  it('loggen har hendelsen og riktig fasit-tur', () => {
    expect(bilde.h).toBe('sluppet:avstigning');
    expect(bilde.v).toBeGreaterThan(0.8);                  // gangfart-grensen
    expect(k.call.serviceJourney.estimatedCalls.some(c => c.quay.stopPlace.name === 'Jernbanetorget')).toBe(true);
  });
  it('KJENT: et tog som ruller inn på plattformen ved Hellerud regnes som avstigning', () => {
    const nå = bilde.t;
    expect(gikkAvVedStopp(k, fiks, nå)).toBe(true);         // rutetabellen: turen forlot Hellerud 09:52:00, nå 09:53:35
    const r = oppdaterLås({ k, kilde: 'valgt', stilleFra: null }, { låstK: k, fartMS: bilde.v, spor: [fiks], nå });
    expect(r.hendelse).toBe('sluppet:avstigning');          // FASIT: skulle holdt (4 stopp igjen)
  });
  it('samme fiks 40 s tidligere i rutetabellen (toget ikke forlatt ennå) slipper ikke', () => {
    const r = oppdaterLås({ k, kilde: 'valgt', stilleFra: null }, { låstK: k, fartMS: bilde.v, spor: [fiks], nå: bilde.t - 70_000 });
    expect(r.hendelse).not.toBe('sluppet:avstigning');
  });
});
