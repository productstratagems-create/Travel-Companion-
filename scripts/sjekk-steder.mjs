#!/usr/bin/env node
// Probe for stederlaget (v1.218.576): kjøres MED NETT. Måler treff per gruppe og svartid rundt stopp av ulik tetthet (storby/småby/bygd) mot ekte Overpass.
// Spørringen er den samme som appen bruker (api/places.js `_fetchOverpass`, radius 250 m). Skriver en tabell; ingen filer endres.
const STOPP = [
  ['Jernbanetorget, Oslo', 59.9113, 10.7502], ['Brynseng, Oslo', 59.9098, 10.8021], ['Torget, Kristiansund', 63.1103, 7.7281],
  ['Sogndal sentrum', 61.2297, 7.1004], ['Røros stasjon', 62.5741, 11.3868], ['Otta stasjon', 61.7727, 9.5413],
];
const GRUPPER = {
  kaffe: [['amenity', 'cafe'], ['shop', 'bakery']], mat: [['amenity', 'restaurant'], ['amenity', 'fast_food'], ['amenity', 'ice_cream']],
  bar: [['amenity', 'bar'], ['amenity', 'pub']], dagligvare: [['shop', 'supermarket'], ['shop', 'convenience'], ['amenity', 'pharmacy']],
  butikker: [['shop', 'clothes'], ['shop', 'shoes'], ['shop', 'sports'], ['shop', 'books'], ['shop', 'electronics'], ['shop', 'mall'], ['shop', 'department_store'], ['shop', 'gift'], ['shop', 'jewelry']],
  kultur: [['tourism', 'museum'], ['amenity', 'cinema'], ['amenity', 'theatre'], ['amenity', 'arts_centre'], ['amenity', 'library']],
};
const RADIUS = Number(process.argv[2] || 250);
console.log('stopp'.padEnd(26) + Object.keys(GRUPPER).map(g => g.padStart(11)).join('') + '   ms');
for (const [navn, lat, lon] of STOPP) {
  const t0 = Date.now(); const tall = {}; let feil = '';
  for (const [g, par] of Object.entries(GRUPPER)) {
    const ql = '[out:json][timeout:20];(' + par.map(([k, v]) => `nwr["${k}"="${v}"](around:${RADIUS},${lat},${lon});`).join('') + ');out center tags 60;';
    try {
      const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(ql) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json(); tall[g] = (j.elements || []).filter(e => e.tags && e.tags.name).length;
    } catch (e) { tall[g] = '✗'; feil = e.message; }
  }
  console.log(navn.padEnd(26) + Object.keys(GRUPPER).map(g => String(tall[g]).padStart(11)).join('') + String(Date.now() - t0).padStart(7) + (feil ? '  ' + feil : ''));
}
