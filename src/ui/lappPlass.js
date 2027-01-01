/**
 * LAPPENES PLASS (v1.218.233). Bestilt: «Appen må ha et konsept for å
 * decluttre kartenes symbologi og lapper så den kritisk viktige infoen blir
 * lesbar og ikke overlappes av annen info.» Proven (Mapbox/MapLibre symbol
 * collision, Google, Apple, OpenLayers declutter):
 *   1. alle lapper i ett register, med prioritet;
 *   2. plasseres i prioritetsrekkefølge — første som ikke kolliderer vinner;
 *   3. taper du: kortform, ellers skjult — aldri flyttet løs fra ankeret (§8);
 *   4. ro: blant like viktige går den som sto forrige gang først.
 * docs/kartregler.md §10.
 */

/** Prioriteten per lapptype — én tabell for kartet. Lavere tall = viktigere. */
export const LAPP_PRIO = { påstigning: 0.5, stopp: 1, symbol: 1.5, gang: 2, plattformDin: 3, annet: 4, linje: 5, plattform: 6, sted: 7 };   // sted (v1.218.576): butikker/kafeer taper alltid for kollektivlappene

const kolliderer = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Ren kjerne.
 * @param lapper [{ id, prio, rekt, kortRekt? }] — rekt/kortRekt: {left,top,right,bottom}
 * @param hindre [rekt] — prikken din, kartets knapper
 * @param forrige Set med id-er som sto forrige gang (ro)
 * @returns Map id → 'full' | 'kort' | 'skjult'
 */
export const LAPP_HYSTERESE_PX = 4;
/** Rekten krympet (m > 0) eller utvidet (m < 0) rundt midten. */
const krympet = (r, m) => (r ? { left: r.left + m, right: r.right - m, top: r.top + m, bottom: r.bottom - m } : r);
export function ryddLapper(lapper, hindre = [], forrige = new Set()) {
  const rekkefølge = [...lapper].sort((a, b) => a.prio - b.prio || (forrige.has(b.id) ? 1 : 0) - (forrige.has(a.id) ? 1 : 0));
  const tatt = [...hindre];
  const ut = new Map();
  for (const l of rekkefølge) {
    // HYSTERESE (v1.218.403): en lapp som sto forrige gang tåler noen piksler overlapp, og en som var skjult krever noen piksler luft. Uten dette flipper en lapp på kanten mellom
    // «full» og «skjult» for hver omtegning (blinkende lapper i skjermopptak, reprodusert med GPS i bevegelse: 39 tilstandsbytter på 14 s).
    const m = forrige.has(l.id) ? LAPP_HYSTERESE_PX : -LAPP_HYSTERESE_PX;
    if (l.rekt && !tatt.some(t => kolliderer(krympet(l.rekt, m), t))) { tatt.push(l.rekt); ut.set(l.id, 'full'); continue; }
    if (l.kortRekt && !tatt.some(t => kolliderer(krympet(l.kortRekt, m), t))) { tatt.push(l.kortRekt); ut.set(l.id, 'kort'); continue; }
    ut.set(l.id, 'skjult');
  }
  return ut;
}

/** Lapptypen ut fra klassene elementet har. Ren. */
export function lappType(klasser) {
  const k = new Set(klasser);
  if (k.has('lapp-på')) return 'påstigning';   // Avgangsdetaljer (v1.218.823): der du skal gå nå, foran bytte og av
  if (k.has('lapp-stopp')) return 'stopp';
  if (k.has('rs-mark')) return 'symbol';   // Reise-symbolet (v1.218.401): glyfen blir stående, gåtid og brikker rydder
  if (k.has('gang-pille')) return 'gang';
  if (k.has('quay-pin')) return k.has('aktiv') ? 'plattformDin' : 'plattform';
  if (k.has('edd-ende-merke')) return 'linje';
  if (k.has('lapp-sted')) return 'sted';
  return 'annet';
}

let _forrige = new Set();
let _tilstand = new Map();   // id → 'full' | 'kort' | 'skjult', fra siste rydding (v1.218.403)
/**
 * Kartets lapper i nettleseren: mål de faktiske størrelsene, rydd, vis.
 * Kortform = klassen `kort` (CSS skjuler `.lapp-lang`). Returnerer antall skjult.
 */
export function ryddKart(el) {
  if (!el || typeof el.querySelectorAll !== 'function') return 0;
  const noder = [...el.querySelectorAll('.leaflet-tooltip, .quay-pin, .rs-mark--tilbud')];
  noder.forEach(n => n.classList.remove('lapp-skjult', 'kort'));
  const id = n => n.dataset.lappId || (n.dataset.lappId = 'l' + Math.random().toString(36).slice(2));
  const lapper = noder.map(n => {
    const rekt = n.getBoundingClientRect();
    let kortRekt = null;
    if (n.querySelector('.lapp-lang') || n.querySelector('.rs-mark-avgr')) { n.classList.add('kort'); kortRekt = n.getBoundingClientRect(); n.classList.remove('kort'); }
    const nøkkel = (n.textContent || '').trim() || id(n);
    return { id: nøkkel, node: n, prio: LAPP_PRIO[lappType(n.classList)], rekt: rekt.width ? rekt : null, kortRekt };
  });
  // KNAPPENE ER IKKE HINDRE (v1.218.403, bestilt): lappene legger seg UNDER knappene (Leaflets kontroller ligger over lappelagene), og knappene er lett gjennomsiktige. Bare prikken din og kreditteringen holdes fri.
  const hindre = [...el.querySelectorAll('.bruker-prikk, .leaflet-control-attribution')]
    .map(n => n.getBoundingClientRect()).filter(r => r.width);
  const dom = ryddLapper(lapper, hindre, _forrige);
  let skjult = 0;
  const vist = new Set();
  lapper.forEach(l => {
    const d = dom.get(l.id);
    if (d === 'kort') l.node.classList.add('kort');
    if (d === 'skjult') { l.node.classList.add('lapp-skjult'); skjult++; } else vist.add(l.id);
  });
  _forrige = vist;
  _tilstand = new Map(dom);
  return skjult;
}

/** Bruk forrige rydding på lapper som er tegnet på nytt (nye noder), uten å måle noe: ingen blink i første bilde. Ren DOM-handling. */
export function anvendForrige(el) {
  if (!el || typeof el.querySelectorAll !== 'function' || !_tilstand.size) return 0;
  let n = 0;
  el.querySelectorAll('.leaflet-tooltip, .quay-pin, .rs-mark--tilbud').forEach(node => {
    if (node.classList.contains('lapp-skjult') || node.classList.contains('kort')) return;
    const t = _tilstand.get((node.textContent || '').trim() || '');
    if (t === 'skjult') { node.classList.add('lapp-skjult'); n++; } else if (t === 'kort' && (node.querySelector('.lapp-lang') || node.querySelector('.rs-mark-avgr'))) { node.classList.add('kort'); n++; }
  });
  return n;
}

/**
 * Fest ryddingen til et kart (v1.218.236): etter zoom og flytting, forsinket
 * så lappene har fått sin nye plass. Returnerer `rydd()` til å kalle etter en
 * tegning. Én definisjon for Auto-tavle, Rute, avgangsdetaljene og Underveis.
 */
export const LAPP_RYDD_MS = 80;
export function festLappRydding(map) {
  if (!map) return () => {};
  if (map._lappRydd) return map._lappRydd;
  let tid = null;
  // Kalt uten argument (rett etter en tegning): bruk forrige avgjørelse STRAKS (en omtegnet lapp som var skjult/kort forrige gang vises ikke i første bilde, v1.218.403), og regn på nytt etter LAPP_RYDD_MS.
  // Kalt av kartets hendelser (zoomend/moveend, med hendelsen som argument): bare den forsinkede ryddingen, siden lappene da flyttes av animasjonen.
  const rydd = e => {
    const el = map.getContainer && map.getContainer();
    if (el && !(e && e.type)) anvendForrige(el);
    clearTimeout(tid); tid = setTimeout(() => { const el2 = map.getContainer && map.getContainer(); if (el2) ryddKart(el2); }, LAPP_RYDD_MS);
  };
  if (map.on) map.on('zoomend moveend', rydd);
  map._lappRydd = rydd;
  return rydd;
}
