/** Felles svar-kontrakt (v1.218.634, docs/beslutningsmotor.md §5 steg 2): valg, begrunnelse, margin, sikkerhet. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SIKKERHET, svar, anbefaltSvar, avstigningSvar, sikkerhetFra } from '../src/svarKontrakt.js';
import { velgAnbefalt, marginTekst, gjennomførbarhet } from '../src/anbefaling.js';
import { rangerAvstigning } from '../src/avstigningsvalg.js';

const rad = (ms, gåOm, ank, gang) => ({ rekker: true, ms, gåOm, gang, ank: ank != null ? { ms: ank } : null });
const inn = { gåOm: 4, målt: true, posGrå: false, buf: 2 };
const lag = (i, a) => anbefaltSvar(a, marginTekst(i), gjennomførbarhet(i));

describe('svar()', () => {
  it('ukjent eller manglende sikkerhet blir «ukjent», aldri «kjent»', () => {
    expect(svar({ spørsmål: 'x', valg: 1 }).sikkerhet).toBe('ukjent');
    expect(svar({ spørsmål: 'x', valg: 1, sikkerhet: 'sikker' }).sikkerhet).toBe('ukjent');
    expect(SIKKERHET).toEqual(['kjent', 'anslått', 'ukjent']);
  });
  it('gyldig sikkerhet beholdes; manglende felt får null', () => {
    expect(svar({ spørsmål: 'x', valg: 'a', sikkerhet: 'anslått' })).toEqual({ spørsmål: 'x', valg: 'a', begrunnelse: null, margin: null, sikkerhet: 'anslått', grunn: null });
  });
  it('uten valg er svaret alltid «ukjent», selv om kalleren sier «kjent»', () => {
    expect(svar({ spørsmål: 'x', valg: null, sikkerhet: 'kjent' }).sikkerhet).toBe('ukjent');
  });
});

describe('anbefaltSvar', () => {
  const a = velgAnbefalt([rad(1, 4, 100, 5), rad(2, 6, 200, 8)]);
  it('målt gangtid og fersk posisjon: kjent, med margin og begrunnelse', () => {
    const s = lag(inn, a);
    expect(s).toMatchObject({ spørsmål: 'anbefalt-avgang', valg: a.rad, begrunnelse: a.grunn, sikkerhet: 'kjent' });
    expect(s.margin).toMatchObject({ tone: 'ok', min: 2 });
  });
  it('anslått gangtid: «anslått», ikke «kjent»', () => { expect(lag({ ...inn, målt: false }, a).sikkerhet).toBe('anslått'); });
  it('grå posisjon: «ukjent» (alltid)', () => { expect(lag({ ...inn, posGrå: true }, a).sikkerhet).toBe('ukjent'); });
  it('mangler gangtid: «ukjent»', () => { expect(lag({ ...inn, gåOm: NaN }, a).sikkerhet).toBe('ukjent'); });
  it('rekker ikke (gåOm < 0): grunnlaget er godt nok til å si det → kjent', () => { expect(lag({ ...inn, gåOm: -1 }, a).sikkerhet).toBe('kjent'); });
  it('ingen anbefalt avgang: valg null og «ukjent»', () => {
    const s = lag(inn, null);
    expect(s.valg).toBeNull();
    expect(s.sikkerhet).toBe('ukjent');
  });
});

describe('avstigningSvar', () => {
  const mp = (id, navn, min) => ({ mål: { id, name: navn }, mønstre: [{ legs: [{ mode: 'bus', expectedStartTime: '2026-12-01T10:00:00Z', expectedEndTime: new Date(Date.parse('2026-12-01T10:00:00Z') + min * 60000).toISOString(), aimedEndTime: new Date(Date.parse('2026-12-01T10:00:00Z') + min * 60000).toISOString() }] }] });
  const pref = { id: 'B', name: 'Bakken' };
  it('vesentlig bedre alternativ: kjent, valg er anbefalt, begrunnelsen har forskjellen', () => {
    const v = rangerAvstigning([mp('A', 'Aker', 20), mp('B', 'Bakken', 40)], pref);
    const s = avstigningSvar(v);
    expect(v.status).toBe('avvik');
    expect(s).toMatchObject({ spørsmål: 'avstigning', valg: { id: 'A' }, sikkerhet: 'kjent' });
    expect(s.begrunnelse).toMatch(/20 min/);
  });
  it('foretrukket holder: kjent, uten avviksbegrunnelse', () => {
    const s = avstigningSvar(rangerAvstigning([mp('A', 'Aker', 40), mp('B', 'Bakken', 42)], pref));
    expect(s).toMatchObject({ valg: { id: 'B' }, sikkerhet: 'kjent', begrunnelse: 'foretrukket' });
  });
  it('ingen data: valg null og «ukjent»', () => {
    expect(avstigningSvar(rangerAvstigning([], pref))).toMatchObject({ valg: null, sikkerhet: 'ukjent' });
  });
  it('foretrukket uten reise: «ukjent» (vi vet ikke, vi sier ikke «foretrukket holder»)', () => {
    const s = avstigningSvar(rangerAvstigning([mp('A', 'Aker', 20)], pref));
    expect(s).toMatchObject({ sikkerhet: 'ukjent', grunn: 'foretrukket-uten-reise', valg: { id: 'A' } });
  });
  it('ingen preferanse: kjent, valg er raskeste', () => {
    expect(avstigningSvar(rangerAvstigning([mp('A', 'Aker', 20), mp('C', 'C', 30)], null))).toMatchObject({ valg: { id: 'A' }, sikkerhet: 'kjent' });
  });
});

describe('sikkerhetFra og regnskapet (v1.218.635)', () => {
  it('bekreftet, liten margin og «ikke» er kjent; anslått gangtid er anslått; resten ukjent; null er ukjent', () => {
    expect(['bekreftet', 'liten-margin', 'ikke'].map(verdi => sikkerhetFra({ verdi, grunn: null }))).toEqual(['kjent', 'kjent', 'kjent']);
    expect(sikkerhetFra({ verdi: 'ukjent', grunn: 'anslått-gangtid' })).toBe('anslått');
    expect(sikkerhetFra({ verdi: 'ukjent', grunn: 'posisjon-grå' })).toBe('ukjent');
    expect(sikkerhetFra(null)).toBe('ukjent');
  });
  it('anbefaltSvar og sikkerhetFra er samme regel (ingen egen kopi)', () => {
    const a = velgAnbefalt([rad(1, 4, 100, 5)]);
    for (const g of [{ verdi: 'bekreftet' }, { verdi: 'ukjent', grunn: 'anslått-gangtid' }, { verdi: 'ukjent', grunn: 'posisjon-grå' }]) expect(anbefaltSvar(a, null, g).sikkerhet).toBe(sikkerhetFra(g));
  });
  it('regnskapet skriver sikkerheten i posten (info.sikkerhet), uten å røre utfall eller sammendrag', async () => {
    const kode = readFileSync('src/views/auto.js', 'utf8');
    expect(kode).toMatch(/sikkerhet: sikkerhetFra\(margInn \? gjennomførbarhet\(margInn\) : null\)/);
    const { tikkAktiv } = await import('../src/anbefalingsregnskap.js');
    const T = 1_000_000;
    let r = tikkAktiv({ aktiv: null, logg: [], nå: T, anb: { turId: 'A', avgangMs: T + 600000, info: { sikkerhet: 'anslått' } } });
    r = tikkAktiv({ aktiv: r.aktiv, logg: r.logg, nå: T + 20000, anb: { turId: 'A', avgangMs: T + 600000, info: { sikkerhet: 'anslått' } } });
    r = tikkAktiv({ aktiv: r.aktiv, logg: r.logg, nå: T + 21000, anb: null });
    expect(r.logg[0].info.sikkerhet).toBe('anslått');
  });
});

describe('arkitektur', () => {
  it('kontrakten importerer bare anbefaling/avstigningsvalg-kontrakten (ingen UI, ingen views)', () => {
    const k = readFileSync('src/svarKontrakt.js', 'utf8');
    const imp = [...k.matchAll(/from\s+'([^']+)'/g)].map(m => m[1]);
    expect(imp.every(i => /^\.\/(anbefaling|avstigningsvalg)\.js$/.test(i))).toBe(true);
  });
});
