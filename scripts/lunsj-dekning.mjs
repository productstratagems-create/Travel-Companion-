// Slår sammen `lunsj.dekning` fra en eller flere lagrede pakkeresultater (JSON) til andeler per felt (v1.218.744).
// Bare tall: ingen stedsnavn, koordinater eller historikk. Bruk: node scripts/lunsj-dekning.mjs resultat1.json resultat2.json
// Det finnes ingen lagrede ekte kandidattagger i repoet ennå, så uten argumenter sies det: «ikke målt».
import { readFileSync } from 'node:fs';
const filer = process.argv.slice(2);
if (!filer.length) { console.log('Ikke målt: oppgi JSON-resultater som har `lunsj.dekning` (kjør planleggeren mot ekte kilder først).'); process.exit(0); }
const sum = { kandidater: 0, felt: {}, medNyttSignal: 0 };
for (const f of filer) { const d = (JSON.parse(readFileSync(f, 'utf8')).lunsj || {}).dekning; if (!d) { console.log('Mangler dekning i ' + f); continue; }
  sum.kandidater += d.kandidater; sum.medNyttSignal += d.medNyttSignal; for (const [k, n] of Object.entries(d.felt)) sum.felt[k] = (sum.felt[k] || 0) + n; }
const pst = n => (sum.kandidater ? Math.round(100 * n / sum.kandidater) + ' %' : '–');
console.log('Kandidater: ' + sum.kandidater); for (const [k, n] of Object.entries(sum.felt)) console.log(k.padEnd(14) + n + ' (' + pst(n) + ')');
console.log('Minst ett nytt signal: ' + sum.medNyttSignal + ' (' + pst(sum.medNyttSignal) + ')');
