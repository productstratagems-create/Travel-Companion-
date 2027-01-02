/**
 * Bygger public/data/stoppbilder.json: bilde av stoppet i Gangruta (v1.218.843).
 *
 *   node scripts/bygg-stoppbilder.mjs           skriv datafila av det som er godkjent
 *   node scripts/bygg-stoppbilder.mjs --nye     vis bilder som ikke er vurdert ennå
 *
 * Wikidata kobler stoppet (P11362, NSR stop place ID) til bildet (P18).
 * scripts/stoppbilder-vurdert.json sier hva som er SETT: { filnavn: 'ja' | 'nei' }.
 * Et bilde som ikke står der, er USETT: det kommer med for tog, trikk, ferge og
 * buss, med en tekst som lover mindre («bilde av stedet»). Ja: bygning, inngang, skilt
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
import { ET_CLIENT_NAME } from '../src/api/http.js';

const UT = new URL('../public/data/stoppbilder.json', import.meta.url), VURDERT = new URL('./stoppbilder-vurdert.json', import.meta.url);
const UA = 'Reisefolge-stoppbilder/1.0 (+' + APP_URL + ')';
const SPØR = 'SELECT ?id ?i WHERE { ?s wdt:P11362 ?id; wdt:P18 ?i. }';

/** Sier filnavnet selv at bildet ikke viser stoppet: tunnel, utsikt eller en bestemt togtype. */
const SIER_NEI = /tunnel|view_towards|NSB_(type|class|di|el|bm)_|^(BM|EL|Di)[ _-]?\d/i;
/** Uten å være sett: bare der bildene bruker å være ute, og aldri der stoppet også er T-bane eller fly. */
export const kanUsett = (fil, modi) => !!modi && modi.length > 0 && modi.every(m => ['rail', 'tram', 'water', 'bus'].includes(m)) && !SIER_NEI.test(fil);
/** { sett: {nr: fil}, usett: {nr: fil} }. Godkjent vinner, «nei» slipper aldri inn. Fast rekkefølge. Ren. */
export function velg(rader, vurdert, modi = {}) {
  const sett = {}, usett = {};
  for (const r of [...rader].sort((a, b) => a.nr - b.nr || (a.fil < b.fil ? -1 : 1))) {
    if (!/^\d+$/.test(r.nr)) continue;
    if (vurdert[r.fil] === 'ja') sett[r.nr] = sett[r.nr] || r.fil;
    else if (!vurdert[r.fil] && kanUsett(r.fil, modi[r.nr])) usett[r.nr] = usett[r.nr] || r.fil;
  }
  for (const nr of Object.keys(sett)) delete usett[nr];
  return { sett, usett };
}
export const filnavn = url => decodeURIComponent(url.split('FilePath/')[1]).replace(/ /g, '_');

/** Transportmidlene per stopp, fra Entur. Et stopp Entur ikke kjenner, får ikke bilde usett. */
async function hentModi(nr) {
  const ut = {};
  for (let i = 0; i < nr.length; i += 200) {
    const query = '{stopPlaces(ids:[' + nr.slice(i, i + 200).map(n => '"NSR:StopPlace:' + n + '"').join(',') + ']){id transportMode}}';
    const res = await fetch('https://api.entur.io/journey-planner/v3/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', 'ET-Client-Name': ET_CLIENT_NAME }, body: JSON.stringify({ query }) });
    if (!res.ok) throw new Error('Entur svarte ' + res.status);
    for (const s of (await res.json()).data.stopPlaces) if (s) ut[s.id.split(':').pop()] = s.transportMode || [];
  }
  return ut;
}

if (process.argv[1] && import.meta.url.endsWith(encodeURI(process.argv[1].split('/').pop()))) {
  const res = await fetch('https://query.wikidata.org/sparql?query=' + encodeURIComponent(SPØR), { headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA } });
  if (!res.ok) throw new Error('Wikidata svarte ' + res.status);
  const rader = (await res.json()).results.bindings.map(b => ({ nr: b.id.value, fil: filnavn(b.i.value) }));
  const vurdert = JSON.parse(readFileSync(VURDERT, 'utf8')), nye = rader.filter(r => !vurdert[r.fil]);
  if (process.argv.includes('--nye')) { for (const r of nye) console.log(r.nr + '\t' + r.fil); }
  else {
    const ut = velg(rader, vurdert, await hentModi([...new Set(rader.map(r => r.nr))].filter(n => /^\d+$/.test(n)))); writeFileSync(UT, JSON.stringify(ut) + '\n');
    console.log(Object.keys(ut.sett).length + ' stopp med godkjent bilde, ' + Object.keys(ut.usett).length + ' med usett; ' + nye.length + ' bilder er ikke vurdert');
  }
}
