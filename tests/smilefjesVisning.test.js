/** Smilefjes som Mattilsynet viser dem, med dato (v1.218.683). */
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { datoNorsk, smilefjesInfo, smilefjesSvg, SMIL_FARGE, GAMMELT_MS } from '../src/smilefjesVisning.js';
import { opplevelserForPanel, arkDataFor, erSpisested } from '../src/opplevelserVedMål.js';
import { slåSammen } from '../src/opplevelser.js';
import { byggOpplevelseArk } from '../src/views/utflukt/opplevelseark.js';

const NÅ = Date.UTC(2026, 11, 25);
const kafé = (sf, extra = {}) => ({ navn: 'Sit Kafe Øya', lat: 63.4, lon: 10.4, luft: 600, under: ['spisested'], kat: [], kilder: [{ kilde: 'smilefjes' }], smilefjes: sf, ...extra });

describe('smilefjesInfo', () => {
  it('dato norsk; farge per ord; ferskt tilsyn er ikke «gammelt»', () => {
    expect(datoNorsk('2025-03-12')).toBe('12.03.2025'); expect(datoNorsk('x')).toBe(null);
    const i = smilefjesInfo({ ord: 'glad', dato: '2025-03-12' }, NÅ);
    expect(i).toMatchObject({ ord: 'glad', farge: SMIL_FARGE.glad, dato: '12.03.2025', gammelt: false, tekst: 'tilsyn 12.03.2025' }); expect(i.aria).toBe('Smilefjes: glad, tilsyn 12.03.2025');
    expect(smilefjesInfo({ ord: 'strek', dato: '2025-03-12' }, NÅ).farge).toBe(SMIL_FARGE.strek); expect(smilefjesInfo({ ord: 'sur', dato: '2025-03-12' }, NÅ).farge).toBe(SMIL_FARGE.sur);
  });
  it('eldre enn to år sies; akkurat to år er ikke gammelt', () => {
    expect(smilefjesInfo({ ord: 'glad', dato: '2022-03-12' }, NÅ)).toMatchObject({ gammelt: true, tekst: 'tilsyn 12.03.2022 · eldre enn 2 år' });
    expect(smilefjesInfo({ ord: 'glad', dato: '2023-12-01' }, NÅ).gammelt).toBe(true);   // 3 år
    const grense = new Date(NÅ - GAMMELT_MS).toISOString().slice(0, 10);
    expect(smilefjesInfo({ ord: 'glad', dato: grense }, NÅ).gammelt).toBe(false);
  });
  it('mangler eller ukjent ord: «ikke tilsyn funnet», aldri et glad ansikt', () => {
    for (const s of [null, undefined, {}, { ord: 'ikke vurdert', dato: '2025-01-01' }]) expect(smilefjesInfo(s, NÅ)).toMatchObject({ mangler: true, tekst: 'ikke tilsyn funnet', farge: null });
  });
});
describe('smilefjesSvg', () => {
  it('ulik munn per ord, farge og aria; mangler → grå med ?', () => {
    const g = smilefjesSvg(smilefjesInfo({ ord: 'glad', dato: '2025-03-12' }, NÅ)), st = smilefjesSvg(smilefjesInfo({ ord: 'strek', dato: '2025-03-12' }, NÅ)), su = smilefjesSvg(smilefjesInfo({ ord: 'sur', dato: '2025-03-12' }, NÅ)), m = smilefjesSvg(smilefjesInfo(null, NÅ));
    expect(new Set([g, st, su]).size).toBe(3); expect(g).toContain(SMIL_FARGE.glad); expect(g).toContain('Q9 14.5'); expect(su).toContain('Q9 10.5'); expect(st).toContain('H11.5');
    expect(g).toContain('aria-label="Smilefjes: glad, tilsyn 12.03.2025"'); expect(m).toContain('#8a93a3'); expect(m).toContain('>?<');
  });
});
describe('panel og ark', () => {
  it('spisested får smilefjes i raden; andre får ingen', () => {
    const p = opplevelserForPanel({ liste: [kafé({ ord: 'glad', dato: '2025-03-12' }), { navn: 'Fossen', lat: 63.4, lon: 10.4, luft: 100, under: ['foss'], kat: [], kilder: [{ kilde: 'wikidata' }] }], status: {} });
    const k = p.rader.find(r => r.navn === 'Sit Kafe Øya'), f = p.rader.find(r => r.navn === 'Fossen');
    expect(k.smil).toMatchObject({ ord: 'glad', dato: '12.03.2025' }); expect(f.smil).toBe(null);
    expect(erSpisested({ under: ['spisested'], kilder: [] })).toBe(true); expect(arkDataFor(kafé({ ord: 'sur', dato: '2025-03-12' })).smilefjes.ord).toBe('sur'); expect(arkDataFor({ navn: 'F', lat: 1, lon: 1, luft: 1, under: ['foss'], kilder: [] }).smilefjes).toBe(null);
  });
  it('spisested uten tilsyn: «ikke tilsyn funnet»', () => { expect(arkDataFor(kafé(null)).smilefjes).toMatchObject({ mangler: true }); });
  it('tilsynet overlever sammenslåing med en annen kilde (samme navn)', () => {
    const r = slåSammen([{ kilde: 'wikidata', sid: 'Q1', navn: 'Sit Kafe Øya', lat: 63.4, lon: 10.4, kat: [], sitelinks: 3 }, { kilde: 'smilefjes', sid: 's', navn: 'Sit Kafe Øya', lat: 63.4, lon: 10.4, kat: [], smilefjes: { ord: 'glad', dato: '2025-03-12' } }], { lat: 63.4, lon: 10.4 });
    expect(r[0].smilefjes).toMatchObject({ ord: 'glad' });
  });
  it('arket viser smilefjes + dato (uten for andre ark)', () => {
    const rot = document.createElement('div'); document.body.append(rot);
    byggOpplevelseArk(document, rot, { ...arkDataFor(kafé({ ord: 'glad', dato: '2025-03-12' })), fakta: [] }, {});
    expect(rot.querySelector('.uf-ark-smil svg.smil')).not.toBe(null); expect(rot.querySelector('.uf-ark-smil').textContent).toContain('tilsyn 12.03.2025');
    const rot2 = document.createElement('div'); byggOpplevelseArk(document, rot2, { ...arkDataFor(kafé(null)), smilefjes: null, fakta: [] }, {}); expect(rot2.querySelector('.uf-ark-smil')).toBe(null);
  });
  it('kilde: raden tegner smilefjeset', () => { expect(readFileSync('src/ui/opplevelserRad.js', 'utf8')).toContain('smilefjesSvg(r.smil)'); });
});
