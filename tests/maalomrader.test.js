import { describe, it, expect } from 'vitest';
import { målområder, OMR_ADMIN_MAKS } from '../src/maalomrader.js';
// Stenbråtveien 81D. Rekonstruerte retninger som ikke går mot sentrum.
const HER = { lat: 59.8552, lon: 10.8322 };
const s = (name, lat, lon) => ({ name, lat, lon });
const HOLMLIA = s('Holmlia stasjon', 59.8355, 10.7945), KOLBOTN = s('Kolbotn stasjon', 59.8106, 10.8000);
const LØRENSKOG = s('Lørenskog sentrum', 59.9270, 10.9640), MORTENSRUD = s('Mortensrud', 59.8497, 10.8292);
const LJAN = s('Ljan', 59.8350, 10.7980), BØLER = s('Bøler', 59.8840, 10.8450);
const dirs = [
  { frontText: 'Holmlia', key: '73H', stopp: [MORTENSRUD, LJAN, HOLMLIA] },
  { frontText: 'Kolbotn', key: '72K', stopp: [MORTENSRUD, LJAN, KOLBOTN] },
  { frontText: 'Lørenskog', key: '300L', stopp: [BØLER, LØRENSKOG] },
];
const kjør = d => målområder(d, HER, x => x.stopp, x => x.key);
describe('målområder (v1.218.213)', () => {
  it('før-bildet: «andre retninger» blir delt — sørvest og nordøst er to valg', () => {
    const o = kjør(dirs);
    expect(o.length).toBe(2);
    const lør = o.find(x => x.nøkler.has('300L')), sør = o.find(x => x.nøkler.has('73H'));
    expect(lør).not.toBe(sør);
    expect(sør.nøkler.has('72K')).toBe(true);
  });
  it('hver retning i nøyaktig ett område', () => {
    const o = kjør(dirs);
    dirs.forEach(d => expect(o.filter(x => x.nøkler.has(d.key))).toHaveLength(1));
  });
  it('navnet: målene når de er få, ellers stoppet de har felles', () => {
    const o = kjør(dirs);
    expect(o.find(x => x.nøkler.has('73H')).tekst).toBe('mot Holmlia · Kolbotn');   // v1.218.245: korte navn
    // Flere enn to mål: stoppet de har felles.
    const tre = kjør([...dirs, { frontText: 'Ski', key: '500S', stopp: [MORTENSRUD, LJAN, s('Ski', 59.719, 10.835)] }]);
    expect(tre.find(x => x.nøkler.has('73H')).tekst).toBe('mot Ljan');
    expect(o.find(x => x.nøkler.has('300L')).tekst).toBe('mot Lørenskog');
  });
  it('alt går samme vei: ingen deling', () => {
    expect(kjør(dirs.slice(0, 2))).toEqual([]);
  });
});
import { readFileSync } from 'node:fs';
import { filtrerRetning } from '../src/views/auto.js';
describe('koblingen (v1.218.213)', () => {
  it('filteret slipper bare områdets retninger gjennom — lista og kartet (_iRetning)', () => {
    const d = [{ k: 'a' }, { k: 'b' }];
    expect(filtrerRetning(d, 'omr:X', () => null, () => false, x => (x.k === 'a' ? 'omr:X' : 'omr:Y'))).toEqual([{ k: 'a' }]);
  });
  it('knappene får områdene når «andre» kan deles', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/const knappValg = \(_atOmr\.length \? \['alle', 'mot', 'hjem', \.\.\._atOmr\.map\(o => o\.id\)\] : AT_RETNINGER\)/);   // v1.218.282: valg uten linjer står ikke
    expect(a).toMatch(/d => _atOmrAv\.get\(_omrNøkkel\(d\)\) \|\| null\);/);
  });
});

// ── Målområder for hele Norge (v1.218.444): kommune og fylke som skala ──────────────────────────────────────────────
describe('målområder med stedsinfo: kommune og fylke utenfor nærområdet', () => {
  const OSLO = { lat: 59.8552, lon: 10.8322, kommune: 'Oslo', kommuneNr: '0301', fylke: 'Oslo', fylkeNr: '03' };
  const info = {
    '73H': { lat: 59.8355, lon: 10.7945, kommune: 'Oslo', kommuneNr: '0301', fylke: 'Oslo', fylkeNr: '03' },          // lokalt
    '72K': { lat: 59.8106, lon: 10.8000, kommune: 'Nordre Follo', kommuneNr: '3207', fylke: 'Akershus', fylkeNr: '32' }, // 5 km: lokalt (< 15 km)
    '400D': { lat: 59.744, lon: 10.204, kommune: 'Drammen', kommuneNr: '3005', fylke: 'Buskerud', fylkeNr: '33' },     // 47 km: regionalt
    '401D': { lat: 59.744, lon: 10.204, kommune: 'Drammen', kommuneNr: '3005', fylke: 'Buskerud', fylkeNr: '33' },
    '500B': { lat: 60.39, lon: 5.32, kommune: 'Bergen', kommuneNr: '4601', fylke: 'Vestland', fylkeNr: '46' },         // 305 km: nasjonalt
  };
  const retn = (key, front, ...stopp) => ({ key, frontText: front, stopp });
  const D = [retn('73H', 'Holmlia', MORTENSRUD, LJAN, HOLMLIA), retn('72K', 'Kolbotn', MORTENSRUD, LJAN, KOLBOTN),
    retn('400D', 'Drammen', MORTENSRUD, s('Drammen stasjon', 59.744, 10.204)), retn('401D', 'Drammen', MORTENSRUD, s('Drammen stasjon', 59.744, 10.204)),
    retn('500B', 'Bergen', MORTENSRUD, s('Bergen stasjon', 60.39, 5.32))];
  const kjørMed = (d, i = x => info[x.key] || null) => målområder(d, OSLO, x => x.stopp, x => x.key, i);

  it('REPRODUKSJON: uten stedsinfo er svaret som før (Drammen og Bergen finnes ikke som områder)', () => {
    const uten = målområder(D, OSLO, x => x.stopp, x => x.key);
    expect(uten.some(o => o.id.startsWith('omr:k:') || o.id.startsWith('omr:f:'))).toBe(false);
  });
  it('regionalt grupperes etter kommune, nasjonalt etter fylke, med nummer som id', () => {
    const o = kjørMed(D);
    const k = o.find(x => x.id === 'omr:k:3005'), f = o.find(x => x.id === 'omr:f:46');
    expect(k).toMatchObject({ navn: 'Drammen', tekst: 'mot Drammen', skala: 'kommune' }); expect([...k.nøkler].sort()).toEqual(['400D', '401D']);
    expect(f).toMatchObject({ navn: 'Vestland', tekst: 'mot Vestland', skala: 'fylke' }); expect([...f.nøkler]).toEqual(['500B']);
  });
  it('kommune-/fylkesområder har `fjern` (endestopp), så «kombinasjoner i området» og proben virker som for lokale', () => {
    const o = kjørMed(D);
    expect(o.find(x => x.id === 'omr:k:3005').fjern).toMatchObject({ lat: 59.744, lon: 10.204 });
    expect(o.find(x => x.id === 'omr:f:46').fjern).toMatchObject({ lat: 60.39, lon: 5.32 });
  });
  it('nærområdet er som før (lokale sektorer), og hver retning er i høyst ett område', () => {
    const o = kjørMed(D);
    expect(o.filter(x => x.skala === 'lokal').length).toBe(0);                       // bare to lokale retninger i samme sektor: ingen deling
    D.forEach(d => expect(o.filter(x => x.nøkler.has(d.key)).length).toBeLessThanOrEqual(1));
  });
  it('samme navn i to fylker er to områder (nummer, ikke navn)', () => {
    const v = [retn('1', 'Våler', MORTENSRUD, s('Våler', 59.5, 10.8)), retn('2', 'Våler', MORTENSRUD, s('Våler', 60.68, 11.84))];
    const i = { 1: { lat: 59.5, lon: 10.8, kommune: 'Våler', kommuneNr: '3019', fylke: 'Østfold', fylkeNr: '31' }, 2: { lat: 60.68, lon: 11.84, kommune: 'Våler', kommuneNr: '3420', fylke: 'Innlandet', fylkeNr: '34' } };
    const o = målområder(v, OSLO, x => x.stopp, x => x.key, x => i[x.key]);
    const a = o.find(x => x.id === 'omr:k:3019');
    expect([...a.nøkler]).toEqual(['1']);                          // med navn som nøkkel ville begge Våler havnet i samme område
  });
  it('mangler stedsinfo for en retning, faller den tilbake til lokal oppførsel', () => {
    const o = kjørMed(D, x => (x.key === '500B' ? null : info[x.key]));
    expect(o.some(x => x.id === 'omr:f:46')).toBe(false);
  });
  it('ett område per skala: det beste kommuneområdet og det beste fylkesområdet', () => {
    expect(OMR_ADMIN_MAKS).toBe(2);
    const mange = [...D, retn('600X', 'X', MORTENSRUD, s('Ski', 59.719, 10.835)), retn('601Y', 'Y', MORTENSRUD, s('Moss', 59.434, 10.658))];
    const i = { ...info, '600X': { lat: 59.719, lon: 10.835, kommune: 'Nordre Follo', kommuneNr: '3207', fylke: 'Akershus', fylkeNr: '32' }, '601Y': { lat: 59.434, lon: 10.658, kommune: 'Moss', kommuneNr: '3002', fylke: 'Østfold', fylkeNr: '31' } };
    const o = kjørMed(mange, x => i[x.key] || null).filter(x => x.skala !== 'lokal');
    expect(o.map(x => x.skala).sort()).toEqual(['fylke', 'kommune']);
    expect(o.find(x => x.skala === 'kommune').id).toBe('omr:k:3005');   // Drammen har to retninger, de andre én
  });
});

describe('koblingen i Auto-tavla (v1.218.444)', () => {
  const kode = readFileSync('src/views/auto.js', 'utf8');
  it('områdene regnes med stedsinfo og på nytt når den kommer', () => {
    expect(kode).toMatch(/områderFor\(andre, herMed, [^\n]*_omrNøkkel, stedsinfoFor\)/);
    expect(kode).toMatch(/_sikreStedsinfo\(ender\.map\(e => e && e\.id\), here\)/);
    expect(kode).toMatch(/ender\.map\(e => \(e && _stedsinfo\.get\(e\.id\) \? 1 : 0\)\)/);
  });
});

describe('regresjon: ingen retning mister områdene sine (v1.218.444)', () => {
  // Oslo S med ti lange linjer. FØR RETTELSEN tok de to nærmeste kommunene alle plassene og åtte av ti retninger sto uten område i det hele tatt.
  const HER = { lat: 59.9111, lon: 10.7528, kommune: 'Oslo', kommuneNr: '0301', fylke: 'Oslo', fylkeNr: '03' };
  const m = (n, lat, lon, kommune, kommuneNr, fylke, fylkeNr) => ({ n, lat, lon, kommune, kommuneNr, fylke, fylkeNr });
  const mål = [m('Drammen', 59.744, 10.204, 'Drammen', '3005', 'Buskerud', '33'), m('Kongsberg', 59.668, 9.65, 'Kongsberg', '3006', 'Buskerud', '33'),
    m('Lillestrøm', 59.956, 11.049, 'Lillestrøm', '3205', 'Akershus', '32'), m('Eidsvoll', 60.33, 11.26, 'Eidsvoll', '3240', 'Akershus', '32'),
    m('Moss', 59.434, 10.658, 'Moss', '3002', 'Østfold', '31'), m('Halden', 59.123, 11.387, 'Halden', '3101', 'Østfold', '31'),
    m('Bergen', 60.39, 5.32, 'Bergen', '4601', 'Vestland', '46'), m('Trondheim', 63.436, 10.399, 'Trondheim', '5001', 'Trøndelag', '50'),
    m('Skøyen', 59.922, 10.678, 'Oslo', '0301', 'Oslo', '03'), m('Ski', 59.7195, 10.8355, 'Nordre Follo', '3207', 'Akershus', '32')];
  const dirs = mål.map((x, i) => ({ key: 'L' + i, frontText: x.n, stopp: [{ name: 'Mellom', lat: (HER.lat + x.lat) / 2, lon: (HER.lon + x.lon) / 2 }, { name: x.n + ' stasjon', lat: x.lat, lon: x.lon }], info: x }));
  it('alle ti retninger har et område, og kommune- og fylkesområdet kommer i tillegg', () => {
    const o = målområder(dirs, HER, d => d.stopp, d => d.key, d => d.info);
    const dekket = new Set(o.flatMap(x => [...x.nøkler]));
    expect(dirs.filter(d => !dekket.has(d.key)).map(d => d.frontText)).toEqual([]);
    expect(o.some(x => x.skala === 'kommune') && o.some(x => x.skala === 'fylke')).toBe(true);
    dirs.forEach(d => expect(o.filter(x => x.nøkler.has(d.key))).toHaveLength(1));
  });
  it('uten stedsinfo er svaret identisk med det gamle', () => {
    expect(målområder(dirs, HER, d => d.stopp, d => d.key).map(x => x.id)).toEqual(målområder(dirs, HER, d => d.stopp, d => d.key, null).map(x => x.id));
  });
});
