// «Fortsett utflukten»: kortlevd tilstand slik at en omlasting (iOS) ikke kaster brukeren ut av Utflukt. TTL 30 min, ingen resultatliste, ingenting uten gyldig form.
import { describe, it, expect, beforeEach } from 'vitest';
import { lagreFortsett, lesFortsett, slettFortsett, FORTSETT_TTL_MS, FORTSETT_NØKKEL } from '../src/api/utfluktFortsett.js';

const NÅ = 1_800_000_000_000;
const lager = new Map(), lagerObj = { get: k => (lager.has(k) ? lager.get(k) : null), set: (k, v) => { lager.set(k, v); }, remove: k => { lager.delete(k); } };
const SNAP = () => ({ oppsett: { dato: '2026-12-05', tid: 10, antall: 2, lunsj: true, start: { navn: 'Ranheim stasjon', lat: 63.43, lon: 10.52, id: 'NSR:StopPlace:1' } }, valgt: { id: 'p1', fraLagret: false }, pakke: { id: 'p1', etapper: [] }, fane: 'tidslinje', trinn: 'detaljer', ark: { type: 'mat', navn: 'Mamma Pizza' } });
beforeEach(() => lager.clear());

describe('utfluktFortsett', () => {
  it('lagre og lese gir det samme tilbake (innenfor TTL); nøkkelen er t.utfluktFortsett', () => {
    expect(FORTSETT_NØKKEL).toBe('t.utfluktFortsett'); lagreFortsett(SNAP(), NÅ, lagerObj); expect(lesFortsett(NÅ + 1000, lagerObj)).toMatchObject({ valgt: { id: 'p1' }, trinn: 'detaljer', fane: 'tidslinje', ark: { type: 'mat', navn: 'Mamma Pizza' }, oppsett: { antall: 2, lunsj: true } });
  });
  it('TTL: 30 min; −1 ms gyldig, på grensen og etter utløpt (og slettet)', () => {
    expect(FORTSETT_TTL_MS).toBe(30 * 60_000); lagreFortsett(SNAP(), NÅ, lagerObj);
    expect(lesFortsett(NÅ + FORTSETT_TTL_MS - 1, lagerObj)).not.toBeNull(); expect(lesFortsett(NÅ + FORTSETT_TTL_MS, lagerObj)).toBeNull(); expect(lager.has(FORTSETT_NØKKEL)).toBe(false);
  });
  it('fremtidig tidsstempel (klokkefeil) og korrupt/ukjent/feil form gir ingenting', () => {
    lagreFortsett(SNAP(), NÅ + 10 * 60_000, lagerObj); expect(lesFortsett(NÅ, lagerObj)).toBeNull();
    for (const v of ['ikke json', '{}', 'null', JSON.stringify({ v: 99, lagret: NÅ }), JSON.stringify({ v: 1, lagret: NÅ, valgt: {} }), JSON.stringify({ v: 1, lagret: NÅ, valgt: { id: 'p' }, pakke: null, trinn: 'detaljer' }), JSON.stringify({ v: 1, lagret: NÅ, valgt: { id: 'p' }, pakke: {}, trinn: 'ukjent-trinn' })]) { lager.set(FORTSETT_NØKKEL, v); expect(lesFortsett(NÅ, lagerObj), v).toBeNull(); }
  });
  it('slettFortsett fjerner; lagring uten gyldig tur lagrer ingenting', () => {
    lagreFortsett(SNAP(), NÅ, lagerObj); slettFortsett(lagerObj); expect(lager.has(FORTSETT_NØKKEL)).toBe(false);
    lagreFortsett({ ...SNAP(), pakke: null }, NÅ, lagerObj); lagreFortsett({ ...SNAP(), valgt: null }, NÅ, lagerObj); lagreFortsett(null, NÅ, lagerObj); expect(lager.has(FORTSETT_NØKKEL)).toBe(false);
  });
  it('bare det som trengs lagres: ingen resultatliste og ingen ukjente felt', () => {
    lagreFortsett({ ...SNAP(), turer: [1, 2, 3], resultat: { pakker: [] }, spor: [{ lat: 1 }] }, NÅ, lagerObj); const r = JSON.parse(lager.get(FORTSETT_NØKKEL));
    expect(Object.keys(r).sort()).toEqual(['ark', 'fane', 'lagret', 'oppsett', 'pakke', 'trinn', 'v', 'valgt']); expect(Object.keys(r.oppsett).sort()).toEqual(['antall', 'dato', 'lunsj', 'start', 'tid']);
  });
  it('ugyldig trinn (Oppdag er ikke et trinn å gjenopprette) lagrer ingenting', () => {
    for (const trinn of ['oppdag', 'ukjent', undefined, null]) { lagreFortsett({ ...SNAP(), trinn }, NÅ, lagerObj); expect(lager.has(FORTSETT_NØKKEL), String(trinn)).toBe(false); }
  });
  it('lagring som kaster (kvote/privat modus) svelges: appen fungerer videre', () => {
    const feil = { ...lagerObj, set: () => { throw new Error('kvote'); } }; expect(() => lagreFortsett(SNAP(), NÅ, feil)).not.toThrow();
    expect(() => lesFortsett(NÅ, { ...lagerObj, get: () => { throw new Error('x'); } })).not.toThrow(); expect(lesFortsett(NÅ, { ...lagerObj, get: () => { throw new Error('x'); } })).toBeNull();
  });
});

import fs from 'node:fs';
describe('kobling: landing, sletting og skjult side', () => {
  it('main.js: landingsvalget bruker snapshotet bare når det kan gjenopprettes, og utflukt-grenen viser v-pakker, gjenoppretter og sletter', () => {
    const m = fs.readFileSync('src/main.js', 'utf8');
    expect(m).toMatch(/lesFortsett\(\)/); expect(m).toMatch(/_pakkerKanGjenopprette\(s\)/); expect(m).toMatch(/hasUtfluktFortsett: !!fortsettSnap/);
    expect(m).toMatch(/landing === 'utflukt'\) \{[\s\S]{0,400}show\('v-pakker'\); window\._pakkerGjenopprett\(fortsettSnap\); slettFortsett\(\);/);
  });
  it('«slett alt appen husker» sletter også fortsett-tilstanden', () => { expect(fs.readFileSync('src/views/settings.js', 'utf8')).toMatch(/clearRecentDests\(\);\s*slettFortsett\(\);/); });
  it('pakker.js lagrer ved ekstern lenke (capture) og når siden skjules mens Utflukt vises, og bare via lagreFortsettNå', () => {
    const p = fs.readFileSync('src/views/pakker.js', 'utf8');
    expect(p).toMatch(/a\[target="_blank"\], a\[href\^="tel:"\]/); expect(p).toMatch(/lagreFortsettNå\(\); \}, true\)/); expect(p).toMatch(/visibilitychange/); expect(p).toMatch(/pagehide/); expect(p).toMatch(/state\.view === 'pakker'\) skjerm\.lagreFortsett\(\)/);
  });
});
