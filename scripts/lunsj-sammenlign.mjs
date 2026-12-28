// Beslutningskvalitet før/etter (v1.218.744): gammel rekkefølge (åpningstid › nærmest, kjøkken ignorert) mot ny (dokumentert kjøkken/lunsj, kjøkken mot HELE stoppet).
// KONSTRUERTE fiksturer, ikke live (sandkassen når ikke Overpass/Geoapify). Kjør: node scripts/lunsj-sammenlign.mjs
import { kontrollrekkefølge } from '../src/pakker/lunsj.js';
import { åpningVedMåltid } from '../src/pakker/apning.js';
import { lunsjVurdering, KJØKKEN_MISLIKT } from '../src/pakker/lunsjVurdering.js';

const ANKOMST = Date.parse('2026-01-05T12:00:00Z'), OPPHOLD = 45;   // mandag 13:00 norsk tid, 45 min
const k = (navn, distM, sted) => ({ sted: { name: navn, ...sted }, områder: [{ id: 'a', type: 'opplevelse', distM }], rawHours: sted.rawHours || null });
const ÅPEN = 'Mo-Su 09:00-22:00';
const UTFLUKTER = {
  'by A': [k('Kafé Nord', 120, { rawHours: ÅPEN, kitchenHours: 'Mo-Su 17:00-21:00', capacity: 90, reservation: true }), k('Bakeriet', 260, { rawHours: ÅPEN, lunch: true, kitchenHours: 'Mo-Su 11:00-15:00' }), k('Pizza', 310, { rawHours: ÅPEN }), k('Gatekjøkken', 90, {})],
  'by B': [k('Hjørnet', 150, { rawHours: ÅPEN, capacity: 120, menuUrl: 'https://x.no/m' }), k('Lunsjbaren', 400, { rawHours: ÅPEN, lunch: true, kitchenHours: 'Mo-Fr 11:00-15:00' }), k('Steakhouse', 200, { rawHours: ÅPEN, kitchenHours: 'Mo-Su 16:00-22:00' })],
  'bygd': [k('Kiosk', 300, { rawHours: ÅPEN }), k('Bygdekro', 800, { rawHours: ÅPEN, lunch: true })],
  'kun åpen': [k('Alfa', 100, { rawHours: ÅPEN }), k('Beta', 200, { rawHours: ÅPEN })],
  'kjøkken stenger tidlig': [k('Rask', 80, { rawHours: ÅPEN, kitchenHours: 'Mo-Su 10:00-13:05' }), k('Rolig', 500, { rawHours: ÅPEN, kitchenHours: 'Mo-Su 10:00-15:00' })],
};
const gammelRekkefølge = c => c.slice().sort((a, b) => (a.rawHours ? 0 : 1) - (b.rawHours ? 0 : 1) || Math.min(...a.områder.map(x => x.distM)) - Math.min(...b.områder.map(x => x.distM)) || a.sted.name.localeCompare(b.sted.name));
const velg = (liste, medKjøkken) => liste.find(c => { const å = åpningVedMåltid(c.rawHours, ANKOMST, OPPHOLD); if (å.status !== 'åpen') return false; return !medKjøkken || !KJØKKEN_MISLIKT.has(lunsjVurdering(c.sted, { ankomstMs: ANKOMST, oppholdMin: OPPHOLD }).lunsjegnet.kjøkken.status); });
const M = { gammel: { n: 0, kjøkkenHele: 0, tilbud: 0, svakt: 0 }, ny: { n: 0, kjøkkenHele: 0, tilbud: 0, svakt: 0 } }; let endret = 0, nyttSignal = 0; const rader = [];
for (const [navn, kand] of Object.entries(UTFLUKTER)) {
  const g = velg(gammelRekkefølge(kand), false), n = velg(kontrollrekkefølge(kand), true);
  for (const [nøkkel, v] of [['gammel', g], ['ny', n]]) { if (!v) continue; const r = lunsjVurdering(v.sted, { ankomstMs: ANKOMST, oppholdMin: OPPHOLD }); const m = M[nøkkel];
    m.n++; if (r.lunsjegnet.kjøkken.status === 'åpent_hele_stoppet') m.kjøkkenHele++; if (v.sted.lunch === true) m.tilbud++; if (r.datagrunnlag.nivå === 'lav') m.svakt++; }
  if (g && n && g.sted.name !== n.sted.name) { endret++; nyttSignal++; }
  rader.push(`| ${navn} | ${g ? g.sted.name : '–'} | ${n ? n.sted.name : '–'} |${g && n && g.sted.name !== n.sted.name ? ' ⇄' : ''}`);
}
const p = (a, n) => (n ? Math.round(100 * a / n) + ' %' : '–');
console.log('| utflukt | valgt i dag | valgt nå | |\n|---|---|---|---|\n' + rader.join('\n') + '\n');
console.log('| mål | i dag | nå |\n|---|---|---|');
console.log(`| valgt sted har kjøkken åpent hele stoppet | ${p(M.gammel.kjøkkenHele, M.gammel.n)} | ${p(M.ny.kjøkkenHele, M.ny.n)} |`);
console.log(`| valgt sted har dokumentert lunsjtilbud | ${p(M.gammel.tilbud, M.gammel.n)} | ${p(M.ny.tilbud, M.ny.n)} |`);
console.log(`| valgt sted har svakt datagrunnlag | ${p(M.gammel.svakt, M.gammel.n)} | ${p(M.ny.svakt, M.ny.n)} |`);
console.log(`| utflukter der nytt signal endret valget | – | ${endret} av ${Object.keys(UTFLUKTER).length} |`);
console.log('| ekstra gangrutekall | – | 0 (samme antall kandidater kontrolleres; målt i tests/pakker/lunsjRangering.test.js) |');
