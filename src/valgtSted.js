/**
 * VALGT STED: NÅR SPØR APPEN «GÅ TILBAKE TIL POSISJONEN DIN?» (v1.218.430). Bestilt: en grenseverdi målt på posisjonell forskjell, kombinert med at brukeren svarer på et spørsmål.
 *
 * HVA SOM MÅLES. Ikke avstanden fra GPS til det valgte stedet: å planlegge fra et sted langt unna er legitimt (du står hjemme og velger Jernbanetorget). Det som avslører et
 * glemt valg er at GPS-en har FLYTTET SEG siden stedet ble valgt: avstanden mellom GPS nå og GPS da stedet ble valgt (ankeret). Ankeret lagres sammen med stedet og overlever omstart
 * (tidligere lå det bare i minnet, så en glemt testing eller et valg fra i går aldri ble spurt om).
 *
 * TERSKELEN, med begrunnelse:
 *  - gulv 300 m (var allerede `MANUELL_FLYTT_M`): to ganger «usikker»-grensen på 150 m (`USIKKER_INN_M`), og ≈ 3,6 min gange ved 5 km/t, mer enn de 2 minuttene «ekstra tid» gangtiden er regnet med.
 *    Under det tar ikke en gammel posisjon feil nok til å flytte en «gå om N min»;
 *  - skalert: 3 × nøyaktighet når den er dårligere enn 100 m (støy skal ikke gi spørsmål);
 *  - vedvarende: avviket må stå i FLYTT_VARIGHET_MS (30 s) med fersk, ikke-grå posisjon, så et enkelt støystikk ikke spør;
 *  - «nei, behold» setter ankeret til der du er nå (spør igjen først etter en ny forflytning), og «ja» sletter det valgte stedet.
 * Ren: tilstanden (`overSiden`) sendes inn og ut.
 */
import { metresBetween } from './haversine.js';

export const FLYTT_MIN_M = 300;
export const FLYTT_NØYAKTIGHET_FAKTOR = 3;
export const FLYTT_VARIGHET_MS = 30_000;

export function flyttTerskelM(accM) {
  return Math.max(FLYTT_MIN_M, Number.isFinite(accM) ? FLYTT_NØYAKTIGHET_FAKTOR * accM : 0);
}

/** Når du er tilbake innen denne andelen av terskelen, regnes spørsmålet som uaktuelt (hysterese: det skal ikke blafre ved terskelen). */
export const FLYTT_TILBAKE_ANDEL = 0.5;

/**
 * Spørsmålet står til det er besvart: en gammel posisjon (grå) fjerner det ikke og nullstiller ikke varigheten (ro: et spørsmål som forsvinner mens du leser er uro), og det slås først av
 * når du er tydelig tilbake (innen halve terskelen) eller har svart.
 * @param {{overSiden:number|null, spurt?:boolean}} forrige
 * @param {{anker:{lat,lon}|null, gps:{lat,lon}|null, acc:number|null, grå:boolean, nå:number}} inn
 * @returns {{spør:boolean, flyttetM:number|null, terskelM:number, tilstand:{overSiden:number|null, spurt:boolean}}}
 */
export function vurderValgtSted(forrige, inn) {
  const terskelM = flyttTerskelM(inn.acc);
  const f = forrige || { overSiden: null, spurt: false };
  const ut = (spør, flyttetM, overSiden, spurt) => ({ spør, flyttetM, terskelM, tilstand: { overSiden, spurt: !!spurt } });
  if (!inn.anker) return ut(false, null, null, false);
  if (!inn.gps || inn.grå) return ut(!!f.spurt, null, f.spurt ? f.overSiden : null, f.spurt);   // ingen ny måling: behold det som er sagt
  const flyttetM = Math.round(metresBetween({ lat: inn.anker.lat, lon: inn.anker.lon }, { lat: inn.gps.lat, lon: inn.gps.lon }));
  if (f.spurt) return flyttetM <= terskelM * FLYTT_TILBAKE_ANDEL ? ut(false, flyttetM, null, false) : ut(true, flyttetM, f.overSiden, true);
  if (flyttetM < terskelM) return ut(false, flyttetM, null, false);
  const siden = Number.isFinite(f.overSiden) ? f.overSiden : inn.nå;
  const spør = inn.nå - siden >= FLYTT_VARIGHET_MS;
  return ut(spør, flyttetM, siden, spør);
}

/**
 * ANKOMST (v1.218.441): du valgte et sted mens du var et annet sted, og nå står du der. Da er det valgte stedet og GPS-en samme punkt, og valget har gjort jobben sin —
 * appen faller tilbake til GPS uten at du må trykke «bruk GPS igjen».
 *  - nær: GPS innenfor ANKOMST_M (100 m) av stedet, med nøyaktighet ≤ ANKOMST_MAKS_ACC_M (50 m) og fersk (ikke grå), vedvarende i ANKOMST_VARIGHET_MS (30 s);
 *  - bare når du var et annet sted da du valgte det (ankeret lå lenger unna enn flytte-terskelen): valgte du stedet du sto på, var det et bevisst valg (f.eks. fordi GPS
 *    tok feil) og skal ikke tas bort;
 *  - ingen måling (ingen GPS, grå) avgjør ingenting og nullstiller ikke varigheten.
 * Ren: tilstanden `{ innenSiden }` sendes inn og ut.
 */
export const ANKOMST_M = 100;
export const ANKOMST_MAKS_ACC_M = 50;
export const ANKOMST_VARIGHET_MS = 30_000;
export function vurderAnkomst(forrige, { valgt, anker, gps, acc, grå, nå }) {
  const f = forrige || { innenSiden: null };
  if (!valgt || !anker) return { ankommet: false, avstandM: null, tilstand: { innenSiden: null } };
  if (metresBetween(anker, valgt) <= flyttTerskelM(null)) return { ankommet: false, avstandM: null, tilstand: { innenSiden: null } };   // sto der da du valgte: bevisst valg
  if (!gps || grå) return { ankommet: false, avstandM: null, tilstand: f };
  const avstandM = Math.round(metresBetween(gps, valgt));
  if (avstandM > ANKOMST_M || (Number.isFinite(acc) && acc > ANKOMST_MAKS_ACC_M)) return { ankommet: false, avstandM, tilstand: { innenSiden: null } };
  const siden = Number.isFinite(f.innenSiden) ? f.innenSiden : nå;
  return { ankommet: nå - siden >= ANKOMST_VARIGHET_MS, avstandM, tilstand: { innenSiden: siden } };
}
