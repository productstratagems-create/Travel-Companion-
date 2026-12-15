#!/usr/bin/env node
/**
 * Sjekker sentrumspunktene i `SENTRA` (src/api/centre.js) mot Enturs geokoder (v1.218.539).
 * Må kjøres MED nett (sandkassen når ikke api.entur.io); den er ikke kjørt av meg.
 *   node scripts/sjekk-sentra.mjs            # lister steder som avviker mer enn 1 km
 *   node scripts/sjekk-sentra.mjs --alle     # lister alle
 * For hvert sted slås «<navn>» opp som tettsted/stoppested nær punktet; avstanden mellom vårt punkt og første treff skrives ut.
 * Treffet er et forslag, ikke fasit: «sentrum» er det folk kaller sentrum. Avvik > 1 km bør ses på med øynene før punktet flyttes.
 */
import { SENTRA, kmTo } from '../src/api/centre.js';

const alle = process.argv.includes('--alle');
// Flertydige navn: søketekst med kommune, ellers vinner et annet sted med samme navn («Os» finnes i Stad og Innlandet; vårt Os ligger i Bjørnafjorden). Kjørt mot Entur 2026-12-16: 76 av 77 innen 1 km, Os rettet her.
export const SØKETEKST = { Os: 'Os, Bjørnafjorden' };
const URL = 'https://api.entur.io/geocoder/v1/autocomplete';
const hent = async (S) => {
  const u = new URL_(`${URL}?text=${encodeURIComponent(SØKETEKST[S.by] || S.by)}&size=5&lang=no&boundary.country=NOR&focus.point.lat=${S.lat}&focus.point.lon=${S.lon}`);
  const r = await fetch(u, { headers: { 'ET-Client-Name': 'sentra-sjekk' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  return (j.features || []).map(f => ({ navn: f.properties && f.properties.label, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] }));
};
const URL_ = globalThis.URL;
let avvik = 0;
for (const S of SENTRA) {
  try {
    const t = await hent(S); const nær = t.map(x => ({ ...x, km: kmTo(S, x) })).sort((a, b) => a.km - b.km)[0];
    if (!nær) { console.log('?  ', S.by, 'ingen treff'); continue; }
    const flagg = nær.km > 1;
    if (flagg) avvik++;
    if (flagg || alle) console.log((flagg ? '⚠ ' : 'ok'), S.by.padEnd(14), nær.km.toFixed(2) + ' km', '→', nær.navn, `(${nær.lat.toFixed(4)}, ${nær.lon.toFixed(4)})`);
  } catch (e) { console.log('✖ ', S.by, e.message); }
}
console.log(`\n${SENTRA.length} steder, ${avvik} med avvik > 1 km.`);
if (avvik) process.exitCode = 1;   // så skriptet kan brukes i en sjekk
