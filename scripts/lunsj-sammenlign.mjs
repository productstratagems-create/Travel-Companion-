// Før/etter for lunsjkandidater (v1.218.743): dagens rekkefølge (kontrollrekkefølge) mot et FORESLÅTT tie-break som IKKE er aktivert i appen.
// Fiksturer (konstruerte, ikke live: sandkassen når ikke Overpass/Geoapify). Kjør: node scripts/lunsj-sammenlign.mjs
import { kontrollrekkefølge } from '../src/pakker/lunsj.js';
import { lunsjVurdering, lunsjFakta } from '../src/pakker/lunsjVurdering.js';

const ANKOMST = new Date('2026-01-05T11:00:00Z');   // mandag 12:00 norsk tid
const k = (navn, distM, sted) => ({ sted: { name: navn, ...sted }, områder: [{ id: 'a', type: 'opplevelse', distM }], rawHours: sted.rawHours || null });
const UTFLUKTER = {
  'Ranheim (by)': [
    k('Kafé Nord', 120, { rawHours: 'Mo-Su 09:00-22:00', kitchenHours: 'Mo-Su 17:00-21:00', capacity: 90, reservation: true, sources: 2 }),
    k('Bakeriet', 260, { rawHours: 'Mo-Fr 07:00-17:00', lunch: true, kitchenHours: 'Mo-Fr 11:00-15:00', outdoor: true }),
    k('Pizza Ranheim', 310, { rawHours: 'Mo-Su 12:00-22:00' }),
    k('Gatekjøkken', 90, {}),
  ],
  'Tretten (bygd)': [
    k('Bygdekro', 800, { rawHours: 'Mo-Su 11:00-20:00', lunch: true }),
    k('Kiosk', 300, { rawHours: 'Mo-Su 10:00-18:00' }),
  ],
  'Oslo (kant)': [
    k('Hjørnet', 150, { rawHours: 'Mo-Su 10:00-23:00', capacity: 120, menuUrl: 'x', sources: 2 }),
    k('Lunsjbaren', 400, { rawHours: 'Mo-Fr 10:00-16:00', lunch: true, kitchenHours: 'Mo-Fr 11:00-15:00', capacity: 30 }),
    k('Steakhouse', 200, { rawHours: 'Mo-Su 16:00-23:00', kitchenHours: 'Mo-Su 16:00-22:00', capacity: 150, reservation: true }),
  ],
};
const rang = v => ({ høy: 0, middels: 1, ukjent: 2, lav: 3 }[v.lunsjegnet.nivå]);
const ut = [];
for (const [navn, kand] of Object.entries(UTFLUKTER)) {
  const i = kontrollrekkefølge(kand), vur = new Map(i.map(c => [c.sted.name, lunsjVurdering(c.sted, { ankomst: ANKOMST })]));
  const f = i.slice().sort((a, b) => rang(vur.get(a.sted.name)) - rang(vur.get(b.sted.name)));   // stabil: ellers samme rekkefølge som i dag
  ut.push('### ' + navn, '| # | i dag | foreslått tie-break | lunsjegnet | popularitet | ark-tekst |', '|---|---|---|---|---|---|');
  i.forEach((c, n) => { const v = vur.get(c.sted.name), flyttet = f[n].sted.name !== c.sted.name;
    ut.push(`| ${n + 1} | ${c.sted.name} | ${f[n].sted.name}${flyttet ? ' ⇄' : ''} | ${v.lunsjegnet.nivå} (${v.lunsjegnet.belegg.join(', ') || '–'}) | ${v.popularitet.nivå} | ${lunsjFakta(c.sted, { ankomst: ANKOMST }).join(' · ')} |`); });
  ut.push('');
}
console.log(ut.join('\n'));
