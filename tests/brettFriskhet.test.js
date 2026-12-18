import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { trengerHenting, backoffMs, FERSK_MS, GJENOPPTA_MS, TOM_PRØV_MS } from '../src/brettFriskhet.js';
import { boardState } from '../src/views/auto.js';

const NÅ = 1_000_000_000;
const t = o => trengerHenting({ nå: NÅ, hentetMs: NÅ - 5000, forsøkMs: NÅ - 5000, ...o });

describe('brettet prøver selv på nytt og holder seg ferskt', () => {
  it('aldri hentet: hent (ikke stille); fersk: ingenting', () => {
    expect(t({ hentetMs: null })).toMatchObject({ henting: true, stille: false, grunn: 'aldri' });
    expect(t({})).toMatchObject({ henting: false });
    expect(t({ hentetMs: NÅ - (FERSK_MS - 1) }).henting).toBe(false);
  });
  it('backoff etter feil: 2, 5, 15, 30, 30 s — og ventetiden sies', () => {
    expect([1, 2, 3, 4, 5, 9].map(backoffMs)).toEqual([2000, 5000, 15000, 30000, 30000, 30000]);
    expect(t({ feilTeller: 1, forsøkMs: NÅ - 1000 })).toMatchObject({ henting: false, omMs: 1000 });
    expect(t({ feilTeller: 1, forsøkMs: NÅ - 2000 })).toMatchObject({ henting: true, grunn: 'feil' });
    expect(t({ feilTeller: 3, forsøkMs: NÅ - 14000 }).henting).toBe(false); expect(t({ feilTeller: 3, forsøkMs: NÅ - 15000 }).henting).toBe(true);
    expect(t({ feilTeller: 2, forsøkMs: NÅ - 6000, tomt: false }).stille).toBe(true);    // lista står mens vi prøver
    expect(t({ feilTeller: 2, forsøkMs: NÅ - 6000, tomt: true }).stille).toBe(false);    // tom liste: vis «henter …»
  });
  it('gammelt brett (≥ 60 s) oppfriskes STILLE', () => {
    expect(t({ hentetMs: NÅ - FERSK_MS })).toMatchObject({ henting: true, stille: true, grunn: 'gammel' });
  });
  it('gjenopptatt (synlig/online/pageshow): hent på nytt når eldre enn 30 s, ellers ikke', () => {
    expect(t({ tving: true, hentetMs: NÅ - GJENOPPTA_MS - 1 })).toMatchObject({ henting: true, grunn: 'gjenopptatt' });
    expect(t({ tving: true, hentetMs: NÅ - GJENOPPTA_MS + 1 }).henting).toBe(false);
  });
  it('tomt svar får én ekstra prøve etter 10 s, ikke flere', () => {
    expect(t({ tomt: true, hentetMs: NÅ - TOM_PRØV_MS })).toMatchObject({ henting: true, grunn: 'tom' });
    expect(t({ tomt: true, tomtPrøvd: true, hentetMs: NÅ - TOM_PRØV_MS }).henting).toBe(false);
    expect(t({ tomt: true, hentetMs: NÅ - 3000 }).henting).toBe(false);
  });
  it('ikke mens en henting pågår, skjermen er skjult eller nettet er av', () => {
    for (const o of [{ henter: true }, { synlig: false }, { påNett: false }]) expect(t({ feilTeller: 1, forsøkMs: 0, ...o }).henting).toBe(false);
  });
});

describe('Reisekort bruker det', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('feil og tomt tilstand sier at appen prøver igjen; «gått» ber ikke bruker hente selv', () => {
    expect(boardState({ asked: false, feilet: true, dirs: [] }).kind).toBe('feil');
    expect(boardState({ asked: false, feilet: true, dirs: [] }).label).toMatch(/pr\u00f8ver igjen/);
    expect(boardState({ asked: false, dirs: [] }).kind).toBe('henter');
    expect(boardState({ asked: true, dirs: [{}], live: [] }).label).not.toMatch(/Hent p\u00e5 nytt/);
  });
  it('kilde: feil telles og prøves igjen; stille henting beholder lista; stale svar forkastes; gjenopptakelse er bundet; «vis alle» i filter-tomtilstanden', () => {
    expect(s).toMatch(/const feilet = \(\) => \{ if \(seq !== _loadSeq\) return; _henter = false; _feilTeller\+\+; _renderBody\(\); \};/);
    expect(s).toMatch(/if \(body && !stille\) body\.innerHTML = '<div class="dest-prev-loading">/);
    expect(s).toMatch(/const gyldig = \(\) => seq === _loadSeq && _stop && her && _stop\.id === her\.id;/);   // v1.218.591: samme stale-vern, nå også for sene nabostopp
    for (const e of ["'visibilitychange'", "'online'", "'pageshow'"]) expect(s).toContain("addEventListener(" + e);
    expect(s).toMatch(/_load\(\{ stille: fr\.stille \}\)/);
    expect(s).toMatch(/alt herfra er skjult av filteret <button type="button" class="auto-fra-knapp" data-fvis-alle="1">vis alle<\/button>/);
    expect(s).toMatch(/_henter = false; _feilTeller = 0;/);
  });
});
