/** De elleve C1-scenariene (ti fra planen + S11) som søkemodeller (1.2.0). Innspilt = ekte CI-opptak (rutetid); KONSTRUERT = deterministiske kilder, merket som det. */
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { byggPakker, søkPakker } from '../../src/pakker/pakke.js';
import { tilSøkemodell, oppdaterSøkemodell } from '../../src/pakker/resultatmodell.js';
import { lagScenario } from '../../src/pakker/scenario.js';
import { scenario, konstruerteKilder, START } from '../pakker/hjelp.js';

const les = f => JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/' + f)));
const UBEGR = { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9 };
const radFra = (fil, dato, navn, { ubegrenset = false, modus } = {}) => {
  const r = les(fil), k = r.kjøringer.find(x => x.dato === dato && (!modus || x.modus === modus)), s = k.startpunkter.find(x => x.navn === navn);
  const sc = lagScenario({ ...s.scenario, ...(ubegrenset ? { utvalg: { ...s.scenario.utvalg, ...UBEGR } } : {}) });
  return { s, k, modell: tilSøkemodell(s, { scenario: sc, kjørt: k.kjørt }) };
};
const stopp = (n, m0 = 3000) => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: m0 + 500 * i }));
export const kilderMed = (punkter, o = {}) => { const k = konstruerteKilder(o); k.retninger = async () => ({ status: 'ok', retninger: [{ navn: 'nord', punkter }] }); return k; };
const KJØRT = '2026-12-05T07:00:00.000Z';
const konstruert = async (sc, k) => tilSøkemodell(await byggPakker(sc, k), { scenario: sc, kjørt: KJØRT });

export async function lagScenarier() {
  const S = {};
  S.S1 = { tekst: 'Ranheim onsdag (innspilt): gjennomførbare funnet, første etter 64 s', modell: radFra('live-b4-2026-12-01.json.gz', '2026-12-09', 'ranheim').modell };
  S.S2 = { tekst: 'Mortensrud tirsdag (innspilt): gjennomførbar tidlig', modell: radFra('live-b4-2026-12-01.json.gz', '2026-12-15', 'mortensrud').modell };
  S.S3 = { tekst: 'Mortensrud lørdag (innspilt): første gjennomførbare først etter 89 s', modell: radFra('live-b4-2026-12-01.json.gz', '2026-12-12', 'mortensrud').modell };
  S.S4 = { tekst: 'Tretten onsdag (innspilt): bare usikre pakker', modell: radFra('live-utvalg-2026-12-01.json.gz', '2026-12-09', 'tretten', { ubegrenset: true }).modell };
  S.S5 = { tekst: 'Tretten tirsdag (innspilt): manglende datagrunnlag', modell: radFra('live-utvalg-2026-12-01.json.gz', '2026-12-15', 'tretten', { ubegrenset: true }).modell };
  { const sc = scenario({ utvalg: { ...UBEGR } }); S.S6 = { tekst: 'API-feil (KONSTRUERT): Entur feiler', modell: await konstruert(sc, kilderMed(stopp(4), { kollektiv: 'feil' })) }; }
  S.S7 = { tekst: 'Stoppet av tidsgrensen (innspilt, 45 s): Ranheim onsdag uten gjennomførbare', modell: radFra('live-b4-sekvensiell-2026-12-01.json.gz', '2026-12-09', 'ranheim', { modus: 'progressiv' }).modell };
  { const sc = scenario({ retur: { vinduerMin: Array.from({ length: 30 }, (_, i) => i * 5) }, utvalg: { ...UBEGR, maksKall: 100, samtidighet: 4, målGjennomførbarePerRetning: 100, maksParPerRetning: 100 } });
    const k = konstruerteKilder(); k.retninger = async () => ({ status: 'ok', retninger: [0, 1, 2, 3].map(i => ({ navn: 'r' + i, punkter: stopp(7, 3000 + i * 1000).map(p => ({ ...p, id: p.id + 'r' + i })) })) });
    S.S8 = { tekst: 'Ressursbrudd (KONSTRUERT): tungt forsøk over kallgrensen', modell: await konstruert(sc, k) }; }
  { const r = radFra('live-utvalg-2026-12-01.json.gz', '2026-12-09', 'ranheim', { ubegrenset: true }); S.S9 = { tekst: 'Helligdagsregel i lunsjens åpningstid (innspilt): Ranheim onsdag', modell: r.modell }; }
  { const sc = scenario({ utvalg: { ...UBEGR, målGjennomførbarePerRetning: 100, maksParPerRetning: 100 } }); S.S10 = { tekst: 'Uttømt (KONSTRUERT, lite rom): alle kombinasjoner brutt', modell: await konstruert(sc, kilderMed(stopp(3), { kollektivMin: () => 117 })) }; }
  { const sc = scenario({ utvalg: { ...UBEGR, maksParPerRetning: 2, målGjennomførbarePerRetning: 100 } }); S.S11 = { tekst: 'Ingen funnet i det som ble undersøkt, men søket er ufullstendig (KONSTRUERT): budsjettet kuttet søket', modell: await konstruert(sc, kilderMed(stopp(6), { kollektivMin: () => 117 })) }; }
  return S;
}

/** Progressiv sekvens (KONSTRUERT): alle søkemodellene som oppstår underveis. */
export async function progressivSekvens() {
  const sc = scenario({ utvalg: { ...UBEGR, samtidighet: 1, målGjennomførbarePerRetning: 100, maksParPerRetning: 6 } }), ut = []; let m = null;
  for await (const h of søkPakker(sc, kilderMed(stopp(4)))) { m = oppdaterSøkemodell(m, h, { scenario: sc, kjørt: KJØRT }); ut.push({ type: h.type, modell: m }); }
  return ut;
}
