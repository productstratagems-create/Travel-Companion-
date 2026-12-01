/**
 * BYGGESKRIPT (C1 stoppunkt 2): lager prototype/pakker/data/avspilling.js fra (a) REGISTRERTE B4-opptak og (b) KONSTRUERTE hendelsesstrømmer fra søkPakker over deterministiske fixture-kilder.
 * Aldri importert av prototypen. INGEN nettverk: fetch/XMLHttpRequest/WebSocket og node:http(s) stubbes til å kaste; `nettverksforsøk` i resultatet må være 0.
 * Proveniens: registrert · beregnet (gjøres i prototypen, aldri her) · konstruert. Ingen mellomhendelser diktes opp for opptakene: hendelsene er EKSAKT opptakets `fremdrift` + sluttresultatet.
 *   kjør: npx vite-node tests/c1/byggAvspilling.js        (skriver prototype/pakker/data/avspilling.js)
 */
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import crypto from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { søkPakker } from '../../src/pakker/pakke.js';
import { tilSøkemodell, oppdaterSøkemodell } from '../../src/pakker/resultatmodell.js';
import { lagScenario } from '../../src/pakker/scenario.js';
import { scenario, konstruerteKilder, START } from '../pakker/hjelp.js';

const FIL = 'prototype/pakker/data/avspilling.js';
const UBEGR = { maksKall: 1e9, maksTidMs: 1e9, maksKandidater: 1e9 };
const KJØRT = '2026-12-05T07:00:00.000Z';
const les = f => JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/' + f)));

/** Slank pakke: bare feltene visningsmodellen bruker (visSøk(slank) ≡ visSøk(full) — testet). */
export function slank(p) {
  const e = x => ({ id: x.id, type: x.type, rolle: x.rolle, status: x.status, datagrunnlag: x.datagrunnlag, start: x.start, slutt: x.slutt, varighetMin: x.varighetMin, fra: { navn: x.fra && x.fra.navn }, til: { navn: x.til && x.til.navn },
    ...(x.kollektiv ? { kollektiv: { avgang: x.kollektiv.avgang, ankomst: x.kollektiv.ankomst, ventMin: x.kollektiv.ventMin, bytter: x.kollektiv.bytter, linjer: (x.kollektiv.linjer || []).map(l => ({ kode: l.kode, modus: l.modus })) } } : {}),
    ...(x.gå ? { gå: { meter: x.gå.meter, minutter: x.gå.minutter } } : {}), ...(x.opphold ? { opphold: { minutter: x.opphold.minutter, navn: x.opphold.navn } } : {}),
    ...(x.åpningstid ? { åpningstid: { status: x.åpningstid.status, åpenTil: x.åpningstid.åpenTil, kode: x.åpningstid.kode, ukjentGrunn: x.åpningstid.ukjentGrunn } } : {}), ...(x.årsak ? { årsak: { kode: x.årsak.kode } } : {}) });
  return { id: p.id, status: { kode: p.status.kode, årsaker: p.status.årsaker.map(a => ({ klasse: a.klasse, kode: a.kode, etappe: a.etappe })), grenser: p.status.grenser, ufullstendig: p.status.ufullstendig },
    sammendrag: p.sammendrag, opplevelser: p.opplevelser.map(o => ({ rolle: o.rolle, navn: o.navn, grunnlag: { etikett: o.grunnlag.etikett }, opphold: { minutter: o.opphold.minutter } })),
    måltid: p.måltid ? { navn: p.måltid.navn, åpningstid: p.måltid.åpningstid ? { status: p.måltid.åpningstid.status, ukjentGrunn: p.måltid.åpningstid.ukjentGrunn } : undefined } : null,
    etapper: p.etapper.map(e), ikkeKontrollert: (p.ikkeKontrollert || []).map(x => ({ id: x.id })) };
}
const skall = m => ({ dekning: m.dekning, tilstand: m.tilstand, pågår: m.pågår === true, stoppetAv: m.stoppetAv ?? null, ressursbrudd: m.ressursbrudd ?? null, førsteGjennomførbar: m.førsteGjennomførbar ?? null, tidMs: m.tidMs ?? null,
  startpunkt: m.startpunkt, kostnad: m.kostnad ? { kallTotalt: m.kostnad.kallTotalt } : null });

const stopp = (n, m0 = 3000) => Array.from({ length: n }, (_, i) => ({ id: 'NSR:StopPlace:S' + i, navn: 'S' + i, lat: START.lat + 0.01 * i, lon: START.lon + 0.01, m: m0 + 500 * i }));
function kilderMed(punkter, o = {}, msPerKall = 100) {   // simulert klokke: tid = antall kall × 100 ms (konstruert tid, ikke målt)
  const k = konstruerteKilder(o); let tid = 0; k.klokke = () => tid;
  for (const n of ['kollektiv', 'gå', 'steder', 'opplevelser', 'retninger']) { const f = k[n]; k[n] = async (...a) => { tid += msPerKall; return f(...a); }; }
  const rr = k.retninger; k.retninger = async () => { tid += 0; return { status: 'ok', retninger: [{ navn: 'nord', punkter }] }; }; void rr;
  return k;
}

/** Registrert avspilling: hendelser = opptakets fremdrift, uendret. Sluttresultat = registrert søkemodell. */
function registrert(id, tittel, beskrivelse, fil, dato, navn, { modus, ubegrenset = false, avspilling = true } = {}) {
  const r = les(fil), k = r.kjøringer.find(x => x.dato === dato && (!modus || x.modus === modus)), s = k.startpunkter.find(x => x.navn === navn);
  const sc = lagScenario({ ...s.scenario, ...(ubegrenset ? { utvalg: { ...s.scenario.utvalg, ...UBEGR } } : {}) });
  const modell = tilSøkemodell(s, { scenario: sc, kjørt: k.kjørt }), pakker = {}; for (const p of modell.pakker) pakker[p.id] = slank(p);
  const ut = { id, tittel, beskrivelse, kilde: 'registrert', visning: avspilling ? 'avspilling' : 'sluttresultat', kjørt: k.kjørt, ukedag: k.ukedag, dato, pakker,
    slutt: { ...skall(modell), pakkeIder: modell.pakker.map(p => p.id) } };
  if (avspilling) {
    if (s.fremdrift.length !== modell.pakker.length) throw new Error(id + ': fremdrift og pakker har ulik lengde');
    s.fremdrift.forEach((f, i) => { if (f.ord !== (modell.pakker[i].status.kode) && !(f.ord === 'USIKKER' && modell.pakker[i].status.kode === 'USIKKER')) throw new Error(id + ': fremdrift.ord ≠ pakkens status ved ' + (i + 1)); });
    ut.hendelser = [...s.fremdrift.map((f, i) => ({ type: 'pakke', nr: f.nr, tidMs: f.tidMs, kall: f.kall, ord: f.ord, retning: f.retning, pakkeId: modell.pakker[i].id, førsteGjennomførbar: !!(s.første && s.første.nr === f.nr) })),
      { type: 'ferdig', tidMs: s.tidMs, kall: s.kostnad.kallTotalt, stoppetAv: s.stoppetAv ?? null }];
  }
  return ut;
}

/** Konstruert strøm: hver hendelse er faktisk utdata fra søkPakker (deterministiske kilder, ingen nett). */
async function konstruert(id, tittel, beskrivelse, sc, kilder) {
  let m = null; const hendelser = [], pakker = {};
  for await (const h of søkPakker(sc, kilder)) {
    m = oppdaterSøkemodell(m, h, { scenario: sc, kjørt: KJØRT }); for (const p of m.pakker) if (!pakker[p.id]) pakker[p.id] = slank(p);
    hendelser.push({ type: h.type, nr: h.nr ?? null, modell: { ...skall(m), pakkeIder: m.pakker.map(p => p.id) } });
  }
  return { id, tittel, beskrivelse, kilde: 'konstruert', visning: 'avspilling', kjørt: KJØRT, pakker, hendelser, slutt: hendelser.at(-1).modell };
}

/** Kjører `fn` med all nettverkstilgang stubbet til å kaste; teller forsøk. */
export async function medNettverksforbud(fn) {
  let forsøk = 0; const stubb = function () { forsøk++; throw new Error('NETTVERK FORBUDT i byggeskriptet'); };   // function (ikke pil): må kunne kalles med `new`
  const orig = { fetch: globalThis.fetch, xhr: globalThis.XMLHttpRequest, ws: globalThis.WebSocket, hr: http.request, hg: http.get, sr: https.request, sg: https.get };
  globalThis.fetch = stubb; globalThis.XMLHttpRequest = stubb; globalThis.WebSocket = stubb; http.request = http.get = https.request = https.get = stubb;
  try { return { resultat: await fn(), forsøk: () => forsøk }; }
  finally { Object.assign(globalThis, { fetch: orig.fetch, XMLHttpRequest: orig.xhr, WebSocket: orig.ws }); http.request = orig.hr; http.get = orig.hg; https.request = orig.sr; https.get = orig.sg; }
}

export async function byggAvspilling() {
  const ut = await medNettverksforbud(async () => {
    const B4 = 'live-b4-2026-12-01.json.gz', SEK = 'live-b4-sekvensiell-2026-12-01.json.gz', B3 = 'live-utvalg-2026-12-01.json.gz';
    const S = [
      registrert('S1', 'Ranheim onsdag', 'Opptak (B4). Første pakke tidlig, første gjennomførbare sent.', B4, '2026-12-09', 'ranheim', {}),
      registrert('S2', 'Mortensrud tirsdag', 'Opptak (B4). Første gjennomførbare relativt tidlig.', B4, '2026-12-15', 'mortensrud', {}),
      registrert('S3', 'Mortensrud lørdag', 'Opptak (B4). Første gjennomførbare først etter ca. 89 s.', B4, '2026-12-12', 'mortensrud', {}),
      registrert('S7', 'Stoppet av tidsgrense', 'Opptak (B4, 45 s-grense). Søket stoppet uten gjennomførbare pakker.', SEK, '2026-12-09', 'ranheim', { modus: 'progressiv' }),
      registrert('S4', 'Tretten onsdag (usikre)', 'Opptak (B3). Sluttresultat: bare usikre og ikke vurdert ferdig.', B3, '2026-12-09', 'tretten', { ubegrenset: true, avspilling: false }),
      registrert('S5', 'Tretten tirsdag (mangler data)', 'Opptak (B3). Sluttresultat: manglende datagrunnlag.', B3, '2026-12-15', 'tretten', { ubegrenset: true, avspilling: false }),
      registrert('S9', 'Helligdagsregel', 'Opptak (B3). Sluttresultat: lunsjens åpningstid har en helligdagsregel.', B3, '2026-12-09', 'ranheim', { ubegrenset: true, avspilling: false }),
    ];
    S.push(await konstruert('S6', 'API-feil', 'KONSTRUERT: Entur feiler.', scenario({ utvalg: { ...UBEGR } }), kilderMed(stopp(4), { kollektiv: 'feil' })));
    S.push(await konstruert('S8', 'Ressursbrudd', 'KONSTRUERT: tungt forsøk over kallgrensen.', scenario({ retur: { vinduerMin: Array.from({ length: 30 }, (_, i) => i * 5) }, utvalg: { ...UBEGR, maksKall: 100, samtidighet: 4, målGjennomførbarePerRetning: 100, maksParPerRetning: 100 } }),
      (() => { const k = kilderMed([], {}); k.retninger = async () => ({ status: 'ok', retninger: [0, 1, 2, 3].map(i => ({ navn: 'r' + i, punkter: stopp(7, 3000 + i * 1000).map(p => ({ ...p, id: p.id + 'r' + i })) })) }); return k; })()));
    S.push(await konstruert('S10', 'Uttømt', 'KONSTRUERT: lite rom, alle kombinasjoner brutt.', scenario({ utvalg: { ...UBEGR, målGjennomførbarePerRetning: 100, maksParPerRetning: 100, samtidighet: 1 } }), kilderMed(stopp(3), { kollektivMin: () => 117 })));
    S.push(await konstruert('S11', 'Ufullstendig, ingen funnet', 'KONSTRUERT: budsjettet kuttet søket; ingen gjennomførbare i det som ble undersøkt.', scenario({ utvalg: { ...UBEGR, maksParPerRetning: 2, målGjennomførbarePerRetning: 100, samtidighet: 1 } }), kilderMed(stopp(6), { kollektivMin: () => 117 })));
    const rekkefølge = ['S1', 'S2', 'S3', 'S7', 'S4', 'S5', 'S9', 'S6', 'S8', 'S10', 'S11'], scenarier = rekkefølge.map(id => S.find(x => x.id === id));
    const kilder = [B4, SEK, B3].map(f => crypto.createHash('sha256').update(fs.readFileSync('tests/fixtures/pakker/' + f)).digest('hex').slice(0, 16));
    return { meta: { versjon: 1, opptakHash: kilder, nettverksforsøk: 0, forklaring: 'registrert = B4/B3-opptakets egne felt; konstruert = utdata fra søkPakker over deterministiske kilder (simulert klokke, 100 ms pr. kall). Beregnede visningstall lages i prototypen, aldri her.' }, scenarier };
  });
  ut.resultat.meta.nettverksforsøk = ut.forsøk(); return ut.resultat;
}
export const tilModul = d => '// GENERERT av tests/c1/byggAvspilling.js — ikke rediger. Registrerte opptak + konstruerte strømmer (se meta.forklaring).\nexport default ' + JSON.stringify(d) + ';\n';

if (process.argv.includes('--skriv')) { const d = await byggAvspilling(); if (d.meta.nettverksforsøk) throw new Error('nettverk forsøkt'); fs.mkdirSync('prototype/pakker/data', { recursive: true }); fs.writeFileSync(FIL, tilModul(d)); console.log('skrev', FIL, (fs.statSync(FIL).size / 1024).toFixed(0) + ' KB'); }
