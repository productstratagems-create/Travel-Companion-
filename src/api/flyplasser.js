/**
 * FLYPLASSER (v1.218.556): hele landet. «Mot flyplassen» er en personlig reiseoppgave med definert mål (som mot sentrum/hjemover), ikke en del av den generelle oppdagelsen.
 * Dette er DATA og avstandsregler; ingen state, ingen nett. Retningen regnes av den ene felles regelen `retningMotPunkt` (centre.js).
 * Koordinatene er satt fra kunnskap om stedene og kontrollert mot Enturs geokoder med `scripts/sjekk-flyplasser.mjs` (v1.218.556: 47 av 47 innen 1 km etter at Honningsvåg og Farsund ble flyttet til Enturs stoppested). Kontrollen viser at et sted med navnet ligger nær punktet, ikke at punktet er terminalen.
 * `stoppId` = NSR-id for flyplassens stoppested: Enturs stoppested med kategorien «airport» innen 3 km (47 av 47, v1.218.561; tidligere navnesøk ga 36 og en helikopterterminal for BGO). Mangler en id, brukes koordinaten.
 */
import { kmTo, retningMotPunkt } from './centre.js';

/** Så langt unna regnes en flyplass som «din» (hypotese; ikke kalibrert mot ekte bruk). */
export const FLY_MAKS_KM = 150;
/** Så nær flyplassen er du «framme» og spørsmålet oppstår ikke. */
export const AT_FLY_KM = 2.0;
/** Så mye nærmere flyplassen reisen må komme for å telle som «mot». */
export const FLY_MIN_GEVINST_KM = 1.2;
/**
 * «Mot flyplassen» betyr at linja GÅR TIL flyplassen: nærmeste stopp på turen må ligge innen så mange km fra den. Målt i den ekte appen (v1.218.561): med bare gevinstregelen ble T-bane 3 og buss 76 fra Mortensrud
 * «mot Gardermoen» fordi de kommer ca. 10 km nærmere på vei inn mot Oslo — og flyplassen ligger 35 km videre. Ved sentrum er «nærmere» nok (byen er målet); ved en flyplass er den ikke det.
 */
export const FLY_NÆR_KM = 5;

export const FLYPLASSER = [
  { kode: 'OSL', navn: 'Oslo lufthavn Gardermoen', lat: 60.1939, lon: 11.1004, stoppId: 'NSR:StopPlace:58211' },
  { kode: 'BGO', navn: 'Bergen lufthavn Flesland', lat: 60.2934, lon: 5.2181, stoppId: 'NSR:StopPlace:58536' },
  { kode: 'TRD', navn: 'Trondheim lufthavn Værnes', lat: 63.4578, lon: 10.9240, stoppId: 'NSR:StopPlace:59261' },
  { kode: 'SVG', navn: 'Stavanger lufthavn Sola', lat: 58.8767, lon: 5.6378, stoppId: 'NSR:StopPlace:59284' },
  { kode: 'BOO', navn: 'Bodø lufthavn', lat: 67.2692, lon: 14.3653, stoppId: 'NSR:StopPlace:59258' },
  { kode: 'TOS', navn: 'Tromsø lufthavn Langnes', lat: 69.6830, lon: 18.9189, stoppId: 'NSR:StopPlace:59260' },
  { kode: 'KRS', navn: 'Kristiansand lufthavn Kjevik', lat: 58.2042, lon: 8.0854, stoppId: 'NSR:StopPlace:59269' },
  { kode: 'AES', navn: 'Ålesund lufthavn Vigra', lat: 62.5625, lon: 6.1197, stoppId: 'NSR:StopPlace:59277' },
  { kode: 'HAU', navn: 'Haugesund lufthavn Karmøy', lat: 59.3453, lon: 5.2084, stoppId: 'NSR:StopPlace:59275' },
  { kode: 'MOL', navn: 'Molde lufthavn Årø', lat: 62.7447, lon: 7.2625, stoppId: 'NSR:StopPlace:735' },
  { kode: 'KSU', navn: 'Kristiansund lufthavn Kvernberget', lat: 63.1118, lon: 7.8245, stoppId: 'NSR:StopPlace:59268' },
  { kode: 'TRF', navn: 'Sandefjord lufthavn Torp', lat: 59.1867, lon: 10.2586, stoppId: 'NSR:StopPlace:59247' },
  { kode: 'EVE', navn: 'Harstad/Narvik lufthavn Evenes', lat: 68.4913, lon: 16.6781, stoppId: 'NSR:StopPlace:59281' },
  { kode: 'ALF', navn: 'Alta lufthavn', lat: 69.9761, lon: 23.3717, stoppId: 'NSR:StopPlace:59291' },
  { kode: 'KKN', navn: 'Kirkenes lufthavn Høybuktmoen', lat: 69.7258, lon: 29.8913, stoppId: 'NSR:StopPlace:59290' },
  { kode: 'HVG', navn: 'Honningsvåg lufthavn Valan', lat: 71.0087, lon: 25.9773, stoppId: 'NSR:StopPlace:733' },
  { kode: 'LKL', navn: 'Lakselv lufthavn Banak', lat: 70.0688, lon: 24.9735, stoppId: 'NSR:StopPlace:59271' },
  { kode: 'BDU', navn: 'Bardufoss lufthavn', lat: 69.0558, lon: 18.5404, stoppId: 'NSR:StopPlace:59272' },
  { kode: 'HFT', navn: 'Hammerfest lufthavn', lat: 70.6800, lon: 23.6686, stoppId: 'NSR:StopPlace:59250' },
  { kode: 'BJF', navn: 'Båtsfjord lufthavn', lat: 70.6005, lon: 29.6914, stoppId: 'NSR:StopPlace:59249' },
  { kode: 'VDS', navn: 'Vadsø lufthavn', lat: 70.0653, lon: 29.8447, stoppId: 'NSR:StopPlace:59770' },
  { kode: 'VAW', navn: 'Vardø lufthavn Svartnes', lat: 70.3555, lon: 31.0449, stoppId: 'NSR:StopPlace:59262' },
  { kode: 'MEH', navn: 'Mehamn lufthavn', lat: 71.0297, lon: 27.8267, stoppId: 'NSR:StopPlace:59255' },
  { kode: 'SOJ', navn: 'Sørkjosen lufthavn', lat: 69.7868, lon: 20.9589, stoppId: 'NSR:StopPlace:59278' },
  { kode: 'SKN', navn: 'Stokmarknes lufthavn Skagen', lat: 68.5788, lon: 15.0261, stoppId: 'NSR:StopPlace:59280' },
  { kode: 'LKN', navn: 'Leknes lufthavn', lat: 68.1525, lon: 13.6094, stoppId: 'NSR:StopPlace:59270' },
  { kode: 'SVJ', navn: 'Svolvær lufthavn Helle', lat: 68.2433, lon: 14.6692, stoppId: 'NSR:StopPlace:59283' },
  { kode: 'MQN', navn: 'Mo i Rana lufthavn Røssvoll', lat: 66.3639, lon: 14.3014, stoppId: 'NSR:StopPlace:59254' },
  { kode: 'MJF', navn: 'Mosjøen lufthavn Kjærstad', lat: 65.7840, lon: 13.2149, stoppId: 'NSR:StopPlace:59256' },
  { kode: 'SSJ', navn: 'Sandnessjøen lufthavn Stokka', lat: 65.9568, lon: 12.4689, stoppId: 'NSR:StopPlace:59285' },
  { kode: 'RET', navn: 'Røst lufthavn', lat: 67.5277, lon: 12.1033, stoppId: 'NSR:StopPlace:722' },
  { kode: 'RVK', navn: 'Rørvik lufthavn Ryum', lat: 64.8383, lon: 11.1461, stoppId: 'NSR:StopPlace:724' },
  { kode: 'BNN', navn: 'Brønnøysund lufthavn Brønnøy', lat: 65.4611, lon: 12.2175, stoppId: 'NSR:StopPlace:59253' },
  { kode: 'OSY', navn: 'Namsos lufthavn', lat: 64.4720, lon: 11.5786, stoppId: 'NSR:StopPlace:62372' },
  { kode: 'OLA', navn: 'Ørland lufthavn', lat: 63.6989, lon: 9.6040, stoppId: 'NSR:StopPlace:730' },
  { kode: 'SDN', navn: 'Sandane lufthavn Anda', lat: 61.8300, lon: 6.1058, stoppId: 'NSR:StopPlace:59252' },
  { kode: 'FDE', navn: 'Førde lufthavn Bringeland', lat: 61.3911, lon: 5.7569, stoppId: 'NSR:StopPlace:59274' },
  { kode: 'SOG', navn: 'Sogndal lufthavn Haukåsen', lat: 61.1561, lon: 7.1378, stoppId: 'NSR:StopPlace:59279' },
  { kode: 'FRO', navn: 'Florø lufthavn', lat: 61.5836, lon: 5.0247, stoppId: 'NSR:StopPlace:59769' },
  { kode: 'HOV', navn: 'Ørsta-Volda lufthavn Hovden', lat: 62.1800, lon: 6.0742, stoppId: 'NSR:StopPlace:62314' },
  { kode: 'SKE', navn: 'Skien lufthavn Geiteryggen', lat: 59.1856, lon: 9.5669, stoppId: 'NSR:StopPlace:58587' },
  { kode: 'RRS', navn: 'Røros lufthavn', lat: 62.5784, lon: 11.3423, stoppId: 'NSR:StopPlace:59251' },
  { kode: 'FAN', navn: 'Farsund lufthavn Lista', lat: 58.1125, lon: 6.6131, stoppId: 'NSR:StopPlace:59226' },
  { kode: 'NTB', navn: 'Notodden lufthavn', lat: 59.5657, lon: 9.2122, stoppId: 'NSR:StopPlace:59230' },
  { kode: 'HFS', navn: 'Hasvik lufthavn', lat: 70.4867, lon: 22.1397, stoppId: 'NSR:StopPlace:59282' },
  { kode: 'BVG', navn: 'Berlevåg lufthavn', lat: 70.8714, lon: 29.0342, stoppId: 'NSR:StopPlace:59276' },
  { kode: 'SRP', navn: 'Stord lufthavn Sørstokken', lat: 59.7919, lon: 5.3408, stoppId: 'NSR:StopPlace:59233' },
];

/** Nærmeste flyplass innen `maksKm` (standard FLY_MAKS_KM), ellers null. Ren. */
export function nærmesteFlyplass(p, maksKm = FLY_MAKS_KM) {
  if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) return null;
  let best = null, bestKm = Infinity;
  for (const f of FLYPLASSER) { const d = kmTo(p, f); if (d != null && d < bestKm) { best = f; bestKm = d; } }
  return best && bestKm <= maksKm ? best : null;
}

/** Retningen til en reise (stoppene videre) mot flyplassen `fly`: 'mot' | 'fra' | null. Samme regel som mot sentrum, flyplassens grenser. */
export function retningMotFlyplass(from, stops, fly) {
  if (!fly) return null;
  const r = retningMotPunkt(from, stops, fly, { maks: FLY_MAKS_KM, framme: AT_FLY_KM, gevinst: FLY_MIN_GEVINST_KM });
  if (r !== 'mot') return r;
  const nærmest = Math.min(...(stops || []).map(x => kmTo(x, fly)).filter(d => d != null));
  return nærmest <= FLY_NÆR_KM ? 'mot' : null;   // kommer nærmere, men går ikke dit: ikke «mot flyplassen»
}

/** Kortnavnet: det som står etter «lufthavn» («Gardermoen»), ellers «<sted> lufthavn» («Bodø lufthavn»). Ren. */
export function flyKortnavn(f) {
  if (!f || !f.navn) return '';
  const m = f.navn.match(/ lufthavn (.+)$/);
  return m ? m[1] : f.navn;
}
/** Chipteksten: «mot Gardermoen» når flyplassen er kjent, ellers «mot flyplassen». Én funksjon for alle skjermer. */
export function flyTekst(f) { return f ? 'mot ' + flyKortnavn(f) : 'mot flyplassen'; }

/** Målet for et reisesøk til flyplassen: NSR-stoppested når det finnes, ellers koordinat; navnet er kortnavnet. Én definisjon for Auto-tavle/Reisekort og Reise. Ren. */
export function flyMål(f) {
  if (!f) return null;
  return f.stoppId ? { id: f.stoppId, name: flyKortnavn(f) } : { lat: f.lat, lon: f.lon, name: flyKortnavn(f) };
}

/**
 * Stoppet på turen (stoppene videre, `stopsAhead`) som ligger NÆRMEST flyplassen, med avstanden i meter: `{ navn, id, m }`, ellers null (ingen stopp med koordinat / ingen flyplass).
 * Bruker: «appen må sjekke hvilket stopp på valgt linje eller rute som er del av flyplassfilteret og som ligger nærmest flyplassen». Luftlinje, ikke gangavstand. Ren.
 */
export function stoppNærmestFlyplass(stopper, fly) {
  if (!fly || !Array.isArray(stopper)) return null;
  let best = null;
  for (const s of stopper) {
    if (!s || !Number.isFinite(s.lat) || !Number.isFinite(s.lon)) continue;
    const d = kmTo(s, fly) * 1000;
    if (best == null || d < best.m) best = { navn: s.name || s.navn || '', id: s.id || null, m: Math.round(d), lat: s.lat, lon: s.lon };
  }
  return best;
}

/** Så nær flyplassens punkt regnes et stopp som «ved flyplassen» (stasjonen/terminalen ligger sjelden på selve punktet: Oslo lufthavn stasjon 227 m, målt mot Entur). */
export const FLY_VED_M = 400;
/** Radens linje om det: «av ved Gardermoen · ved flyplassen» (innen FLY_VED_M), «av ved Ski · 850 m fra flyplassen», «… · 3,3 km fra flyplassen». Ren. */
export function flyAvTekst(a) {
  if (!a || !a.navn) return '';
  const avst = a.m <= FLY_VED_M ? 'ved flyplassen' : a.m < 1000 ? a.m + ' m fra flyplassen' : (a.m / 1000).toFixed(1).replace('.', ',') + ' km fra flyplassen';
  return 'av ved ' + a.navn + ' · ' + avst;
}

/** Så nær deg må flyplassen/«av her»-stoppet ligge for å tas med i kartets innramming (lenger unna ville lokalkartet zoomet ut til regionnivå). */
export const FLY_RAMME_KM = 12;
/** Punktene (lat, lon) flyplass-temaet legger til i kartets innramming: flyplassen og «av her»-stoppet, bare når flyplassen ligger innen FLY_RAMME_KM fra deg; ellers []. Ren. */
export function flyRammePunkter(bruker, fly, avStopp, maksKm = FLY_RAMME_KM) {
  if (!bruker || !fly || !Number.isFinite(bruker.lat)) return [];
  const d = kmTo(bruker, fly);
  if (d == null || d > maksKm) return [];
  const ut = [[fly.lat, fly.lon]];
  if (avStopp && Number.isFinite(avStopp.lat) && Number.isFinite(avStopp.lon)) ut.push([avStopp.lat, avStopp.lon]);
  return ut;
}
