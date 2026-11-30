/** Lunsjkandidater fra flere søkeområder (src/pakker/lunsj.js): deduplisering, kildeidentitet, åpningstidsdata, telling per område, luftlinje bare som rekkefølge. */
import { describe, it, expect } from 'vitest';
import { slåSammenLunsj, kontrollrekkefølge, normNavn, SAMME_STED_M } from '../../src/pakker/lunsj.js';

const A = { id: 'A', type: 'opplevelse', navn: 'Tur', lat: 59.8, lon: 10.8 }, P1 = { id: 'P1', type: 'holdeplass1', navn: 'Stopp 1', lat: 59.81, lon: 10.81 }, P2 = { id: 'P2', type: 'holdeplass2', navn: 'Stopp 2', lat: 59.9, lon: 10.9 };
const sted = (name, lat, lon, o = {}) => ({ name, lat, lon, ...o });

describe('sammenslåing på tvers av søkeområder', () => {
  it('samme sted (samme OSM-id) funnet fra to områder blir ÉN kandidat som husker begge områdene og begge kilder', () => {
    const r = slåSammenLunsj([{ ...A, steder: [sted('Kafé X', 59.801, 10.801, { osmId: 'n/1' })] }, { ...P1, steder: [sted('Kafé X', 59.801, 10.801, { osmId: 'n/1' })] }]);
    expect(r.kandidater).toHaveLength(1);
    expect(r.kandidater[0].områder.map(o => o.id)).toEqual(['A', 'P1']);
    expect(r.kandidater[0].kilder).toEqual([{ område: 'A', osmId: 'n/1' }, { område: 'P1', osmId: 'n/1' }]);
  });
  it('uten OSM-id: samme normaliserte navn innen 60 m er samme sted; samme navn lenger unna er to', () => {
    const nær = slåSammenLunsj([{ ...A, steder: [sted('Pizzabaren AS', 59.8, 10.8)] }, { ...P1, steder: [sted('pizzabaren', 59.8003, 10.8)] }]);
    expect(nær.kandidater).toHaveLength(1);
    const langt = slåSammenLunsj([{ ...A, steder: [sted('Pizzabaren', 59.8, 10.8)] }, { ...P1, steder: [sted('Pizzabaren', 59.81, 10.81)] }]);
    expect(langt.kandidater).toHaveLength(2); expect(SAMME_STED_M).toBe(60);
  });
  it('ulike steder med ulikt navn slås ikke sammen selv om de ligger ved siden av hverandre', () => {
    expect(slåSammenLunsj([{ ...A, steder: [sted('Kafé A', 59.8, 10.8, { osmId: 'n/1' }), sted('Kafé B', 59.8, 10.8, { osmId: 'n/2' })] }]).kandidater).toHaveLength(2);
  });
  it('åpningstid og OSM-id beholdes fra den kilden som har dem — aldri overskrevet av en som mangler', () => {
    const a = slåSammenLunsj([{ ...A, steder: [sted('K', 59.8, 10.8)] }, { ...P1, steder: [sted('K', 59.8, 10.8, { rawHours: 'Mo-Su 10:00-20:00', osmId: 'w/9' })] }]);
    expect(a.kandidater[0]).toMatchObject({ rawHours: 'Mo-Su 10:00-20:00' }); expect(a.kandidater[0].sted).toMatchObject({ rawHours: 'Mo-Su 10:00-20:00', osmId: 'w/9' });
    const b = slåSammenLunsj([{ ...A, steder: [sted('K', 59.8, 10.8, { rawHours: 'Mo-Su 10:00-20:00', osmId: 'w/9' })] }, { ...P1, steder: [sted('K', 59.8, 10.8)] }]);
    expect(b.kandidater[0]).toMatchObject({ rawHours: 'Mo-Su 10:00-20:00' }); expect(b.kandidater[0].sted.osmId).toBe('w/9');
  });
  it('åpningstid overskrives aldri: ved ulik tekst beholdes den første, og en tom/null fra en annen kilde endrer ingenting', () => {
    const konflikt = slåSammenLunsj([{ ...A, steder: [sted('K', 59.8, 10.8, { rawHours: 'Mo-Su 10:00-20:00' })] }, { ...P1, steder: [sted('K', 59.8, 10.8, { rawHours: 'Mo-Su 08:00-12:00' })] }]);
    expect(konflikt.kandidater[0].rawHours).toBe('Mo-Su 10:00-20:00'); expect(konflikt.kandidater[0].sted.rawHours).toBe('Mo-Su 10:00-20:00');
    for (const tom of [null, '', undefined]) {
      const r = slåSammenLunsj([{ ...A, steder: [sted('K', 59.8, 10.8, { rawHours: 'Mo-Su 10:00-20:00' })] }, { ...P1, steder: [sted('K', 59.8, 10.8, { rawHours: tom })] }]);
      expect(r.kandidater[0].rawHours).toBe('Mo-Su 10:00-20:00');
    }
  });
  it('steder uten navn eller koordinater kastes (ikke gjettet)', () => {
    expect(slåSammenLunsj([{ ...A, steder: [{ name: '', lat: 1, lon: 1 }, { name: 'X', lat: NaN, lon: 1 }, sted('OK', 59.8, 10.8)] }]).kandidater.map(k => k.sted.name)).toEqual(['OK']);
  });
});

describe('rapport: hvor mange kandidater kommer fra hvert søkeområde', () => {
  it('telling per område: funnet, nye og duplikater', () => {
    const r = slåSammenLunsj([
      { ...A, steder: [sted('K1', 59.8, 10.8, { osmId: 'n/1' }), sted('K2', 59.8005, 10.8, { osmId: 'n/2' })] },
      { ...P1, steder: [sted('K2', 59.8005, 10.8, { osmId: 'n/2' }), sted('K3', 59.81, 10.81, { osmId: 'n/3' })] },
      { ...P2, status: 'tom', steder: [] }]);
    expect(r.telling).toEqual([{ id: 'A', type: 'opplevelse', status: 'ok', funnet: 2, nye: 2, duplikater: 0 }, { id: 'P1', type: 'holdeplass1', status: 'ok', funnet: 2, nye: 1, duplikater: 1 }, { id: 'P2', type: 'holdeplass2', status: 'tom', funnet: 0, nye: 0, duplikater: 0 }]);
    expect(r.kandidater).toHaveLength(3);
  });
  it('et område som feilet er feil (ikke tomt), og står i feilOmråder', () => {
    const r = slåSammenLunsj([{ ...A, steder: [sted('K', 59.8, 10.8)] }, { ...P1, status: 'feil', steder: [sted('Skal ikke telle', 59.81, 10.81)] }]);
    expect(r.feilOmråder).toEqual(['P1']); expect(r.telling[1]).toMatchObject({ status: 'feil', funnet: 0 }); expect(r.kandidater).toHaveLength(1);
  });
});

describe('luftlinje er bare kontrollrekkefølge, aldri dokumentert gangtilgang', () => {
  it('kjent åpningstid kontrolleres først, så nærmest (luftlinje); resultatet har ingen gangtid-felt', () => {
    const r = slåSammenLunsj([{ ...A, steder: [sted('Nær uten tider', 59.8001, 10.8, { osmId: 'n/1' }), sted('Lenger med tider', 59.8010, 10.8, { osmId: 'n/2', rawHours: 'Mo-Su 10:00-20:00' })] }]);
    expect(kontrollrekkefølge(r.kandidater).map(k => k.sted.name)).toEqual(['Lenger med tider', 'Nær uten tider']);
    for (const k of r.kandidater) { expect(k).not.toHaveProperty('gåMin'); expect(k).not.toHaveProperty('gangMin'); expect(k.områder[0]).toHaveProperty('distM'); }
  });
  it('normNavn: store/små bokstaver, diakritikk og selskapsendelser', () => { expect(normNavn('Café Åpen AS')).toBe(normNavn('cafe åpen')); });
});
