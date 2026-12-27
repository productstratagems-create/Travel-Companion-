// v1.218.730 — Avstigningen et kort anbefaler skal finnes på linja/turen kortet gjelder. v729 valgte riktig mønster, men tok SISTE etappes sluttstopp:
// anbefalt buss i en buss→T3-reise sa «Av Majorstuen» (T-banens stopp). Nå: stoppet der selve turens etappe slutter.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sentrumAvstigning, mønstreMedTur, avstigningForTur, turAvstigningTekst } from '../src/avstigningsvalg.js';
import { fokusHandlingHtml } from '../src/ui/fokusHandling.js';

const T = (hh, mm) => new Date(Date.UTC(2026, 10, 24, hh, mm)).toISOString();
const e = (mode, sj, til, fra, slutt, lat = 59.9, stopp = null) => ({ mode, serviceJourney: sj ? { id: sj } : undefined, toPlace: { name: til, latitude: lat, longitude: 10.7, quay: stopp ? { stopPlace: { id: stopp } } : undefined }, expectedStartTime: fra, expectedEndTime: slutt });
// buss → byttet på Bogerud → T3 til Majorstuen, så gange til sentrum.
const BYTTE = { legs: [e('bus', 'SJ-B', 'Bogerud', T(15, 50), T(16, 5), 59.91, 'NSR:B'), e('metro', 'SJ-T', 'Majorstuen', T(16, 10), T(16, 30), 59.93), e('foot', null, 'Sentrum', T(16, 30), T(16, 36))] };
const DIREKTE = { legs: [e('bus', 'SJ-D', 'Storgata', T(15, 55), T(16, 25), 59.92), e('foot', null, 'Sentrum', T(16, 25), T(16, 27))] };
const MØNSTRE = [BYTTE, DIREKTE];
const stoppPåTur = (tp, turId) => (tp.legs || []).filter(l => l.serviceJourney && l.serviceJourney.id === turId).map(l => l.toPlace.name);

describe('avstigningen finnes på turen kortet gjelder (v1.218.730)', () => {
  it('REPRODUKSJON (v729-koden): buss anbefalt i buss→T3 sier «Majorstuen» — T3-stoppet, ikke bussens', () => {
    expect(sentrumAvstigning(mønstreMedTur(MØNSTRE, 'SJ-B')).navn).toBe('Majorstuen');
  });
  it('buss i bytte-reisen → byttestoppet Bogerud, tid DER (16:05), merket bytte', () => {
    const v = avstigningForTur(MØNSTRE, 'SJ-B');
    expect(v).toMatchObject({ navn: 'Bogerud', stoppId: 'NSR:B', bytte: true, gangMin: null });
    expect(v.ms).toBe(Date.parse(T(16, 5)));
    expect(v.framme).toBe(Date.parse(T(16, 36)));
  });
  it('T3-etappen → Majorstuen (siste kollektivetappe, med gangen etter); direkte buss → Storgata', () => {
    expect(avstigningForTur(MØNSTRE, 'SJ-T')).toMatchObject({ navn: 'Majorstuen', bytte: false, gangMin: 6 });
    expect(avstigningForTur(MØNSTRE, 'SJ-D')).toMatchObject({ navn: 'Storgata', bytte: false, gangMin: 2 });
  });
  it('INVARIANT: for hver tur i hvert mønster er avstigningen et toPlace for en etappe med AKKURAT den turen', () => {
    for (const tp of MØNSTRE) for (const l of tp.legs.filter(x => x.serviceJourney)) {
      const v = avstigningForTur(MØNSTRE, l.serviceJourney.id);
      expect(stoppPåTur(tp, l.serviceJourney.id)).toContain(v.navn);
    }
  });
  it('ukjent tur, ingen tur, gåetappe → null', () => {
    expect(avstigningForTur(MØNSTRE, 'SJ-X')).toBeNull();
    expect(avstigningForTur(MØNSTRE, null)).toBeNull();
    expect(avstigningForTur([], 'SJ-B')).toBeNull();
  });
  it('linjeteksten: bytte sies som bytte (tid ved stoppet); endestopp med gange og framme', () => {
    const k = ms => new Date(ms).toISOString().slice(11, 16);
    expect(turAvstigningTekst(avstigningForTur(MØNSTRE, 'SJ-B'), k)).toBe('Går av ved Bogerud for å bytte — der 16:05.');
    expect(turAvstigningTekst(avstigningForTur(MØNSTRE, 'SJ-T'), k)).toBe('Går av ved Majorstuen — 6 min gange til sentrum, framme 16:36.');
    expect(turAvstigningTekst(null, k)).toBe('');
  });
  it('Fokus-boksen merker bytte', () => {
    const rad = { ms: Date.UTC(2026, 10, 24, 15, 50), d: { frontText: 'Bogerud', lines: [{ code: '73' }] }, rekker: true, call: {} };
    const h = fokusHandlingHtml({ a: { rad }, nå: Date.UTC(2026, 10, 24, 15, 30), fase: 'orienterer', av: { navn: 'Bogerud', ms: Date.UTC(2026, 10, 24, 16, 5), bytte: true } });
    expect(h).toMatch(/data-el="av"[^>]*><small>Av<\/small> <b>Bogerud<\/b>[\s\S]*<small>bytte<\/small>/);
    const u = fokusHandlingHtml({ a: { rad }, nå: Date.UTC(2026, 10, 24, 15, 30), fase: 'orienterer', av: { navn: 'Storgata', ms: Date.UTC(2026, 10, 24, 16, 5) } });
    expect(u).not.toMatch(/bytte/);
  });
  it('kilde: linjene under kortene følger anbefalt tur (_anbTurId) i mot/hjem/jobb', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s).toMatch(/sentrumAvstigningHtml\(kv, _anbTurId\)/);
    expect(s).toMatch(/foretruketAvstigningHtml\(jobbSøk, 'jobb', _anbTurId\)/);
    expect(s).toMatch(/foretruketAvstigningHtml\(hs, 'hjem', _anbTurId\)/);
  });
});
