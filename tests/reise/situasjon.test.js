// Reise: tilstandsmodellen (ren, uten DOM og kart). Sju situasjoner + UNKNOWN, lovlige/ulovlige overganger, ro (dwell), og at posisjon og bevegelse aldri avgjør situasjonen alene.
import { describe, it, expect } from 'vitest';
import { SITUASJON, LOVLIG, DWELL_MS, utled, avgjør, rekker, ny } from '../../src/views/reise/situasjon.js';

const NÅ = Date.parse('2026-12-05T10:00:00Z'), MIN = 60000;
const pos = (o = {}) => ({ kind: 'ok', usable: true, grå: false, ...o });
const inn = (o = {}) => ({ nå: NÅ, valgt: null, aktiv: null, fase: null, ombord: null, bevegelse: 'unknown', posisjon: pos(), hypotese: null, sanntid: 'fersk', avstigningBekreftet: false, ...o });
const valgt = { avgangMs: NÅ + 10 * MIN };
const aktiv = { startetMs: NÅ - 1000 };
const S = SITUASJON;

describe('utled: de sju situasjonene', () => {
  it('DISCOVER: ingen valgt og ingen aktiv reise', () => { expect(utled(inn()).situasjon).toBe(S.DISCOVER); });
  it('SELECTED: valgt reise uten aktiv reise (valgt ≠ aktiv)', () => { const u = utled(inn({ valgt })); expect(u.situasjon).toBe(S.SELECTED); expect(u.grunnlag.aktiv).toBe(false); });
  it('APPROACHING: aktiv reise før første avgang («vent»)', () => { expect(utled(inn({ aktiv, fase: 'vent' })).situasjon).toBe(S.APPROACHING); });
  it('ONBOARD: aktiv reise, etappen er i gang', () => { expect(utled(inn({ aktiv, fase: 'ombord' })).situasjon).toBe(S.ONBOARD); });
  it('TRANSFER: aktiv reise, byttet mellom etapper', () => { expect(utled(inn({ aktiv, fase: 'bytte' })).situasjon).toBe(S.TRANSFER); });
  it('ARRIVING: aktiv reise, nær målet', () => { expect(utled(inn({ aktiv, fase: 'framme' })).situasjon).toBe(S.ARRIVING); });
  it('COMPLETED: aktiv reise som er ferdig', () => { expect(utled(inn({ aktiv, fase: 'ferdig' })).situasjon).toBe(S.COMPLETED); });
  it('UNKNOWN: aktiv reise uten grunnlag for fase (ingen falske overganger)', () => { const u = utled(inn({ aktiv, fase: null })); expect(u.situasjon).toBe(S.UNKNOWN); expect(u.grunn).toBe('mangler-grunnlag'); });
  it('ukjent fasekode gir UNKNOWN, ikke en gjetning', () => { expect(utled(inn({ aktiv, fase: 'noe-rart' })).situasjon).toBe(S.UNKNOWN); });
});

describe('utled: fakta holdes adskilt (vet / utleder / valgt / bekreftet)', () => {
  it('en hypotese om reisemål er ikke en valgt reise', () => { expect(utled(inn({ hypotese: { mål: 'Jernbanetorget' } })).situasjon).toBe(S.DISCOVER); });
  it('aktiv reise vinner over valgt (valget er brukt opp)', () => { expect(utled(inn({ valgt, aktiv, fase: 'ombord' })).situasjon).toBe(S.ONBOARD); });
  it('ombordstatus: «ombord» gir bekreftet; «ombord-tvil» og manglende signal er IKKE bekreftet', () => {
    expect(utled(inn({ aktiv, fase: 'ombord', ombord: 'ombord' })).bekreftelse).toBe('bekreftet');
    expect(utled(inn({ aktiv, fase: 'ombord', ombord: 'ombord-tvil' })).bekreftelse).toBe('usikker');
    for (const o of ['vet-ikke', null, undefined]) expect(utled(inn({ aktiv, fase: 'ombord', ombord: o })).bekreftelse).toBe('rutetid');
  });
  it('ferdig reise er «bekreftet» bare med bekreftet avstigning; ellers «beregnet»', () => {
    expect(utled(inn({ aktiv, fase: 'ferdig' })).bekreftelse).toBe('beregnet'); expect(utled(inn({ aktiv, fase: 'ferdig', avstigningBekreftet: true })).bekreftelse).toBe('bekreftet');
  });
  it('APPROACHING er aldri «bekreftet gange»: bevegelse påvirker verken situasjon eller bekreftelse', () => {
    for (const b of ['moving', 'stationary', 'unknown', 'walking', 'vehicle']) { const u = utled(inn({ aktiv, fase: 'vent', bevegelse: b })); expect(u.situasjon).toBe(S.APPROACHING); expect(u.gangBekreftet).toBe(false); }
  });
  it('bevegelse alene gjør aldri DISCOVER/SELECTED til noe annet (gange og kjøretøy)', () => {
    for (const b of ['moving', 'walking', 'vehicle']) { expect(utled(inn({ bevegelse: b })).situasjon).toBe(S.DISCOVER); expect(utled(inn({ valgt, bevegelse: b })).situasjon).toBe(S.SELECTED); }
  });
  it('sanntid (forsinket/manglende) endrer merket, ikke situasjonen', () => {
    for (const s of ['fersk', 'gammel', 'tapt', 'borte', 'frakoblet', 'venter', null]) { const u = utled(inn({ aktiv, fase: 'ombord', sanntid: s })); expect(u.situasjon).toBe(S.ONBOARD); expect(u.sanntidMerke).toBe(s === 'fersk' ? 'sanntid' : 'rutetid'); }
  });
});

describe('rekker: aldri uten god posisjon', () => {
  const avg = NÅ + 6 * MIN;
  it('god posisjon + gangtid: rekker / rekker ikke etter samme regel som resten av appen', () => {
    expect(rekker({ avgangMs: avg, gangMin: 3, posisjon: pos(), nå: NÅ })).toBe('rekker'); expect(rekker({ avgangMs: avg, gangMin: 9, posisjon: pos(), nå: NÅ })).toBe('rekker-ikke');
  });
  it('utløpt/grå/ubrukelig/manglende posisjon eller ukjent gangtid gir «vet-ikke» (aldri «rekker ikke» av stillhet)', () => {
    for (const p of [pos({ kind: 'gammel', usable: false, grå: true }), pos({ kind: 'borte', grå: true }), pos({ kind: 'avslatt', usable: false, grå: true }), pos({ usable: false }), null, undefined]) expect(rekker({ avgangMs: avg, gangMin: 3, posisjon: p, nå: NÅ })).toBe('vet-ikke');
    for (const g of [null, undefined, NaN]) expect(rekker({ avgangMs: avg, gangMin: g, posisjon: pos(), nå: NÅ })).toBe('vet-ikke'); expect(rekker({ avgangMs: null, gangMin: 3, posisjon: pos(), nå: NÅ })).toBe('vet-ikke');
  });
  it('posisjon som varierer litt endrer ikke situasjonen (kun rekker-vurderingen kan endres)', () => {
    for (const p of [pos(), pos({ kind: 'unoyaktig' }), pos({ kind: 'gammel', usable: false, grå: true }), null]) expect(utled(inn({ aktiv, fase: 'vent', posisjon: p })).situasjon).toBe(S.APPROACHING);
  });
});

describe('overganger: lovlige og ulovlige', () => {
  const alle = Object.values(S);
  it('tabellen er total og bare kjente situasjoner står i den', () => { for (const a of alle) { expect(LOVLIG[a]).toBeDefined(); for (const b of LOVLIG[a]) expect(alle).toContain(b); } });
  it('lovlige: DISCOVER→SELECTED→APPROACHING→ONBOARD→TRANSFER→ONBOARD→ARRIVING→COMPLETED→DISCOVER', () => {
    const kjede = [S.DISCOVER, S.SELECTED, S.APPROACHING, S.ONBOARD, S.TRANSFER, S.ONBOARD, S.ARRIVING, S.COMPLETED, S.DISCOVER]; for (let i = 0; i < kjede.length - 1; i++) expect(LOVLIG[kjede[i]], kjede[i] + '→' + kjede[i + 1]).toContain(kjede[i + 1]);
  });
  it('ulovlige: DISCOVER→ONBOARD, SELECTED→ONBOARD, COMPLETED→ONBOARD, ARRIVING→ONBOARD, ONBOARD→APPROACHING, APPROACHING→TRANSFER', () => {
    for (const [a, b] of [[S.DISCOVER, S.ONBOARD], [S.SELECTED, S.ONBOARD], [S.COMPLETED, S.ONBOARD], [S.ARRIVING, S.ONBOARD], [S.ONBOARD, S.APPROACHING], [S.APPROACHING, S.TRANSFER], [S.DISCOVER, S.COMPLETED], [S.COMPLETED, S.ARRIVING]]) expect(LOVLIG[a], a + '→' + b).not.toContain(b);
  });
  it('avgjør nekter en ulovlig overgang og beholder forrige situasjon (grunn «ulovlig-overgang»)', () => {
    let m = avgjør(null, inn(), NÅ); expect(m.situasjon).toBe(S.DISCOVER); m = avgjør(m, inn({ aktiv, fase: 'ombord' }), NÅ + 1000); expect(m.situasjon).toBe(S.DISCOVER); expect(m.avvist).toBe(S.ONBOARD); expect(m.grunn).toBe('ulovlig-overgang');
  });
  it('gjenoppretting (åpner Reise midt i en reise som ble startet utenfra) godtar utledet situasjon direkte', () => {
    expect(avgjør(null, inn({ aktiv, fase: 'ombord' }), NÅ).situasjon).toBe(S.ONBOARD); const gammel = avgjør(null, inn(), NÅ); expect(avgjør(gammel, inn({ aktiv, fase: 'ombord' }), NÅ + 5, { gjenopprett: true }).situasjon).toBe(S.ONBOARD);
  });
});

describe('avgjør: ro (dwell) og brukerhandlinger', () => {
  it('brukerhandlinger gjelder umiddelbart: velg, avvelg, start reisen, avslutt', () => {
    let m = avgjør(null, inn(), NÅ); m = avgjør(m, inn({ valgt }), NÅ + 10); expect(m.situasjon).toBe(S.SELECTED); m = avgjør(m, inn({ aktiv, fase: 'vent' }), NÅ + 20); expect(m.situasjon).toBe(S.APPROACHING);
    m = avgjør(m, inn(), NÅ + 30); expect(m.situasjon).toBe(S.DISCOVER);
    m = avgjør(m, inn({ valgt }), NÅ + 40); m = avgjør(m, inn(), NÅ + 50); expect(m.situasjon).toBe(S.DISCOVER);
  });
  it('datadrevne skifter (APPROACHING→ONBOARD …) må holde i DWELL_MS før de gjelder; flimmer gir ingen skifte', () => {
    let m = avgjør(null, inn({ aktiv, fase: 'vent' }), NÅ); m = avgjør(m, inn({ aktiv, fase: 'ombord' }), NÅ + 1000); expect(m.situasjon).toBe(S.APPROACHING); expect(m.kandidat).toBe(S.ONBOARD);
    m = avgjør(m, inn({ aktiv, fase: 'vent' }), NÅ + 3000); expect(m.kandidat).toBeNull(); expect(m.situasjon).toBe(S.APPROACHING);   // flimret tilbake: kandidaten er borte
    m = avgjør(m, inn({ aktiv, fase: 'ombord' }), NÅ + 4000); m = avgjør(m, inn({ aktiv, fase: 'ombord' }), NÅ + 4000 + DWELL_MS - 1); expect(m.situasjon).toBe(S.APPROACHING);
    m = avgjør(m, inn({ aktiv, fase: 'ombord' }), NÅ + 4000 + DWELL_MS); expect(m.situasjon).toBe(S.ONBOARD); expect(m.kandidat).toBeNull();
  });
  it('kandidatens klokke nullstilles når målet skifter (TRANSFER → ARRIVING teller fra første tikk på det nye målet)', () => {
    let m = avgjør(null, inn({ aktiv, fase: 'ombord' }), NÅ); m = avgjør(m, inn({ aktiv, fase: 'bytte' }), NÅ + 1000); m = avgjør(m, inn({ aktiv, fase: 'framme' }), NÅ + 1000 + DWELL_MS - 1000);
    expect(m.situasjon).toBe(S.ONBOARD); m = avgjør(m, inn({ aktiv, fase: 'framme' }), NÅ + 1000 + DWELL_MS - 1000 + DWELL_MS); expect(m.situasjon).toBe(S.ARRIVING);
  });
  it('60 posisjonsfikser (kjent god → utløpt → god igjen) gir null situasjonsskifter', () => {
    let m = avgjør(null, inn({ aktiv, fase: 'vent' }), NÅ), skifter = 0; for (let i = 1; i <= 60; i++) { const p = i % 7 === 0 ? pos({ kind: 'gammel', usable: false, grå: true }) : i % 5 === 0 ? pos({ kind: 'unoyaktig' }) : pos(); const n = avgjør(m, inn({ aktiv, fase: 'vent', posisjon: p, bevegelse: i % 2 ? 'moving' : 'unknown' }), NÅ + i * 1000); if (n.situasjon !== m.situasjon) skifter++; m = n; }
    expect(skifter).toBe(0);
  });
  it('ny() gir et tomt utgangspunkt; forrige er aldri mutert', () => {
    const m0 = ny(); expect(m0.situasjon).toBeNull(); const a = avgjør(null, inn(), NÅ), kopi = JSON.stringify(a); avgjør(a, inn({ valgt }), NÅ + 1); expect(JSON.stringify(a)).toBe(kopi);
  });
});
