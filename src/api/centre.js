/**
 * Går denne veien mot sentrum, eller fra?
 *
 * «Hvor skal du?» on auto-reise lists every direction leaving your stop —
 * at Hauketo that is eight rows of «mot Lysaker», «mot Ski», «mot Stabekk»,
 * «mot Fornebu», «mot Brenna». Each is correct and none of them answers the
 * question a person actually holds, which is almost always one of two:
 * **inn til byen, eller ut fra den.**
 *
 * ── THE PART THAT HAD TO BE GOT RIGHT ────────────────────────────
 *
 * There is no safe global «centre». `geo.js` carries that scar: Oslo S was
 * written into six geocoder URLs and one validity radius, «every search in
 * Norway leaned towards Oslo and a destination typed in Bergen was discarded
 * 306 km outside a circle the reader could not move». It is named
 * FALLBACK_FOCUS there precisely because it is a LAST RESORT.
 *
 * So this module refuses rather than guesses:
 *
 *   - beyond CENTRE_MAX_KM from the centre it knows, every answer is `null`
 *     and the screen stays exactly as it is today
 *   - standing AT the centre, «mot sentrum» means nothing, so again `null`
 *   - a direction that neither approaches nor recedes by a real margin is
 *     `null` too — a tangential line does not get a label to make the
 *     grouping look complete
 *
 * Silence is the honest answer for all three. A wrong «mot sentrum» sends
 * someone the opposite way.
 *
 * ── THE SIGNAL ───────────────────────────────────────────────────
 *
 * The CLOSEST APPROACH along the onward stops, not the terminus. From
 * Hauketo the train to Lysaker runs through the middle of town and out the
 * other side; judged by its destination alone it would look like any other
 * suburb. Judged by where the journey takes you, it passes the centre — and
 * that is what the reader is asking about.
 */

/**
 * The centre this module reasons about — and the app's ONE copy of it.
 *
 * `geo.js` used to own the coordinate as `FALLBACK_FOCUS`; it now imports it
 * from here and re-exports it under that name, so every existing caller is
 * untouched and there is still exactly one pair of numbers. The direction
 * was inverted rather than copied because this module must import NOTHING:
 * `geo.js` pulls in `config.js` and `state.js`, and a file with no imports
 * of its own cannot land in an import cycle — the reason `api/stopCats.js`
 * and `api/usage.js` are shaped the same way.
 *
 * Six copies of this coordinate once decided which half of the country a
 * search could see. There is one.
 */
export const CENTRE = { lat: 59.9139, lon: 10.7522 };

/**
 * BYENES SENTRUM (v1.218.41). Rapportert ved gjennomgang av Bergen: med Oslo
 * som eneste sentrum svarte `centreward` null for hvert stopp mer enn 40 km
 * unna, og «mot sentrum» fantes ikke i Bergen. Profilens «sentrum» pekte til
 * Oslo, 300 km unna. Nå: nærmeste bysentrum innenfor CENTRE_MAX_KM.
 * `CENTRE` er fortsatt Oslo og fortsatt søkets reservefokus.
 */
export const SENTRA = [
  // OSLO SOM OMRÅDE (v1.218.539): sentrum strekker seg langs Karl Johans gate fra Oslo S til Nationaltheatret. Første punkt = det gamle sentrumspunktet (søkefokus og kartfokus); `avstandTilSentrum` bruker det nærmeste ankeret.
  { by: 'Oslo', lat: CENTRE.lat, lon: CENTRE.lon, punkter: [{ lat: CENTRE.lat, lon: CENTRE.lon }, { lat: 59.9127, lon: 10.7407 }, { lat: 59.9140, lon: 10.7340 }] },
  { by: 'Bergen', lat: 60.3913, lon: 5.3221 },       // Byparken
  { by: 'Trondheim', lat: 63.4305, lon: 10.3951 },   // Torvet
  { by: 'Stavanger', lat: 58.9700, lon: 5.7331 },    // Torget
  // HELE DEKNINGSOMRÅDET (v1.218.254): flere byer, med radius etter størrelse
  // (`km`). Utenfor alle: ingen «mot sentrum» — målområdene tar over.
  { by: 'Kristiansand', lat: 58.1462, lon: 7.9956, km: 20 },
  { by: 'Tromsø', lat: 69.6492, lon: 18.9553, km: 20 },
  { by: 'Drammen', lat: 59.7439, lon: 10.2045, km: 15 },
  { by: 'Fredrikstad', lat: 59.2181, lon: 10.9298, km: 15 },
  { by: 'Bodø', lat: 67.2804, lon: 14.4049, km: 15 },
  { by: 'Ålesund', lat: 62.4722, lon: 6.1549, km: 15 },
  { by: 'Tønsberg', lat: 59.2675, lon: 10.4076, km: 12 },
  { by: 'Haugesund', lat: 59.4138, lon: 5.2680, km: 12 },
  { by: 'Hamar', lat: 60.7945, lon: 11.0680, km: 12 },
  { by: 'Lillehammer', lat: 61.1153, lon: 10.4662, km: 10 },
  { by: 'Gjøvik', lat: 60.7957, lon: 10.6916, km: 10 },
  { by: 'Molde', lat: 62.7372, lon: 7.1607, km: 10 },
  { by: 'Harstad', lat: 68.7984, lon: 16.5415, km: 10 },
  { by: 'Alta', lat: 69.9689, lon: 23.2716, km: 10 },
  // FLERE BYER OG TETTSTEDER (v1.218.539), A: byer med bybuss/regionalt knutepunkt. Koordinatene er sentrumspunktet (stasjon/terminal/torg) satt fra kunnskap om stedene, IKKE slått opp mot Entur: kjør `scripts/sjekk-sentra.mjs` med nett for å se avvik.
  { by: 'Sandnes', lat: 58.8523, lon: 5.7345, km: 10, storby: 'Stavanger' },
  { by: 'Sarpsborg', lat: 59.2834, lon: 11.1108, km: 10, storby: 'Fredrikstad' },
  { by: 'Skien', lat: 59.2078, lon: 9.6085, km: 10 },
  { by: 'Porsgrunn', lat: 59.1414, lon: 9.6559, km: 8, storby: 'Skien' },
  { by: 'Sandefjord', lat: 59.1295, lon: 10.2220, km: 10, storby: 'Tønsberg' },
  { by: 'Larvik', lat: 59.0539, lon: 10.0306, km: 10, storby: 'Tønsberg' },
  { by: 'Moss', lat: 59.4346, lon: 10.6578, km: 8 },
  { by: 'Halden', lat: 59.1236, lon: 11.3854, km: 8 },
  { by: 'Arendal', lat: 58.4615, lon: 8.7722, km: 8 },
  { by: 'Kongsberg', lat: 59.6678, lon: 9.6502, km: 8 },
  { by: 'Hønefoss', lat: 60.1698, lon: 10.2594, km: 8 },
  { by: 'Elverum', lat: 60.8820, lon: 11.5623, km: 8, storby: 'Hamar' },
  { by: 'Kongsvinger', lat: 60.1900, lon: 12.0023, km: 8 },
  { by: 'Steinkjer', lat: 64.0128, lon: 11.4964, km: 8 },
  { by: 'Stjørdal', lat: 63.4717, lon: 10.9180, km: 8, storby: 'Trondheim' },
  { by: 'Kristiansund', lat: 63.1104, lon: 7.7287, km: 8 },
  { by: 'Narvik', lat: 68.4375, lon: 17.4277, km: 8 },
  { by: 'Mo i Rana', lat: 66.3128, lon: 14.1427, km: 8 },
  { by: 'Hammerfest', lat: 70.6634, lon: 23.6820, km: 6 },
  { by: 'Kirkenes', lat: 69.7270, lon: 30.0450, km: 6 },
  // B: tettsteder og regionsentre med lokal rutetrafikk (liten radius).
  { by: 'Horten', lat: 59.4170, lon: 10.4850, km: 5, storby: 'Tønsberg' },
  { by: 'Notodden', lat: 59.5590, lon: 9.2570, km: 5 },
  { by: 'Kragerø', lat: 58.8690, lon: 9.4150, km: 5 },
  { by: 'Grimstad', lat: 58.3405, lon: 8.5930, km: 5, storby: 'Arendal' },
  { by: 'Mandal', lat: 58.0290, lon: 7.4610, km: 5 },
  { by: 'Flekkefjord', lat: 58.2970, lon: 6.6620, km: 5 },
  { by: 'Egersund', lat: 58.4520, lon: 6.0010, km: 5 },
  { by: 'Bryne', lat: 58.7340, lon: 5.6490, km: 5, storby: 'Stavanger' },
  { by: 'Kopervik', lat: 59.2830, lon: 5.3050, km: 5, storby: 'Haugesund' },
  { by: 'Leirvik', lat: 59.7790, lon: 5.5020, km: 5 },
  { by: 'Voss', lat: 60.6290, lon: 6.4140, km: 5 },
  { by: 'Førde', lat: 61.4520, lon: 5.8570, km: 5 },
  { by: 'Florø', lat: 61.5990, lon: 5.0320, km: 5 },
  { by: 'Sogndal', lat: 61.2290, lon: 7.1000, km: 5 },
  { by: 'Ulsteinvik', lat: 62.3430, lon: 5.8490, km: 5 },
  { by: 'Volda', lat: 62.1470, lon: 6.0700, km: 5 },
  { by: 'Namsos', lat: 64.4660, lon: 11.4950, km: 5 },
  { by: 'Levanger', lat: 63.7460, lon: 11.2990, km: 5 },
  { by: 'Verdal', lat: 63.7930, lon: 11.4810, km: 5 },
  { by: 'Orkanger', lat: 63.3050, lon: 9.8500, km: 5 },
  { by: 'Røros', lat: 62.5740, lon: 11.3840, km: 5 },
  { by: 'Otta', lat: 61.7730, lon: 9.5380, km: 5 },
  { by: 'Brumunddal', lat: 60.8810, lon: 10.9390, km: 5, storby: 'Hamar' },
  { by: 'Raufoss', lat: 60.7250, lon: 10.6150, km: 5, storby: 'Gjøvik' },
  { by: 'Svolvær', lat: 68.2340, lon: 14.5680, km: 5 },
  { by: 'Sortland', lat: 68.6950, lon: 15.4130, km: 5 },
  { by: 'Mosjøen', lat: 65.8380, lon: 13.1900, km: 5 },
  { by: 'Vadsø', lat: 70.0740, lon: 29.7490, km: 5 },
  // SATELLITTER (eget lokalt sentrum, liten radius): lokalbusser får lokal «mot sentrum»; lengre ut er nærmeste sentrum storbyen.
  { by: 'Lillestrøm', lat: 59.9560, lon: 11.0490, km: 7, storby: 'Oslo' },
  { by: 'Sandvika', lat: 59.8900, lon: 10.5250, km: 7, storby: 'Oslo' },
  { by: 'Asker', lat: 59.8330, lon: 10.4350, km: 7, storby: 'Oslo' },
  { by: 'Ski', lat: 59.7190, lon: 10.8350, km: 7, storby: 'Oslo' },
  { by: 'Ås', lat: 59.6620, lon: 10.7900, km: 5, storby: 'Oslo' },
  { by: 'Drøbak', lat: 59.6600, lon: 10.6290, km: 5, storby: 'Oslo' },
  { by: 'Jessheim', lat: 60.1420, lon: 11.1750, km: 7, storby: 'Oslo' },
  { by: 'Os', lat: 60.1860, lon: 5.4670, km: 7, storby: 'Bergen' },
  { by: 'Straume', lat: 60.3550, lon: 5.1290, km: 7, storby: 'Bergen' },
  { by: 'Knarvik', lat: 60.5430, lon: 5.2960, km: 7, storby: 'Bergen' },
  { by: 'Ålgård', lat: 58.7660, lon: 5.8460, km: 5, storby: 'Stavanger' },
];

/** AVSTAND TIL SENTRUM (v1.218.539): minste avstand til et av stedets ankerpunkter (`punkter`, ellers selve punktet). Én definisjon: `centreward`, `sentrumFor`, profil og målmodell bruker den. Ren. */
export function avstandTilSentrum(p, S) {
  if (!p || !S) return null;
  const ankre = Array.isArray(S.punkter) && S.punkter.length ? S.punkter : [S];
  let best = null;
  for (const a of ankre) { const d = kmTo(p, a); if (d != null && (best == null || d < best)) best = d; }
  return best;
}

/** Sentrum i byen du er i, eller null utenfor alle. */
export function sentrumFor(p) {
  if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) return null;
  // Nærmeste sentrum innenfor sin egen radius (by.km, ellers CENTRE_MAX_KM).
  let best = null, bestKm = Infinity;
  for (const s of SENTRA) { const d = avstandTilSentrum(p, s); if (d != null && d <= (s.km || CENTRE_MAX_KM) && d < bestKm) { best = s; bestKm = d; } }
  return best;
}

/** Reservesentrum (v1.218.517): et sted utenfor SENTRA, hentet fra geokoderen, godtas bare når det ligger så nær deg. */
export const RESERVE_MAKS_KM = 25;
/**
 * Sentrum for stedet: først de 18 byene (`SENTRA`, bevist), ellers et RESERVESENTRUM `{ by, lat, lon }` fra geokoderen (src/api/reserveSenter.js) — men bare når det ligger innen
 * `RESERVE_MAKS_KM` fra deg. Utenfor begge: null («vet ikke»; aldri en gjetning). Ren.
 */
export function senterFor(p, reserve = null) {
  const s = sentrumFor(p);
  if (s) return s;
  if (!reserve || !Number.isFinite(reserve.lat) || !Number.isFinite(reserve.lon)) return null;
  const d = avstandTilSentrum(p, reserve);
  return d != null && d <= RESERVE_MAKS_KM ? reserve : null;
}

/** Beyond this, the app does not know where «sentrum» is, and says so by saying nothing. */
export const CENTRE_MAX_KM = 40;
/** Inside this you are already there, and the question does not arise. */
export const AT_CENTRE_KM = 1.5;
/**
 * How much closer a journey must come before it counts as «mot sentrum».
 *
 * Without a margin a line that wobbles two hundred metres towards town gets
 * a confident label. The number is a distance rather than a ratio so it
 * behaves the same at 3 km out and at 30.
 */
export const MIN_GAIN_KM = 1.2;

export function kmTo(a, b) {
  if (!a || !b || !Number.isFinite(a.lat) || !Number.isFinite(b.lat)) return null;
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const s = Math.sin(dLat / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/**
 * @param {{lat:number, lon:number}} from   the stop you are standing at
 * @param {Array<{lat:number, lon:number}>} stops  the onward stops, in order
 * @returns {'mot'|'fra'|null}
 */
export function centreward(from, stops, reserve = null) {
  const S = senterFor(from, reserve);   // SENTRA, ellers reservesentrum (v1.218.517)
  if (!S) return null;
  const r1 = _retningMot(from, stops, S);
  if (r1 === 'mot') return 'mot';
  // BEGGE TELLER (v1.218.540): en satellitt eller nabo-by har en STORBY (`storby`). Pendlere inn mot storbyen er også «mot sentrum»; «fra» betyr bort fra begge.
  const B = S.storby ? SENTRA.find(x => x.by === S.storby) : null;
  if (B && _retningMot(from, stops, B) === 'mot') return 'mot';
  return r1;
}

/**
 * ÉN REGEL FOR «MOT ET PUNKT» (v1.218.556): sentrum og flyplass bruker den. Nærmeste punkt reisen kommer til ≥ `gevinst` km nærmere = «mot»; siste stopp ≥ `gevinst` km lenger unna = «fra»; ellers null.
 * Utenfor `maks` km eller innenfor `framme` km vet ikke appen noe å si (null). `P` er {lat, lon} eller et sted med `punkter` (avstandTilSentrum). Standardgrensene er sentrumsreglene.
 * @returns {'mot'|'fra'|null}
 */
export function retningMotPunkt(from, stops, P, { maks = CENTRE_MAX_KM, framme = AT_CENTRE_KM, gevinst = MIN_GAIN_KM } = {}) {
  const here = avstandTilSentrum(from, P);
  if (here == null || here > maks || here < framme) return null;

  const ds = (stops || [])
    .map(s => avstandTilSentrum(s, P))
    .filter(d => d != null);
  if (!ds.length) return null;

  // The nearest the journey ever gets — the line through town counts as
  // towards it even when its terminus is another suburb.
  const closest = Math.min(...ds);
  if (closest <= here - gevinst) return 'mot';

  // Away only if it keeps going away. The LAST stop, not the closest: a
  // journey that dips towards town and then leaves is not «fra sentrum» in
  // any useful sense, and it has already failed the test above.
  const end = ds[ds.length - 1];
  if (end >= here + gevinst) return 'fra';

  return null;
}
/** Retningen mot ETT sentrum: sentrumsgrensene (CENTRE_MAX_KM, AT_CENTRE_KM, MIN_GAIN_KM). */
function _retningMot(from, stops, S) { return retningMotPunkt(from, stops, S); }

/** What the heading says. One place, so the screen cannot invent a third word. */
export const CENTRE_LABEL = { mot: 'mot sentrum', fra: 'fra sentrum' };
