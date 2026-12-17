// «Olasrudveien er ikke T-banestopp» (v1.218.580): en avgang hører til stoppet dens EGET kall sier — aldri til ankeret den ble hentet for. Fakta fra ekte Entur 2026-12-17:
// NSR:StopPlace:6705 Olasrudveien = bare buss; NSR:StopPlace:58228 Mortensrud = buss + metro (323 m unna).
import { describe, it, expect } from 'vitest';
import { reisekortStopp } from '../src/views/reisekortKart.js';
import { stoppForKall, kallStoppId, modiVedStopp } from '../src/stoppModi.js';

const NÅ = Date.parse('2026-12-17T17:56:00+01:00'), MIN = 60000;
const OLAS = { id: 'NSR:StopPlace:6705', name: 'Olasrudveien', lat: 59.852474, lon: 10.827711 };
const MORT = { id: 'NSR:StopPlace:58228', name: 'Mortensrud', lat: 59.8493, lon: 10.8329 };
const KRYSS = { id: 'NSR:StopPlace:59633', name: 'Mortensrudkrysset', lat: 59.8566, lon: 10.8319 };
// Realistisk: flerstopps-stopp har BARN med egen id (Mortensrud 58228 = T-bane 5687 + buss 5690), og kallet bærer barnets id + `parent{id}` (verifisert mot ekte Entur 2026-12-17).
const kall = (sp, id, { barn = null, uten = false } = {}) => ({ quay: { id: 'q-' + id, latitude: sp && sp.lat, longitude: sp && sp.lon,
  stopPlace: sp ? { id: barn || sp.id, name: sp.name, latitude: sp.lat, longitude: sp.lon, ...(barn && !uten ? { parent: { id: sp.id } } : {}) } : undefined }, serviceJourney: { id: 'sj-' + id } });
const dir = (kode, mode, front, ms, call) => ({ frontText: front, nextMs: ms, lines: [{ code: kode, id: 'L:' + kode, colour: mode === 'metro' ? 'EC700C' : 'E60000', mode }], calls: [{ ms, call }], call });
const posisjon = { usable: true, grå: false, kind: 'gps' };
const kjør = (dirs, stopper = [OLAS, MORT, KRYSS], tavleStopp = OLAS) => reisekortStopp({ stopper, dirs, tavleStopp, gangMinFor: () => 5, posisjon, nå: NÅ });
const modiPå = (ut, id) => ((ut.find(s => s.id === id) || {}).tilbud || []).map(t => t.modus).sort();

describe('avgangen hører til sitt eget stopp', () => {
  it('REPRODUKSJON: T3 fra Mortensrud (uten _fra, hentet da Mortensrud var ankeret) havner ikke på Olasrudveien', () => {
    const ut = kjør([dir('3', 'metro', 'Kolsås', NÅ + 2 * MIN, kall(MORT, 't3', { barn: 'NSR:StopPlace:5687' })), dir('73X', 'bus', 'Mortensrud', NÅ + 4 * MIN, kall(OLAS, 'b73x'))]);
    expect(modiPå(ut, OLAS.id)).toEqual(['bus']);          // Olasrudveien: bare buss
    expect(modiPå(ut, MORT.id)).toEqual(['metro']);        // T3 hører til Mortensrud
  });
  it('barnestopp uten forelder-id i svaret: posisjonen avgjør (nærmeste kjente innen 250 m) — T3 går fortsatt til Mortensrud, ikke Olasrudveien', () => {
    const ut = kjør([dir('3', 'metro', 'Kolsås', NÅ + 2 * MIN, kall(MORT, 't3', { barn: 'NSR:StopPlace:5687', uten: true })), dir('73X', 'bus', 'Mortensrud', NÅ + 4 * MIN, kall(OLAS, 'b73x'))]);
    expect(modiPå(ut, OLAS.id)).toEqual(['bus']); expect(modiPå(ut, MORT.id)).toEqual(['metro']);
  });
  it('foreldre-id vinner over posisjon: et barnestopp > 250 m fra foreldrestoppet (stor stasjon) hører likevel til foreldrestoppet', () => {
    const c = { quay: { id: 'q', latitude: 59.8493, longitude: 10.8329 + 0.01, stopPlace: { id: 'BARN', name: 'Barn', latitude: 59.8493, longitude: 10.8329 + 0.01, parent: { id: MORT.id } } }, serviceJourney: { id: 's' } };
    expect(stoppForKall(c, new Map([[OLAS.id, OLAS], [MORT.id, MORT]]), OLAS.id)).toEqual({ id: MORT.id, kilde: 'kall' });
    const uten = { quay: { ...c.quay, stopPlace: { ...c.quay.stopPlace, parent: undefined } }, serviceJourney: { id: 's' } };
    expect(stoppForKall(uten, new Map([[OLAS.id, OLAS], [MORT.id, MORT]]), OLAS.id)).toBeNull();   // uten forelder og for langt unna: ingen (aldri ankeret)
  });
  it('en avgang fra et stopp kartet ikke viser, blir ikke hengt på ankeret (74 går fra Mortensrudkrysset, som ikke er med)', () => {
    const ut = kjør([dir('74', 'bus', 'Brynseng', NÅ + MIN, kall({ id: 'NSR:StopPlace:99999', name: 'Ukjent' }, 'b74'))], [OLAS, MORT]);
    expect(ut.flatMap(s => s.avg || []).map(a => a.linje)).not.toContain('74');
    expect(modiPå(ut, OLAS.id)).toEqual([]);
  });
  it('uten eget stoppid: _fra, og som siste utvei ankeret', () => {
    const c0 = { quay: { id: 'q' }, serviceJourney: { id: 's' } };
    expect(stoppForKall({ ...c0, _fra: { id: MORT.id } }, new Set([OLAS.id, MORT.id]), OLAS.id)).toEqual({ id: MORT.id, kilde: 'fra' });
    expect(stoppForKall(c0, new Set([OLAS.id]), OLAS.id)).toEqual({ id: OLAS.id, kilde: 'anker' });
    expect(stoppForKall(c0, new Set([MORT.id]), OLAS.id)).toBeNull();
    // eget stopp finnes men er langt fra alle viste (≥ 250 m): ingen, aldri ankeret
    expect(stoppForKall(kall({ id: 'FJERN', name: 'Fjern', lat: 60.5, lon: 11.5 }, 'f'), new Map([[OLAS.id, OLAS], [MORT.id, MORT]]), OLAS.id)).toBeNull();
    expect(kallStoppId(kall(MORT, 'x'))).toBe(MORT.id); expect(kallStoppId(null)).toBeNull();
  });
  it('modiVedStopp: bare egne avganger og Enturs transportMode (aldri nabostopp)', () => {
    expect([...modiVedStopp(['bus'], [])]).toEqual(['bus']);
    expect([...modiVedStopp(['bus'], ['bus', 'metro'])].sort()).toEqual(['bus', 'metro']);
  });
});

describe('invarianter over tilfeldige fiksturer (universelt, uavhengig av sted)', () => {
  const rng = (() => { let s = 12345; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; })();
  const STOPP = Array.from({ length: 6 }, (_, i) => ({ id: 'S' + i, name: 'Stopp ' + i, lat: 59.85 + i * 0.001, lon: 10.82 + i * 0.001 }));
  const MODI = ['bus', 'metro', 'tram', 'rail'];
  it('et stopp får aldri et transportmiddel som ingen av avgangene fra det har; hver avgang telles på nøyaktig ett stopp', () => {
    for (let n = 0; n < 200; n++) {
      const anker = STOPP[Math.floor(rng() * STOPP.length)], dirs = [], fasit = new Map(STOPP.map(s => [s.id, new Set()]));
      for (let i = 0; i < 1 + Math.floor(rng() * 6); i++) {
        const eier = STOPP[Math.floor(rng() * STOPP.length)], mode = MODI[Math.floor(rng() * MODI.length)];
        const ukjentEier = rng() < 0.15;
        dirs.push(dir('L' + i, mode, 'Mål ' + i, NÅ + (1 + i) * MIN, kall(ukjentEier ? { id: 'X', name: 'X', lat: 70, lon: 20 } : eier, 'c' + n + '_' + i, rng() < 0.5 ? { barn: 'BARN-' + eier.id } : {})));
        if (!ukjentEier) fasit.get(eier.id).add(mode);
      }
      const ut = kjør(dirs, STOPP, anker);
      for (const s of STOPP) {
        const modi = new Set(((ut.find(x => x.id === s.id) || {}).tilbud || []).map(t => t.modus));
        for (const m of modi) expect(fasit.get(s.id).has(m), `${s.id} fikk ${m} uten egen avgang (tilfelle ${n})`).toBe(true);
      }
      const antall = ut.flatMap(s => s.avg || []).length;
      expect(antall).toBeLessThanOrEqual(dirs.length);
    }
  });
});

describe('«fra <stopp> · N min å gå» på rader fra et annet stopp (v1.218.581)', async () => {
  const { merkFraAndreStopp } = await import('../src/stoppModi.js');
  const { naboTekst } = await import('../src/naboRader.js');
  const { radGang } = await import('../src/views/auto.js');
  const { readFileSync } = await import('node:fs');
  const kjente = new Map([[OLAS.id, OLAS], [MORT.id, MORT]]);
  const gangTil = s => ({ mins: s.id === MORT.id ? 7 : 1, målt: s.id === MORT.id });
  const t3 = () => dir('3', 'metro', 'Kolsås', NÅ + 2 * MIN, kall(MORT, 't3', { barn: 'NSR:StopPlace:5687' }));
  const b73 = () => dir('73X', 'bus', 'Mortensrud', NÅ + 4 * MIN, kall(OLAS, 'b73x'));
  it('T3 fra Mortensrud får _fra og «fra Mortensrud · 7 min å gå»; gangtiden regnes dit (ikke til Olasrudveien)', () => {
    const dirs = [t3(), b73()];
    expect(merkFraAndreStopp(dirs, kjente, OLAS.id, gangTil)).toBe(1);
    const c = dirs[0].calls[0].call;
    expect(c._fra).toMatchObject({ id: MORT.id, name: 'Mortensrud', gangMin: 7 });
    expect(naboTekst(c)).toBe('fra Mortensrud · 7 min å gå');
    expect(radGang(c, 1, s => gangTil(s).mins)).toBe(7);          // «gå om» regnes mot 7 min, ikke 1
    expect(dirs[1].calls[0].call._fra).toBeUndefined();            // rad fra stoppet du står ved: ingen «fra»-linje
  });
  it('idempotent; eksisterende _fra overstyres ikke; ukjent eier og anker-fallback merkes ikke', () => {
    const dirs = [t3()]; merkFraAndreStopp(dirs, kjente, OLAS.id, gangTil);
    const f = dirs[0].calls[0].call._fra; expect(merkFraAndreStopp(dirs, kjente, OLAS.id, gangTil)).toBe(0); expect(dirs[0].calls[0].call._fra).toBe(f);
    const eks = dir('3', 'metro', 'K', NÅ, { ...kall(MORT, 'x'), _fra: { id: 'ANNET', name: 'Annet' } });
    merkFraAndreStopp([eks], kjente, OLAS.id, gangTil); expect(eks.calls[0].call._fra.id).toBe('ANNET');
    const ukjent = dir('9', 'bus', 'X', NÅ, kall({ id: 'U', name: 'U', lat: 70, lon: 20 }, 'u')), uten = dir('9', 'bus', 'X', NÅ, { quay: { id: 'q' }, serviceJourney: { id: 's' } });
    expect(merkFraAndreStopp([ukjent, uten], kjente, OLAS.id, gangTil)).toBe(0);
  });
  it('kildebinding: stemplingen skjer før tavleDel (gangtid, rekker og anbefalt regnes etter den)', () => {
    const s = readFileSync('src/views/auto.js', 'utf8');
    const a = s.indexOf('merkFraAndreStopp(iRetning,'), b = s.indexOf('const del = utenEgenTur(tavleDel(iRetning,');
    expect(a).toBeGreaterThan(0); expect(a).toBeLessThan(b);
  });
});
