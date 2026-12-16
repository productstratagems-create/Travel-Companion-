// Flyplass: «hvilket stopp på valgt linje/rute som ligger nærmest flyplassen» (bruker: «Appen må sjekke hvilket stopp på valgt linje eller rute som er del av flyplassfilteret og som ligger nærmest flyplassen»).
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { stoppNærmestFlyplass, flyAvTekst, FLY_VED_M, FLYPLASSER } from '../src/api/flyplasser.js';
import { tavleRadHtml } from '../src/ui/tavleRad.js';

beforeEach(() => { localStorage.clear(); localStorage.setItem('__activeProfile', 'default'); });
const OSL = FLYPLASSER.find(f => f.kode === 'OSL');
const st = (name, dLat, dLon) => ({ name, id: 'NSR:' + name, lat: OSL.lat + dLat, lon: OSL.lon + dLon });
describe('stoppNærmestFlyplass', () => {
  it('stoppet på turen som ligger nærmest flyplassen, med avstand i meter', () => {
    const r = stoppNærmestFlyplass([st('Oslo S', -0.28, -0.35), st('Lillestrøm', -0.24, -0.05), st('Gardermoen', 0.0005, -0.0005), st('Dal', 0.05, 0.01)], OSL);
    expect(r.navn).toBe('Gardermoen'); expect(r.m).toBeLessThan(100); expect(r.id).toBe('NSR:Gardermoen');
  });
  it('går ikke linja helt dit: det nærmeste stoppet og hvor langt det er igjen', () => {
    const r = stoppNærmestFlyplass([st('A', -0.2, 0), st('B', -0.03, 0)], OSL);   // B ca. 3,3 km unna
    expect(r.navn).toBe('B'); expect(r.m).toBeGreaterThan(3000); expect(r.m).toBeLessThan(3600);
  });
  it('tomt: ingen stopp eller ingen flyplass → null; stopp uten koordinat hoppes over', () => {
    expect(stoppNærmestFlyplass([], OSL)).toBeNull(); expect(stoppNærmestFlyplass(null, OSL)).toBeNull(); expect(stoppNærmestFlyplass([st('X', 0, 0)], null)).toBeNull();
    expect(stoppNærmestFlyplass([{ name: 'Uten', lat: null, lon: null }, st('Y', 0.01, 0)], OSL).navn).toBe('Y');
  });
});
describe('flyAvTekst', () => {
  it('«av ved Gardermoen · ved flyplassen» innen FLY_VED_M (400 m: Oslo lufthavn stasjon ligger 227 m fra punktet, målt mot Entur); ellers avstand i m / km (komma)', () => {
    expect(FLY_VED_M).toBe(400); expect(flyAvTekst({ navn: 'Oslo lufthavn stasjon', m: 227 })).toBe('av ved Oslo lufthavn stasjon · ved flyplassen'); expect(flyAvTekst({ navn: 'X', m: 401 })).toBe('av ved X · 401 m fra flyplassen');
    expect(flyAvTekst({ navn: 'Gardermoen', m: 60 })).toBe('av ved Gardermoen · ved flyplassen');
    expect(flyAvTekst({ navn: 'Ski', m: 850 })).toBe('av ved Ski · 850 m fra flyplassen');
    expect(flyAvTekst({ navn: 'B', m: 3300 })).toBe('av ved B · 3,3 km fra flyplassen');
    expect(flyAvTekst(null)).toBe('');
  });
});
describe('raden', () => {
  const rad = flyAv => ({ ms: Date.UTC(2026, 11, 16, 7, 30), gåOm: 3, rekker: true, innstilt: false, herNavn: 'Oslo S', d: { frontText: 'Gardermoen', lines: [{ code: 'FLY1', mode: 'rail', colour: '#e60000' }] }, call: { quay: { publicCode: '5' }, realtime: true }, flyAv });
  const html = x => { const d = document.createElement('div'); d.innerHTML = tavleRadHtml(x, Date.UTC(2026, 11, 16, 7, 20), 0, () => []); return d; };
  it('viser «av ved … · …» på raden når flyplass-chipen har satt flyAv; ellers ingenting', () => {
    expect(html(rad({ navn: 'Gardermoen', m: 60 })).querySelector('.at-fly-av').textContent).toBe('av ved Gardermoen · ved flyplassen');
    expect(html(rad(undefined)).querySelector('.at-fly-av')).toBeNull();
  });
  it('auto.js setter flyAv bare for «mot flyplassen», fra radens egne stopp (stopsAhead)', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/if \(_atRetning === 'fly'\) \[\.\.\.del\.ikke, \.\.\.del\.rekker\]\.forEach\(x => \{ x\.flyAv = stoppNærmestFlyplass\(stopsAhead\(x\.call, /);
  });
});
