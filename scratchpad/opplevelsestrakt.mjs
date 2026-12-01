#!/usr/bin/env node
/**
 * TRAKTMÅLING (Utflukt): hvor faller attraksjonene bort fra kilde til pakke? Offline, bruker innspilte live-data (Ranheim, 2026-12-01, `live-ranheim-diagnose`) og de SAMME funksjonene pakkebyggeren bruker
 * (erSynlig, erMat, utenMat, velgVisning, trinnFor). Ingen nett, ingen endring i kode. Kjør: npx vite-node scratchpad/opplevelsestrakt.mjs [--skriv]
 * Måler det en pakke faktisk får: parKombinasjon tar toppvalget (velgVisning(...,1,null)) ved hvert stopp.
 */
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { velgVisning, erSynlig } from '../src/opplevelser.js';
import { utenMat, erMat, trinnFor } from '../src/opplevelserScore.js';

const les = f => JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/pakker/' + f)));
const diag = les('live-ranheim-diagnose-2026-12-01.json.gz');
const nøkkel = o => ((o.kilder && o.kilder[0] && o.kilder[0].sid) ? o.kilder[0].kilde + ':' + o.kilder[0].sid : (o.navn || '').toLowerCase().trim() + '@' + (+o.lat).toFixed(3) + ',' + (+o.lon).toFixed(3));
const telle = (xs, f) => { const m = {}; for (const x of xs) { const k = f(x); m[k] = (m[k] || 0) + 1; } return Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1])); };
const kandidatVed = liste => utenMat((liste || []).filter(o => !erMat(o) && erSynlig(o)));
const TRINN = ['0 nasjonal turrute', '1 regional turrute/sterkt reisemål', '2 ruter og friluftsområder', '3 annet', '4 kirke/kulturminne', '5 spisested'];

const datoer = Array.isArray(diag.datoer) ? diag.datoer : Object.values(diag.datoer);
const resultat = [];
for (const d of datoer) {
  const ved = d.opplevelserVed || {}, ids = Object.keys(ved);
  const alleRå = ids.flatMap(id => (ved[id].liste || []).map(o => ({ ...o, _stopp: id })));
  const rå = new Map(), etterFilter = new Map(), toppN = n => { const m = new Map(); for (const id of ids) for (const o of velgVisning(kandidatVed(ved[id].liste), n, null)) m.set(nøkkel(o), o); return m; };
  for (const o of alleRå) rå.set(nøkkel(o), o);
  for (const id of ids) for (const o of kandidatVed(ved[id].liste)) etterFilter.set(nøkkel(o), o);
  const perStopp = ids.map(id => kandidatVed(ved[id].liste).length);
  const topp = Object.fromEntries([1, 2, 3, 5].map(n => [n, toppN(n)]));
  const kilderTall = telle([...rå.values()], o => [...new Set((o.kilder || []).map(k => k.kilde))].sort().join('+') || 'ukjent');
  const minM = r => Math.min(...(r.alle || []).map(p => (Number.isFinite(p.m) ? p.m : Infinity)));
  const b4Stopp = new Set(); for (const r of (d.retninger || []).slice().sort((x, y) => minM(x) - minM(y)).slice(0, 4)) for (const p of (r.alle || []).slice().sort((x, y) => (Number.isFinite(x.m) ? x.m : Infinity) - (Number.isFinite(y.m) ? y.m : Infinity)).slice(0, 8)) b4Stopp.add(p.id);
  const idsB4 = ids.filter(id => b4Stopp.has(id)), poolB4 = new Map(), toppB4 = n => { const m = new Map(); for (const id of idsB4) for (const o of velgVisning(kandidatVed(ved[id].liste), n, null)) m.set(nøkkel(o), o); return m; };
  for (const id of idsB4) for (const o of kandidatVed(ved[id].liste)) poolB4.set(nøkkel(o), o);
  const b4 = { stoppIUtvalget: b4Stopp.size, stoppMedOppslagOgIUtvalget: idsB4.length, distinkteKandidater: poolB4.size, perTrinn: telle([...poolB4.values()], o => TRINN[trinnFor(o)]), toppDistinkte: Object.fromEntries([1, 2, 3, 5].map(n => [`topp${n}`, toppB4(n).size])), medMinstTo: idsB4.filter(id => kandidatVed(ved[id].liste).length >= 2).length };
  resultat.push({ b4Utvalg: b4,
    dato: d.dato, stoppMedOppslag: ids.length, oppslagStatus: telle(ids.map(id => ({ s: ved[id].status })), x => x.s),
    rå: { sumMedDuplikater: alleRå.length, distinkte: rå.size, perKilde: kilderTall, perTrinn: telle([...rå.values()], o => TRINN[trinnFor(o)]) },
    etterSynligOgUtenMat: { distinkte: etterFilter.size, perTrinn: telle([...etterFilter.values()], o => TRINN[trinnFor(o)]) },
    perStopp: { medMinstEn: perStopp.filter(n => n >= 1).length, medMinstTo: perStopp.filter(n => n >= 2).length, medMinstTre: perStopp.filter(n => n >= 3).length, median: [...perStopp].sort((a, b) => a - b)[Math.floor(perStopp.length / 2)], maks: Math.max(0, ...perStopp) },
    toppvalg: Object.fromEntries(Object.entries(topp).map(([n, m]) => [`topp${n}`, { distinkte: m.size, perTrinn: telle([...m.values()], o => TRINN[trinnFor(o)]) }])),
  });
}
// Hva pakkene i de innspilte B4-kjøringene (Ranheim) faktisk brukte
const pakkerBrukt = []; for (const f of ['live-b4-2026-12-01.json.gz', 'live-b4-sekvensiell-2026-12-01.json.gz', 'live-b4-samtidig3-2026-12-01.json.gz', 'live-b4-runder-60s-2026-12-01.json.gz', 'live-utvalg-2026-12-01.json.gz']) {
  const r = les(f); for (const k of r.kjøringer || []) for (const s of k.startpunkter || []) if (s.navn === 'ranheim') { for (const p of s.pakker || []) for (const o of p.opplevelser || []) pakkerBrukt.push({ fil: f.replace('-2026-12-01.json.gz', ''), dato: k.dato, navn: o.navn, etikett: o.grunnlag && o.grunnlag.etikett }); }
}
const unikeBrukt = new Map(); for (const x of pakkerBrukt) unikeBrukt.set(x.navn, x);
const pakker = { forekomster: pakkerBrukt.length, distinkteNavn: unikeBrukt.size, perEtikett: telle([...unikeBrukt.values()], x => x.etikett || 'ukjent'), perFil: telle(pakkerBrukt, x => x.fil) };
// Selvkontroll: tallene må henge sammen (ellers måler vi ikke det vi tror vi måler).
for (const d of resultat) { const t = d.toppvalg, b = d.b4Utvalg, mono = xs => xs.every((x, i) => i === 0 || xs[i - 1] <= x);
  if (!(d.etterSynligOgUtenMat.distinkte <= d.rå.distinkte && mono([t.topp1.distinkte, t.topp2.distinkte, t.topp3.distinkte, t.topp5.distinkte, d.etterSynligOgUtenMat.distinkte]))) throw new Error('trakt: monotoni brutt (full mengde) ' + d.dato);
  if (!(b.distinkteKandidater <= d.etterSynligOgUtenMat.distinkte && mono([b.toppDistinkte.topp1, b.toppDistinkte.topp2, b.toppDistinkte.topp3, b.toppDistinkte.topp5, b.distinkteKandidater]))) throw new Error('trakt: monotoni brutt (B4-utvalg) ' + d.dato);
  if (!(b.stoppMedOppslagOgIUtvalget <= b.stoppIUtvalget && b.stoppMedOppslagOgIUtvalget <= d.stoppMedOppslag)) throw new Error('trakt: stoppmengder henger ikke sammen ' + d.dato); }
const ut = { generert: new Date().toISOString().slice(0, 10), kilde: 'live-ranheim-diagnose-2026-12-01 + live-b4*/live-utvalg (Ranheim)', begrensning: 'Ett startpunkt (Ranheim, Trondheim), én dag, innspilte live-svar; sier ikke noe om andre regioner.', datoer: resultat, pakker };
console.log(JSON.stringify(ut, null, 1));
if (process.argv.includes('--skriv')) fs.writeFileSync('docs/opplevelsestrakt-ranheim.json', JSON.stringify(ut, null, 1));
