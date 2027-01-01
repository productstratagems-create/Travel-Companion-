// v1.218.818 — «Destination gir ikke mening» (skjermbilde 15:04): Journey Plannerens plassholder for et mål uten navn lekket til sammendrag, «ved …»-knapp og reiseløp.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { målNavn, MÅL_ORD } from '../src/stopId.js';
import { sammendragHtml } from '../src/views/selected.js';

describe('målNavn — én definisjon av hva som er et ekte navn', () => {
  it('plassholderen og tomt er ikke navn', () => {
    for (const x of ['Destination', 'destination', ' DESTINATION ', '', null, undefined]) expect(målNavn(x)).toBeNull();
  });
  it('ekte navn beholdes, også de som bare starter likt', () => {
    expect(målNavn('Oslo S')).toBe('Oslo S');
    expect(målNavn('Destination vest')).toBe('Destination vest');
  });
  it('fallback-ordet', () => { expect(MÅL_ORD).toBe('målet ditt'); });
});

describe('selected.js leser målet gjennom målNavn', () => {
  const s = readFileSync('src/views/selected.js', 'utf8');
  it('sammendrag, ankommer-etikett, reiseløp, kart og «ved»-knapp', () => {
    expect(s).toContain("til: målNavn(dir.to) ? visStopp(cleanName(dir.to)) : MÅL_ORD");
    expect(s).toContain('til: målNavn(dir.to) || MÅL_ORD, ekstraMin');
    expect(s).toContain('målNavn(dir.to) ? visStopp(cleanName(dir.to)) : MÅL_ORD)) + \'</div>\'');
    expect(s).toContain("bindTooltip(målLappTekst(målNavn(dir.to)) || MÅL_ORD");   // v1.218.830: «Destinasjon» → MÅL_ORD via kartSymbol
    expect(s).toContain('!målNavn(m.navn) ? { ...m, navn: MÅL_ORD } : m');
  });
  it('ankomstsporet står ikke ved «målet ditt»', () => {
    expect(s).toContain("ankSpor: målNavn(dir.to) ? plattformTekst(c._arrQuay, depMode(c)) : ''");
  });
  it('ingen visningsstreng leser dir.to rått (logikk unntatt)', () => {
    const uten = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    const treff = uten.split('\n').filter(l => /visStopp\(cleanName\(dir\.to\)\)/.test(l) && !/målNavn\(dir\.to\)/.test(l));
    expect(treff).toEqual([]);
  });
});
