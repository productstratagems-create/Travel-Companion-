#!/usr/bin/env node
/**
 * WIKIDATA-PROBE (Utflukt): gir kilden 0 treff fordi svaret er TOMT, FEILER (timeout/429/HTTP), eller blir FILTRERT bort etter svar? Kjører appens EKTE spørring (wikidataUrl) og EKTE parser (parseWikidata)
 * mot ekte Wikidata for Ranheim-stoppene. Måler HTTP-status, tid, råtreff, treff etter parsing (kat, ikke «Q123»-etikett) og hva appens 10 s-frist ville gjort.
 * Kjør: npx vite-node scratchpad/wikidataProbe.mjs [--skriv] [--parallelt=6]      Krever nett mot query.wikidata.org (ikke alltid tilgjengelig; sier fra hvis ikke).
 */
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { wikidataUrl, parseWikidata } from '../src/api/opplevelserKilder.js';
import { REQUEST_TIMEOUT_MS } from '../src/api/http.js';

const diag = JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/live-ranheim-diagnose-2026-12-01.json.gz'))), d = diag.datoer[0];
const minM = r => Math.min(...(r.alle || []).map(p => (Number.isFinite(p.m) ? p.m : Infinity))), m = p => (Number.isFinite(p.m) ? p.m : Infinity);
const stopp = new Map(); for (const r of d.retninger.slice().sort((a, b) => minM(a) - minM(b)).slice(0, 4)) for (const p of r.alle.slice().sort((a, b) => m(a) - m(b)).slice(0, 8)) stopp.set(p.id, p);
const liste = [...stopp.values()];
const UA = 'Mozilla/5.0 (compatible; wikidata-probe)';
function hent(s) {
  const url = wikidataUrl(s), t0 = Date.now();
  try {
    const ut = execFileSync('curl', ['-s', '-m', '70', '-H', 'Accept: application/json', '-A', UA, '-w', '\n%{http_code} %{time_total}', url], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }), i = ut.lastIndexOf('\n'), [kode, tid] = ut.slice(i + 1).split(' '), kropp = ut.slice(0, i);
    let json = null; try { json = JSON.parse(kropp); } catch { /* ikke JSON */ }
    const rå = ((json && json.results && json.results.bindings) || []), parset = json ? parseWikidata(json) : [];
    return { id: s.id, navn: s.navn, http: +kode, sek: +(+tid).toFixed(1), erJson: !!json, rå: rå.length, parset: parset.length, kropp: json ? null : kropp.slice(0, 160), typer: parset.slice(0, 40).map(o => o.kat.map(k => k.k).join('/') + ':' + o.navn), tapt: rå.length - parset.length, utenForFrist: (+tid * 1000) > REQUEST_TIMEOUT_MS };
  } catch (e) { return { id: s.id, navn: s.navn, http: 0, sek: +((Date.now() - t0) / 1000).toFixed(1), feil: String(e.message).slice(0, 120), utenForFrist: true }; }
}
const resultat = []; for (const s of liste) { const r = hent(s); resultat.push(r); console.error(`${r.http} ${r.sek}s rå ${r.rå ?? '-'} parset ${r.parset ?? '-'} ${r.navn}`); }
const ok = resultat.filter(r => r.http === 200 && r.erJson);
const oppsummering = { generert: new Date().toISOString().slice(0, 10), stopp: liste.length, httpStatus: resultat.reduce((a, r) => (a[r.http] = (a[r.http] || 0) + 1, a), {}), medSvar: ok.length, medTreffRå: ok.filter(r => r.rå > 0).length, medTreffParset: ok.filter(r => r.parset > 0).length, sumRå: ok.reduce((a, r) => a + r.rå, 0), sumParset: ok.reduce((a, r) => a + r.parset, 0),
  tidSek: { median: [...resultat.map(r => r.sek)].sort((a, b) => a - b)[Math.floor(resultat.length / 2)], maks: Math.max(...resultat.map(r => r.sek)) }, utenForAppensFrist: resultat.filter(r => r.utenForFrist).length, appensFristSek: REQUEST_TIMEOUT_MS / 1000 };
console.log(JSON.stringify({ oppsummering, resultat }, null, 1));
if (process.argv.includes('--skriv')) fs.writeFileSync('docs/wikidata-probe-ranheim.json', JSON.stringify({ oppsummering, resultat }, null, 1));
