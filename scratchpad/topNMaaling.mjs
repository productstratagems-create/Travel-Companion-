#!/usr/bin/env node
/**
 * MÅLING: topp-N og variasjon i type (utvalg.variasjonVindu). Samme Ranheim-stopp (4 nærmeste retninger × 8 nærmeste stopp = B4-utvalget), samme parrekkefølge og samme pakkebudsjett (12 par per retning);
 * vindu 1 (dagens) mot vindu 3. Bruker pakkemotorens EKTE parKombinasjon og (a) EKTE kjede med nett (turrute + Miljødirektoratet + Wikidata, via curl) og (b) de innspilte kandidatlistene (uten Wikidata, CI-opptaket).
 * Kjør: npx vite-node scratchpad/topNMaaling.mjs [--skriv]
 */
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { hentOpplevelser, _tømOpplevelser } from '../src/api/opplevelserKilder.js';
import { parKombinasjon, typeGruppe, opplevelseNøkkel } from '../src/pakker/sammensetning.js';
import { parRekkefølge, STANDARD_UTVALG } from '../src/pakker/utvalg.js';
import { trinnFor } from '../src/opplevelserScore.js';

const diag = JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/live-ranheim-diagnose-2026-12-01.json.gz'))), d = diag.datoer[0];
const m = p => (Number.isFinite(p.m) ? p.m : Infinity), minM = r => Math.min(...(r.alle || []).map(m));
const retninger = d.retninger.slice().sort((a, b) => minM(a) - minM(b)).slice(0, STANDARD_UTVALG.maksRetninger).map(r => ({ navn: r.navn, stopp: r.alle.slice().sort((a, b) => m(a) - m(b)).slice(0, STANDARD_UTVALG.maksStoppPerRetning) }));
const curl = (url, accept) => execFileSync('curl', ['-s', '-f', '-m', '60', '-A', 'pakker-live/1.0', ...(accept ? ['-H', 'Accept: ' + accept] : []), url], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const hent = { json: async u => JSON.parse(curl(u, 'application/json')), tekst: async u => curl(u), smil: async () => ({ rader: [], mangler: true }) };

function kjørRetning(stopp, ved, vindu) {
  const brukt = new Set(), pakker = []; const order = parRekkefølge(stopp.length);
  for (const [i, j] of order) {
    if (pakker.length >= STANDARD_UTVALG.maksParPerRetning) break;
    const k = parKombinasjon(stopp[i], stopp[j], ved, { vindu, brukt }); if (!k) continue;
    pakker.push(k); if (vindu > 1) { brukt.add(opplevelseNøkkel(k.A)); brukt.add(opplevelseNøkkel(k.B)); }
  }
  return pakker;
}
function mål(ved, vindu) {
  const alle = retninger.flatMap(r => kjørRetning(r.stopp, ved, vindu)), navn = new Map(); for (const p of alle) for (const o of [p.A, p.B]) navn.set(opplevelseNøkkel(o), o);
  const blandet = alle.filter(p => typeGruppe(p.A) !== typeGruppe(p.B)).length, kultur = [...navn.values()].filter(o => typeGruppe(o) === 'kultur').length, wd = [...navn.values()].filter(o => (o.kilder || []).some(k => k.kilde === 'wikidata')).length;
  const perRetning = retninger.map(r => { const p = kjørRetning(r.stopp, ved, vindu); return { pakker: p.length, distinkte: new Set(p.flatMap(x => [opplevelseNøkkel(x.A), opplevelseNøkkel(x.B)])).size }; });
  const unikePar = new Set(alle.map(p => [opplevelseNøkkel(p.A), opplevelseNøkkel(p.B)].sort().join('|'))).size;
  return { pakker: alle.length, distinkteAttraksjoner: navn.size, unikeOpplevelsespar: unikePar, blandedePakker: blandet, kulturAttraksjoner: kultur, medWikidataSomKilde: wd, perRetning };
}
const lagVed = async () => { _tømOpplevelser(); const ved = new Map(); for (const r of retninger) for (const s of r.stopp) if (!ved.has(s.id)) { const x = await hentOpplevelser(s, { hent }); ved.set(s.id, { status: 'ok', liste: x.liste }); } return ved; };
const innspilt = new Map(Object.entries(d.opplevelserVed).map(([id, v]) => [id, { status: v.status, liste: v.liste }]));
const ut = { generert: new Date().toISOString().slice(0, 10), grunnlag: 'B4-utvalget for Ranheim (4 retninger × 8 nærmeste stopp), 12 par per retning', begrensning: 'Ett startpunkt, én dag. Måler distinkte attraksjoner/typer i pakkene, ikke gjennomførbarhet (lunsj, åpningstid og retur er ikke kontrollert her).' };
ut.live = {}; try { const ved = await lagVed(); for (const v of [1, 2, 3, 5]) ut.live['vindu' + v] = mål(ved, v); } catch (e) { ut.live = { feil: String(e.message).slice(0, 120) }; }
ut.innspilt = Object.fromEntries([1, 2, 3, 5].map(v => ['vindu' + v, mål(innspilt, v)]));
console.log(JSON.stringify(ut, null, 1));
if (process.argv.includes('--skriv')) fs.writeFileSync('docs/opplevelsestrakt-variasjon.json', JSON.stringify(ut, null, 1));
