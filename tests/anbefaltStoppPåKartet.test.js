// v1.218.734 — Kartets gangrute følger kortets anbefalte stopp (Øgården), ikke «øverste alternativ» (Kantarellen).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { anbefaltStoppForKart } from '../src/anbefaling.js';

const medKoord = f => (f && Number.isFinite(f.lat)) ? f : null;   // Øgården finnes ikke i nærstopplista
const kai = c => (c && c.quay && c.quay.latitude != null ? { lat: c.quay.latitude, lon: c.quay.longitude } : null);
const rad = (quay) => ({ gang: 15, call: { _fra: { id: 'NSR:StopPlace:Ø', name: 'Øgården' }, quay } });

describe('anbefaltStoppForKart: kortets stopp eller ingen annen (v1.218.734)', () => {
  it('REPRODUKSJON: uten koordinater i nærstopplista ga det null (= «ankerstoppet»), og kartet falt til øverste alternativ', () => {
    // gammel kontrakt: null; nå skal «vet ikke koordinatene» være et eget svar
    const r = anbefaltStoppForKart(rad(null), 'NSR:StopPlace:M', medKoord, () => true);
    expect(r).not.toBeNull();
    expect(r.ukjentKoord).toBe(true);
    expect(r.name).toBe('Øgården');
  });
  it('koordinatene fra kaien avgangen går fra brukes når nærstopplista ikke har stoppet', () => {
    const r = anbefaltStoppForKart(rad({ latitude: 59.85, longitude: 10.81 }), 'NSR:StopPlace:M', medKoord, () => true, kai);
    expect(r).toMatchObject({ id: 'NSR:StopPlace:Ø', name: 'Øgården', lat: 59.85, lon: 10.81, gangMin: 15 });
    expect(r.ukjentKoord).toBeUndefined();
  });
  it('ankerstoppet er fortsatt null; rekk uten koordinater er ukjent', () => {
    expect(anbefaltStoppForKart({ call: { _fra: { id: 'A', name: 'x', lat: 1, lon: 1 } }, gang: 2 }, 'A', medKoord, () => null)).toBeNull();
    expect(anbefaltStoppForKart({ call: {} }, 'A', medKoord, () => null)).toBeNull();
    expect(anbefaltStoppForKart({ rekk: { stopp: { id: 'B', navn: 'Hellerud' } } }, 'A', medKoord, () => null).ukjentKoord).toBe(true);
  });
  it('kilde: auto.js tegner ingen annen rute når kortets stopp er ukjent', () => {
    const a = readFileSync('src/views/auto.js', 'utf8');
    expect(a).toMatch(/if \(as && as\.ukjentKoord\) \{[\s\S]{0,400}_atAlt = null;/);
    expect(a).toMatch(/c => quayLatLon\(c && c\.quay\)/);
  });
});
