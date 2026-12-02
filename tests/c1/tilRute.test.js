import { describe, it, expect } from 'vitest';
import { tilRute, rutbareEtapper } from '../../src/pakker/tilRute.js';
import { lagScenarier } from './scenarier.js';

const gj = async () => { const S = await lagScenarier(); return JSON.parse(JSON.stringify(S.S1.modell.pakker.find(x => x.status.kode === 'GJENNOMFØRBAR'))); };
describe('tilRute: etappe → rutefelt', () => {
  it('alle kollektivledd (ut, mellom, retur) gir fra/til/stoppId/koordinater/tid fra SAMME etappe', async () => {
    const p = await gj(), ids = rutbareEtapper(p); expect(ids).toEqual(p.etapper.filter(e => e.type === 'kollektiv').map(e => e.id)); expect(ids.length).toBeGreaterThanOrEqual(3);
    for (const id of ids) { const e = p.etapper.find(x => x.id === id), r = tilRute(p, id); expect(r.fra.lat).toBe(e.fra.lat); expect(r.til.lon).toBe(e.til.lon); expect(r.til.id).toBe(e.til.stoppId || null); expect(r.ms).toBe(Date.parse(e.kollektiv && e.kollektiv.avgang || e.start)); expect(r.etappeId).toBe(id); }
    expect(tilRute(p, 'E2').fra.id).toBe('NSR:StopPlace:60260'); expect(tilRute(p, 'E2').til.id).toBe('NSR:StopPlace:4048');
  });
  it('startsted uten id i motoren får brukerens eget navn og id når koordinatene er de samme — ikke ellers', async () => {
    const p = await gj(), e1 = p.etapper.find(x => x.id === 'E1'), start = { navn: 'Ranheim stasjon', id: 'NSR:StopPlace:S0', lat: e1.fra.lat, lon: e1.fra.lon };
    expect(tilRute(p, 'E1').fra.id).toBeNull(); const r = tilRute(p, 'E1', start); expect(r.fra).toMatchObject({ label: 'Ranheim stasjon', id: 'NSR:StopPlace:S0' });
    expect(tilRute(p, 'E1', { ...start, lat: start.lat + 0.01 }).fra.id).toBeNull();   // annet sted: ingen lånt id
    expect(tilRute(p, 'E2', start).fra.id).toBe('NSR:StopPlace:60260');                 // andre ledd rører ikke startstedet
  });
  it('ikke-kollektiv, ikke beregnet, ukjent id eller uten tid → null (ingen gjetning)', async () => {
    const p = await gj(); expect(tilRute(p, 'G1')).toBeNull(); expect(tilRute(p, 'X9')).toBeNull(); expect(tilRute(null, 'E1')).toBeNull();
    const q = JSON.parse(JSON.stringify(p)); q.etapper.find(e => e.id === 'E2').status = 'ikke beregnet'; expect(tilRute(q, 'E2')).toBeNull(); expect(rutbareEtapper(q)).not.toContain('E2');
    const t = JSON.parse(JSON.stringify(p)); const e = t.etapper.find(x => x.id === 'E2'); e.start = null; if (e.kollektiv) e.kollektiv.avgang = null; expect(tilRute(t, 'E2')).toBeNull();
  });
});

describe('tilRute: linje og klokkeslett til «åpne akkurat denne avgangen»', () => {
  it('linje = første kollektivlinje på etappen, hhmm = avgangen i Oslo-tid, begge fra SAMME etappe', async () => {
    const p = await gj();
    for (const id of rutbareEtapper(p)) { const e = p.etapper.find(x => x.id === id), r = tilRute(p, id), kode = e.kollektiv.linjer[0] && e.kollektiv.linjer[0].kode;
      expect(r.linje).toBe(kode ?? null); expect(r.hhmm).toBe(new Date(r.ms).toLocaleTimeString('nb-NO', { timeZone: 'Europe/Oslo', hour: '2-digit', minute: '2-digit' }).replace('.', ':')); expect(r.hhmm).toMatch(/^\d{2}:\d{2}$/); }
    const q = JSON.parse(JSON.stringify(p)); q.etapper.find(e => e.id === 'E2').kollektiv.linjer = []; expect(tilRute(q, 'E2').linje).toBeNull();
  });
});

import { finnFavAvgang } from '../../src/api/usual.js';
import { adaptTripPattern } from '../../src/api/adapt.js';
import { mønster } from '../fixtures/pakker/konstruerteKilder.js';
describe('gjennom pipeline: tavlas treffregel velger akkurat pakkens avgang', () => {
  it('for hvert kollektivledd: riktig linje og tid blant tripmønstre fra Entur-formen, ikke naboavgangen 10 min unna og ikke en annen linje på minuttet', async () => {
    const p = await gj();
    for (const id of rutbareEtapper(p)) {
      const r = tilRute(p, id), linje = r.linje || '73', MIN = 60000, mk = (dt, kode) => adaptTripPattern(mønster({ avgang: r.ms + dt * MIN, varMin: 20, kode }));
      const rader = [mk(-10, linje), mk(0, linje), mk(0, linje === '99' ? '98' : '99'), mk(10, linje)], fav = { line: r.linje, departureHHMM: r.hhmm };
      const hit = finnFavAvgang(fav, rader, r.ms); expect(r.linje, id).toBeTruthy(); expect(hit, id).toBe(rader[1]);
      expect(finnFavAvgang(fav, [rader[0], rader[3]], r.ms)).toBeNull();   // bare naboer 10 min unna: ingen treff (tavla sier det i stedet for å åpne feil tog)
    }
  });
});

describe('tilRute: startMs (når du går hjemmefra) er adskilt fra ms (første kollektivavgang)', () => {
  it('startMs = etappens start; for utreisen med gange først er den tidligere enn avgangen; ellers aldri senere', async () => {
    const p = await gj();
    for (const id of rutbareEtapper(p)) { const e = p.etapper.find(x => x.id === id), r = tilRute(p, id); expect(r.startMs).toBe(Date.parse(e.start)); expect(r.startMs).toBeLessThanOrEqual(r.ms); }
    expect(tilRute(p, 'E1').startMs).toBeLessThan(tilRute(p, 'E1').ms);   // innspilt Ranheim: gange til holdeplassen før avgangen
  });
});

describe('tilRute: startMs er aldri senere enn avgangen', () => {
  it('en etappe med start etter avgangen (uregelmessig data) søkes fra avgangen, ikke fra et senere tidspunkt', async () => {
    const p = await gj(), e = p.etapper.find(x => x.id === 'E2'); e.start = new Date(Date.parse(e.kollektiv.avgang) + 5 * 60000).toISOString();
    expect(tilRute(p, 'E2').startMs).toBe(Date.parse(e.kollektiv.avgang));
  });
});
