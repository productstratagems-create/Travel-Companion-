/**
 * EVALUERING AV STOPPVALGET (v1.218.442). Plangrunnlag: «vurder i hvilken grad funksjonen som skal velge beste stasjon faktisk velger beste stasjon».
 *
 * Fasit: Enturs reisesøk fra samme posisjon til de samme målene (opptakene `*.reisesok`). For hvert mål er den tidligste ankomsten blant reisene fasit, og påstigningsstoppet på den
 * reisen er Enturs «beste stopp». Appens valg uten mål gjenskapes fra opptakene med samme kode som appen kjører: geokoderen → kandidatlista (som `findNearestStation`),
 * stoppinfo → `infoFraSvar`, og `rankStops` (auto.js) — det øverste stoppet er overskriften. Målingen er REGRET: minutter senere ankomst om du velger appens stopp i stedet for
 * Enturs, regnet bare der de tre reisene Entur ga per mål inneholder appens stopp (ellers «ikke dekket», uten påstand).
 *
 * Dette er en måling, ikke en kvalitetsgrense: testen verifiserer at målingen virker (rader, treff regnet riktig), og skriver tabellen. Tallene står i docs/stoppvalg-evaluering.md.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { lastOpptak, SCENARIOER } from './fixtures/entur/avspilling.js';
import { TRANSIT_CATS, modesOf } from '../src/api/stopCats.js';
import { infoFraSvar } from '../src/api/stops.js';
import { besteFraReiser } from '../src/reiseTil.js';
import { rankStops } from '../src/views/auto.js';
import { haver } from '../src/haversine.js';

const STOP_CATS = new Set(TRANSIT_CATS);
const ms = t => Date.parse(t);
const grunn = id => id;   // et stopp kan stå med barn-id; sammenlignes mot både id og forelder

/** Kandidatlista slik findNearestStation bygger den, fra geokoder-opptaket. */
export function kandidater(geo, lat, lon) {
  return ((geo && geo.features) || [])
    .filter(f => (f.properties.category || []).some(c => STOP_CATS.has(c)))
    .map(f => ({
      name: f.properties.name || f.properties.label, id: f.properties.id,
      lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0],
      distM: Math.round(haver(lat, lon, f.geometry.coordinates[1], f.geometry.coordinates[0])),
      cats: (f.properties.category || []).filter(c => STOP_CATS.has(c)), modes: modesOf(f.properties.category),
    }))
    .sort((a, b) => a.distM - b.distM);
}
/** Påstigningsstoppet (id + forelder) og ankomst for hver reise, fra reisesøket. */
export function reiser(tps) {
  return (tps || []).map(tp => {
    const legs = tp.legs || [], kol = legs.filter(l => l.mode && l.mode !== 'foot');
    if (!kol.length) return null;
    const q = kol[0].fromPlace && kol[0].fromPlace.quay, sp = q && q.stopPlace;
    return { ider: [sp && sp.id, sp && sp.parent && sp.parent.id].filter(Boolean), ank: ms(legs[legs.length - 1].expectedEndTime || legs[legs.length - 1].aimedEndTime) };
  }).filter(Boolean);
}
/** Ren: regret i minutter for å velge `valgtId` (id eller forelder) mot beste reise; null = ikke dekket. */
export function regretMin(rs, valgtIder) {
  if (!rs.length) return null;
  const best = Math.min(...rs.map(r => r.ank));
  const via = rs.filter(r => r.ider.some(i => valgtIder.includes(i)));
  return via.length ? Math.round((Math.min(...via.map(r => r.ank)) - best) / 60000) : null;
}

describe('regretMin (målingen selv)', () => {
  const rs = [{ ider: ['A'], ank: 60 * 60000 }, { ider: ['B', 'P'], ank: 75 * 60000 }];
  it('0 når valget er beste reise, forskjellen ellers, null når valget ikke er dekket', () => {
    expect(regretMin(rs, ['A'])).toBe(0); expect(regretMin(rs, ['P'])).toBe(15); expect(regretMin(rs, ['Z'])).toBeNull(); expect(regretMin([], ['A'])).toBeNull();
  });
});

describe('stoppvalget mot Enturs reisesøk (opptak)', () => {
  const rader = [];
  afterEach(() => vi.useRealTimers());
  for (const navn of SCENARIOER) {
    it(navn, () => {
      const hoved = lastOpptak(navn), rs = lastOpptak(navn + '.reisesok');
      const { lat, lon } = hoved.scenario.posisjon, nå = ms(hoved.scenario.tid);
      vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(nå);
      const liste = kandidater(hoved.opptak.geokoder.svar, lat, lon);
      const info = infoFraSvar(hoved.opptak.stoppinfo.svar);
      const valgt = rankStops(liste, { byId: new Map(), byName: new Map() }, [], s => info.get(s.id))[0];
      const nærmest = liste[0];
      expect(valgt).toBeTruthy();
      const svar = rs.opptak['reisesøk'].svar.data;
      for (const [k, v] of Object.entries(svar)) {
        const tps = (v && v.tripPatterns) || [], r = reiser(tps), fasit = besteFraReiser(tps, nå - 60_000);
        if (!r.length || !fasit) continue;
        const fasitIder = r.filter(x => x.ank === Math.min(...r.map(y => y.ank)))[0].ider;
        rader.push({ scenario: navn, mål: k, appen: valgt.name + ' (' + valgt.distM + ' m)', entur: fasit.name,
          treff: fasitIder.includes(valgt.id) ? 'ja' : 'nei', regret: regretMin(r, [valgt.id]), nærmestRegret: regretMin(r, [nærmest.id]) });
      }
    });
  }
  it('bundet til docs/stoppvalg-evaluering.md: alle bommer er på Ranheim, der stasjonen ligger like utenfor 400 m-båndet', () => {
    const bom = rader.filter(r => r.treff === 'nei');
    expect(bom.length).toBe(4); expect(bom.every(r => r.scenario === 'ranheim_dag')).toBe(true);
    expect(bom.every(r => r.entur === 'Ranheim stasjon')).toBe(true);
    expect(bom.map(r => r.regret).filter(x => x != null).sort((a, b) => a - b)).toEqual([22, 30]);
    const h = lastOpptak('ranheim_dag'), { lat, lon } = h.scenario.posisjon;
    const liste = kandidater(h.opptak.geokoder.svar, lat, lon), stasjon = liste.find(s => s.name === 'Ranheim stasjon');
    expect(stasjon.distM).toBe(477); expect(stasjon.distM).toBeGreaterThan(400);   // VIKTIG_GANG_M, båndFor(121) = 400
  });
  it('tabellen (målingen er ikke en grense)', () => {
    expect(rader.length).toBeGreaterThan(0);
    const dekket = rader.filter(r => r.regret != null);
    // eslint-disable-next-line no-console
    console.table(rader);
    // eslint-disable-next-line no-console
    console.log('mål:', rader.length, '| treff:', rader.filter(r => r.treff === 'ja').length, '| dekket:', dekket.length, '| middel-regret (dekket):', dekket.length ? (dekket.reduce((a, r) => a + r.regret, 0) / dekket.length).toFixed(1) : '–', 'min');
  });
});
