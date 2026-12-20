import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { normaliserLogg, tikkAktiv, avgjørUtfall, rydd, sammendrag, sammendragTekst, MAKS_POSTER, UTFALL_VENT_MS, LAGRING_DAGER, VIST_MIN_MS } from '../src/anbefalingsregnskap.js';
// SIMULERTE scenarioer (konstruerte forløp) — dokumenterer logikken, IKKE faktisk brukeradferd.
const T = Date.parse('2026-12-19T15:00:00+01:00');
const AVG = T + 5 * 60000;
const anb = (turId, avgangMs = AVG, info = {}) => ({ turId, avgangMs, info: { gåOm: 2, gangMin: 1, gjennomførbar: true, ...info } });
/** Spill av en sekvens av [sekunder, anbefaling|null, gpsOk]. */
function spill(steg, logg = [], aktiv = null) {
  for (const [sek, a, gps = true] of steg) { const r = tikkAktiv({ aktiv, logg, nå: T + sek * 1000, anb: a, gpsOk: gps }); aktiv = r.aktiv; logg = r.logg; }
  return { aktiv, logg };
}
const hvert = (fra, til, a, gps = true) => { const o = []; for (let s = fra; s <= til; s += 5) o.push([s, a, gps]); return o; };

describe('registrering: ny, oppdatert, samme', () => {
  it('samme tur som oppdateres hvert sekund = ÉN anbefaling (ikke duplisert)', () => {
    const { logg } = spill([...hvert(0, 60, anb('A')), [61, null]]);
    expect(logg).toHaveLength(1); expect(logg[0].aktivMs).toBeGreaterThanOrEqual(55000);
  });
  it('realtid endrer avgangen: oppdatering av samme anbefaling, teller oppdateringer', () => {
    const steg = [...hvert(0, 30, anb('A')), ...hvert(35, 60, anb('A', AVG + 60000, { gåOm: 3 })), [61, null]];
    const { logg } = spill(steg); expect(logg).toHaveLength(1); expect(logg[0].oppdateringer).toBeGreaterThan(0); expect(logg[0].avgangMs).toBe(AVG + 60000);
  });
  it('en annen tur tar over (brukeren står stille eller går): forrige er «erstattet», ny logges separat', () => {
    const { logg } = spill([...hvert(0, 30, anb('A')), ...hvert(35, 80, anb('B')), [81, null]]);
    expect(logg.map(p => p.turId)).toEqual(['A', 'B']); expect(logg[0].erstattetAv).toBe('B'); expect(logg[1].erstattetAv).toBeNull();
  });
  it('under 10 s teller ikke som anbefaling (men aktivMs/varighet logges for de som gjør)', () => {
    expect(spill([...hvert(0, 5, anb('A')), [6, anb('B')], ...hvert(7, 40, anb('B')), [41, null]]).logg.map(p => p.turId)).toEqual(['B']);
    expect(VIST_MIN_MS).toBe(10000);
  });
  it('taket og ingen koordinater i posten', () => {
    let logg = [];
    for (let i = 0; i < MAKS_POSTER + 30; i++) logg = spill([...hvert(0, 20, anb('T' + i, AVG + i)), [21, null]], logg).logg;
    expect(logg).toHaveLength(MAKS_POSTER); expect(JSON.stringify(logg)).not.toMatch(/"lat"|"lon"|latitude|longitude/);
  });
});

const post = (utfallsgrunnlag = {}, turId = 'A') => ({ id: turId + '|0', turId, avgangMs: AVG, vistMs: T, aktivMs: 60000, oppdateringer: 0, info: { linje: '74' }, gjennomførbarSist: true, gpsVedAvgang: true, erstattetAv: null, utfall: null, ...utfallsgrunnlag });
const NÅ = AVG + UTFALL_VENT_MS + 1000;
describe('utfall: sannsynlig, med kilde/konfidens/begrunnelse — aldri «tok du»', () => {
  it('ombord på anbefalt tur → fulgt-sannsynlig (høy konfidens ved sikker/valgt, middels ved tolket)', () => {
    const [a] = avgjørUtfall([post()], { nå: NÅ, ombordSett: [{ turId: 'A', tid: AVG, kilde: 'sikker' }] });
    expect(a.utfall).toMatchObject({ kategori: 'fulgt-sannsynlig', konfidens: 'høy' }); expect(a.utfall.begrunnelse).toBeTruthy(); expect(a.utfall.kilde).toContain('ombord-tolkning');
    expect(avgjørUtfall([post()], { nå: NÅ, ombordSett: [{ turId: 'A', tid: AVG, kilde: 'tolket' }] })[0].utfall.konfidens).toBe('middels');
  });
  it('ombord på en annen linje → annet-sannsynlig (lav konfidens når bare tolket)', () => {
    expect(avgjørUtfall([post()], { nå: NÅ, ombordSett: [{ turId: 'B', tid: AVG + 60000, kilde: 'sikker' }] })[0].utfall).toMatchObject({ kategori: 'annet-sannsynlig', konfidens: 'middels' });
    expect(avgjørUtfall([post()], { nå: NÅ, ombordSett: [{ turId: 'B', tid: AVG + 60000, kilde: 'tolket' }] })[0].utfall.konfidens).toBe('lav');
  });
  it('ugjennomførbar (rakk ikke) med god posisjon og uten ombord-signal → anbefalingen-ugjennomførbar, lav konfidens', () => {
    expect(avgjørUtfall([post({ gjennomførbarSist: false })], { nå: NÅ })[0].utfall).toMatchObject({ kategori: 'anbefalingen-ugjennomførbar', konfidens: 'lav' });
  });
  it('GPS-bortfall / bakgrunn rundt avgangen → ukjent, ALDRI mislykket (også når anbefalingen ble ugjennomførbar)', () => {
    expect(avgjørUtfall([post({ gpsVedAvgang: false })], { nå: NÅ })[0].utfall.kategori).toBe('ukjent');
    expect(avgjørUtfall([post({ gpsVedAvgang: false, gjennomførbarSist: false })], { nå: NÅ })[0].utfall.kategori).toBe('ukjent');
  });
  it('god posisjon, gjennomførbar, men ingen ombord-signal (feiltolkning av bevegelse?) → ukjent, ikke «ikke gjennomført»', () => {
    expect(avgjørUtfall([post()], { nå: NÅ })[0].utfall).toMatchObject({ kategori: 'ukjent', konfidens: 'ingen' });
  });
  it('anbefaling foreldet før brukeren rakk den (gikk av sted) men uten god posisjon → ukjent', () => {
    expect(avgjørUtfall([post({ gjennomførbarSist: false, gpsVedAvgang: false })], { nå: NÅ })[0].utfall.kategori).toBe('ukjent');
  });
  it('ikke før avgang + ventetid; utfall settes én gang', () => {
    const l = [post()]; expect(avgjørUtfall(l, { nå: AVG + 60000 })).toBe(l);
    const r = avgjørUtfall(l, { nå: NÅ }); expect(avgjørUtfall(r, { nå: NÅ + 1e6, ombordSett: [{ turId: 'A', tid: AVG, kilde: 'sikker' }] })[0].utfall.kategori).toBe('ukjent');
  });
});

describe('begrepet: «ugjennomførbar» beskriver anbefalingen, ikke brukerens handling (v1.218.603)', () => {
  it('ingen utfallsnavn eller sammendragstekst påstår at brukeren «ikke gjennomførte»', () => {
    const l = avgjørUtfall([post({ gjennomførbarSist: false })], { nå: NÅ });
    expect(l[0].utfall.kategori).toBe('anbefalingen-ugjennomførbar'); expect(l[0].utfall.begrunnelse).toMatch(/Sier ikke hva du gjorde/);
    const t = sammendragTekst(sammendrag(avgjørUtfall([post({ gjennomførbarSist: false })], { nå: NÅ }), NÅ));
    expect(t).toContain('ugjennomførbar'); expect(t).not.toMatch(/ikke gjennomført/);
  });
  it('lagrede poster med gammelt navn leses som nytt', () => {
    const gammel = [{ ...post(), utfall: { kategori: 'ikke-gjennomført-sannsynlig', kilde: 'x', konfidens: 'lav', begrunnelse: 'b' } }];
    expect(normaliserLogg(gammel)[0].utfall.kategori).toBe('anbefalingen-ugjennomførbar');
    const ny = [{ ...post(), utfall: { kategori: 'ukjent' } }]; expect(normaliserLogg(ny)).toBe(ny);
  });
});

describe('GPS under avgangsvinduet registreres bare med brukbar posisjon', () => {
  it('god posisjon rundt avgang → gpsVedAvgang; bortfall (bakgrunn) → ikke', () => {
    const rundt = [...hvert(0, 280, anb('A'), false), ...hvert(285, 330, anb('A'), true), [331, null]];
    expect(spill(rundt).logg[0].gpsVedAvgang).toBe(true);
    expect(spill([...hvert(0, 330, anb('A'), false), [331, null]]).logg[0].gpsVedAvgang).toBe(false);
  });
});

describe('sammendrag, lagringstid og visning', () => {
  it('ukjent holdes utenfor negative resultater; tom → null', () => {
    const nå = AVG + 86_400_000;
    const tidlig = { avgangMs: AVG - 3 * 3600000 };
    const l = avgjørUtfall([post({}, 'A'), post(tidlig, 'B'), post({ ...tidlig, gpsVedAvgang: false }, 'C')], { nå, ombordSett: [{ turId: 'A', tid: AVG, kilde: 'sikker' }] });
    const s = sammendrag(l, nå); expect(s).toMatchObject({ antall: 3, fulgt: 1, annet: 0, ukjent: 2, ikke: 0 });
    expect(sammendragTekst(s)).toContain('sannsynligvis fulgt'); expect(sammendragTekst(s)).not.toMatch(/mislykk|feil/);
    expect(sammendragTekst(sammendrag([], nå))).toBeNull();
  });
  it('poster eldre enn lagringstiden slettes', () => {
    const gammel = post({ avgangMs: T - (LAGRING_DAGER + 1) * 86_400_000 }); const ny = post({}, 'N');
    expect(rydd([gammel, ny], T)).toEqual([ny]); const l = [ny]; expect(rydd(l, T)).toBe(l);
  });
});

describe('koblinger (kilde): lokalt, kun måleinstrument', () => {
  it('auto.js leser, men endrer ikke anbefalingen; Innstillinger har linje + slett; reiseloggen får utfall uten posisjon', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/_regnskapTikk\(anb, nå, \{ gang: anbGang, fase: _fasePå, margInn: _margInn, radStatus: _radStatus \}\)/);
    expect(a).toMatch(/logEvent\('regnskap', \{ kategori[^}]*\}, null\)/);   // null = ingen posisjon
    expect(a).toMatch(/tikkAktiv\(\{ aktiv: _regnskapAktiv, logg: l, nå, anb: forslag, gpsOk: !posGrå\(_posState\(\)\), radStatus, grå: posGrå\(_posState\(\)\) \}\)/);
    expect(readFileSync('src/storage.js', 'utf8')).toContain("'t.anbefalingsregnskap'");
    const h = readFileSync('index.html', 'utf8'); expect(h).toContain('id="regnskap-linje"'); expect(h).toContain('id="regnskap-slett"');
    expect(readFileSync('src/views/settings.js', 'utf8')).toContain("storage.remove('t.anbefalingsregnskap')");
    // måleinstrument: ingen andre moduler leser regnskapet (ingen kalibrering)
    const brukere = ['src/anbefaling.js', 'src/besteStopp.js', 'src/ombordForvekt.js', 'src/api/ombordLaas.js', 'src/kontekstFase.js'].filter(f => /anbefalingsregnskap/.test(readFileSync(f, 'utf8')));
    expect(brukere).toEqual([]);
  });
});
