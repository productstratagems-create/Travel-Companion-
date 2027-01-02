/**
 * Bygger public/data/stoppbilder.json: bilde av stoppet i Gangruta (v1.218.843).
 *
 *   node scripts/bygg-stoppbilder.mjs           skriv datafila av det som er godkjent
 *   node scripts/bygg-stoppbilder.mjs --nye     vis bilder som ikke er vurdert ennå
 *
 * Wikidata kobler stoppet (P11362, NSR stop place ID) til bildet (P18).
 * scripts/stoppbilder-vurdert.json sier hva som er SETT: { filnavn: 'ja' | 'nei' }.
 * Et bilde som ikke står der, slipper aldri inn. Ja: bygning, inngang, skilt
 * eller holdeplass du kjenner igjen når du kommer gående. Nei: skinner, tog,
 * perrong uten kjennetegn, flyfoto, interiør. Byttes bildet på Wikidata, har
 * det et nytt navn og må ses på nytt.
 *
 * Skal bildene hentes for gjennomsyn: Wikimedia krever en User-Agent som sier
 * hvem som står bak, standardstørrelse (330 px) og respekt for Retry-After
 * (wikitech.wikimedia.org/wiki/Robot_policy). Fra en skytjeneste ble de fleste
 * likevel avvist 2027-01-02: 7 av 42. Fra en vanlig maskin er det uprøvd.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { APP_URL } from '../src/origin.js';

const UT = new URL('../public/data/stoppbilder.json', import.meta.url), VURDERT = new URL('./stoppbilder-vurdert.json', import.meta.url);
const UA = 'Reisefolge-stoppbilder/1.0 (+' + APP_URL + ')';
const SPØR = 'SELECT ?id ?i WHERE { ?s wdt:P11362 ?id; wdt:P18 ?i. }';

/** { nr: filnavn } av Wikidatas rader, med bare godkjente. Første godkjente vinner, i fast rekkefølge. Ren. */
export function velg(rader, vurdert) {
  const ut = {};
  for (const r of [...rader].sort((a, b) => a.nr - b.nr || (a.fil < b.fil ? -1 : 1))) if (/^\d+$/.test(r.nr) && vurdert[r.fil] === 'ja' && !ut[r.nr]) ut[r.nr] = r.fil;
  return ut;
}
export const filnavn = url => decodeURIComponent(url.split('FilePath/')[1]).replace(/ /g, '_');

if (process.argv[1] && import.meta.url.endsWith(encodeURI(process.argv[1].split('/').pop()))) {
  const res = await fetch('https://query.wikidata.org/sparql?query=' + encodeURIComponent(SPØR), { headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA } });
  if (!res.ok) throw new Error('Wikidata svarte ' + res.status);
  const rader = (await res.json()).results.bindings.map(b => ({ nr: b.id.value, fil: filnavn(b.i.value) }));
  const vurdert = JSON.parse(readFileSync(VURDERT, 'utf8')), nye = rader.filter(r => !vurdert[r.fil]);
  if (process.argv.includes('--nye')) { for (const r of nye) console.log(r.nr + '\t' + r.fil); }
  else {
    const ut = velg(rader, vurdert); writeFileSync(UT, JSON.stringify(ut) + '\n');
    console.log(Object.keys(ut).length + ' stopp med bilde; ' + nye.length + ' bilder er ikke vurdert');
  }
}
