/**
 * FILTERET SOM FORHÅNDSVEKT FOR «HVILKEN TUR ER JEG PÅ?» (v1.218.599). Når GPS ikke skiller to turer som følger deg like godt, veier det du selv har stilt inn: en linje/et transportmiddel du har skjult
 * i filteret er mindre sannsynlig; en tur som går mot valgt retning (mot sentrum) er mer sannsynlig, en som går bort fra den mindre. Ren; vekten er −1/0/+1 og brukes bare som tiebreak (etter passerte stopp
 * og tettest følging, før vane). Brukeren spørres ikke: filteret er signalet de allerede la igjen.
 */
import { modusFor, linjeNøkkelFor } from './kartfilter.js';

/**
 * @param {object} k kandidat med call.serviceJourney.line
 * @param {{skjulteModi?:Set<string>, skjulteLinjer?:Set<string>, retning?:string|null, motSentrum?:(k:object)=>('mot'|'fra'|null)}} o
 * @returns {number} −2…+1
 */
export function filterVekt(k, o = {}) {
  const ln = k && k.call && k.call.serviceJourney && k.call.serviceJourney.line;
  if (!ln) return 0;
  let v = 0;
  const modi = o.skjulteModi || new Set(), linjer = o.skjulteLinjer || new Set();
  if (modi.has(modusFor(ln.transportMode)) || linjer.has(linjeNøkkelFor(ln.id, ln.publicCode))) v -= 1;
  if (o.retning === 'mot' && typeof o.motSentrum === 'function') {
    const r = o.motSentrum(k);
    if (r === 'mot') v += 1; else if (r === 'fra') v -= 1;
  }
  return v;
}
