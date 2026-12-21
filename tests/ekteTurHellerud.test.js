// EKTE TUR (2026-12-21, linje 3 Mortensrud → Jernbanetorget): appen slapp låsen
// ved Hellerud (`sluppet:avstigning`) mens brukeren satt på til Jernbanetorget.
// KARAKTERISERING, ikke rettelse: testen låser fast hva koden gjør i dag, slik
// at en senere rettelse (produktbeslutning) må snu den med vilje.
// Fra loggen kan ikke avgjøres hva skjermen viste; kun at låsen ble sluppet.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { oppdaterLås, gikkAvVedStopp, gangetSiste } from '../src/api/ombordLaas.js';

const logg = JSON.parse(gunzipSync(readFileSync('simulering/ekte/mortensrud-jernbanetorget-2026-12-21.json.gz')));
const fasit = JSON.parse(readFileSync('simulering/ekte/fasit.json', 'utf8'));
const SJ = fasit.fasit.turId;
const k = { nøkkel: SJ, linje: '3', call: logg.kall[SJ].call };
const bilde = logg.bilder.find(b => b.t === fasit.kjente.tidMs);
const SPOR = [...new Map(logg.bilder.filter(b => b.p && b.p[3] <= bilde.t).map(b => [b.p[3], { lat: b.p[0], lon: b.p[1], acc: b.p[2], at: b.p[3] }])).values()]
  .sort((a, b) => a.at - b.at).slice(-12);
const fiks = { lat: bilde.p[0], lon: bilde.p[1], acc: bilde.p[2], at: bilde.p[3] };

describe('ekte tur: Hellerud', () => {
  it('loggen har hendelsen og riktig fasit-tur', () => {
    expect(bilde.h).toBe('sluppet:avstigning');
    expect(bilde.v).toBeGreaterThan(0.8);                  // gangfart-grensen
    expect(k.call.serviceJourney.estimatedCalls.some(c => c.quay.stopPlace.name === 'Jernbanetorget')).toBe(true);
  });
  it('RETTET: et tog som ruller inn på plattformen ved Hellerud holder låsen', () => {
    const nå = bilde.t;
    expect(gikkAvVedStopp(k, fiks, nå)).toBe(true);         // rutetabellen alene sier «gikk av» (toget var forsinket)
    expect(gangetSiste(SPOR, nå)).toBe(false);              // men sporet viser kjørefart de siste sekundene
    const r = oppdaterLås({ k, kilde: 'valgt', stilleFra: null }, { låstK: k, fartMS: bilde.v, spor: SPOR, nå });
    expect(r.hendelse).not.toBe('sluppet:avstigning');
    expect(r.lås).not.toBeNull();
  });
  it('en som går (rolig spor i 20 s) slippes fortsatt', () => {
    const nå = bilde.t + 20_000;
    const spor = [0, 5, 10, 15, 20].map(s => ({ lat: fiks.lat + s * 0.00001, lon: fiks.lon, acc: 5, at: bilde.t + s * 1000 }));
    expect(gangetSiste(spor, nå)).toBe(true);
    const r = oppdaterLås({ k, kilde: 'valgt', stilleFra: null }, { låstK: k, fartMS: 1.2, spor, nå: bilde.t + 20_000 });
    expect(r.hendelse).toBe('sluppet:avstigning');
  });
  it('hopp mellom fikser (60 m på 6 s) er kjøring selv når fartsfeltet sier gange', () => {
    const nå = bilde.t;
    const spor = [{ lat: 59.9100, lon: 10.8300, at: nå - 12_000 }, { lat: 59.91054, lon: 10.8300, at: nå - 6_000 }, { lat: 59.91054, lon: 10.8300, at: nå }];
    expect(gangetSiste(spor, nå)).toBe(false);
  });
  it('for kort spor (2 fikser over 3 s) er ikke nok til å kalle det gange', () => {
    const nå = bilde.t;
    expect(gangetSiste([{ lat: 59.9100, lon: 10.83, at: nå - 3_000 }, { lat: 59.9100, lon: 10.83, at: nå }], nå)).toBe(false);
  });
  it('samme fiks 40 s tidligere i rutetabellen (toget ikke forlatt ennå) slipper ikke', () => {
    const r = oppdaterLås({ k, kilde: 'valgt', stilleFra: null }, { låstK: k, fartMS: bilde.v, spor: [fiks], nå: bilde.t - 70_000 });
    expect(r.hendelse).not.toBe('sluppet:avstigning');
  });
});
