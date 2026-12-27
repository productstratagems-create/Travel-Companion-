// Reisekort iterasjon 12 (v1.218.554): kartets gangrute følger kortets anbefalte stopp (én definisjon), ikke ankerstoppet og «øverste alternativ».
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { anbefaltStoppForKart, gangRuterForKart } from '../src/anbefaling.js';

const medKoord = s => (s && Number.isFinite(s.lat) ? s : null);
const fra = { id: 'S2', name: 'Mortensrud', lat: 59.83, lon: 10.85 };
describe('anbefaltStoppForKart', () => {
  it('stoppet raden går fra, når det ikke er ankeret — med gangtid og målt-flagg', () => {
    const s = anbefaltStoppForKart({ call: { _fra: fra }, gang: 9 }, 'S1', medKoord, () => true);
    expect(s).toMatchObject({ id: 'S2', name: 'Mortensrud', lat: 59.83, gangMin: 9, målt: true });
  });
  it('«rekk den lenger ned»: det neste stoppet raden rekkes fra', () => {
    const s = anbefaltStoppForKart({ rekk: { stopp: { id: 'S3', navn: 'Hellerud', lat: 59.9, lon: 10.9 }, gangMin: 4, målt: false }, call: { _fra: fra } }, 'S1', medKoord, () => null);
    expect(s).toMatchObject({ id: 'S3', name: 'Hellerud', gangMin: 4, målt: false });
  });
  it('null når raden går fra ankeret (ingenting å bytte) eller stedet mangler koordinat', () => {
    expect(anbefaltStoppForKart({ call: { _fra: { ...fra, id: 'S1' } }, gang: 2 }, 'S1', medKoord, () => null)).toBeNull();
    expect(anbefaltStoppForKart({ call: {}, gang: 2 }, 'S1', medKoord, () => null)).toBeNull();
    // v1.218.734 (bevisst endret): et annet stopp uten koordinater er «ukjent», ikke null — kartet tegner da ingen annen rute.
    expect(anbefaltStoppForKart({ call: { _fra: { id: 'S2', name: 'x' } } }, 'S1', medKoord, () => null)).toMatchObject({ id: 'S2', ukjentKoord: true });
    expect(anbefaltStoppForKart(null, 'S1', medKoord, () => null)).toBeNull();
  });
});
describe('gangRuterForKart: ett tema', () => {
  const anker = [[1, 1], [1, 2]], alt = [[1, 1], [2, 2]], gåHit = [[1, 1], [3, 3], [4, 4]];
  it('anbefalt stopp med kjent rute: bare den (ankerets rute tegnes ikke)', () => {
    expect(gangRuterForKart({ ankerRute: anker, altRute: alt, anbefalt: true, gåHitRute: null })).toEqual([alt]);
  });
  it('anbefalt stopp uten rute ennå: ankerets rute står til den kommer', () => {
    expect(gangRuterForKart({ ankerRute: anker, altRute: null, anbefalt: true })).toEqual([anker]);
  });
  it('uten anbefalt-stopp: som før (anker + alternativ), og «gå hit» legges alltid til', () => {
    expect(gangRuterForKart({ ankerRute: anker, altRute: alt, anbefalt: false })).toEqual([anker, alt]);
    expect(gangRuterForKart({ ankerRute: anker, altRute: alt, anbefalt: false, gåHitRute: gåHit })).toEqual([anker, alt, gåHit]);
    expect(gangRuterForKart({ ankerRute: null, altRute: null, anbefalt: false })).toEqual([]);
  });
});
describe('auto.js bruker dem', () => {
  const k = readFileSync('src/views/auto.js', 'utf8');
  it('alternativstoppet og rutene følger kortets anbefaling', () => {
    expect(k).toMatch(/_atAlt = as; _altErAnbefalt = true;/);
    expect(k).toMatch(/anbefaltStoppForKart\(anb\.rad, _stop\.id, medKoord, /);
    expect(k).toMatch(/const _ruter = gangRuterForKart\(\{ ankerRute: walkPts, altRute: [^\n]*anbefalt: _altErAnbefalt, gåHitRute: /);
  });
});
