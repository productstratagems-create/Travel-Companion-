// EKTE TUR (2026-12-21, linje 3), tunnelen Brynseng → Jernbanetorget: bare
// nettverksfikser (640–3305 m, til slutt frosset). «Du er ved X» ble lest ut
// av en slik fiks (radius = nøyaktigheten) og pekte på stoppet nærmest
// det frosne punktet, ikke der toget var: kl. 10:03:24 «ved Tøyen» mens toget
// sto på Grønland (rutetid 10:03). Nå: en fiks uten brukbar nøyaktighet eller
// for gammel sier ikke «ved» — rutetiden svarer, og sier at den gjør det.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { vedOgNeste, VED_MAKS_ACC_M, VED_MAKS_ALDER_MS } from '../src/api/ombord.js';
import { vedNesteHtml } from '../src/views/auto.js';

const L = JSON.parse(gunzipSync(readFileSync('simulering/ekte/mortensrud-jernbanetorget-2026-12-21.json.gz')));
const k = { nøkkel: 'x', call: L.kall['RUT:ServiceJourney:de052883e1cfb4f12558a74a88e25bfe'].call };
const medFiks = (kl) => {
  const b = L.bilder.find(x => x.p && new Date(x.t).toISOString().slice(11, 19) === kl);
  return { b, fiks: { lat: b.p[0], lon: b.p[1], acc: b.p[2], at: b.p[3] } };
};

describe('ekte tur: tunnel uten brukbar fiks', () => {
  it('10:03:24 med fiks på 2188 m: ikke «ved Tøyen»; rutetiden sier Jernbanetorget neste', () => {
    const { b, fiks } = medFiks('09:03:24');            // UTC
    expect(fiks.acc).toBeGreaterThan(VED_MAKS_ACC_M);
    const r = vedOgNeste(k, b.t, fiks);
    expect(r.ved).toBeNull();
    expect(r.neste.name).toBe('Jernbanetorget');
    expect(r.fraRutetid).toBe(true);
  });
  it('en gammel fiks (> VED_MAKS_ALDER_MS) sier heller ikke «ved», selv med god nøyaktighet', () => {
    const { b } = medFiks('08:57:52');
    const gammel = { lat: 59.9094, lon: 10.8121, acc: 5, at: b.t - VED_MAKS_ALDER_MS - 1000 };   // Brynseng
    expect(vedOgNeste(k, b.t, gammel).ved).toBeNull();
  });
  it('en fersk, nøyaktig fiks ved Brynseng sier fortsatt «ved Brynseng»', () => {
    const t = Date.parse('2026-12-21T09:55:00+01:00');
    const r = vedOgNeste(k, t, { lat: 59.9094, lon: 10.8121, acc: 5, at: t - 2000 });
    expect(r.ved && r.ved.name).toBe('Brynseng');
    expect(r.fraRutetid).toBeFalsy();
  });
  it('raden sier «etter rutetid» når posisjonen ikke brukes', () => {
    const p = { k, stop: { name: 'Jernbanetorget', at: 1 }, neste: { name: 'Jernbanetorget', at: 1 }, forrige: { name: 'Grønland' }, fraRutetid: true };
    expect(vedNesteHtml(p, 0)).toContain('posisjon ukjent · etter rutetid');
    expect(vedNesteHtml(p, 0)).not.toMatch(/<div class="ved-rad">[^<]*mellom[^]*?etter rutetid<\/span><\/div>.*<b>Jernbanetorget<\/b>.*etter/s);   // merket står på egen rad, ikke i raden som avkortes
    expect(vedNesteHtml({ ...p, fraRutetid: false }, 0)).not.toContain('etter rutetid');
  });
});
