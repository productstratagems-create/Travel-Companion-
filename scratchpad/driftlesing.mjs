#!/usr/bin/env node
/**
 * DRIFTLESING — leser en `gps-drift`-eksport (versjon 4) og svarer på det
 * ene spørsmålet: hvem flytter gangruta når brukeren står stille?
 * Ikke en del av `npm test`, ikke koblet til appen. Leser bare tellere.
 *
 *   node scratchpad/driftlesing.mjs eksport.json     (eller: ... < eksport.json)
 *
 * Utdata (norsk, kort): utvalg, stille-minutter, bytter per minutt, fordelt
 * på årsak og skjerm, og en dom per hypotese — med forbehold når utvalget er lite.
 */
import fs from 'node:fs';

const MIN_STILLE_MINUTTER = 60;   // under dette sier vi «for lite å si noe om»
const kilde = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : fs.readFileSync(0, 'utf8');
const e = JSON.parse(kilde);
const ut = [];
const p = (s = '') => ut.push(s);

if (e.type !== 'gps-drift') { console.error('Ikke en gps-drift-eksport.'); process.exit(2); }
if (e.versjon < 4) { console.error('Eksport v' + e.versjon + ': mangler skjerm og TILBAKE-prioritet. Oppdater appen (≥ 1.218.625) og mål på nytt.'); process.exit(3); }

const stille = e.perNettoForflytning['under 5 m'];
const n = stille.antallMinutter;
p('Dager: ' + e.dager.join(', ') + ' · plattform: ' + e.plattformer.join(', '));
p('Minutter forkastet: ' + e.minutterForkastet + ' · stille (< 5 m): ' + n);
if (n < MIN_STILLE_MINUTTER) p('FORBEHOLD: bare ' + n + ' stille minutter (< ' + MIN_STILLE_MINUTTER + '). Les tallene som antydning.');
p();
p('Stille: walkKey-bytter per minutt ' + stille.snittPerMinutt.walkKeyEndringer + ' · minutter med ≥ 1 bytte ' + Math.round(100 * stille.andelMinutterMedMinstEnWalkKeyEndring) + ' %');

const å = stille.walkKeyÅrsaker, sum = o => Object.values(o).reduce((a, b) => a + b, 0), tot = sum(å);
p('Bytter totalt: ' + tot + ' · årsak: ' + Object.entries(å).map(([k, v]) => k + ' ' + v).join(', '));
p();
p('Per skjerm (rader) og årsak:');
for (const [sk, o] of Object.entries(stille.walkKeyÅrsakerPerSkjerm)) {
  const s = sum(o); if (!s) continue;
  p('  ' + sk.padEnd(7) + String(s).padStart(5) + '  ' + Object.entries(o).filter(([, v]) => v).map(([k, v]) => k + ' ' + v).join(', '));
}
p();
const tilbake = å.TILBAKE || 0, mål = å.MÅL || 0, flipp = å.FLIPP || 0;
const pst = x => tot ? Math.round(100 * x / tot) + ' %' : '–';
p('Dom (hypoteser fra v3-lesingen):');
p('  A→B→A (TILBAKE) = ' + pst(tilbake) + (tilbake / (tot || 1) > 0.4 ? '  → støtter «to kallere veksler om én global nøkkel»' : '  → støtter IKKE at vekslingen er hovedårsaken'));
p('  MÅL uten retur = ' + pst(mål) + (mål / (tot || 1) > 0.4 ? '  → målet selv skifter (plattform/inngang/midtpunkt); se skjermfordelingen' : ''));
p('  FLIPP (avrundingsstøy) = ' + pst(flipp) + (flipp / (tot || 1) < 0.1 ? '  → GPS-støy er fortsatt ikke problemet' : '  → avrunding bidrar; vurder hysterese'));
const per = Object.entries(stille.walkKeyÅrsakerPerSkjerm).map(([k, o]) => [k, sum(o)]).sort((a, b) => b[1] - a[1])[0];
if (per && per[1]) p('  Mest aktive skjerm: ' + per[0] + ' (' + pst(per[1]) + ')');
p();
const bev = e.perNettoForflytning['over 200 m'];
p('I bevegelse (> 200 m/min): ' + bev.antallMinutter + ' minutter · bytter per minutt ' + bev.snittPerMinutt.walkKeyEndringer);
p('Ikke svart av dette: hva brukeren så på kartet, Android, bakgrunn.');
console.log(ut.join('\n'));
