/* FERDSELSMÅTE SOM SAMARBEID (#809): sensor + ekstern kontekst + brukerens bekreftelse/korreksjon, med kilde, tidspunkt og utløp. Ren modell, ingen UI.
 * Seedede, KONSTRUERTE spor — ikke ekte GPS. Tersklene (20 min, 15 s, 0,5/0,6/0,9) er hypoteser. */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { vurderFerdsel, sporEpisode, børSpørre, KORREKSJON_TTL_MS, EPISODE_HOLD_MS, TYDELIG_KONF, BRUKER_KONF, EKSTERN_MIN_KONF, EKSTERN_FERSK_MS, FERDSEL_KILDER } from '../src/ferdselVurdering.js';
import { inferFerdsel } from '../src/ferdsel.js';
import { støyspor } from './fixtures/posisjon/bevegelse.js';

const NÅ = 1_800_000_000_000, S = (mode, confidence = 0.8) => ({ mode, confidence }), E = (mode, confidence = 0.9, ago = 1000) => ({ mode, confidence, observertVed: NÅ - ago });
const BK = (type, mode, o = {}) => ({ type, mode, gittVed: NÅ - 60_000, sensorVedSvar: 'walking', episodeVedSvar: 3, ...o });

describe('uten bruker: ekstern går foran sensor, sensor foran unknown', () => {
  it('bare sensor: sensorens tilstand med kilde sensor; svak/unknown gir unknown (ingen kilde har grunnlag)', () => {
    expect(vurderFerdsel({ sensor: S('walking', 0.8), nå: NÅ })).toMatchObject({ mode: 'walking', kilde: 'sensor', confidence: 0.8 });
    for (const sensor of [S('unknown', 0), null, undefined, { mode: 'x', confidence: 1 }, S('walking', 0)]) expect(vurderFerdsel({ sensor, nå: NÅ }), JSON.stringify(sensor)).toMatchObject({ mode: 'unknown', kilde: 'ingen', confidence: 0 });
  });
  it('fersk, sikker ekstern (kjøretøyets posisjon) bestemmer når sensoren er usikker eller unknown; gammel eller svak ekstern ignoreres', () => {
    expect(vurderFerdsel({ sensor: S('unknown', 0), ekstern: E('vehicle'), nå: NÅ })).toMatchObject({ mode: 'vehicle', kilde: 'ekstern' });
    expect(vurderFerdsel({ sensor: S('walking', 0.4), ekstern: E('vehicle', 0.9), nå: NÅ })).toMatchObject({ mode: 'vehicle', kilde: 'ekstern' });   // sensoren er ikke tydelig (< 0,5): ekstern avgjør
  });
  it('ekstern og sensor sier tydelig hver sin ting → unknown/motstridende (ingen gjetning)', () => {
    expect(vurderFerdsel({ sensor: S('walking', 0.9), ekstern: E('vehicle', 0.9), nå: NÅ })).toMatchObject({ mode: 'unknown', kilde: 'ingen', begrunnelse: 'motstridende' });
    expect(vurderFerdsel({ sensor: S('vehicle', 0.9), ekstern: E('vehicle', 0.9), nå: NÅ })).toMatchObject({ mode: 'vehicle', kilde: 'ekstern' });   // enige: ekstern (sterkest) som kilde
  });
  it('ekstern: for gammel (> 60 s), i fremtiden, eller under minimum konfidens ignoreres', () => {
    expect(EKSTERN_FERSK_MS).toBe(60_000); expect(EKSTERN_MIN_KONF).toBe(0.6);
    for (const e of [E('vehicle', 0.9, EKSTERN_FERSK_MS + 1), E('vehicle', 0.9, -5000), E('vehicle', 0.59), { mode: 'vehicle', confidence: 0.9 }, E('annet', 0.9)]) expect(vurderFerdsel({ sensor: S('walking', 0.8), ekstern: e, nå: NÅ }), JSON.stringify(e)).toMatchObject({ mode: 'walking', kilde: 'sensor' });
    expect(vurderFerdsel({ sensor: S('unknown', 0), ekstern: E('vehicle', 0.9, EKSTERN_FERSK_MS - 1), nå: NÅ }).kilde).toBe('ekstern');   // grensen: −1 ms er den fersk
    expect(vurderFerdsel({ sensor: S('unknown', 0), ekstern: E('vehicle', 0.9, EKSTERN_FERSK_MS), nå: NÅ }).kilde).toBe('ingen');   // på 60 s er den ikke lenger fersk
  });
});

describe('brukerens bekreftelse og korreksjon', () => {
  it('korrigert («jeg sitter på») overstyrer sensoren, med kilde, konfidens, tidspunkt og når den gjelder til', () => {
    const v = vurderFerdsel({ sensor: S('walking', 0.8), bruker: BK('korrigert', 'vehicle'), episode: 3, nå: NÅ });
    expect(v).toMatchObject({ mode: 'vehicle', kilde: 'bruker-korrigert', confidence: BRUKER_KONF, sensorMode: 'walking', gjelderTil: NÅ - 60_000 + KORREKSJON_TTL_MS }); expect(v.utløpt).toBeNull();
  });
  it('bekreftet («ja, jeg går») styrker et sensorestimat med samme tilstand og holder den gjennom en svak periode', () => {
    expect(vurderFerdsel({ sensor: S('walking', 0.55), bruker: BK('bekreftet', 'walking'), episode: 3, nå: NÅ })).toMatchObject({ mode: 'walking', kilde: 'bruker-bekreftet', confidence: BRUKER_KONF });
    expect(vurderFerdsel({ sensor: S('unknown', 0), bruker: BK('bekreftet', 'walking'), episode: 3, nå: NÅ })).toMatchObject({ mode: 'walking', kilde: 'bruker-bekreftet' });   // dødsone: sensoren sier ingenting
  });
  it('rettledningen er IKKE permanent: utløper etter 20 min (grensen: −1 ms gyldig, på grensen utløpt) og faller tilbake til sensor — aldri til «ikke ombord»', () => {
    expect(KORREKSJON_TTL_MS).toBe(20 * 60_000); const b = BK('korrigert', 'vehicle', { gittVed: NÅ - KORREKSJON_TTL_MS + 1 });
    expect(vurderFerdsel({ sensor: S('walking', 0.8), bruker: b, episode: 3, nå: NÅ }).kilde).toBe('bruker-korrigert');
    const u = vurderFerdsel({ sensor: S('walking', 0.8), bruker: { ...b, gittVed: NÅ - KORREKSJON_TTL_MS }, episode: 3, nå: NÅ }); expect(u).toMatchObject({ mode: 'walking', kilde: 'sensor', utløpt: 'tid' });
    expect(vurderFerdsel({ sensor: S('unknown', 0), bruker: { ...b, gittVed: NÅ - KORREKSJON_TTL_MS }, episode: 3, nå: NÅ })).toMatchObject({ mode: 'unknown', utløpt: 'tid' });   // ingen sensor: unknown, ikke «ikke ombord»
  });
  it('utløper også når en NY tydelig tilstand er identifisert (ny episode), selv innenfor 20 min', () => {
    const b = BK('korrigert', 'vehicle', { episodeVedSvar: 3 });
    expect(vurderFerdsel({ sensor: S('walking', 0.8), bruker: b, episode: 3, nå: NÅ }).kilde).toBe('bruker-korrigert');   // samme sensorperiode (buss i kø): korreksjonen står
    expect(vurderFerdsel({ sensor: S('walking', 0.8), bruker: b, episode: 4, nå: NÅ })).toMatchObject({ mode: 'walking', kilde: 'sensor', utløpt: 'ny-tilstand' });
  });
  it('ugyldig brukerinput ignoreres (feil type, tilstand, tidspunkt i fremtiden, manglende felt) uten å kaste', () => {
    for (const b of [null, undefined, {}, BK('feil', 'vehicle'), BK('korrigert', 'unknown'), BK('korrigert', 'sykkel'), BK('korrigert', 'vehicle', { gittVed: NÅ + 1000 }), BK('korrigert', 'vehicle', { gittVed: NaN }), 'x', 42]) expect(vurderFerdsel({ sensor: S('walking', 0.8), bruker: b, episode: 3, nå: NÅ }), JSON.stringify(b)).toMatchObject({ mode: 'walking', kilde: 'sensor' });
  });
  it('brukerens svar går foran ekstern, men en sikker ekstern som sier noe annet markeres som konflikt (til senere spørsmålslogikk)', () => {
    expect(vurderFerdsel({ sensor: S('walking', 0.8), ekstern: E('vehicle', 0.9), bruker: BK('bekreftet', 'walking'), episode: 3, nå: NÅ })).toMatchObject({ mode: 'walking', kilde: 'bruker-bekreftet', konflikt: true });
    expect(vurderFerdsel({ sensor: S('walking', 0.8), ekstern: E('walking', 0.9), bruker: BK('bekreftet', 'walking'), episode: 3, nå: NÅ }).konflikt).toBe(false);
  });
  it('kildene er faste', () => { expect([...FERDSEL_KILDER]).toEqual(['sensor', 'ekstern', 'bruker-bekreftet', 'bruker-korrigert', 'ingen']); });
});

describe('sporEpisode: når er en ny tydelig tilstand identifisert?', () => {
  it('første tydelige tilstand holdt i 15 s åpner episode 1; unknown og svake målinger endrer ingenting', () => {
    let t = null; const steg = (mode, conf, dt) => { t = sporEpisode(t, { mode, confidence: conf }, NÅ + dt); return t; };
    expect(steg('unknown', 0, 0)).toMatchObject({ episode: 0 }); expect(steg('walking', 0.3, 1000).episode).toBe(0); expect(steg('walking', 0.8, 2000).episode).toBe(0);   // kandidat, ikke holdt lenge nok
    expect(steg('walking', 0.8, 2000 + EPISODE_HOLD_MS - 1).episode).toBe(0); expect(steg('walking', 0.8, 2000 + EPISODE_HOLD_MS)).toMatchObject({ episode: 1, mode: 'walking' });
  });
  it('en annen tydelig tilstand må holde i 15 s før ny episode; et glimt gir ingenting; unknown avbryter ikke', () => {
    let t = { episode: 1, mode: 'walking', kandidat: null };
    t = sporEpisode(t, S('vehicle', 0.9), NÅ); t = sporEpisode(t, S('walking', 0.9), NÅ + 5000); expect(t.episode).toBe(1);   // glimt av vehicle forsvinner
    t = sporEpisode(t, S('vehicle', 0.9), NÅ + 10_000); t = sporEpisode(t, S('unknown', 0), NÅ + 15_000); t = sporEpisode(t, S('vehicle', 0.9), NÅ + 10_000 + EPISODE_HOLD_MS); expect(t).toMatchObject({ episode: 2, mode: 'vehicle' });
  });
  it('samme tilstand som nå (selv etter en pause) åpner ingen ny episode', () => { let t = { episode: 2, mode: 'vehicle', kandidat: null }; t = sporEpisode(t, S('vehicle', 0.9), NÅ); t = sporEpisode(t, S('vehicle', 0.9), NÅ + 60_000); expect(t.episode).toBe(2); expect(TYDELIG_KONF).toBe(0.5); });
});

describe('hele forløp: gange → buss (korrigert midt i) → gange, med ekte sensorestimat fra seedede spor', () => {
  // x(t): går 0–120 s (1,4 m/s), buss 120–300 s (10 m/s), går fra 300 s (1,4 m/s)
  const X = t => (t < 120 ? 1.4 * t : t < 300 ? 168 + 10 * (t - 120) : 1968 + 1.4 * (t - 300));
  const alt = støyspor({ x: X, sigma: 4, n: 520, seed: 31 });
  it('korreksjonen «jeg sitter på» gitt under en gangperiode lever til bussen har tatt av og avsluttes når gangperioden etter bussen er identifisert — ikke resten av dagen', () => {
    let spor = null, tilstand = [], bruker = null;
    for (let i = 60; i < alt.length; i++) {
      const vindu = alt.slice(i - 59, i + 1), nå = vindu.at(-1).at + 100, sensor = inferFerdsel({ spor: vindu, nå }); spor = sporEpisode(spor, { mode: sensor.mode, confidence: sensor.confidence }, nå);
      if (!bruker && (nå - alt[0].at) / 1000 > 100 && sensor.mode === 'walking') bruker = { type: 'korrigert', mode: 'vehicle', gittVed: nå, sensorVedSvar: 'walking', episodeVedSvar: spor.episode };   // brukeren sier «jeg sitter på» mens appen ennå tror gange
      tilstand.push({ t: Math.round((nå - alt[0].at) / 1000), v: vurderFerdsel({ sensor: { mode: sensor.mode, confidence: sensor.confidence }, bruker, episode: spor.episode, nå }) });
    }
    expect(bruker).toBeTruthy(); const kilder = tilstand.map(x => x.v.kilde); expect(kilder).toContain('bruker-korrigert'); expect(tilstand.at(-1).v).toMatchObject({ mode: 'walking', kilde: 'sensor' });   // til slutt: gange, fra sensoren
    const siste = [...tilstand].reverse().find(x => x.v.kilde === 'bruker-korrigert'); expect(siste.t).toBeLessThan(tilstand.at(-1).t - 20);   // korreksjonen slutter før forløpet er over
    const utløp = tilstand.find(x => x.v.utløpt); expect(utløp).toBeTruthy(); expect(['ny-tilstand', 'tid']).toContain(utløp.v.utløpt);
    expect(tilstand.filter(x => x.v.kilde === 'bruker-korrigert').every(x => x.v.mode === 'vehicle')).toBe(true);
  });
});

describe('børSpørre: spør bare når svaret er verdt det', () => {
  const V = (o = {}) => ({ mode: 'walking', confidence: 0.4, kilde: 'sensor', ...o });
  const spør = (o = {}) => børSpørre({ vurdering: V(), sensor: S('walking', 0.4), harBetydning: true, nå: NÅ, sisteSpørsmål: null, ...o });
  it('spør når det er en konkret hypotese, usikker konfidens, svaret har betydning og ingen relevant bekreftelse finnes', () => { expect(spør()).toMatchObject({ spør: true }); });
  it('spør ikke uten konkret hypotese (unknown), når konfidensen er høy nok, eller når svaret ikke har praktisk betydning', () => {
    expect(spør({ sensor: S('unknown', 0), vurdering: V({ mode: 'unknown', confidence: 0 }) })).toMatchObject({ spør: false, grunn: 'ingen-hypotese' });
    expect(spør({ vurdering: V({ confidence: 0.85 }), sensor: S('walking', 0.85) })).toMatchObject({ spør: false, grunn: 'sikker-nok' });
    expect(spør({ harBetydning: false })).toMatchObject({ spør: false, grunn: 'uten-betydning' }); expect(børSpørre({ vurdering: V(), sensor: S('walking', 0.4), nå: NÅ })).toMatchObject({ spør: false, grunn: 'uten-betydning' });   // mangler → ingen betydning
  });
  it('spør ikke når en relevant bekreftelse/korreksjon allerede gjelder', () => { for (const kilde of ['bruker-bekreftet', 'bruker-korrigert']) expect(spør({ vurdering: V({ kilde }) })).toMatchObject({ spør: false, grunn: 'allerede-bekreftet' }); });
  it('pause: 10 min etter et besvart spørsmål, 20 min etter et ignorert; så kan den spørre igjen', () => {
    expect(spør({ sisteSpørsmål: { ved: NÅ - 9 * 60_000 - 59_000, svar: 'ja' } })).toMatchObject({ spør: false, grunn: 'nylig-spurt' }); expect(spør({ sisteSpørsmål: { ved: NÅ - 10 * 60_000, svar: 'ja' } }).spør).toBe(true);
    expect(spør({ sisteSpørsmål: { ved: NÅ - 19 * 60_000, svar: null } })).toMatchObject({ spør: false, grunn: 'nylig-spurt' }); expect(spør({ sisteSpørsmål: { ved: NÅ - 20 * 60_000, svar: null } }).spør).toBe(true);
  });
  it('ugyldig input (ingen vurdering, fremtidig spørsmål) spør ikke og kaster ikke', () => { expect(børSpørre()).toMatchObject({ spør: false }); expect(spør({ sisteSpørsmål: { ved: NÅ + 5000, svar: null } })).toMatchObject({ spør: false, grunn: 'ugyldig-spørsmålstid' }); expect(() => børSpørre({ vurdering: 'x' })).not.toThrow(); });
});

describe('isolasjon', () => {
  it('ferdselVurdering.js er ren: ingen importer, ingen state/DOM/nett/lagring, ingen konsument utenom userContext', () => {
    const k = fs.readFileSync('src/ferdselVurdering.js', 'utf8'); expect([...k.matchAll(/^import .* from '([^']+)'/gm)].map(m => m[1])).toEqual([]); expect(k).not.toMatch(/localStorage|document\.|fetch\(|window\./);
    const ALLE = fs.readdirSync('src', { recursive: true }).filter(f => String(f).endsWith('.js')).map(f => 'src/' + f);
    expect(ALLE.filter(f => f !== 'src/ferdselVurdering.js' && /^import .* from '[^']*ferdselVurdering\.js'/m.test(fs.readFileSync(f, 'utf8'))).sort()).toEqual(['src/kontekst.js', 'src/userContext.js']);
  });
});
