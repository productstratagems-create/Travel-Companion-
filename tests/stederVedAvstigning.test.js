import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { stederVedAvstigningHtml, avstigningAnker, tallPerGruppe, AV_HENT_MAKS } from '../src/ui/stederVedAvstigning.js';
const auto = readFileSync('src/views/auto.js', 'utf8'), av = readFileSync('src/avstigningsvalg.js', 'utf8');
const anker = { id: 'x', name: 'Prinsens gate', lat: 63.43, lon: 10.39 };
const st = [{ gruppe: 'bar' }, { gruppe: 'bar' }, { gruppe: 'bar' }, { gruppe: 'kaffe' }, { gruppe: 'kaffe' }, { gruppe: 'mat' }];
describe('steder ved avstigningen (v1.218.706)', () => {
  it('tall per valgt gruppe, bare det som er valgt', () => {
    expect(tallPerGruppe(st, ['bar', 'kaffe'])).toEqual([{ kort: 'kaffe', n: 2 }, { kort: 'bar', n: 3 }]);
  });
  it('linja sier tall ved avstigningen', () => {
    const h = stederVedAvstigningHtml({ anker, valgte: ['bar', 'kaffe'], v: { status: 'ok', steder: st } });
    expect(h).toContain('ved Prinsens gate'); expect(h).toContain('bar 3'); expect(h).toContain('kaffe 2'); expect(h).not.toContain('mat');
  });
  it('ikke valgt / ukjent avstigning → ingenting', () => {
    expect(stederVedAvstigningHtml({ anker, valgte: [], v: { status: 'ok', steder: st } })).toBe('');
    expect(stederVedAvstigningHtml({ anker: null, valgte: ['bar'], v: { status: 'ok', steder: st } })).toBe('');
  });
  it('«henter», «ingen funnet» og «kunne ikke hente» sies hver for seg', () => {
    expect(stederVedAvstigningHtml({ anker, valgte: ['bar'], v: null })).toContain('henter');
    expect(stederVedAvstigningHtml({ anker, valgte: ['bar'], v: { status: 'tom', steder: [] } })).toContain('ingen bar funnet');
    const f = stederVedAvstigningHtml({ anker, valgte: ['bar'], v: { status: 'feil', grunn: 'tidsavbrudd' } });
    expect(f).toContain('kunne ikke hente'); expect(f).toContain('tidsavbrudd'); expect(f).not.toContain('ingen bar funnet');
  });
  it('anker krever koordinater; navnet escapes', () => {
    expect(avstigningAnker({ navn: 'A' })).toBeNull(); expect(avstigningAnker({ navn: 'A', lat: 1, lon: 2 }).name).toBe('A');
    expect(stederVedAvstigningHtml({ anker: { ...anker, name: '<b>' }, valgte: ['bar'], v: null })).not.toContain('<b>');
  });
  it('tak på hentinger', () => { expect(AV_HENT_MAKS).toBe(3); });
  it('kilde: sentrumAvstigning gir koordinater; auto.js henter bare med valgt gruppe og kjent avstigning', () => {
    expect(av).toContain('lat:'); expect(auto).toContain('avstigningAnker(_avFokus)');
    expect(auto).toMatch(/_avSteder = [^\n]*stederVedAvstigningHtml\(/);
    expect(auto).toContain('_stederVedAvHent(');
  });
});
import { avstigningMål } from '../src/avstigningsvalg.js';
describe('koordinater følger avstigningen', () => {
  it('avstigningMål tar med lat/lon når anbefalingen har dem', () => {
    expect(avstigningMål({ status: 'avvik', anbefalt: { name: 'A', framme: 1, lat: 63.4, lon: 10.4 } })).toMatchObject({ lat: 63.4, lon: 10.4 });
  });
});
import { stederPanelStatusHtml, utenTallTekst } from '../src/ui/stederVedAvstigning.js';
describe('panelets eget svar (v1.218.707)', () => {
  it('ingenting valgt: sier hva valget gjør', () => { expect(stederPanelStatusHtml({ valgte: [] })).toContain('Velg hva du leter etter'); });
  it('tall ved stoppet + «vis på kartet»', () => {
    const h = stederPanelStatusHtml({ valgte: ['bar', 'kaffe'], v: { status: 'ok', steder: st }, anker });
    expect(h).toContain('Ved Prinsens gate: kaffe 2 · bar 3'); expect(h).toContain('data-steder-kart="1"');
  });
  it('henter / ingen funnet / feil hver for seg, uten kartknapp', () => {
    expect(stederPanelStatusHtml({ valgte: ['bar'], v: null, anker })).toContain('henter steder ved Prinsens gate');
    const tom = stederPanelStatusHtml({ valgte: ['bar'], v: { status: 'tom', steder: [] }, anker });
    expect(tom).toContain('ingen bar funnet ved Prinsens gate i OpenStreetMap'); expect(tom).not.toContain('data-steder-kart');
    const f = stederPanelStatusHtml({ valgte: ['bar'], v: { status: 'feil', grunn: 'tidsavbrudd' }, anker });
    expect(f).toContain('kunne ikke hente steder ved Prinsens gate (tidsavbrudd)'); expect(f).not.toContain('ingen bar funnet');
  });
  it('avstigningslinja legges under; én definisjon av ordene', () => {
    expect(stederPanelStatusHtml({ valgte: ['bar'], v: null, anker, avLinje: '<i>AV</i>' })).toContain('<i>AV</i>');
    expect(utenTallTekst({ status: 'ok', steder: st }, ['bar'], '')).toBeNull();
  });
  it('kilde: panelet bruker statusfunksjonen, chips har tall, og kartknappen sentrerer på nærhetstrinnet', () => {
    expect(auto).toContain('stederPanelStatusHtml({'); expect(auto).toContain('data-steder-kart');
    expect(auto).toMatch(/\[data-steder-kart\][\s\S]{0,400}ZOOM_TRINN\.NÆRHET/);
    expect(auto).toContain('class="mode-pill-n"');
  });
});
