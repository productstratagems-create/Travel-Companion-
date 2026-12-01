#!/usr/bin/env node
/**
 * Hele kjeden for Ranheim-stoppene med EKTE nett (via curl): hentOpplevelser (turrute + Miljødirektoratet + Wikidata) → opplevelserVed → kandidatVed (erSynlig, ikke mat) → toppvalg.
 * Viser om Wikidata-kandidater overlever HELE kjeden, og hva som filtreres bort hvor. Kjør: npx vite-node scratchpad/wikidataKjede.mjs [--skriv]
 */
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { hentOpplevelser, _tømOpplevelser } from '../src/api/opplevelserKilder.js';
import { velgVisning, erSynlig } from '../src/opplevelser.js';
import { utenMat, erMat, trinnFor } from '../src/opplevelserScore.js';

const diag = JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/live-ranheim-diagnose-2026-12-01.json.gz'))), d = diag.datoer[0];
const minM = r => Math.min(...(r.alle || []).map(p => (Number.isFinite(p.m) ? p.m : Infinity))), m = p => (Number.isFinite(p.m) ? p.m : Infinity);
const stopp = new Map(); for (const r of d.retninger.slice().sort((a, b) => minM(a) - minM(b)).slice(0, 4)) for (const p of r.alle.slice().sort((a, b) => m(a) - m(b)).slice(0, 8)) stopp.set(p.id, p);
const curl = (url, accept) => { try { return execFileSync('curl', ['-s', '-f', '-m', '60', '-A', 'Mozilla/5.0 (compatible; kjede-probe)', ...(accept ? ['-H', 'Accept: ' + accept] : []), url], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); } catch (e) { throw new Error('curl ' + (e.status || '?') + ' ' + url.slice(0, 60)); } };
const hent = { json: async u => JSON.parse(curl(u, 'application/json')), tekst: async u => curl(u), smil: async () => ({ rader: [], mangler: true }) };
const nøkkel = o => ((o.kilder && o.kilder[0] && o.kilder[0].sid) ? o.kilder[0].kilde + ':' + o.kilder[0].sid : (o.navn || '').toLowerCase() + '@' + (+o.lat).toFixed(3));
const telle = (xs, f) => { const r = {}; for (const x of xs) { const k = f(x); r[k] = (r[k] || 0) + 1; } return r; };
const TRINN = ['0 nasjonal turrute', '1 regional turrute/sterkt reisemål', '2 ruter og friluftsområder', '3 annet', '4 kirke/kulturminne', '5 spisested'];
_tømOpplevelser(); const status = [], alle = [], valgt = new Map(), toppN = {};
for (const s of stopp.values()) {
  const r = await hentOpplevelser(s, { hent }); status.push(r.status);
  const synlig = utenMat((r.liste || []).filter(o => !erMat(o) && erSynlig(o)));
  for (const o of r.liste || []) alle.push({ ...o, _s: s.id });
  for (const n of [1, 2, 3]) for (const o of velgVisning(synlig, n, null)) (toppN[n] ||= new Map()).set(nøkkel(o), o);
}
const rå = new Map(alle.map(o => [nøkkel(o), o])), wd = [...rå.values()].filter(o => (o.kilder || []).some(k => k.kilde === 'wikidata'));
const ut = { stopp: stopp.size, kildestatus: { turrute: telle(status, x => x.turrute), miljodir: telle(status, x => x.miljodir), wikidata: telle(status, x => x.wikidata) },
  utenWikidataFilter: { distinkteIListen: rå.size, medWikidataSomKilde: wd.length, perKilde: telle([...rå.values()], o => [...new Set((o.kilder || []).map(k => k.kilde))].sort().join('+')), perTrinn: telle([...rå.values()], o => TRINN[trinnFor(o)]) },
  wikidataEksempler: wd.slice(0, 25).map(o => `${TRINN[trinnFor(o)].slice(0, 1)} ${o.kat.map(k => k.k + '/' + k.u).join(',')} (sitelinks ${(o.kilder.find(k => k.kilde === 'wikidata') || {}).sitelinks ?? '?'}): ${o.navn}`),
  toppvalgDistinkte: Object.fromEntries(Object.entries(toppN).map(([n, mm]) => [`topp${n}`, { distinkte: mm.size, perTrinn: telle([...mm.values()], o => TRINN[trinnFor(o)]), medWikidata: [...mm.values()].filter(o => (o.kilder || []).some(k => k.kilde === 'wikidata')).length }])) };
console.log(JSON.stringify(ut, null, 1));
if (process.argv.includes('--skriv')) fs.writeFileSync('docs/wikidata-kjede-ranheim.json', JSON.stringify(ut, null, 1));
