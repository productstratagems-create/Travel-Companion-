// v1.218.729 — «AV Storgata» sto på et T3-kort: avstigningen kom fra den RASKESTE turen i hele søket (en buss), ikke fra den anbefalte avgangen.
// Nå hører avstigningen til turen: bare mønstre som inneholder anbefalt tur gjelder; ellers ingen påstand.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sentrumAvstigning, mønstreMedTur, avstigningGjelderTur, rangerAvstigning, avstigningMål } from '../src/avstigningsvalg.js';

const T = (hh, mm) => new Date(Date.UTC(2026, 10, 24, hh, mm)).toISOString();
const etappe = (mode, sj, til, fra, slutt, lat) => ({ mode, serviceJourney: sj ? { id: sj } : undefined, toPlace: { name: til, latitude: lat, longitude: 10.7 }, expectedStartTime: fra, expectedEndTime: slutt });
// BUSS er raskest (framme 16:25 ved Storgata); T3 kommer 16:40 ved Majorstuen.
const BUSS = { legs: [etappe('bus', 'SJ-BUSS', 'Storgata', T(15, 50), T(16, 25), 59.91)] };
const T3 = { legs: [etappe('metro', 'SJ-T3', 'Majorstuen', T(15, 55), T(16, 40), 59.93)] };

describe('avstigningen hører til den anbefalte turen (v1.218.729)', () => {
  it('REPRODUKSJON: hele søket gir raskeste turs avstigning (Storgata) — feil for en T3-anbefaling', () => {
    expect(sentrumAvstigning([BUSS, T3]).navn).toBe('Storgata');   // slik auto.js gjorde før rettelsen
  });
  it('T3 anbefalt → T3s eget stopp; buss anbefalt → Storgata; ukjent tur eller ingen tur → ingenting', () => {
    expect(sentrumAvstigning(mønstreMedTur([BUSS, T3], 'SJ-T3')).navn).toBe('Majorstuen');
    expect(sentrumAvstigning(mønstreMedTur([BUSS, T3], 'SJ-BUSS')).navn).toBe('Storgata');
    expect(sentrumAvstigning(mønstreMedTur([BUSS, T3], 'SJ-ANNEN'))).toBeNull();
    expect(sentrumAvstigning(mønstreMedTur([BUSS, T3], null))).toBeNull();
    expect(mønstreMedTur(null, 'x')).toEqual([]);
  });
  it('en gåetappe regnes ikke som tur', () => {
    const g = { legs: [{ mode: 'foot', serviceJourney: { id: 'SJ-T3' }, toPlace: { name: 'X' }, expectedEndTime: T(16, 0) }] };
    expect(mønstreMedTur([g], 'SJ-T3')).toEqual([]);
  });
  it('hjem/jobb: avstigningen gjelder bare når det rangerte målets mønstre inneholder turen', () => {
    const perMål = [{ mål: { id: 'M1', name: 'Hjem' }, mønstre: [BUSS, T3] }];
    const v = { anbefalt: { id: 'M1' } };
    expect(avstigningGjelderTur(v, perMål, 'SJ-T3')).toBe(true);
    expect(avstigningGjelderTur(v, perMål, 'SJ-ANNEN')).toBe(false);
    expect(avstigningGjelderTur(v, perMål, null)).toBe(false);
    expect(avstigningGjelderTur(null, perMål, 'SJ-T3')).toBe(false);
    expect(avstigningGjelderTur({ anbefalt: { id: 'M9' } }, perMål, 'SJ-T3')).toBe(false);
  });
  it('kildebinding: _avFokus i auto.js bruker mønstreMedTur (mot) og avstigningGjelderTur (hjem/jobb)', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    expect(s).toMatch(/sentrumAvstigning\(mønstreMedTur\(kv\.tps, _anbTurId\)\)/);
    expect(s).toMatch(/avstigningGjelderTur\(v, søk\.perMål, _anbTurId\)/);
    expect(s.split('\n').filter(l => /const _avFokus/.test(l) || /_atRetning === 'mot' \? \(kv && Array/.test(l)).join('\n')).not.toMatch(/sentrumAvstigning\(kv\.tps\)/);
  });
});
