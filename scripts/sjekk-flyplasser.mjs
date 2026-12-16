#!/usr/bin/env node
/**
 * Sjekker flyplassene i `FLYPLASSER` (src/api/flyplasser.js) mot Enturs geokoder (v1.218.556). Må kjøres MED nett.
 *   node scripts/sjekk-flyplasser.mjs            # lister flyplasser som avviker mer enn 1 km eller mangler treff
 *   node scripts/sjekk-flyplasser.mjs --alle     # lister alle, med treffets id (forslag til `stoppId`)
 * For hver flyplass slås navnet opp nær vårt punkt; avstanden til første treff og treffets id skrives ut. Treffet er et forslag, ikke fasit: ses med øynene før et punkt flyttes.
 */
import { FLYPLASSER } from '../src/api/flyplasser.js';
import { kmTo } from '../src/api/centre.js';

const alle = process.argv.includes('--alle');
const URL_ = globalThis.URL;
const GEOKODER = 'https://api.entur.io/geocoder/v1/autocomplete';
/** Søketekst: «Oslo lufthavn Gardermoen» finnes ikke som sted; stoppestedet heter ofte bare «<By> lufthavn». */
export const søketekst = f => f.navn.replace(/ (Gardermoen|Flesland|Værnes|Sola|Kjevik|Vigra|Karmøy|Årø|Kvernberget|Torp|Evenes|Høybuktmoen|Valan|Banak|Langnes|Svartnes|Skagen|Helle|Røssvoll|Kjærstad|Stokka|Ryum|Brønnøy|Anda|Bringeland|Haukåsen|Hovden|Geiteryggen|Lista|Sørstokken)$/, '');
const hent = async f => {
  const u = new URL_(`${GEOKODER}?text=${encodeURIComponent(søketekst(f))}&size=5&lang=no&boundary.country=NOR&focus.point.lat=${f.lat}&focus.point.lon=${f.lon}`);
  const r = await fetch(u, { headers: { 'ET-Client-Name': 'flyplass-sjekk' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  return (j.features || []).map(x => ({ navn: x.properties && x.properties.label, id: x.properties && x.properties.id, lat: x.geometry.coordinates[1], lon: x.geometry.coordinates[0] }));
};
// --id: foreslå `stoppId` (NSR-stoppested med kategorien «airport» innen 3 km), som JSON. Navnesøk alene ga feil treff (BGO: helikopterterminalen).
if (process.argv.includes('--id')) {
  const ut = {};
  for (const f of FLYPLASSER) {
    const u = new URL_(`${GEOKODER}?text=${encodeURIComponent(søketekst(f))}&size=8&lang=no&boundary.country=NOR&layers=venue&focus.point.lat=${f.lat}&focus.point.lon=${f.lon}`);
    const j = await (await fetch(u, { headers: { 'ET-Client-Name': 'flyplass-sjekk' } })).json();
    const t = (j.features || []).map(x => ({ id: x.properties.id, cat: x.properties.category || [], lat: x.geometry.coordinates[1], lon: x.geometry.coordinates[0] }))
      .filter(x => /^NSR:StopPlace:/.test(x.id) && x.cat.includes('airport')).map(x => ({ ...x, km: kmTo(f, x) })).sort((a, b) => a.km - b.km)[0];
    ut[f.kode] = t && t.km < 3 ? t.id : null;
  }
  console.log(JSON.stringify(ut, null, 1));
  process.exit(0);
}
let avvik = 0;
for (const f of FLYPLASSER) {
  try {
    const nær = (await hent(f)).map(x => ({ ...x, km: kmTo(f, x) })).sort((a, b) => a.km - b.km)[0];
    if (!nær) { avvik++; console.log('?  ', f.kode, f.navn, 'ingen treff'); continue; }
    const flagg = nær.km > 1;
    if (flagg) avvik++;
    if (flagg || alle) console.log(flagg ? '⚠ ' : 'ok', f.kode, nær.km.toFixed(2) + ' km', '→', nær.navn, nær.id || '');
  } catch (e) { avvik++; console.log('✖ ', f.kode, e.message); }
}
console.log(`\n${FLYPLASSER.length} flyplasser, ${avvik} med avvik > 1 km eller uten treff.`);
if (avvik) process.exitCode = 1;   // så skriptet kan brukes i en sjekk
