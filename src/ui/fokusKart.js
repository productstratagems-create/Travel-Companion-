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
export const nesteSide = side => (side === 'ankomst' ? 'avgang' : 'ankomst');
/** Hva et trykk gjør, eller sier at ankomsten er ukjent. */
export function sideTekst(side, harMål) {
  if (!harMål) return 'ankomst ukjent';
  return side === 'ankomst' ? 'vis avgang' : 'vis ankomst';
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
 * @returns {'ankomst'|'avgang'|'kartfokus'|'standard'}
 */
export function kartRammeValg({ fkAkt = false, side = 'avgang', harAnkomst = false, kartFokus = 'oversikt' } = {}) {
  if (fkAkt) return side === 'ankomst' && harAnkomst ? 'ankomst' : 'avgang';   // ankomst uten kjent linje gir aldri et tomt kart
  return kartFokus !== 'oversikt' ? 'kartfokus' : 'standard';
}
export const ANKOMST_UKJENT_TEKST = 'Ankomst ukjent for denne linja';
