/**
 * KARTET I FOKUSVISNING (v1.218.695): i Fokus viser kartet bare det anbefalte — deg, stoppet anbefalingen går fra, gangruta dit og avgangens egen linje. Én definisjon av «hva er relevant her»; auto.js leser den.
 * Ren: ingen DOM, ingen kart. Uten anbefaling, om bord eller i bil-modus er kartet som før («Si hva du ikke vet»: ikke tomt).
 */

/**
 * HVA SLAGS KART? (v1.218.786) Bil-tilstanden alene avgjør det (ikke om nålene har kommet): bekreftet bil → `bil-rolig` (deg og kjøreretningen, ingen holdeplasser eller gangsti)
 * eller `bil-nåler` når et behov er valgt og treff er hentet; ellers `vanlig`. Ren.
 */
export function kartVisning({ bil, bilKart } = {}) {
  if (!bil) return 'vanlig';
  return bilKart && bilKart.nåler && bilKart.nåler.length ? 'bil-nåler' : 'bil-rolig';
}

/** Skal kartet filtreres? Fokus på + kortformen + en anbefaling + ikke om bord/bil. */
export function fokusKartAktiv({ fokus, reisekort, ombord, bil, anbefalt } = {}) {
  return !!(fokus && reisekort && !ombord && !bil && anbefalt && anbefalt.stoppId);
}

/** Beina som tegnes (de går ALLTID fra ankerstoppet): bare den anbefalte avgangens linje, og bare når anbefalingen går fra ankeret. Går den fra et annet stopp, eller ingen bein matcher, tegnes ingen — kartet sier bare det kortet sier. */
export function fokusBein(bein, anbefalt, ankerId) {
  // v1.218.773: én anbefalt avgang eller en liste (med «alle» retninger: én per retning)
  const minutter = new Set([].concat(anbefalt || []).filter(a => a && a.stoppId === ankerId && Number.isFinite(a.ms)).map(a => Math.floor(a.ms / 60000)));
  if (!minutter.size) return [];
  return (bein || []).filter(b => Number.isFinite(b.ms) && minutter.has(Math.floor(b.ms / 60000)));
}

/** KARTKNAPPEN I FOKUS (v1.218.757): avgang ⇄ ankomst. Ankomst = de siste stoppene på den anbefalte linja inn mot avstigningen/endestoppet. Ingen koordinater eller ingen linje: null — ingenting gjettes. Ren. */
import { ZOOM } from './kartRamme.js';
export const ANKOMST_STOPP = 4;
export function ankomstRamme(linje) {
  const med = (linje || []).filter(s => s && Number.isFinite(s.lat) && Number.isFinite(s.lon));
  return med.length ? { pts: med.slice(-ANKOMST_STOPP).map(s => [s.lat, s.lon]), maksZoom: ZOOM.NÆRHET } : null;
}
/**
 * FIRE TRINN (v1.218.811): knappen i Fokus-kartet sykler deg → plattformen → hele reisen → ankomsten. ÉN definisjon av rekkefølgen; `'avgang'` er id-en til trinn 1 («deg og gangen», dagens avgangsutsnitt).
 * Et trinn som ikke kan tegnes (plattformer ikke hentet/ikke funnet, linja eller målet ukjent) hoppes over og det sies (`hoppetOver`, `TRINN_UKJENT`) — aldri et tomt kart. «Deg» finnes alltid.
 */
export const ANKOMST_UKJENT_TEKST = 'Ankomst ukjent for denne linja';
export const KART_TRINN = Object.freeze(['avgang', 'plattform', 'reise', 'ankomst', 'ankomststopp']);
export const TRINN_UKJENT = Object.freeze({ plattform: 'Plattformer ukjent for dette stoppet', reise: 'Hele reisen ukjent for denne linja', ankomst: ANKOMST_UKJENT_TEKST, ankomststopp: 'Ankomststoppet ukjent for denne linja' });
const TRINN_NAVN = { avgang: 'deg og gangen', plattform: 'plattformen', reise: 'hele reisen', ankomst: 'ankomsten', ankomststopp: 'ankomststoppet' };
export function tilgjengeligeTrinn({ harPlattform = false, harReise = false, harAnkomst = false, harAnkomststopp = false } = {}) {
  return KART_TRINN.filter(t => t === 'avgang' || (t === 'plattform' && harPlattform) || (t === 'reise' && harReise) || (t === 'ankomst' && harAnkomst) || (t === 'ankomststopp' && harAnkomststopp));
}
/** Neste tilgjengelige trinn etter `side`, rundt. Ukjent side eller bare «deg» gir 'avgang'. */
export function nesteSide(side, tilgjengelige = KART_TRINN) {
  const tilg = tilgjengelige && tilgjengelige.length ? tilgjengelige : ['avgang'];
  const i = KART_TRINN.indexOf(side);
  for (let k = 1; k <= KART_TRINN.length; k++) { const t = KART_TRINN[(i + k + KART_TRINN.length) % KART_TRINN.length]; if (tilg.includes(t)) return t; }
  return 'avgang';
}
/** Trinnene et trykk hoppet over (så det kan sies), i rekkefølge. */
export function hoppetOver(side, tilgjengelige = KART_TRINN) {
  const neste = nesteSide(side, tilgjengelige), i = KART_TRINN.indexOf(side), ut = [];
  for (let k = 1; k < KART_TRINN.length; k++) { const t = KART_TRINN[(i + k) % KART_TRINN.length]; if (t === neste) break; ut.push(t); }
  return neste === side ? KART_TRINN.filter(t => t !== side && !(tilgjengelige || []).includes(t)) : ut;
}
export const trinnNr = side => KART_TRINN.indexOf(side) + 1;
export const trinnIkon = side => String(trinnNr(side) || 1);
/** Hva et trykk gjør (teksten sier NESTE trinn), eller at det ikke finnes flere. */
export function sideTekst(side, tilgjengelige = KART_TRINN) {
  const neste = nesteSide(side, tilgjengelige);
  return neste === side ? 'ingen flere utsnitt' : 'vis ' + TRINN_NAVN[neste];
}

/** PLATTFORMTRINNET: stoppet anbefalingen går fra + plattformene med koordinat, på plattformzoom. Uten plattformer: null (trinnet hoppes over; stoppet alene er ikke «plattformen»). */
export function plattformRamme({ anbefalt = null, plattformer = null } = {}) {
  const ok = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon);
  const pl = (Array.isArray(plattformer) ? plattformer : []).filter(ok);
  if (!ok(anbefalt) || !pl.length) return null;
  return { pts: [[anbefalt.lat, anbefalt.lon], ...pl.map(p => [p.lat, p.lon])], maksZoom: ZOOM.PLATTFORM };
}
/**
 * ANKOMSTSTOPPET I DETALJ (v1.218.812, trinn 5): selve stoppet du skal av på. Kjente plattformer: stoppet + plattformene på plattformzoom. Ellers stoppet alene på gangzoom (`GANG`, ikke «maks» — kartregel §2, ett punkt alene).
 * Uten koordinat: null (trinnet hoppes over).
 */
export function ankomststoppRamme({ stopp = null, plattformer = null } = {}) {
  const ok = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon);
  if (!ok(stopp)) return null;
  const pl = (Array.isArray(plattformer) ? plattformer : []).filter(ok);
  return pl.length ? { pts: [[stopp.lat, stopp.lon], ...pl.map(p => [p.lat, p.lon])], maksZoom: ZOOM.PLATTFORM } : { pts: [[stopp.lat, stopp.lon]], maksZoom: ZOOM.GANG };
}
/** HELE REISEN: alle stoppene på den anbefalte linja (fra stoppet til målet) med koordinat, på reisezoom. Under to: null. */
export function reiseRamme(linje) {
  const med = (linje || []).filter(s => s && Number.isFinite(s.lat) && Number.isFinite(s.lon));
  return med.length >= 2 ? { pts: med.map(s => [s.lat, s.lon]), maksZoom: ZOOM.REISE } : null;
}

/**
 * AVGANGSFOKUS I FOKUS-KARTET (v1.218.758). Rammen er deg og STEDET ANBEFALINGEN GÅR FRA (kortets «fra Øgården»), ikke overskriftens stopp: de er ikke alltid det samme, og stedet du skal gå til må stå i bildet.
 * Hodet tas med bare når det er et annet stopp kortet navngir. Anbefalt stopp leses fra id (ikke fra nærstopplista, der det kan mangle). Ingen punkter: null — vanlig ramme.
 * @param {{du?:{lat:number,lon:number}|null, anbefalt?:object|null, hode?:object|null, gang?:Array<[number,number]>|null}} o
 */
export function avgangRamme({ du = null, anbefalt = null, hode = null, gang = null } = {}) {
  const ok = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon);
  if (!ok(anbefalt)) return null;
  const pts = [];
  if (ok(du)) pts.push([du.lat, du.lon]);
  pts.push([anbefalt.lat, anbefalt.lon]);
  if (ok(hode) && !(hode.id && anbefalt.id && hode.id === anbefalt.id)) pts.push([hode.lat, hode.lon]);
  (gang || []).forEach(p => { if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) pts.push([p[0], p[1]]); });
  return { pts, maksZoom: ZOOM.GANG };
}

/**
 * HVILKET KARTBILDE GJELDER? (v1.218.774) — ÉN definisjon av forrangen. I Fokus-kartet er kartfokus-knappen (spor/gang/…) skjult, men et gammelt, husket valg ble
 * likevel brukt FØR avgang/ankomst-knappen, så ⇥ «gjorde ingenting». Nå: i Fokus styrer siden alltid; utenfor Fokus som før (kartfokus vinner). Ren.
 * @returns {'avgang'|'plattform'|'reise'|'ankomst'|'kartfokus'|'standard'}
 */
export function kartRammeValg({ fkAkt = false, side = 'avgang', harAnkomst = false, kartFokus = 'oversikt', tilgjengelige = null } = {}) {
  // Trinnet gjelder bare når det kan tegnes (aldri et tomt kart); eldre kall uten `tilgjengelige` kjenner bare ankomst (v1.218.811: fire trinn).
  if (fkAkt) { const t = tilgjengelige || tilgjengeligeTrinn({ harAnkomst }); return t.includes(side) ? side : 'avgang'; }
  return kartFokus !== 'oversikt' ? 'kartfokus' : 'standard';
}
