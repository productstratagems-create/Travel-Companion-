import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'fs';
import { overgangVisning, utenSkjulteBrett } from '../src/ombordOverganger.js';

const NOW = new Date(2026, 11, 17, 9, 40, 0).getTime(), min = n => NOW + n * 60000, iso = ms => new Date(ms).toISOString();
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NOW); });
afterEach(() => vi.useRealTimers());

const stopp = (id, name, lat, lon) => ({ id, name, latitude: lat, longitude: lon });
const call = (sp, tMs) => ({ quay: { stopPlace: sp }, expectedDepartureTime: iso(tMs), expectedArrivalTime: iso(tMs) });
// T3: Brynseng (09:38, passert) → Tøyen 09:43 → Grønland 09:45
const k = { nøkkel: 'SJ-T3', linje: '3', front: 'Stortinget', call: { serviceJourney: { id: 'SJ-T3', estimatedCalls: [
  call(stopp('NSR:B', 'Brynseng', 59.909, 10.80), min(-2)), call(stopp('NSR:T', 'Tøyen', 59.915, 10.77), min(3)), call(stopp('NSR:G', 'Grønland', 59.912, 10.76), min(5))] } } };
const b = (kode, mode, id, dest, depMin, over = {}) => ({ ln: { publicCode: kode, transportMode: mode, id }, dest, depTs: min(depMin), journeyId: 'J' + kode + depMin, ...over });
const brett = [b('20', 'bus', 'RUT:Line:20', 'Skøyen', 6), b('5', 'metro', 'RUT:Line:5', 'Vestli', 2), b('3', 'metro', 'RUT:Line:3', 'Stortinget', 8), b('7', 'bus', 'RUT:Line:7', 'Nydalen', 4), b('60', 'bus', 'RUT:Line:60', 'Lilleaker', 9, { journeyId: 'SJ-T3' })];

describe('overganger ved neste stopp for turen du sitter på', () => {
  it('neste stopp = Tøyen; overgangene regnes fra ANKOMSTEN (09:43), ikke fra nå', () => {
    const v = overgangVisning({ k, nå: NOW, board: brett });
    expect(v.stopp.name).toBe('Tøyen'); expect(v.ankMs).toBe(min(3)); expect(v.minTil).toBe(3);
    const koder = v.ov.rader.map(r => r.c.ln.publicCode);
    expect(koder).toContain('20');             // går 09:46, 3 min etter ankomst → rekker
    expect(koder).not.toContain('5'); expect(koder).not.toContain('7');   // 09:44 = 1 min etter ankomst: for knapt (ville vært 4 min fra nå)          // gikk 09:42, før du er der → rekker ikke
    expect(koder).not.toContain('3');          // linja du sitter på er ikke en overgang
    expect(koder).not.toContain('60');         // turen selv utelatt (journeyId)
  });
  it('mens brettet hentes: stopp og tid, men ingen overganger ennå', () => {
    const v = overgangVisning({ k, nå: NOW, board: null }); expect(v.stopp.name).toBe('Tøyen'); expect(v.ov).toBeNull();
  });
  it('globalt filter: skjult transportmiddel/linje er borte fra overgangene', () => {
    expect(overgangVisning({ k, nå: NOW, board: brett, skjulteModi: new Set(['bus']) }).ov.rader).toHaveLength(0);
    const l = overgangVisning({ k, nå: NOW, board: brett, skjulteLinjer: new Set(['RUT:Line:20']) });
    expect(l.ov.rader.map(r => r.c.ln.publicCode)).not.toContain('20');
    expect(utenSkjulteBrett(brett, new Set(), new Set())).toHaveLength(5);
  });
  it('ingen tur, ingen neste stopp eller ukjent tid: null', () => {
    expect(overgangVisning({ k: null, nå: NOW, board: brett })).toBeNull();
    expect(overgangVisning({ k, nå: min(30), board: brett })).toBeNull();   // turen er ferdig
  });
});

describe('Reisekort bruker det', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('seksjonen settes først i lista, bare i Reisekort og ikke når en reise er startet', () => {
    expect(s).toMatch(/const _ovRkHtml = _reisekort \? _ovTurSeksjon\(nå\)/);
    expect(s).toMatch(/const _bodyHtml0 = _ovRkHtml \+ _fokusFilterLinje \+ _aktivtValg \+ _avSteder \+ \(/);
    expect(s).toMatch(/const k = state\.jny \? null : turK\(hentOmbord\(\)\);/);
  });
  it('egen cache, én henting per stopp og tur; feil sies', () => {
    expect(s).toMatch(/key = st\.id \+ '\|' \+ k\.nøkkel;\s*if \(_ovRk\.key !== key\)/);
    expect(s).toContain('fant ikke overganger ved ');
  });
});
