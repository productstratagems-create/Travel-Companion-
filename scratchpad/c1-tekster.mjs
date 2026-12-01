#!/usr/bin/env node
/** Regenererer docs/c1-stoppunkt1-tekster.md fra tekstmodellen (de elleve scenariene). Kjør: npx vite-node scratchpad/c1-tekster.mjs (offline) */
import fs from 'node:fs';
import { visSøk } from '../prototype/pakker/visningsmodell.js';
import { lagScenarier } from '../tests/c1/scenarier.js';
const S = await lagScenarier(); const ut = [];
ut.push('# C1 stoppunkt 1 — tekstene brukeren får se (generert fra tekstmodellen)', '',
  'Generert fra de elleve scenariene (ti fra planen + S11, som dekker den sentrale formuleringen «ingen funnet i det vi undersøkte»). **Innspilt** = ekte CI-opptak (rutetid); **KONSTRUERT** = deterministiske kilder. Ingen DOM; dette er teksten et senere grensesnitt skal formidle. **Ikke brukerevidens:** et språkgrunnlag til vurdering. Pakkene er gruppert i *bekreftet*, *usikre*, *kunne ikke vurderes ferdig* og *går ikke*; bekreftelser gjelder én reiseetappe om gangen. **Siden stoppunkt 2-korrigeringen («Runde 6»)** står søkets status («Søket er ferdig» / «Søket stoppet av …» / «Søket pågår») rett over overskriften, overskriften teller aldri en delmengde uten å si hvilken, og forklaringene er delt etter årsaksklasse: *Datakilde feilet* · *Mangler opplysninger* · *Usikkert* · *Ikke beregnet* · *Hvorfor den ikke går*. Regenerering: `npx vite-node scratchpad/c1-tekster.mjs` (scenarier.js + visningsmodell.js).', '');
const lst = (tittel, l) => l.length ? [`*${tittel}:*`, ...l.map(x => `- ${x}`), ''] : [];
for (const [k, x] of Object.entries(S)) {
  const v = visSøk(x.modell), o = v.omfang;
  ut.push(`## ${k} — ${x.tekst}`, '', `*${v.tilstand.status}*  `, `**${v.tilstand.overskrift}**  `, v.tilstand.tekst, '', `*Hva søket har undersøkt:* ${o.setning}`, '');
  if (o.stoppårsak) ut.push(`*Hvorfor søket stoppet:* ${o.stoppårsak}`, '');
  if (o.årsaker.length) ut.push('*Det som ikke er undersøkt, og hvorfor:*', ...o.årsaker.map(a => `- ${a.tekst} (${a.antallTekst})`), '');
  if (o.merknader.length) ut.push(`*Merknader:* ${o.merknader.join(' ')}`, '');
  ut.push(`*Pakker:* ${Object.values(v.gruppeOverskrifter).join(' · ')}`, '');
  for (const g of ['bekreftet', 'usikre', 'ikkeVurdertFerdig', 'avviste']) {
    const p = v.grupper[g][0]; if (!p) continue;
    ut.push(`### ${v.gruppeOverskrifter[g]} — eksempel: ${p.overskrift} — *${p.status.tekst}*`, '', ...p.innhold.map(i => `- ${i}`), '', '*Tidslinje:*', ...p.tidslinje.map(t => `- ${t.klokke} ${t.tekst}${t.bekreftet ? '' : ' (ikke bekreftet)'}`), '', `*Nøkkeltall:* ${p.nøkkeltall.join(' · ')}`, '');
    ut.push(...lst('Bekreftet', p.bekreftet), ...lst('Usikkert', p.usikkert.map(u => `${u.tekst} ${u.konsekvens}`)), ...lst('Mangler opplysninger', p.mangler.map(u => `${u.tekst} ${u.konsekvens}`)), ...lst('Datakilde feilet', p.kildefeil.map(u => `${u.tekst} ${u.konsekvens}`)));
    if (p.ikkeBeregnetTekst) ut.push(`*Ikke beregnet:* ${p.ikkeBeregnetTekst.replace(/^Ikke beregnet: /, '')}`, '');
    if (p.ikkeVurdertForklaring) ut.push(`*Ikke vurdert:* ${p.ikkeVurdertForklaring}`, '');
    ut.push(...lst('Hvorfor den ikke går', p.hvorfor)); if (p.avvistNotat) ut.push(p.avvistNotat, '');
    ut.push(`*${p.merknader.join(' ')}*`, '');
  }
}
fs.writeFileSync('docs/c1-stoppunkt1-tekster.md', ut.join('\n'));
console.log('skrev', ut.length, 'linjer');
