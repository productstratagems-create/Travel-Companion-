/**
 * Åpningstidstolking for pakker (src/pakker/apning.js): månedsområder, flere ukedagsregler, flere tidsintervaller, komma/semikolon,
 * tid over midnatt, og at et format som ikke kan tolkes sikkert ALDRI blir bekreftet åpent. Original og normalisert tekst beholdes.
 */
import { describe, it, expect } from 'vitest';
import { åpningVedMåltid, tolkÅpning, normaliserÅpning } from '../../src/pakker/apning.js';
import { osloMs, MIN } from '../../src/pakker/tid.js';
import { parseOpeningHours } from '../../src/api/places.js';

// Oslo-veggtid. 5.12.2026 er en lørdag, 6.12. søndag, 7.12. mandag; 9.1.2027 er en lørdag; 4.7.2026 en lørdag.
const T = (å, m, d, h = 12, min = 0) => osloMs(å, m, d, h, min);
const lør = (h, min = 0) => T(2026, 12, 5, h, min), søn = (h, min = 0) => T(2026, 12, 6, h, min), man = (h, min = 0) => T(2026, 12, 7, h, min);
const v = (raw, ms, varMin = 60) => åpningVedMåltid(raw, ms, varMin);

describe('åpen / stengt / stenger for tidlig (hele måltidet vurderes, ikke bare ankomsten)', () => {
  it('åpen gjennom hele måltidet', () => { expect(v('Mo-Su 08:00-22:00', lør(12))).toMatchObject({ status: 'åpen', label: 'åpent til 22:00' }); });
  it('stengt ved ankomst, med neste åpning', () => { expect(v('Mo-Su 18:00-23:00', lør(12))).toMatchObject({ status: 'stengt', label: 'åpner 18:00' }); });
  it('åpent ved ankomst men stenger før måltidet er ferdig', () => {
    const r = v('Mo-Su 08:00-13:00', lør(12, 30));
    expect(r.status).toBe('stenger-for-tidlig'); expect(r.label).toMatch(/stenger 13:00 \(30 min igjen, 60 trengs\)/);
  });
  it('grenseverdier: stenger nøyaktig når måltidet er ferdig = åpent; ett minutt senere = stenger for tidlig', () => {
    expect(v('Mo-Su 08:00-13:00', lør(12, 0)).status).toBe('åpen');
    expect(v('Mo-Su 08:00-13:00', lør(12, 1)).status).toBe('stenger-for-tidlig');
    expect(v('Mo-Su 12:00-20:00', lør(12, 0)).status).toBe('åpen');                 // åpner nøyaktig ved ankomst
    expect(v('Mo-Su 12:00-20:00', lør(11, 59)).status).toBe('stengt');
  });
  it('den vurderte tidsrammen (ankomst → ankomst + måltid) står i resultatet', () => {
    const r = v('Mo-Su 08:00-22:00', lør(12), 45);
    expect(r.vurdert).toEqual({ fra: lør(12), til: lør(12) + 45 * MIN });
  });
  it('24/7', () => { expect(v('24/7', lør(3)).status).toBe('åpen'); });
});

describe('formater som B0 ga «ukjent» på', () => {
  it('komma-skilte regelgrupper: normaliseres, original og normalisert tekst beholdes', () => {
    const raw = 'Mo-Fr 11:00-22:00, Sa-Su 13:00-23:00';
    const r = v(raw, lør(12));
    expect(r).toMatchObject({ status: 'stengt', label: 'åpner 13:00', rå: raw, normalisert: 'Mo-Fr 11:00-22:00; Sa-Su 13:00-23:00' });
    expect(v(raw, lør(13)).status).toBe('åpen'); expect(v(raw, man(12)).status).toBe('åpen');
  });
  it('flere ukedagsregler med semikolon, inkl. off', () => {
    const raw = 'Mo-Fr 08:00-16:00; Sa 10:00-14:00; Su off';
    expect(v(raw, man(10)).status).toBe('åpen'); expect(v(raw, lør(11)).status).toBe('åpen'); expect(v(raw, søn(11)).status).toBe('stengt');
    expect(v(raw, lør(13, 30)).status).toBe('stenger-for-tidlig');
  });
  it('flere tidsintervaller samme dag (lunsjpause)', () => {
    const raw = 'Mo-Su 08:00-12:00,13:00-18:00';
    expect(v(raw, lør(9)).status).toBe('åpen');
    expect(v(raw, lør(12, 30))).toMatchObject({ status: 'stengt', label: 'åpner 13:00' });
    expect(v(raw, lør(11, 30)).status).toBe('stenger-for-tidlig');                    // kryper over pausen: ikke åpent hele måltidet
    expect(v(raw, lør(13)).status).toBe('åpen');
  });
  it('månedsområder: utenfor sesong er stengt (hele uttrykket er forstått), innenfor er åpent', () => {
    const raw = 'Jan-Apr Sa-Su 11:00-16:00';
    expect(v(raw, lør(12))).toMatchObject({ status: 'stengt', rå: raw });             // desember
    expect(v(raw, T(2027, 1, 9, 12)).status).toBe('åpen');                            // lørdag i januar
    expect(v(raw, T(2027, 1, 11, 12)).status).toBe('stengt');                         // mandag i januar: bare helg
  });
  it('månedsområde som går rundt årsskiftet (Nov-Mar) og månedsliste', () => {
    expect(v('Nov-Mar Mo-Su 10:00-16:00', lør(12)).status).toBe('åpen');
    expect(v('Nov-Mar Mo-Su 10:00-16:00', T(2026, 7, 4, 12)).status).toBe('stengt');
    expect(v('Jun,Aug Mo-Su 10:00-16:00', T(2026, 8, 1, 12)).status).toBe('åpen');
    expect(v('Jun,Aug Mo-Su 10:00-16:00', T(2026, 7, 4, 12)).status).toBe('stengt');
  });
  it('månedsregel uten ukedag gjelder alle dager i månedene', () => { expect(v('Dec 10:00-14:00', lør(12)).status).toBe('åpen'); expect(v('Dec 10:00-14:00', lør(15)).status).toBe('stengt'); });
  it('senere regel overstyrer tidligere (OSM)', () => {
    const raw = 'Mo-Su 10:00-18:00; Sa 10:00-14:00';
    expect(v(raw, lør(15)).status).toBe('stengt'); expect(v(raw, man(15)).status).toBe('åpen');
  });
  it('ukedagsområde som går rundt (Fr-Mo) og dag uten regel er stengt', () => {
    expect(v('Fr-Mo 10:00-18:00', lør(12)).status).toBe('åpen'); expect(v('Fr-Mo 10:00-18:00', T(2026, 12, 8, 12)).status).toBe('stengt');   // tirsdag
    expect(v('Mo-Fr 08:00-16:00', lør(12)).status).toBe('stengt');
  });
  it('tid over midnatt: fredagskveld fortsetter på lørdag; lørdagskvelden fortsetter på søndag', () => {
    const raw = 'Fr-Sa 18:00-02:00';
    expect(v(raw, lør(0, 30)).status).toBe('åpen');                                   // 00:30 lørdag: fredagens åpning
    expect(v(raw, lør(23)).status).toBe('åpen');
    expect(v(raw, søn(1, 30)).status).toBe('stenger-for-tidlig');                     // stenger 02:00, måltidet varer til 02:30
    expect(v(raw, søn(12)).status).toBe('stengt');
  });
  it('00:00-24:00 er åpent hele døgnet', () => { expect(v('Mo-Su 00:00-24:00', lør(23, 30)).status).toBe('åpen'); });
});

describe('ukjent format blir aldri bekreftet åpent', () => {
  const UKJENTE = ['Mo-Fr 08:00-17:00; PH off', 'sunrise-sunset', 'Mo-Fr 08:00+', 'Mo-Fr 08:00-17:00 "etter avtale"', 'Dec 24 off', 'Mo-Fr 10:00-12:00; week 1-5 Sa 10:00-12:00',
    'Mo-Fr', 'åpent hver dag', 'Mo-Fr 08:00-17:00; SH off', 'Mo-Su open', 'Mo-Fr 25:00-26:00', 'Mo-Fr 08:75-17:00', 'Mo-Fr 10:00-10:00', 'mo-fr 08:00-17:00', 'Mo-Fr 08:00-17:00 || "ring"'];
  it.each(UKJENTE)('«%s» → ukjent (FORMAT), original beholdt, ikke åpent', raw => {
    for (const ms of [lør(12), man(10), søn(15)]) {
      const r = v(raw, ms);
      expect(r.status, raw).toBe('ukjent'); expect(r.årsak).toBe('FORMAT'); expect(r.rå).toBe(raw); expect(r.ukjentUttrykk).toBeTruthy();
    }
  });
  it('manglende tekst er ukjent (MANGLER), ikke tolket', () => {
    for (const raw of [undefined, null, '', '   ']) expect(v(raw, lør(12))).toMatchObject({ status: 'ukjent', årsak: 'MANGLER', label: 'åpningstid ukjent' });
  });
  it('ett ukjent uttrykk i en ellers kjent streng gjør HELE strengen ukjent (ikke delvis «åpent»)', () => {
    const r = v('Mo-Su 08:00-22:00; PH off', lør(12));
    expect(r.status).toBe('ukjent'); expect(r.ukjentUttrykk).toBe('PH off');
  });
  it('tolkÅpning peker ut uttrykket som ikke kunne tolkes', () => { expect(tolkÅpning('Mo-Fr 08:00-17:00; sunrise-sunset')).toMatchObject({ ok: false, årsak: 'FORMAT', uttrykk: 'sunrise-sunset' }); });
});

describe('normalisering rører bare det utvetydige', () => {
  it('komma mellom tidsintervaller og mellom ukedager røres ikke; en-dash blir bindestrek', () => {
    expect(normaliserÅpning('Mo-Su 08:00-12:00,13:00-18:00')).toBe('Mo-Su 08:00-12:00,13:00-18:00');
    expect(normaliserÅpning('Mo,We 10:00-12:00')).toBe('Mo,We 10:00-12:00');
    expect(normaliserÅpning('Mo–Fr 08:00–16:00')).toBe('Mo-Fr 08:00-16:00');
    expect(normaliserÅpning('Mo-Fr 08:00-16:00, Sa off')).toBe('Mo-Fr 08:00-16:00; Sa off');
    expect(normaliserÅpning('Mo-Fr 08:00-16:00, Jun-Aug Sa 10:00-14:00')).toBe('Mo-Fr 08:00-16:00; Jun-Aug Sa 10:00-14:00');
  });
  it('ingen normalisert tekst i resultatet når teksten alt var på normalform', () => { expect(v('Mo-Su 08:00-22:00', lør(12)).normalisert).toBeUndefined(); });
});

describe('regresjon: den eksisterende globale parseOpeningHours() er uendret (og bruker de samme tilfellene som begrensning)', () => {
  const lørKl = (h, m = 0) => new Date(2026, 11, 5, h, m);          // lokal veggtid
  it('enkle tilfeller som før', () => {
    expect(parseOpeningHours('Mo-Su 08:00-22:00', lørKl(12))).toMatchObject({ isOpen: true, label: 'til 22:00', openMins: 480, closeMins: 1320 });
    expect(parseOpeningHours('Mo-Su 18:00-23:00', lørKl(12))).toMatchObject({ isOpen: false, label: 'åpner 18:00' });
    expect(parseOpeningHours('Mo-Fr 08:00-16:00; Su off', new Date(2026, 11, 6, 12))).toMatchObject({ isOpen: false, label: 'stengt' });
    expect(parseOpeningHours('24/7')).toMatchObject({ isOpen: true, label: 'åpent 24/7' });
    expect(parseOpeningHours(null)).toBeNull();
  });
  it('de dokumenterte begrensningene (månedsområde, komma-regelgrupper) gir fortsatt null — pakkenes tolker er en isolert utvidelse', () => {
    expect(parseOpeningHours('Jan-Apr Sa-Su 11:00-16:00', lørKl(12))).toBeNull();
    expect(parseOpeningHours('Mo-Fr 11:00-22:00, Sa-Su 13:00-23:00', lørKl(12))).toBeNull();
  });
});
