#!/usr/bin/env node
// Probe (v1.218.580): «hvilke stopp betjener hvilke transportmidler?» — kjøres MED NETT mot ekte Entur. For hvert punkt: stoppene innen radius, deres `StopPlace.transportMode`,
// og modiene til avgangene som faktisk går fra dem. Rapporterer to typer avvik som ville fått appen til å tegne feil glyf:
//   A) en avgang hvis eget `quay.stopPlace.id` er et ANNET stopp enn det ble hentet for (flerstopp-foreldre / feilkobling)  B) en avgangsmodus som stoppets `transportMode` ikke har.
// Exit-kode 1 ved avvik. Argument: radius i meter (standard 700).
const PUNKT = [['Olasrudveien, Oslo', 59.852474, 10.827711], ['Mortensrud T, Oslo', 59.8493, 10.8329], ['Majorstuen, Oslo', 59.9297, 10.7136], ['Jernbanetorget, Oslo', 59.9110, 10.7500],
  ['Torget, Kristiansund', 63.1103, 7.7281], ['Sogndal sentrum', 61.2297, 7.1004], ['Røros stasjon', 62.5741, 11.3868], ['Otta stasjon', 61.7727, 9.5413]];
const RADIUS = Number(process.argv[2] || 700);
const q = (lat, lon) => ({ query: `{ nearest(latitude:${lat}, longitude:${lon}, maximumDistance:${RADIUS}, maximumResults:25, filterByPlaceTypes:[stopPlace]){ edges{ node{ distance place{ ... on StopPlace { id name transportMode estimatedCalls(numberOfDepartures:10, timeRange:7200){ quay{ id stopPlace{ id name } } serviceJourney{ line{ publicCode transportMode } } } } } } } } }` });
let avvik = 0;
for (const [navn, lat, lon] of PUNKT) {
  console.log('\n' + navn);
  let r; try { r = await (await fetch('https://api.entur.io/journey-planner/v3/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', 'ET-Client-Name': 'probe-travel-companion' }, body: JSON.stringify(q(lat, lon)) })).json(); } catch (e) { console.log('  ✗ ' + e.message); continue; }
  if (r.errors) { console.log('  ✗ ' + r.errors[0].message.slice(0, 120)); continue; }
  for (const e of r.data.nearest.edges) {
    const p = e.node.place, tm = new Set(p.transportMode || []), fraKall = new Set((p.estimatedCalls || []).map(c => c.serviceJourney.line.transportMode));
    const feilId = (p.estimatedCalls || []).filter(c => c.quay.stopPlace.id !== p.id), feilModus = [...fraKall].filter(m => !tm.has(m));
    if (feilId.length || feilModus.length) avvik++;
    console.log('  ' + String(Math.round(e.node.distance)).padStart(4) + ' m  ' + p.name.padEnd(24) + ' transportMode=' + [...tm].join('+').padEnd(12) + ' avganger=' + ([...fraKall].join('+') || '–').padEnd(12)
      + (feilId.length ? '  ⚠ A: ' + feilId.length + ' avganger har annen stopp-id' : '') + (feilModus.length ? '  ⚠ B: ' + feilModus.join(',') + ' ikke i transportMode' : ''));
  }
}
console.log('\n' + (avvik ? '✗ ' + avvik + ' stopp med avvik' : '✓ ingen avvik: avgangenes eget stopp og modi stemmer med stoppets transportMode'));
process.exit(avvik ? 1 : 0);
