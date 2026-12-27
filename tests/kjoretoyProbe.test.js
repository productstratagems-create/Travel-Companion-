// v1.218.739 — Fase 1 «Bussen nærmer seg»: måling av Enturs kjøretøyposisjoner. Ren statistikk + en probe uten cron/skrivetilgang.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { kodeområde, persentil, statistikk } from '../scripts/maal-kjoretoy.mjs';

const wf = readFileSync('.github/workflows/kjoretoy-probe.yml', 'utf8');
const skript = readFileSync('scripts/maal-kjoretoy.mjs', 'utf8');
const NÅ = Date.parse('2026-12-27T10:00:00Z');
const v = (lineRef, sek, delay, sj) => ({ vehicleId: lineRef + ':v', line: { lineRef }, lastUpdated: new Date(NÅ - sek * 1000).toISOString(), delay, serviceJourney: sj === null ? null : { id: lineRef.split(':')[0] + ':ServiceJourney:1' } });

describe('kodeområde og persentil', () => {
  it('kodeområdet er prefikset før første kolon, med store bokstaver; ukjent uten kilde', () => {
    expect(kodeområde({ line: { lineRef: 'RUT:Line:74' } })).toBe('RUT');
    expect(kodeområde({ line: { lineRef: 'sky:Line:1' } })).toBe('SKY');
    expect(kodeområde({ serviceJourney: { id: 'ATB:ServiceJourney:9' } })).toBe('ATB');
    expect(kodeområde({})).toBe('UKJENT');
  });
  it('persentil: p50/p90 av en liste, null for tom', () => {
    expect(persentil([10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 50)).toBe(60);
    expect(persentil([10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 90)).toBe(100);
    expect(persentil([], 50)).toBeNull();
  });
});

describe('statistikk per kodeområde', () => {
  const liste = [v('SKY:Line:1', 5, 0), v('SKY:Line:1', 30, null), v('SKY:Line:2', 200, 60), v('ATB:Line:9', 10, 0), v('ATB:Line:9', 20, 0, null)];
  const s = statistikk(liste, NÅ);
  it('teller antall, sorterer største først, og skiller områdene', () => {
    expect(Object.keys(s)).toEqual(['SKY', 'ATB']);
    expect(s.SKY.antall).toBe(3); expect(s.ATB.antall).toBe(2);
  });
  it('alder regnes fra lastUpdated mot nå; andel friskere enn 60 s', () => {
    expect(s.SKY.alderSekP50).toBe(30); expect(s.SKY.alderSekP90).toBe(200);
    expect(s.SKY.andelFriskere60s).toBe(0.67);
  });
  it('forsinkelsesfelt og manglende avgangs-ID telles hver for seg (null er ikke «0 forsinkelse»)', () => {
    expect(s.SKY.medForsinkelse).toBe(2);
    expect(s.ATB.utenAvgangsId).toBe(1);
  });
  it('tom/ugyldig liste gir tomt resultat, ikke krasj', () => { expect(statistikk([], NÅ)).toEqual({}); expect(statistikk(null, NÅ)).toEqual({}); });
});

describe('probe-sikkerhet', () => {
  it('kun manuell start, bare lesetilgang, ingen secrets', () => {
    expect(wf).toMatch(/on:\s*\n\s*workflow_dispatch:/);
    expect(wf).not.toMatch(/schedule:|cron:|\n\s*push:/);
    expect(wf).toMatch(/contents: read/); expect(wf).not.toMatch(/contents: write/); expect(wf).not.toMatch(/secrets\./);
  });
  it('et ukjent felt (HTTP 200 med errors) er ikke «ingen kjøretøy»: stigen går ned et trinn; ingen kjøretøy gir exit 1', () => {
    expect(skript).toMatch(/!j\.data \|\| j\.errors\)[^\n]*continue/);
    expect(skript).toMatch(/if \(!alle\.liste\.length\)[^\n]*process\.exit\(1\)/);
  });
});
