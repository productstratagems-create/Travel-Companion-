/**
 * KARTET GLIR MED DEG I FART (v1.218.848). Rapportert: «kartet må flytte seg jevnt med brukers pos i tråd med målt hastighet, når denne kjører eller sitter på kollektivt. Dette skal vi ha logikk og filter for.»
 * Logikken fantes (`prikkGlid.js`, `kalman.js`), men var bare koblet til kjøremodus. Her er den ene koblingen alle kart bruker: hvor du er NÅ, og kartet som holder deg på plass.
 */
import { state } from '../state.js';
import { hvorErDu } from '../geo.js';
import { metresBetween } from '../haversine.js';
import { kursNå } from '../gangSteg.js';
import { glidMål, GLID_VINDU_MS } from './prikkGlid.js';

/** Der du er når du er i fart: målingen selv. Ro-punktet (`h.ll`) er laget for å stå stille og henger opptil 70 m etter en buss; et sted du har valgt selv går foran. */
export function ferdPos(h = hvorErDu()) { return h.valgt ? h.ll : h.gps || h.ll; }

/** Står bussen, flytter GPS-støy innenfor dette verken prikk eller kart. */
export const STILLE_M = 12;
let _sisteMål = null;

/**
 * Målet prikken glir mot, lest på nytt for hvert bilde. `spor()` er traseen til turen du sitter på ([[lat, lon]] i kjøreretningen), når den er kjent.
 * For sakte til å føres videre (holdeplass, kø): målingen, når den har flyttet seg mer enn støyen. For gammel (tunnel): null, og prikken står der den sto.
 */
export function ferdMål(spor = () => null) {
  return () => {
    const nå = Date.now(), h = hvorErDu(nå), p = h.valgt ? null : ferdPos(h);
    if (!p || !Number.isFinite(h.alderMs)) return null;
    const framover = glidMål({ fiks: { lat: p.lat, lon: p.lon, at: nå - h.alderMs }, fartMS: h.fartMS, kursGrader: kursNå(state.posTrail), nå, trase: spor() });
    if (framover) return (_sisteMål = framover);
    if (h.alderMs > GLID_VINDU_MS || (_sisteMål && metresBetween(_sisteMål, p) < STILLE_M)) return null;
    return (_sisteMål = { lat: p.lat, lon: p.lon });
  };
}

/** Så ofte får kartets lyttere (fliser, merkelapper) vite at det har flyttet seg. For hvert bilde ville de aldri fått arbeidsro. */
export const MELD_MS = 500;
/** Hold punktet midt i den delen av kartet som ikke er dekket nedenfra (`bunn`). Hele piksler, så kartet ikke blir uskarpt. */
export function holdMidt(map, p, bunn = 0, nå = Date.now()) {
  if (!map._loaded) return;   // ikke noe utsnitt ennå
  const s = map.getSize(), q = map.latLngToContainerPoint([p.lat, p.lon]);
  flyttKart(map, Math.round(q.x - s.x / 2), Math.round(q.y - (s.y - bunn) / 2), nå);
}
export function flyttKart(map, dx, dy, nå = Date.now()) {
  if (!dx && !dy) return;
  const s = map.getSize();
  if (!map._rawPanBy || Math.abs(dx) > s.x || Math.abs(dy) > s.y) { map.panBy([dx, dy], { animate: false }); map._glidMeldt = nå; return; }   // langt: kartet må hente nytt uansett
  map._rawPanBy({ x: dx, y: dy }); map.fire('move');
  if (!(nå - map._glidMeldt < MELD_MS)) { map._glidMeldt = nå; map.fire('moveend'); }
}
