/** Opplevelsene ved målet som lenker til detaljark (v1.218.681). */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { arkDataFor, opplevelserForPanel } from '../src/opplevelserVedMål.js';

const rute = { navn: 'Kystruta', lat: 63.4, lon: 10.4, luft: 40, kat: [], under: ['sykkelrute'], kilder: [{ kilde: 'turrute' }], rute: { type: 'Sykkelrute', betydning: '1' } };
const kafé = { navn: 'Sit Kafe Øya', lat: 63.41, lon: 10.41, luft: 610, kat: [], under: ['spisested'], kilder: [{ kilde: 'wikidata' }, { kilde: 'miljodir' }, { kilde: 'wikidata' }], wikiTittel: 'Sit_Kafe', qid: 'Q1' };

describe('arkDataFor', () => {
  it('typelinje med avstand, kilder uten dubletter, koordinat og kartlenke', () => {
    const a = arkDataFor(kafé);
    expect(a).toMatchObject({ navn: 'Sit Kafe Øya', etikett: 'spisested · ca. 600 m', fakta: ['Wikidata', 'Miljødirektoratet'], gåMin: null, oppholdMin: null, åpning: null, wikiTittel: 'Sit_Kafe', qid: 'Q1', koordinat: { lat: 63.41, lon: 10.41 } });
    expect(a.kartLenke.href).toMatch(/^https:\/\//);
  });
  it('rute: «ved stoppet», uten wiki/bilde → null; uten koordinat ingen kartlenke', () => {
    expect(arkDataFor(rute).etikett).toContain('ved stoppet'); expect(arkDataFor(rute).wikiTittel).toBe(null);
    expect(arkDataFor({ ...kafé, lat: undefined })).toMatchObject({ koordinat: null, kartLenke: null });
  });
  it('panelradene bærer arkdata i samme rekkefølge', () => {
    const p = opplevelserForPanel({ liste: [{ ...kafé, luft: 600 }, { ...rute, luft: 40 }], status: {} });
    expect(p.rader.map(r => r.ark.navn)).toEqual(['Kystruta', 'Sit Kafe Øya']);
  });
});
describe('kilde', () => {
  it('rader er knapper med indeks, og klikk åpner arket', () => {
    const s = readFileSync('src/views/selected.js', 'utf8');
    expect(s).toContain("oppRadHtml(r, i, 'data-opp-sted')"); expect(readFileSync('src/ui/opplevelserRad.js', 'utf8')).toContain('class="sv-opp-lenke" \' + attr');
    expect(s).toContain("import('./utflukt/opplevelseark.js')");
    expect(s).toContain("handling: 'opplevelser-sted'");
  });
});
