import { it } from 'vitest';
import { byggPakker } from '../src/pakker/pakke.js';
import { scenario } from '../tests/pakker/hjelp.js';
import { kilderMed } from '../tests/c1/scenarier.js';
import { START } from '../tests/pakker/hjelp.js';
const stoppN = n => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: 3000 + 500 * i }));
it('måling', async () => { const rad = [];
  for (const antall of [1, 2, 3]) for (const lunsj of [true, false]) { const k = kilderMed(stoppN(5)); const r = await byggPakker(scenario({ antallOpplevelser: antall, måltid: lunsj ? 'lunsj' : 'ingen', utvalg: { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9, maksParPerRetning: 12, målGjennomførbarePerRetning: 100 } }), k);
    const kl = {}; for (const p of r.pakker) kl[p.kontroll.ord] = (kl[p.kontroll.ord] || 0) + 1;
    rad.push({ antall, lunsj, pakker: r.pakker.length, kall: r.kostnad.kallTotalt, kallPerPakke: +(r.kostnad.kallTotalt / r.pakker.length).toFixed(1), steder: k.kall.steder.length, kollektiv: k.kall.kollektiv.length, gå: k.kall.gå.length, ord: kl, totalMinGjennomsnitt: Math.round(r.pakker.reduce((a, p) => a + (p.nøkkeltall.totalMin || 0), 0) / r.pakker.length) }); }
  console.log('RAD ' + JSON.stringify(rad)); });
