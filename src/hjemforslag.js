/**
 * FORESLÅ HJEMOVER FRA VANENE (v1.218.519). «Hjemover» krever at appen vet hva hjem er. Uten hjem-stopp (og uten morgenstoppet fra profilen) sendte et trykk deg til innstillingene.
 * Nå foreslår appen et stopp ut fra reisene du faktisk har gjort — som et TILBUD du svarer ja eller nei på, aldri som en antagelse.
 * Beviset: reiser du har BEKREFTET (count) som ENDER ved stoppet på kvelden/natta (fra kl. 14) — eller STARTER ved stoppet om morgenen på hverdager (kl. 04–12).
 * Krever et stopp-id (uten id kan det ikke lagres som hjem). Ren: historikken og klokka sendes inn. Tallene er hypoteser (docs/retningschips.md).
 */
export const HJEM_MIN_BEVIS = 4;       // minst så mange bekreftede reiser som peker på samme stopp
export const HJEM_FORSPRANG = 1.5;     // vinneren må ha minst så mange ganger flere bevis enn nummer to
const KVELD = b => b >= 7 || b <= 1;   // 2-timers vindu 7 = 14:00 … 1 = 02:00–04:00
const MORGEN = b => b >= 2 && b <= 5;  // 04:00–12:00

/**
 * @param hist    vane-historikken (t.smartHist): [{ fromName, toName, fromStopId, toStopId, count, bucket, isWeekend }]
 * @param avvist  stopp-id-er brukeren har sagt nei til
 * @returns {{ id:string, name:string, bevis:number, kveld:number, morgen:number, grunn:string }[]}  høyst to, best først; tom når beviset ikke holder
 */
export function foreslåHjem({ hist = [], avvist = [] } = {}) {
  const m = new Map();
  const slå = (id, name, felt, v) => { if (!id || !name || !(v > 0)) return; const e = m.get(id) || { id, name, kveld: 0, morgen: 0 }; e[felt] += v; m.set(id, e); };
  for (const e of Array.isArray(hist) ? hist : []) {
    if (!e || !Number.isFinite(e.bucket)) continue;
    const n = e.count || 0;
    if (KVELD(e.bucket)) slå(e.toStopId, e.toName, 'kveld', n);
    if (MORGEN(e.bucket) && !e.isWeekend) slå(e.fromStopId, e.fromName, 'morgen', n);
  }
  const bort = new Set(avvist || []);
  const liste = [...m.values()].map(x => ({ ...x, bevis: x.kveld + x.morgen })).filter(x => x.bevis >= HJEM_MIN_BEVIS && !bort.has(x.id)).sort((a, b) => b.bevis - a.bevis);
  if (!liste.length) return [];
  if (liste.length > 1 && liste[0].bevis < liste[1].bevis * HJEM_FORSPRANG) return liste.slice(0, 2).map(med);   // uklart: tilby begge, la brukeren velge
  return [med(liste[0])];
}
function med(x) {
  const d = [];
  if (x.kveld) d.push('endt reisen her ' + x.kveld + (x.kveld === 1 ? ' gang' : ' ganger') + ' på kvelden');
  if (x.morgen) d.push('startet herfra ' + x.morgen + (x.morgen === 1 ? ' gang' : ' ganger') + ' en hverdagsmorgen');
  return { id: x.id, name: x.name, bevis: x.bevis, kveld: x.kveld, morgen: x.morgen, grunn: 'Du har ' + d.join(' og ') + '.' };
}
