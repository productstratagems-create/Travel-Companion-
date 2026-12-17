// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { underveisStatus, underveisTekst } from '../src/ombordStatus.js';
import { registrerBeregner, beregn, _tilbakestill } from '../src/ombordTilstand.js';
import { oppdaterTurMerker } from '../src/ui/turMerke.js';
import { state } from '../src/state.js';

const NOW = new Date(2026, 11, 17, 9, 40, 0).getTime(), min = n => NOW + n * 60000, iso = ms => new Date(ms).toISOString();
const sp = (id, name) => ({ id, name, latitude: 59.9, longitude: 10.8 });
const call = (s, t) => ({ quay: { stopPlace: s }, expectedDepartureTime: iso(t), expectedArrivalTime: iso(t) });
const k = { nøkkel: 'SJ-T3', linje: '3', front: 'Stortinget', call: { serviceJourney: { id: 'SJ-T3', estimatedCalls: [
  call(sp('A', 'Brynseng'), min(-2)), call(sp('T', 'Tøyen'), min(2)), call(sp('G', 'Grønland'), min(4)), call(sp('J', 'Jernbanetorget'), min(6)), call(sp('S', 'Stortinget'), min(8))] } } };
const klokke = ms => new Date(ms).toTimeString().slice(0, 5);

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NOW); localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); _tilbakestill(); state.jny = null; document.body.innerHTML = '<div id="rk-tur"></div>'; });
afterEach(() => vi.useRealTimers());

describe('underveisStatus', () => {
  it('neste stopp og tid; uten kjent mål er avstigningen turens siste stopp', () => {
    const s = underveisStatus({ k, nå: NOW });
    expect(s.neste).toEqual({ name: 'Tøyen', minTil: 2 });
    expect(s.av).toMatchObject({ name: 'Stortinget', stoppIgjen: 4, sluttstopp: true });
    expect(underveisTekst(s, klokke)).toEqual({ neste: 'Neste stopp: Tøyen · om 2 min', av: 'Siste stopp Stortinget ' + klokke(min(8)) + ' · 4 stopp igjen' });
  });
  it('kjent mål på turen (stedet du pleier å reise til) er avstigningen', () => {
    const s = underveisStatus({ k, nå: NOW, ofte: ['Jernbanetorget'] });
    expect(s.av).toMatchObject({ name: 'Jernbanetorget', stoppIgjen: 3, sluttstopp: false });
    expect(underveisTekst(s, klokke).av).toBe('Av ved Jernbanetorget ' + klokke(min(6)) + ' · 3 stopp igjen');
    expect(underveisTekst(underveisStatus({ k, nå: NOW, ofte: ['Tøyen'] }), klokke).av).toBe('Av ved Tøyen ' + klokke(min(2)));   // neste = avstigning: ingen «stopp igjen»
  });
  it('ingen tur, eller turen er ferdig: null', () => {
    expect(underveisStatus({ k: null, nå: NOW })).toBeNull(); expect(underveisStatus({ k, nå: min(30) })).toBeNull(); expect(underveisTekst(null, klokke)).toBeNull();
  });
});

describe('merket i Reisekort viser det', () => {
  it('sannsynlig/bekreftet tur: merke + neste stopp + avstigning; ingen tur: ingenting; avvist: bort', () => {
    registrerBeregner(nå => ({ nå, dom: { kind: 'ombord', kandidater: [k] }, lås: null, påLinja: null })); beregn(NOW);
    oppdaterTurMerker();
    const el = document.getElementById('rk-tur');
    expect(el.hidden).toBe(false); expect(el.textContent).toContain('ser ut som du er på 3 mot Stortinget');
    expect(el.querySelector('.tur-status').textContent).toContain('Neste stopp: Tøyen · om 2 min'); expect(el.textContent).toContain('Siste stopp Stortinget');
    registrerBeregner(nå => ({ nå, dom: { kind: 'vet-ikke', kandidater: [] }, lås: null, påLinja: null })); beregn(NOW);
    oppdaterTurMerker(); expect(el.hidden).toBe(true); expect(el.querySelector('.tur-status')).toBeNull();
  });
  it('kildebinding: merket bruker underveisStatus og stoppOrd', () => {
    expect(readFileSync('src/ui/turMerke.js', 'utf8')).toMatch(/underveisTekst\(underveisStatus\(\{ k, nå: Date\.now\(\)/);
    expect(readFileSync('src/ombordStatus.js', 'utf8')).toContain("from './ui/stoppOrd.js'");
  });
});
