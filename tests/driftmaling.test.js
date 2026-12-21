/* GEOGRAFISK DRIFT (#809, v1.218.336): diagnostisk måling. Konstruerte sekvenser — ikke ekte GPS; ingen data fra ekte telefoner ennå. */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';

const lager = new Map(), setSpy = vi.fn();
vi.mock('../src/storage.js', () => ({ storage: { get: k => (lager.has(k) ? lager.get(k) : null), set: (k, v) => { setSpy(k, v); lager.set(k, v); }, remove: k => { lager.delete(k); } } }));

import { driftRå, driftAkseptert, driftHendelse, driftStatistikk, driftRader, slettDrift, skrivDrift, oppdaterDrift, _nullstillDriftMinne, DRIFT_FELT, DRIFT_BUCKET_FELT, KANT_NETTO, MIN_FIKSER_MINUTT } from '../src/api/driftmaling.js';
import { oppdaterFikstaktSamtykke, _nullstillFikstaktMinne } from '../src/api/fikstakt.js';

const NÅ = new Date(2026, 10, 29, 12, 0, 0).getTime(), M = 1 / 111_320, LAT = 59.91234, LON = 10.75678;
const slå = på => { lager.set('t.memoryConsent', på ? '1' : '0'); oppdaterFikstaktSamtykke(); oppdaterDrift(); };
/** `sek` sekunder med 1 fiks/s fra `start`. `drift(i)` = meter nordover for akseptert posisjon (filtrert), `rå(i)` = meter for rå. */
function minutt(start, { sek = 60, drift = () => 0, rå = () => 0, acc = 8, hendelser = [] } = {}) {
  for (let i = 0; i < sek; i++) {
    const t = start + i * 1000;
    driftRå({ latitude: LAT + rå(i) * M, longitude: LON, accuracy: acc }, t);
    driftAkseptert(LAT + drift(i) * M, LON, t);
    for (const h of hendelser) if (h.i === i) driftHendelse(h.type, t);
  }
  return start + sek * 1000;
}
beforeEach(() => { lager.clear(); setSpy.mockClear(); _nullstillFikstaktMinne(); _nullstillDriftMinne(); vi.useFakeTimers(); vi.setSystemTime(NÅ); });
afterEach(() => vi.useRealTimers());
const tab = () => driftStatistikk(NÅ + 3_600_000).perNettoForflytning;

describe('samtykke og porter', () => {
  it('AV som standard: ingenting registreres eller lagres', () => {
    minutt(NÅ, {}); minutt(NÅ + 60_000, {}); skrivDrift();
    expect(driftStatistikk(NÅ + 3_600_000).perNettoForflytning['under 5 m'].antallMinutter).toBe(0); expect(lager.has('t.driftmaling')).toBe(false);
  });
  it('testposisjon sperrer; tilbaketrekking stopper og sletter', () => {
    lager.set('t.testPos', JSON.stringify({ navn: 'x', lat: 59.9, lon: 10.7 })); slå(true);
    minutt(NÅ, {}); minutt(NÅ + 60_000, {}); expect(tab()['under 5 m'].antallMinutter).toBe(0);
    lager.delete('t.testPos'); slå(true); _nullstillDriftMinne();
    minutt(NÅ + 200_000, {}); minutt(NÅ + 260_000, {}); skrivDrift(); expect(lager.has('t.driftmaling')).toBe(true);
    lager.set('t.memoryConsent', '0'); oppdaterFikstaktSamtykke(); oppdaterDrift(); slettDrift();
    expect(lager.has('t.driftmaling')).toBe(false);
    minutt(NÅ + 400_000, {}); minutt(NÅ + 460_000, {}); skrivDrift(); expect(lager.has('t.driftmaling')).toBe(false);
  });
});

describe('målingene: «står stille» mot «beveger seg»', () => {
  it('stille minutt uten hendelser → bøtte «under 5 m», ingen walkKey-endringer', () => {
    slå(true); minutt(NÅ, {}); minutt(NÅ + 60_000, { sek: 2 });
    const t = tab()['under 5 m']; expect(t.antallMinutter).toBe(1); expect(t.andelMinutterMedMinstEnWalkKeyEndring).toBe(0); expect(t.snittPerMinutt.fikser).toBe(60);
  });
  it('stille minutt MED walkKey-endringer og stoppoppslag: telles per minutt (dette er nervøsitets-signalet)', () => {
    slå(true);
    minutt(NÅ, { hendelser: [{ i: 5, type: 'walkKey' }, { i: 20, type: 'walkKey' }, { i: 30, type: 'walkKey' }, { i: 40, type: 'stopp' }, { i: 41, type: 'forkastet' }, { i: 42, type: 'hopp' }] });
    minutt(NÅ + 60_000, { sek: 2 });
    const t = tab()['under 5 m'];
    expect(t.andelMinutterMedMinstEnWalkKeyEndring).toBe(1); expect(t.andelMinutterMedMinstEttStoppoppslag).toBe(1);
    expect(t.histogrammer.walkKeyPerMinutt).toEqual([0, 0, 0, 1, 0, 0]);   // 3 endringer → bøtta «3–5»
    expect(t.snittPerMinutt.forkastetAvNøyaktighetsporten).toBe(1); expect(t.snittPerMinutt.hoppHoldtTilbake).toBe(1);
  });
  it('flytting: netto 80 m → bøtte «50–200 m», banelengde og steg > 5/11/25 m teller', () => {
    slå(true); minutt(NÅ, { drift: i => i * (80 / 59) }); minutt(NÅ + 60_000, { sek: 2 });
    const t = tab()['50–200 m']; expect(t.antallMinutter).toBe(1); expect(tab()['under 5 m'].antallMinutter).toBe(0);
    expect(t.histogrammer.banelengdePerMinutt.reduce((a, b) => a + b, 0)).toBe(1);
  });
  it('rå støy (hopp > 25 m i rå, rolig akseptert) skilles fra akseptert drift', () => {
    slå(true); minutt(NÅ, { rå: i => (i % 2 ? 40 : 0) }); minutt(NÅ + 60_000, { sek: 2 });
    const t = tab()['under 5 m']; expect(t.andelRåStegOver['25m']).toBeGreaterThan(0.9); expect(t.snittPerMinutt.steg25m).toBe(0);
  });
  it('minutter med for få fikser (oppstart/avbrudd) og hull forkastes — de teller bare i minutterForkastet', () => {
    slå(true); minutt(NÅ, { sek: MIN_FIKSER_MINUTT - 1 }); minutt(NÅ + 60_000, { sek: 2 });     // for få fikser
    expect(tab()['under 5 m'].antallMinutter).toBe(0); expect(driftStatistikk(NÅ + 3_600_000).minutterForkastet).toBe(1);
    _nullstillDriftMinne(); lager.clear(); slå(true);
    minutt(NÅ, { sek: 10 }); minutt(NÅ + 10 * 60_000, { sek: 2 });                              // 10 s fikser, så 10 min hull: for få fikser → forkastet
    expect(tab()['under 5 m'].antallMinutter).toBe(0); expect(driftStatistikk(NÅ + 3_600_000).minutterForkastet).toBe(1);
    _nullstillDriftMinne(); lager.clear(); slå(true);
    minutt(NÅ, {}); minutt(NÅ + 10 * 60_000, { sek: 2 });                                       // helt minutt, så hull: minuttet teller, hullet blir aldri et steg
    expect(tab()['under 5 m'].antallMinutter).toBe(1);
  });
  it('acc-histogram og plattformklasse (bare ios/android/annet)', () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', maxTouchPoints: 5 });
    slå(true); minutt(NÅ, { acc: 4 }); minutt(NÅ + 60_000, { sek: 1, acc: 30 });
    const s = driftStatistikk(NÅ + 3_600_000); expect(s.plattformer).toEqual(['ios']);
    expect(s.nøyaktighet.n).toBe(61); expect(s.nøyaktighet.histogram[1]).toBe(60);    // 4 m ∈ [3,5)
    vi.unstubAllGlobals();
  });
});

describe('dataminimering: histogrammer og aggregater, ingen skjult tidsserie', () => {
  it('lagret JSON: nøkler ⊆ hviteliste, ingen koordinater, ingen epoch, kun dato', () => {
    slå(true); minutt(NÅ, { drift: i => i * 1.3 }); minutt(NÅ + 60_000, { sek: 2 }); skrivDrift();
    const rå = lager.get('t.driftmaling'), l = JSON.parse(rå);
    for (const d of l.dager) { for (const k of Object.keys(d)) expect(Object.keys(DRIFT_FELT), k).toContain(k); for (const b of Object.values(d.b)) for (const k of Object.keys(b)) expect(Object.keys(DRIFT_BUCKET_FELT), k).toContain(k); }
    for (const f of ['59.91', '10.75', String(NÅ), String(NÅ + 60_000), 'latitude', 'longitude']) expect(rå, f).not.toContain(f);
    expect(l.dager[0].dag).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it('INGEN TIDSSERIE: lagret størrelse vokser ikke med antall minutter (200 minutter ≈ 50 minutter), og alle arrays er histogrammer med fast lengde', () => {
    slå(true); let t = NÅ;
    for (let i = 0; i < 50; i++) t = minutt(t, { hendelser: [{ i: 3, type: 'walkKey' }] }); skrivDrift(); const a = lager.get('t.driftmaling').length;
    for (let i = 0; i < 150; i++) t = minutt(t, { hendelser: [{ i: 3 + (i % 4), type: 'walkKey' }] }); skrivDrift(); const b = lager.get('t.driftmaling').length;
    expect(b / a).toBeLessThan(1.25);
    const d = JSON.parse(lager.get('t.driftmaling')).dager[0];
    for (const bu of Object.values(d.b)) { expect(bu.wk).toHaveLength(6); expect(bu.bane).toHaveLength(7); expect(bu.stopp).toHaveLength(4); }
    expect(d.acc).toHaveLength(8); expect(Object.keys(d.b).length).toBeLessThanOrEqual(KANT_NETTO.length + 1);
  });
  it('eksport: ingen posisjons-/tidsfelt; merknader sier forgrunn, uvalidert pos.timestamp og at hendelser ≠ riktighet', () => {
    slå(true); minutt(NÅ, {}); minutt(NÅ + 60_000, { sek: 2 });
    const s = driftStatistikk(NÅ + 3_600_000), json = JSON.stringify(s), nøkler = [];
    (function gå(o) { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { nøkler.push(k); gå(v); } })(s);
    for (const k of nøkler) expect(k).not.toMatch(/^(lat|lon|latitude|longitude|koordinat|posisjon|tidspunkt|klokke|stopp$|rute)/i);
    expect(json).not.toContain(String(NÅ)); const n = s.merknader.join(' ');
    expect(n).toMatch(/FORGRUNNEN/); expect(n).toMatch(/pos\.timestamp er ikke validert/); expect(n).toMatch(/ikke om endringene var riktige/);
  });
});

describe('lagring: ikke i GPS-veien, 7 døgn, feil svelges, alt vises', () => {
  it('ingen lagring under registrering; skrives på timer og ved skjult side', () => {
    slå(true); setSpy.mockClear(); minutt(NÅ, {}); minutt(NÅ + 60_000, { sek: 2 });
    expect(setSpy).not.toHaveBeenCalled(); vi.advanceTimersByTime(61_000); expect(setSpy).toHaveBeenCalledWith('t.driftmaling', expect.any(String));
  });
  it('7 døgn: eldre døgn slettes ved skriving og lesing', () => {
    const nøkkel = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
    const dager = Array.from({ length: 10 }, (_, i) => ({ dag: nøkkel(new Date(NÅ - i * 86_400_000)), plattform: 'ios', acc: new Array(8).fill(0), minForkastet: 0, b: {} }));
    lager.set('t.driftmaling', JSON.stringify({ v: 1, dager })); _nullstillDriftMinne();
    expect(driftStatistikk(NÅ).antallDager).toBe(7);
  });
  it('lagringsfeil svelges', () => {
    slå(true); setSpy.mockImplementation(() => { throw new Error('quota'); });
    expect(() => { minutt(NÅ, {}); minutt(NÅ + 60_000, { sek: 2 }); vi.advanceTimersByTime(61_000); skrivDrift(); }).not.toThrow(); setSpy.mockReset();
  });
  it('en rad per lagret felt (inkl. b.*) i innstillinger', () => {
    slå(true); minutt(NÅ, {}); minutt(NÅ + 60_000, { sek: 2 }); skrivDrift();
    const felt = driftRader(NÅ + 3_600_000).map(r => r.felt).sort();
    expect(felt).toEqual([...Object.keys(DRIFT_FELT), ...Object.keys(DRIFT_BUCKET_FELT).map(k => 'b.' + k)].sort());
  });
});

describe('isolasjon og innstillinger', () => {
  it('driftmaling.js importerer bare storage, haversine, onboarding, fikstakt og den rene kategorilisten (walkKeyÅrsak); bare geo.js, approach.js og settings.js importerer den', () => {
    const kilde = fs.readFileSync('src/api/driftmaling.js', 'utf8');
    expect([...kilde.matchAll(/^import .* from '([^']+)'/gm)].map(m => m[1]).sort()).toEqual(['../haversine.js', '../onboarding.js', '../storage.js', './fikstakt.js', './walkKeyÅrsak.js']);
    const ALLE = fs.readdirSync('src', { recursive: true }).filter(f => String(f).endsWith('.js')).map(f => 'src/' + f);
    expect(ALLE.filter(f => f !== 'src/api/driftmaling.js' && /driftmaling\.js/.test(fs.readFileSync(f, 'utf8'))).sort()).toEqual(['src/api/approach.js', 'src/geo.js', 'src/views/settings.js']);
  });
  it('auto.js, posTrail, bevegelse.js og trail.js er urørt (nevner ikke målingen)', () => {
    for (const f of ['src/views/auto.js', 'src/trail.js', 'src/bevegelse.js', 'src/position.js', 'src/kalman.js']) expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/driftmaling|driftRå|driftHendelse/);
  });
  it('hooks: alle i try/catch uten returverdi; raden og knappene finnes; samtykke/«slett alt» stopper og sletter', () => {
    const g = fs.readFileSync('src/geo.js', 'utf8'), a = fs.readFileSync('src/api/approach.js', 'utf8'), set = fs.readFileSync('src/views/settings.js', 'utf8'), html = fs.readFileSync('index.html', 'utf8');
    expect((g.match(/try \{ drift(Rå|Akseptert|Hendelse)\(/g) || []).length).toBe(5);
    expect((g.match(/drift(Rå|Akseptert|Hendelse)\(/g) || []).length).toBe(5); expect(g).not.toMatch(/=\s*drift(Rå|Akseptert|Hendelse)\(/);
    expect(a).toMatch(/driftHendelse\('walkKey', nå, walkKeyÅrsak\(/); expect(a).toMatch(/\} catch \{ \/\* diagnostikk/);
    for (const id of ['mem-drift', 'drift-kopier', 'drift-slett']) expect(html).toContain('id="' + id + '"');
    expect(set).toContain('oppdaterDrift(); if (!on) slettDrift();'); expect(set).toContain('slettFikstakt(); slettDrift();');
    expect(fs.readFileSync('src/storage.js', 'utf8')).toContain("'t.driftmaling'"); expect(fs.readFileSync('public/privacy.html', 'utf8')).toMatch(/Drift i posisjonen \(måling\)/);
  });
});

describe('walkKey-årsaker (tracer for hvorfor nøkkelen byttet)', () => {
  const hent = () => tab();
  it('driftHendelse(walkKey, nå, årsak): kategorien telles, ukjent/manglende årsak telles bare som walkKey-endring', () => {
    slå(true); let t = NÅ;
    for (let i = 0; i < 60; i++) { driftRå({ latitude: LAT, longitude: LON, accuracy: 6 }, t + i * 1000); driftAkseptert(LAT, LON, t + i * 1000); if (i === 3) { driftHendelse('walkKey', t + i * 1000, 'FLIPP'); driftHendelse('walkKey', t + i * 1000, 'FLIPP'); driftHendelse('walkKey', t + i * 1000, 'TILBAKE'); driftHendelse('walkKey', t + i * 1000, 'IKKE_EN_ÅRSAK'); driftHendelse('walkKey', t + i * 1000); } }
    minutt(t + 60_000, {}); skrivDrift();
    const r = hent()['under 5 m']; expect(r.antallMinutter).toBeGreaterThan(0); expect(r.walkKeyÅrsaker).toEqual({ FØRSTE: 0, MÅL: 0, TILBAKE: 1, FLIPP: 2, SMÅ_STEG: 0, BEVEGELSE: 0 });
    expect(r.histogrammer.walkKeyPerMinutt.reduce((a, b) => a + b, 0)).toBe(r.antallMinutter);   // alle fem endringene teller i walkKey-histogrammet
  });
  it('lagres og vises: årsaksfeltet finnes i «alt som lagres vises», og eksporten er versjon 4 uten koordinater', () => {
    slå(true); minutt(NÅ, {}); minutt(NÅ + 60_000, {}); skrivDrift();
    expect(Object.keys(DRIFT_BUCKET_FELT)).toContain('wkå'); expect(driftRader(NÅ + 3_600_000).some(r => r.felt === 'b.wkå')).toBe(true); expect(driftStatistikk(NÅ + 3_600_000).versjon).toBe(4);
    const lagret = JSON.parse(lager.get('t.driftmaling')); for (const b of Object.values(lagret.dager[0].b)) expect(b.wkå).toHaveLength(6);
    expect(JSON.stringify(driftStatistikk(NÅ + 3_600_000))).not.toMatch(/59\.9|10\.75/);
  });
  it('eldre lagrede døgn uten wkå leses og foldes uten feil', () => {
    lager.set('t.driftmaling', JSON.stringify({ v: 1, dager: [{ dag: '2026-11-29', plattform: 'ios', acc: [0, 0, 0, 0, 0, 0, 0, 0], minForkastet: 0, b: { 0: { n: 2, fiks: 120, wk: [2, 0, 0, 0, 0, 0], bane: [2, 0, 0, 0, 0, 0, 0], stopp: [2, 0, 0, 0], s5: 0, s11: 0, s25: 0, gated: 0, hopp: 0, rawN: 0, raw10: 0, raw25: 0, raw50: 0 } } }] }));
    slå(true); _nullstillDriftMinne(); const r = hent(); expect(r['under 5 m'].walkKeyÅrsaker).toEqual({ FØRSTE: 0, MÅL: 0, TILBAKE: 0, FLIPP: 0, SMÅ_STEG: 0, BEVEGELSE: 0 });
  });
});

describe('rettlinjethet og fart-skifter per minutt (grunnlag for gange / kjøretøy)', () => {
  const kjør = (drift, antall = 2) => { slå(true); let t = NÅ; for (let k = 0; k < antall; k++) t = minutt(t, { drift }); skrivDrift(); };
  const hist = (b = 'under 5 m') => tab()[b].histogrammer;
  const sum = h => h.reduce((a, b) => a + b, 0);
  it('rett gange (1,4 m/s nordover): rettlinjethet ≥ 0,85 (siste klasse) og ingen fart-skifter', () => {
    kjør(i => 1.4 * i); const t = tab(); const b = Object.keys(t).find(k => t[k].antallMinutter > 0); const h = hist(b);
    expect(h.rettlinjethetPerMinutt).toEqual([0, 0, 0, t[b].antallMinutter]); expect(h.fartSkifterPerMinutt).toEqual([t[b].antallMinutter, 0, 0, 0]);
  });
  it('fram og tilbake (±40 m, 80 m periode): lav rettlinjethet', () => {
    kjør(i => 40 * Math.sin(i / 3)); const t = tab(), b = Object.keys(t).find(k => t[k].antallMinutter > 0), h = hist(b).rettlinjethetPerMinutt;
    expect(h[3]).toBe(0); expect(h[0] + h[1]).toBeGreaterThan(0);
  });
  it('stopp-og-start som en buss (10 s i 8 m/s, 10 s i ro, gjentatt): flere fart-skifter per minutt; gangfart (1,4 m/s) ligger i dødsonen og teller ikke', () => {
    kjør(i => { const c = Math.floor(i / 20), r = i - c * 20; return c * 80 + Math.min(r, 10) * 8; }); const t = tab(), b = Object.keys(t).find(k => t[k].antallMinutter > 0), h = hist(b).fartSkifterPerMinutt;
    expect(h[0]).toBe(0); expect(h[3]).toBeGreaterThan(0);   // ≥ 3 skifter per minutt
  });
  it('hver foldet minutt havner i nøyaktig én klasse av hver histogram (summene stemmer med antall minutter)', () => {
    kjør(i => 1.4 * i, 3); const t = tab(); for (const k of Object.keys(t)) { const n = t[k].antallMinutter; expect(sum(t[k].histogrammer.rettlinjethetPerMinutt)).toBe(n); expect(sum(t[k].histogrammer.fartSkifterPerMinutt)).toBe(n); }
  });
  it('lagres og vises, og eldre døgn uten feltene leses uten feil; ingen koordinater i eksporten', () => {
    kjør(i => 1.4 * i); expect(Object.keys(DRIFT_BUCKET_FELT)).toEqual(expect.arrayContaining(['rett', 'sg'])); expect(driftRader(NÅ + 3_600_000).filter(r => ['b.rett', 'b.sg'].includes(r.felt))).toHaveLength(2);
    lager.set('t.driftmaling', JSON.stringify({ v: 1, dager: [{ dag: '2026-11-29', plattform: 'ios', acc: [0, 0, 0, 0, 0, 0, 0, 0], minForkastet: 0, b: { 0: { n: 1, fiks: 60, wk: [1, 0, 0, 0, 0, 0], bane: [1, 0, 0, 0, 0, 0, 0], stopp: [1, 0, 0, 0], s5: 0, s11: 0, s25: 0, gated: 0, hopp: 0, rawN: 0, raw10: 0, raw25: 0, raw50: 0 } } }] }));
    _nullstillDriftMinne(); slå(true); expect(sum(tab()['under 5 m'].histogrammer.rettlinjethetPerMinutt)).toBe(0); expect(JSON.stringify(driftStatistikk(NÅ + 3_600_000))).not.toMatch(/59\.9|10\.75/);
  });
});

describe('walkKey per skjerm (v1.218.625)', () => {
  it('kilde telles per skjerm og årsak; ukjent/manglende kilde havner i «ukjent»; eksporten viser det og lagres/vises', () => {
    slå(true); let t = NÅ;
    for (let i = 0; i < 60; i++) { driftRå({ latitude: LAT, longitude: LON, accuracy: 6 }, t + i * 1000); driftAkseptert(LAT, LON, t + i * 1000);
      if (i === 3) { driftHendelse('walkKey', t + i * 1000, 'TILBAKE', 'auto'); driftHendelse('walkKey', t + i * 1000, 'TILBAKE', 'tavle'); driftHendelse('walkKey', t + i * 1000, 'TILBAKE', 'tavle'); driftHendelse('walkKey', t + i * 1000, 'MÅL', 'valgt'); driftHendelse('walkKey', t + i * 1000, 'FLIPP', 'finnesIkke'); driftHendelse('walkKey', t + i * 1000, 'FLIPP'); } }
    minutt(t + 60_000, {}); skrivDrift();
    const r = tab()['under 5 m'].walkKeyÅrsakerPerSkjerm;
    expect(r.auto.TILBAKE).toBe(1); expect(r.tavle.TILBAKE).toBe(2); expect(r.valgt.MÅL).toBe(1); expect(r.ukjent.FLIPP).toBe(2); expect(r.auto.MÅL).toBe(0);
    expect(Object.keys(DRIFT_BUCKET_FELT)).toContain('wkk'); expect(driftRader(NÅ + 3_600_000).some(x => x.felt === 'b.wkk')).toBe(true);
    for (const b of Object.values(JSON.parse(lager.get('t.driftmaling')).dager[0].b)) expect(b.wkk).toHaveLength(24);
  });
  it('eldre døgn uten wkk leses uten feil', () => {
    lager.set('t.driftmaling', JSON.stringify({ v: 1, dager: [{ dag: '2026-12-15', plattform: 'ios', acc: [0, 0, 0, 0, 0, 0, 0, 0], minForkastet: 0, b: { 0: { n: 2, fiks: 120, wk: [2, 0, 0, 0, 0, 0], bane: [2, 0, 0, 0, 0, 0, 0], stopp: [2, 0, 0, 0], s5: 0, s11: 0, s25: 0, gated: 0, hopp: 0, rawN: 0, raw10: 0, raw25: 0, raw50: 0 } } }] }));
    slå(true); _nullstillDriftMinne(); expect(tab()['under 5 m'].walkKeyÅrsakerPerSkjerm.auto.FØRSTE).toBe(0);
  });
});
