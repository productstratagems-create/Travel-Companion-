/** v1.218.773: kartet tegner ALLE anbefalte reiser med «alle» i Fokus (ikke bare den første). FIKTIVE data. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ekstraReiserForKart } from '../src/ui/fokusKartReiser.js';
import { fokusBein } from '../src/ui/fokusKart.js';
import { anbefalingKartNøkkel } from '../src/anbefaling.js';
const kort = (id, stoppId, min) => ({ id, tekst: id, a: { rad: { stoppId, min } } });
const råFor = a => ({ call: { jid: a.rad.stoppId + a.rad.min }, k: { stoppId: a.rad.stoppId, ms: a.rad.min * 60000 }, as: { id: a.rad.stoppId } });
const kjør = (k, primær = '-') => ekstraReiserForKart({ kort: k, primærNøkkel: primær, råFor, ro: (id, rå) => rå, nøkkel: anbefalingKartNøkkel });
describe('ekstraReiserForKart', () => {
  it('REPRODUKSJON: tre retninger gir to ekstra reiser i tillegg til den første (før: bare den første ble tegnet)', () => {
    const k = [kort('hjem', 'S1', 5), kort('mot', 'S2', 7), kort('andre', 'S3', 9)];
    const x = kjør(k, anbefalingKartNøkkel({ stoppId: 'S1', ms: 5 * 60000 }));
    expect(x.map(e => e.id)).toEqual(['mot', 'andre']); expect(x[0].k.stoppId).toBe('S2'); expect(x[0].as.id).toBe('S2');
  });
  it('samme avgang i to retninger tegnes én gang; ukjent stopp hoppes over; ro kan si «ingenting ennå»', () => {
    expect(kjør([kort('a', 'S2', 7), kort('b', 'S2', 7)]).length).toBe(1);
    expect(ekstraReiserForKart({ kort: [kort('a', 'S2', 7)], råFor, ro: () => null, nøkkel: anbefalingKartNøkkel })).toEqual([]);
  });
  it('ro per retning og opprydding: id-ene sendes til rydd', () => {
    let sett = null; ekstraReiserForKart({ kort: [kort('hjem', 'S1', 5), kort('mot', 'S2', 7)], råFor, ro: (id, r) => r, nøkkel: anbefalingKartNøkkel, rydd: i => { sett = i; } });
    expect(sett).toEqual(['hjem', 'mot']);
  });
});
describe('fokusBein med flere anbefalte avgangene', () => {
  const bein = [{ ms: 60000 * 5 }, { ms: 60000 * 7 }, { ms: 60000 * 9 }];
  it('beholder beina til alle anbefalte avganger fra ankeret; enkeltobjekt virker som før', () => {
    const a = [{ stoppId: 'S', ms: 60000 * 5 + 1000 }, { stoppId: 'S', ms: 60000 * 9 }, { stoppId: 'ANNET', ms: 60000 * 7 }];
    expect(fokusBein(bein, a, 'S').map(b => b.ms)).toEqual([300000, 540000]);
    expect(fokusBein(bein, { stoppId: 'S', ms: 420000 }, 'S').length).toBe(1); expect(fokusBein(bein, [null], 'S')).toEqual([]);
  });
});
describe('koblingen i auto.js', () => {
  const s = readFileSync('src/views/auto.js', 'utf8');
  it('kortene og kartet leser ÉN beregning (_perRetning); alle linjer tegnes; nøkkel og ramme har med alle', () => {
    expect(s).toContain('const r = _perRetning;');
    expect(s).toContain('_anbEkstra.forEach(x => _tegnAnbLinje(x.e.call, x.fraS, x.l, x.mål));');
    expect(s).toContain("'|ae' + _anbEkstra.map(");
    expect(s).toContain('_anbListe.forEach(e => _ks.ids.add(e.k.stoppId));');
    expect(s).toContain('const _avgR = _avgR0 ? { ..._avgR0, pts: _avgR0.pts.concat(_ekstraPts) } : null;');
    expect(s).toContain('_anbListe.forEach(e => { const r = e.as && Number.isFinite(e.as.lat) ? gangRuteTil(e.as) : null; if (r) _ruter.push(r); });');
  });
});
