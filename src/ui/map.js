import { retningPåSkjerm } from '../kartDreining.js';
import L from 'leaflet';
import { påReserve, kartVises, RESERVE_URL, onKartLeverandør, gangkartUrl, GANG_FLIS } from './kartReserve.js';
import { corridorStyle } from './korridor.js';
import { addCompass } from './mapCompass.js';
import { onThemeChange, tokens } from './themeTokens.js';
import { makeRouteStopIcon, makeJourneyPointIcon } from './mapIcons.js';
import { festStasjonslag } from './stasjonslag.js';
import { leggTil } from './kartVerktoy.js';
import { lastHånd, skalaHjørne } from '../haand.js';
import { state } from '../state.js';
import { posNå } from '../geo.js';
import { posState, posGrå } from '../position.js';
import { startGlid, GLID_SNAP_M } from './prikkGlid.js';
import { metresBetween } from '../haversine.js';
import { kursNå } from '../gangSteg.js';
import { hvorErDu } from '../geo.js';  // ett navn for «hvor du er» (v1.218.428)

/**
 * One place that owns basemap tiles, map init options and the live-map
 * registry. Seven maps used to copy-paste this, which is how they drifted
 * into three different zoom-control positions and a light basemap in dark
 * themes.
 *
 * Only data-theme picks the tile set. The palette axis (standard/blågrå)
 * doesn't need its own imagery — a neutral canvas suits both.
 */
/**
 * Stadia's Alidade Smooth, light and dark.
 *
 * This used to be CARTO Positron / Dark Matter. CARTO began requiring an API
 * key on basemaps.cartocdn.com and stamps keyless requests with a repeating
 * "API key required" watermark, which is what the maps were showing; they are
 * retiring those raster endpoints besides. Alidade Smooth is the same idea —
 * a neutral canvas so the app's own colours are the only saturated thing on
 * it — so the design from v1.8.0 survives the move intact.
 *
 * Authentication is by registered domain, which is why no key appears here.
 * VITE_STADIA_KEY exists as a fallback for a context the domain allow-list
 * cannot cover; it is optional and normally unset.
 */
const TILE = {
  light: 'https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png',
  dark:  'https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png',
};

const KEY = (typeof import.meta !== 'undefined' && import.meta.env
  && import.meta.env.VITE_STADIA_KEY) || '';

// Stadia, OpenMapTiles and OpenStreetMap all require attribution. Every map
// used to set attributionControl:false, so none was ever shown.
const ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OSM</a> · © <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · © <a href="https://stadiamaps.com/" target="_blank" rel="noopener">Stadia Maps</a>';

export function currentTileUrl() {
  if (kartVises() === 'kartverket') return RESERVE_URL;   // valgt (v1.218.840), eller reserve fordi Stadia ikke svarer (v1.218.718)
  const dark = document.documentElement.getAttribute('data-theme') !== 'light';
  const base = dark ? TILE.dark : TILE.light;
  return KEY ? base + '?api_key=' + encodeURIComponent(KEY) : base;
}

/**
 * SPOR OG PLATTFORMKANTER VED HØY ZOOM (v1.218.58). Grunnkartet er bevisst
 * nøytralt, og der forsvinner skinner og perronger. OpenRailwayMap «standard»
 * er gjennomsiktige fliser med nettopp det, lagt oppå. Fra SPOR_ZOOM, som også
 * er terskelen for plattformmerkene på tavla — ett navn.
 * PROBE: flisene kan ikke hentes herfra; feiler de, står grunnkartet som før.
 */
export const SPOR_ZOOM = 16;
export const SPOR_URL = 'https://{s}.tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png';
const SPOR_ATTR = '© <a href="https://www.openrailwaymap.org/" target="_blank" rel="noopener">OpenRailwayMap</a> (CC-BY-SA)';
export function sporLag() {
  return L.tileLayer(SPOR_URL, { subdomains: 'abc', minZoom: SPOR_ZOOM, maxZoom: 20, maxNativeZoom: 19, opacity: 0.55,
    className: 'spor-tiles', attribution: SPOR_ATTR });
}

/**
 * TOPOGRAFISK KART (valgfritt for Utflukt): Kartverkets åpne WMTS «topo» (høydekurver, stier, vann), lagt OPPÅ grunnkartet. Dekker Norge; utenfor dekningen og
 * når en flis feiler står grunnkartet under, så kartet aldri blir tomt. Åpent uten nøkkel, CC BY 4.0 («© Kartverket»).
 * PROBE: flisene kan ikke hentes herfra; skjermbildene viser tomt lerret.
 */
export const TOPO_URL = 'https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png';
const TOPO_ATTR = 'topografisk kart © <a href="https://www.kartverket.no/" target="_blank" rel="noopener">Kartverket</a> (CC BY 4.0)';
export function topoLag() {
  return L.tileLayer(TOPO_URL, { maxZoom: 20, maxNativeZoom: 18, className: 'topo-tiles', attribution: TOPO_ATTR });
}

const KARTVERKET_KREDITT = '© <a href="https://www.kartverket.no/" target="_blank" rel="noopener">Kartverket</a>';
const RESERVE_KREDITT = KARTVERKET_KREDITT + ' (reservekart)';
const lagNøkkel = () => kartVises() + (påReserve() ? '-reserve' : '');
function tileLayer() {
  if (kartVises() === 'kartverket') return L.tileLayer(RESERVE_URL, {
    // Ingen fliser over trinn 18; Leaflet skalerer opp. På skarpe skjermer henter Leaflet ett trinn nærmere, så grensen må ned ett (ellers: tomt kart helt innzoomet, til v1.218.840).
    detectRetina: true, maxZoom: 20, maxNativeZoom: L.Browser.retina ? 17 : 18, zIndex: 0,
    attribution: påReserve() ? RESERVE_KREDITT : KARTVERKET_KREDITT, className: 'basemap-tiles basemap-kartverket',
  });
  return L.tileLayer(currentTileUrl(), {
    zIndex: 0,   // alltid under spor og turkart, også når laget byttes
    // The URL carries {r}; without detectRetina Leaflet substitutes an empty
    // string and every phone gets 1x tiles. This is the single biggest
    // sharpness win available.
    detectRetina: true,
    maxZoom: 20,
    attribution: ATTRIBUTION,
    className: 'basemap-tiles',
  });
}

const erMørk = () => document.documentElement.getAttribute('data-theme') !== 'light';
const gangPx = () => GANG_FLIS * (L.Browser.retina ? 2 : 1);
/** Kartet i Gangruta (`gangkartUrl`), som ruter i Leaflet. */
let _GangLag = null;
const GangLag = () => _GangLag = _GangLag || L.TileLayer.extend({
  getTileUrl(c) {
    const b = this._tileCoordsToBounds(c), m = L.CRS.EPSG3857, sv = m.project(b.getSouthWest()), nø = m.project(b.getNorthEast());
    return this._url.replace('{bbox}', [sv.x, sv.y, nø.x, nø.y].join(','));
  },
});
/**
 * Gangruta åpnes eller lukkes (v1.218.845). Bare når kartet ellers er Kartverkets: har du valgt Stadia, beholder du det. Kartet under blir stående til
 * det nye er lastet, og kommer tilbake under det hvis en rute svikter: aldri et tomt kart.
 */
export function settGangkart(map, på) { const e = [..._live].find(x => x.map === map); if (e) { e.gang = på; _gangTegn(e); } }
function _gangTegn(e) {
  if (e.gangLag) { e.gangLag.off('load').off('tileerror').remove();   // ikke off() alene: da mister Leaflet sin egen opprydding
    e.gangLag = null; }
  e.gangSvikt = false;
  if (e.tiles && !e.map.hasLayer(e.tiles)) e.tiles.addTo(e.map);
  if (!e.gang || kartVises() !== 'kartverket') return;
  const lag = e.gangLag = new (GangLag())(gangkartUrl(erMørk(), gangPx()), { tileSize: GANG_FLIS, maxZoom: 20, zIndex: 0, attribution: KARTVERKET_KREDITT, className: 'basemap-tiles basemap-gang' });
  lag.on('load', () => { if (!e.gangSvikt) e.tiles.remove(); });
  lag.on('tileerror', () => { e.gangSvikt = true; if (!e.map.hasLayer(e.tiles)) e.tiles.addTo(e.map).bringToBack(); });
  lag.addTo(e.map);
}

// Live maps, so a theme change can re-tile them all.
const _live = new Set();

/**
 * Create a map with the app's standard options.
 * @param {HTMLElement} el
 * @param {{expandable?:boolean, zoom?:boolean, scale?:boolean, compass?:boolean}} opts
 */
export function createMap(el, opts = {}) {
  // ONE RULE FOR THE CONTROLS, stated rather than accumulated.
  //
  // Before: zoom on five maps and missing on two, a scale bar on three of
  // seven, and no pattern joining them — the board and the plan had a scale,
  // underveis and the detail screen did not, and they are the same kind of map.
  //
  // The rule is what the map is FOR. A map you can open full-screen is a place
  // you explore, so it carries the controls exploring needs. A band you cannot
  // open is a glance the app has already framed for you, and a zoom button on
  // it is an invitation to do something the screen is not for.
  //
  // `expandable` says which, and the caller passes the same answer it passes
  // to bindMapExpand — so the controls cannot disagree with the button.
  //
  // ── OG DEN REGELEN VAR UENIG MED KODEN (issue #397) ──────────────────────
  //
  // Setningen over sier at et bånd er «already framed for you». Men Leaflet
  // lar deg dra og knipe uansett — bare KNAPPENE var skrudd av — og auto.js
  // har `_aUserMoved`, en vakt som husker at du dro kartet og slutter å ramme
  // det inn på nytt. Noen har altså bevisst bygget for at båndene panoreres.
  //
  // En evne appen støtter og verner om skal ikke være usynlig. Så båndene får
  // knappene sine: `zoom` følger ikke lenger `expandable` alene.
  //
  // Alternativet var å skru av dra og knip så regelen holdt. Det ville kastet
  // `_aUserMoved` og en evne leseren har i dag — og «ingenting kastes for å
  // rydde».
  const { expandable = false, compass = true } = opts;
  // Zoom følger draggability, ikke expandable: kan du knipe, skal du se at du
  // kan. Skalastreken følger fortsatt `expandable` — den er en lesehjelp for
  // et kart du utforsker, ikke en affordans som mangler.
  const zoom = opts.zoom === undefined ? true : opts.zoom;
  const scale = opts.scale === undefined ? expandable : opts.scale;
  const map = L.map(el, {
    zoomControl: false,          // added below so every map agrees on position
    attributionControl: true,
    rotate: true,
    touchRotate: true,
    rotateControl: false,
    // Matches the tile layer above; leaving this at 19 would cap the map one
    // level below the imagery it can actually serve.
    maxZoom: 20,
  });
  const tiles = tileLayer().addTo(map);
  // Spor, plattformer og innganger på alle stasjoner, på alle kart (v1.218.59).
  if (opts.spor !== false) { sporLag().addTo(map); festStasjonslag(map, SPOR_ZOOM); }
  // Bottom-right on every map: thumb reach on a phone, and out of the way of
  // the expand button and filter pills that live top-left/top-right.
  // + OG − I VERKTØYSØYLEN (v1.218.72), ikke Leaflets egen søyle: samme
  // firkanter som resten, i samme hjørne.
  if (zoom) {
    leggTil(map, 'inn', { ikon: '+', tekst: 'Zoom inn', påTrykk: () => map.zoomIn() });
    leggTil(map, 'ut', { ikon: '\u2212', tekst: 'Zoom ut', påTrykk: () => map.zoomOut() });
  }
  // I hjørnet knappene ikke står i (v1.218.73: høyre- eller venstrehendt).
  if (scale) map._skala = L.control.scale({ imperial: false, maxWidth: 100, position: skalaHjørne(lastHånd()) }).addTo(map);
  if (compass) addCompass(map, el);
  map.attributionControl.setPrefix('');
  kompaktKreditering(map);

  const entry = { map, tiles, kart: lagNøkkel() };
  _live.add(entry);
  const remove = map.remove.bind(map);
  map.remove = function () { _live.delete(entry); return remove(); };
  return map;
}

/**
 * How much air to leave around what a map is framing.
 *
 * A constant 40px was asked for on every fit, and on the 130px detail band
 * that is 62% of the height spent on margin: the journey filled THREE PER CENT
 * of the map. A line you cannot see is not less crowded than a line with beads
 * on it — it is a different failure, and one the crowding fix uncovered rather
 * than caused.
 *
 * Proportional, so the same call is right on a 130px band and on a 220px map,
 * and floored so a very short one still has an edge.
 */
export function fitPadding(heightPx) {
  const h = Number.isFinite(heightPx) ? heightPx : 0;
  return Math.max(8, Math.round(h * 0.12)) || 12;
}

/**
 * Open the map full-screen, and close it again — ONE behaviour.
 *
 * Reported: «maps across the app look and feel different». This button was
 * written four times, in board.js, selected.js, track.js and plan.js, and the
 * four had drifted:
 *
 *   tavla    toggles `map-open` on <html> and updates `title`
 *   detalj   neither
 *   underveis  neither
 *   plan     keeps its own boolean instead of reading the class back
 *
 * So the same control did three different things depending on which screen you
 * pressed it on, and only one of them told a hovering cursor what it would do.
 * Nobody chose that either; it was copied and then edited in one place.
 *
 * `map-open` is set on every screen now. Its CSS is scoped to
 * `html.view-board` — the board is the one screen with a fixed layout that has
 * to yield — so setting it elsewhere changes nothing today and stops the
 * handler from being four handlers.
 *
 * @param {object} map   the Leaflet map, so it can be told its size changed
 * @param {HTMLElement} el   the map container that grows
 * @param {HTMLElement} btn  the button
 */
/**
 * Høyden det utvidede kartet har mellom statuslinja og det som ligger fast
 * nederst på skjermen, i px. Aldri under 200.
 *
 * Det var 72vh uansett hva som sto på skjermen, så bunnen av kartet (med
 * målestokk og kilde) lå bak knapperaden i avgangsdetaljer og bak bunnmenyen
 * i underveis. Én regel for begge skjermene.
 */
export function expandedMapHeight(toppPx, bunnGrensePx) {
  return Math.max(200, Math.floor(bunnGrensePx - toppPx));
}

/**
 * Hvor det faste nederst på skjermen begynner: den høyeste av knapperaden der
 * den står fast (sticky, så den regnes fra `bottom`, ikke fra der den står
 * nå), bunnmenyen og reisebrikken. Skjermens bunn når ingen av dem vises.
 */
// Synlig: har en boks. Ikke `offsetParent`, som alltid er null for et
// element med position:fixed, så menyen ble hoppet over (sett i prøven).
const _synlig = e => !!e && !e.hidden && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0;

export function bottomEdge() {
  const h = window.innerHeight;
  const kanter = [h];
  const rad = document.querySelector('#s-ctas > .cta-row');
  if (_synlig(rad)) {
    const bunn = parseFloat(getComputedStyle(rad).bottom) || 0;
    kanter.push(h - bunn - rad.getBoundingClientRect().height);
  }
  ['app-nav', 'onboard-chip'].forEach(id => {
    const e = document.getElementById(id);
    if (_synlig(e) && getComputedStyle(e).position === 'fixed') {
      kanter.push(e.getBoundingClientRect().top);
    }
  });
  return Math.min(...kanter);
}

/** Gi et utvidet kart plassen mellom statuslinja og det faste nederst. */
export function fitExpandedMap(el, open) {
  if (!open) { el.style.removeProperty('--map-h-open'); return; }
  const topp = parseFloat(getComputedStyle(document.body, '::before').height) || 0;
  el.style.setProperty('--map-h-open', expandedMapHeight(topp, bottomEdge()) + 'px');
  // Etter høydeovergangen (0,3 s, som invalidateSize under venter på): før den
  // er siden ikke høy nok til å rulle så langt. scrollIntoView, ikke
  // window.scrollTo: det er ikke alltid vinduet som ruller.
  el.style.scrollMarginTop = topp + 'px';
  setTimeout(() => el.classList.contains('expanded') && el.scrollIntoView({ block: 'start', behavior: 'auto' }), 320);
}

export function bindMapExpand(map, el, btn, opts = {}) {
  if (!el || !btn) return;
  // Inn i verktøysøylen nede til høyre (v1.218.72); samme knapp, samme id.
  if (map && map.getContainer) leggTil(map, 'fullskjerm', { element: btn });
  // `syklus` (v1.218.5): et kart kan ha flere former før fullskjerm, f.eks.
  // ['kvadrat','bred','full']. Uten den er det to steg som før. Fullskjerm er
  // fortsatt ÉN definisjon: `expanded` + `map-open`, her og ingen andre steder.
  const syklus = opts.syklus || ['inne', 'full'];
  const NESTE = { bred: ['Bredt kart', '\u25AD'], full: ['Fullskjerm', '\u2922'] };
  let i = Math.max(0, syklus.indexOf(opts.start));
  const merk = () => {
    const neste = syklus[(i + 1) % syklus.length];
    const open = syklus[i] === 'full';
    const [label, tegn] = open ? ['Minimer kart', '\u2715']
      : (opts.syklus ? (NESTE[neste] || ['Kvadratisk kart', '\u25A1']) : ['Utvid kart', '\u2922']);
    btn.textContent = tegn;
    btn.setAttribute('aria-label', label);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    // The hovering cursor gets told too. Three of the four forgot this.
    btn.title = label;
  };
  const sett = () => {
    const form = syklus[i]; const open = form === 'full';
    el.classList.toggle('expanded', open);
    el.classList.toggle('form-bred', form === 'bred');
    document.documentElement.classList.toggle('map-open', open);
    return { form, open };
  };
  if (opts.syklus) { sett(); merk(); }
  // KNAPPEN FØLGER KARTET (v1.218.74). Underveis åpner kartet i full høyde
  // fra stripen, utenom denne knappen; knappen sto da på ⤢ og første trykk
  // gjorde ingenting synlig (sett i proben). Én sannhet: `expanded` på kartet.
  const synk = () => {
    const åpen = el.classList.contains('expanded');
    const full = syklus.indexOf('full');
    if (åpen && syklus[i] !== 'full' && full >= 0) { i = full; merk(); }
    else if (!åpen && syklus[i] === 'full') { i = 0; merk(); }
  };
  // Den nyeste bindingen eier knappen: kart som bygges på nytt binder igjen.
  el._fullskjermSynk = synk;
  if (typeof MutationObserver !== 'undefined' && !el._fullskjermVakt) {
    el._fullskjermVakt = new MutationObserver(() => el._fullskjermSynk && el._fullskjermSynk());
    el._fullskjermVakt.observe(el, { attributes: true, attributeFilter: ['class'] });
  }
  btn.onclick = () => {
    synk();
    i = (i + 1) % syklus.length;
    const { form, open } = sett();
    // En skjerm som vet hvor mye plass kartet har, får si det her.
    if (opts.onToggle) opts.onToggle(open, form);
    merk();
    // After the CSS transition, not before it: Leaflet measures the container.
    setTimeout(() => map && map.invalidateSize(), 320);
  };
  if (!opts.syklus) btn.setAttribute('aria-expanded', el.classList.contains('expanded') ? 'true' : 'false');
  // Skjermen kan sette formen selv (v1.218.7: utgangsform fra geometrien) —
  // gjennom samme `sett`, så knappen og syklusen står i takt.
  return { settForm: (f) => { const j = syklus.indexOf(f); if (j < 0 || j === i) return false; i = j; sett(); merk(); return true; } };
}

/**
 * Draw a route line with a casing — a wider stroke in the canvas ink colour
 * underneath the coloured line. Without it a coloured line over a busy
 * basemap loses its edges and reads as part of the map.
 */
export function drawRoute(layer, latlngs, opts = {}) {
  const { color, weight = 4, opacity = 0.85, dashArray = null, interactive = false } = opts;
  const ink = (getComputedStyle(document.documentElement)
    .getPropertyValue('--map-ink') || '').trim() || '#05070d';
  // KANT PER STREK (v1.218.735): en stiplet linje får en kant med SAMME dash, ikke et jevnt bånd under mellomrommene (det tok kontrasten fra de røde strekene). Hel linje: som før.
  L.polyline(latlngs, dashArray
    ? { color: ink, weight: weight + 4, opacity: 0.55, dashArray, lineCap: 'round', lineJoin: 'round', interactive: false }
    : { color: ink, weight: weight + 3, opacity: 0.35, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(layer);
  return L.polyline(latlngs, {
    color, weight, opacity, dashArray,
    lineCap: 'round', lineJoin: 'round', interactive,
  }).addTo(layer);
}

/**
 * A walk, drawn the one way a walk is drawn.
 *
 * There were five places drawing a walking line, between them two routers
 * (Entur's `directMode:foot` and Valhalla), two copies of the polyline
 * decoder, and four dash patterns — `'5 5'`, `'6 6'`, `'6 7'`, `'7 6'` — at
 * three weights and four opacities. Nobody chose that; it accumulated. The
 * same walk looked like a different thing depending on which map you were on.
 *
 * Dashed on purpose, and lighter than a transit corridor: this is the part of
 * the journey you cover yourself, and it should read as the connective tissue
 * between the lines rather than as another line.
 */
export function drawWalk(layer, latlngs) {
  // ROUND BEADS, WELL APART — not a slightly different dash from a bus.
  // corridorStyle draws a bus as `1 7` at weight 2 and this was `2 7` at
  // weight 3: two faint dotted strings differing by one pixel of dash, which
  // on a phone is no difference at all. A walk is the one leg you make with
  // your own feet, so it is drawn as footsteps: fat round dots with air
  // between them, in the accent rather than a line's colour.
  return drawRoute(layer, latlngs, {
    color: tokens().accent, weight: 4, opacity: 0.9,
    dashArray: '0.1 10', lineCap: 'round',
  });
}

/* corridorStyle bor i `korridor.js` — en bladmodul uten importer, slik at
 * prøven i Node kan lese den ene definisjonen framfor å kopiere tallene. */
export { corridorStyle } from './korridor.js';


/**
 * Is there room to draw a marker at every stop?
 *
 * The gate is the median gap rather than the smallest: one pair of unusually
 * close stops should not blank a corridor that is otherwise perfectly
 * legible. Three times the 7px marker, so beads never touch.
 *
 * Moved here from board.js because drawStopLine needs the same answer.
 * Measured on auto-reise: an 11 km metro line inside a 140px band put its
 * stops a 9px median apart — right in every number and a solid caterpillar on
 * the screen.
 */
export const ROUTE_STOP_MIN_GAP_PX = 21;

export function stopsReadable(points, minGap) {
  const pts = points || [];
  if (pts.length < 3) return true;      // ends only; nothing to crowd
  const gaps = [];
  for (let i = 1; i < pts.length; i++) {
    gaps.push(Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  gaps.sort((a, b) => a - b);
  const median = gaps[Math.floor(gaps.length / 2)];
  return median >= (minGap == null ? ROUTE_STOP_MIN_GAP_PX : minGap);
}

/**
 * A line, drawn from the stops it calls at.
 *
 * The pattern — polyline through the stops, then a small dot on each one in
 * between — is written out by hand in board.js, track.js and selected.js.
 * This would have been the fourth copy. Same consolidation `drawWalk` and
 * `userDot` above are: nobody chose three, it accumulated.
 *
 * STRAIGHT SEGMENTS BETWEEN STOPS, AND THAT IS NOT THE REAL ALIGNMENT. The
 * decoded shape (`pointsOnLink`) is only in `tripGQL`; a stop board answer
 * carries coordinates and nothing else, so the line cuts every curve. The app
 * already falls back this way in four places and plan.js draws whole journeys
 * like this — but a chord between platforms is an approximation, and callers
 * that HAVE a shape should pass it as `opts.shape`.
 *
 * Stops with no coordinates are skipped rather than allowed to collapse the
 * line to [0,0] — a missing kink is a small lie, a line through null island
 * is a large one.
 *
 * @param {L.LayerGroup} layer
 * @param {{lat:number, lon:number, name:string}[]} stops  in travel order
 * @param {{color?:string, mode?:string, shape?:number[][], dots?:boolean, project?:Function}} opts
 * @returns {{pts:number[][], drawn:boolean}} the points actually used
 */
/**
 * ONE LEG, DRAWN THE ONE WAY A LEG IS DRAWN.
 *
 * Reported: «maps across the app look and feel different». The same journey
 * really was drawn three ways, and the difference was not a choice anyone made:
 *
 *   tavla        corridorStyle — a bus dashed, rail solid, both full strength
 *   underveis    drawRoute at weight 4, solid, WHATEVER THE MODE — plus a
 *                fourth hand-rolled style, `1,8` at opacity .35, for the legs
 *                after the one you are riding
 *   avgangsdetaljer  drawRoute at weight 4, solid, mode never consulted
 *
 * So a bus was dotted on one screen and solid on the next two, and a reader
 * moving between them had to re-learn the picture. corridorStyle already
 * existed and already knew the answer; two of the three maps simply never
 * asked it.
 *
 * `dim` is kept because it is a real distinction and not a stylistic one:
 * underveis draws the leg you are ON and the legs still to come, and those are
 * different facts. It fades the same stroke rather than drawing another kind.
 *
 * @param {object} leg  {mode, colour, shape|pts, stops}
 * @returns {Array} the points drawn, so callers can fit and snap to them
 */
export function drawLeg(layer, leg, opts = {}) {
  const { dim = false, dots = true, project = null, onStopTap = null } = opts;
  const l = leg || {};
  // GEOMETRI FRA ENTUR ELLER INGEN LINJE (v1.218.731): en buss- eller banelinje tegnes bare fra `pts` (Enturs `pointsOnLink`). Uten form tegnes ingen strek mellom stoppene — bare prikkene; rette
  // streker mellom stopp var en oppdiktet vei. Gange (`foot`) har egne ruter og beholder stoppene som siste utvei.
  const stopPts = (l.stops || []).filter(s => s && s.lat != null).map(s => [s.lat, s.lon]);
  const linje = (l.pts && l.pts.length >= 2) ? l.pts : null;
  const pts = l.mode === 'foot' ? (linje || stopPts) : (linje || []);
  if (l.mode === 'foot') {
    if (pts.length < 2) return [];
    drawWalk(layer, pts);
    return pts;
  }
  if (!linje && stopPts.length < 3) return [];

  const base = corridorStyle(l.mode, l.colour || '#7c2d12');
  const style = dim ? { ...base, opacity: base.opacity * 0.45 } : base;
  if (linje) drawRoute(layer, pts, style);

  // The beads, on the same terms everywhere: only the stops you pass through,
  // only when there is room to read them, and named on tap rather than always.
  const stops = (l.stops || []).filter(s => s && s.lat != null);
  // Same guard as mergeNearby: a viewless map costs beads, not the whole map.
  let room = true;
  if (project) {
    try { room = stopsReadable(stops.map(st => project([st.lat, st.lon]))); }
    catch { room = false; }
  }
  if (dots && room && stops.length > 2) {
    stops.slice(1, -1).forEach(st => {
      const m = L.marker([st.lat, st.lon],
        { icon: makeRouteStopIcon(l.colour || '#7c2d12'), keyboard: false }).addTo(layer);
      if (onStopTap) onStopTap(m, st);
      else m.bindTooltip(st.name || '', { className: 'map-label', direction: 'top', offset: [0, -6] });
    });
  }
  return pts;
}

/**
 * «På», «bytt», «av» — wherever a journey is drawn.
 *
 * v1.113.0 gave the board these three words. Underveis marked the same three
 * places with unlabelled white-ringed circles, and avgangsdetaljer marked none
 * of them — so a change was a word on one screen, a dot on another and nothing
 * on the third. That is a fifth vocabulary for one idea.
 *
 * Takes the points rather than the legs, because the three screens hold their
 * legs in three different shapes; `journeyPoints` is still the one rule that
 * decides WHICH points, and each caller feeds it what it has.
 */
export function drawJourneyPoints(layer, points, opts = {}) {
  const { colour = '#7c2d12', project = null, minPoints = 3 } = opts;
  const pts = points || [];
  // Two points is a single leg: boarding is where you already are and
  // alighting sits under a destination marker that is drawn anyway.
  if (pts.length < minPoints) return [];
  const kept = mergeNearby(pts, project);
  kept.forEach(pt => {
    L.marker([pt.lat, pt.lon], {
      icon: makeJourneyPointIcon(pt.kind, colour),
      zIndexOffset: 400,
      keyboard: false,
    })
      .bindTooltip(pt.names.join(' \u2192 ') || pt.name || '',
        { className: 'map-label', direction: 'top', offset: [0, -10] })
      .addTo(layer);
  });
  return kept;
}

/**
 * Markers that would sit on top of each other become one marker.
 *
 * The browser probe drew «BYTT» twice, overlapping, for one change: a 370 m
 * walk between two stops is two real facts and about eight pixels at the zoom
 * a whole journey fits in. Both were correct and the pair was unreadable.
 *
 * NOTHING IS DROPPED — the merged marker keeps every name, so tapping it still
 * tells you both ends of the change. That is the same call `splitSituations`
 * made about messages it could not prove were irrelevant: fold, do not delete.
 *
 * Measured in PIXELS, like stopsReadable beside it, because whether two things
 * touch is a question about the screen and not about the map.
 *
 * @param {Array<{lat: number, lon: number, name?: string}>} items
 * @param {(latlng: Array) => {x: number, y: number}} project
 * @returns {Array} the kept items, each with `names` — every name it stands for
 */
export function mergeNearby(items, project, minGapPx) {
  const gap = minGapPx == null ? ROUTE_STOP_MIN_GAP_PX : minGapPx;
  const kept = [];
  // A PROJECTION THAT THROWS MUST NOT BLANK A MAP.
  //
  // Leaflet answers «Set map center and zoom first» when asked where a point
  // lands before the map has a view, and that throw took the tracking screen's
  // whole map down for two releases — scheduler.js catches every tick, so it
  // was silent. Callers should fit before they draw, and a test holds them to
  // it; this is the second line of defence, because unmerged markers are a
  // small fault and an empty map is a total one.
  const at = (ll) => { try { return project ? project(ll) : null; } catch { return null; } };
  (items || []).forEach(it => {
    if (!it) return;
    const p = at([it.lat, it.lon]);
    const near = p && kept.find(k => {
      const q = at([k.lat, k.lon]);
      return q && Math.hypot(q.x - p.x, q.y - p.y) < gap;
    });
    if (near) {
      if (it.name && !near.names.includes(it.name)) near.names.push(it.name);
      return;
    }
    kept.push({ ...it, names: it.name ? [it.name] : [] });
  });
  return kept;
}

export function drawStopLine(layer, stops, opts = {}) {
  const { color = '#7c2d12', mode = null, shape = null, dots = true, project = null } = opts;
  const usable = (stops || []).filter(s => s && s.lat != null && s.lon != null);
  // GEOMETRI FRA ENTUR ELLER INGEN LINJE (v1.218.731): bare `shape` (Enturs form) gir en strek. Uten den tegnes stoppene som prikker, aldri rette streker mellom dem (en oppdiktet vei).
  const pts = (shape && shape.length >= 2) ? shape : [];
  if (!pts.length && usable.length < 3) return { pts: [], drawn: false };

  if (pts.length) drawRoute(layer, pts, corridorStyle(mode, color));

  // The ends are the caller's business — it knows which one you board at and
  // which one the line is heading for, and those deserve louder markers than
  // the ones you pass through.
  // Only when there is room. Pass `project` (a map's latLngToContainerPoint)
  // and the beads are dropped when they would touch — the line itself still
  // says where it goes, and the list below already names every stop.
  const room = !project || stopsReadable(usable.map(st => project([st.lat, st.lon])));
  if (dots && room) {
    usable.slice(1, -1).forEach(s => {
      L.marker([s.lat, s.lon], { icon: makeRouteStopIcon(color), keyboard: false })
        .bindTooltip(s.name || '', { className: 'map-label', direction: 'top', offset: [0, -6] })
        .addTo(layer);
    });
  }
  return { pts, drawn: pts.length >= 2, dots: !!(dots && room) };
}

/**
 * You, on any map — drawn the one way you are drawn.
 *
 * There were five of these: board.js, two in track.js, selected.js and
 * leisure.js. Three read `tokens().mapYou`; the other two were still
 * hardcoded `#60a5fa` — THE SAME BLUE AS THE DESTINATION PINS. So on two
 * screens the dot saying "you are here" was the same colour as the dot saying
 * "you are going there", which is the one confusion a map about orientation
 * must not have. track.js's own comment says the token was introduced to
 * prevent exactly that; two maps never got the message.
 *
 * Same consolidation `drawWalk` above did for the walking line, and for the
 * same reason: nobody chose five, it accumulated.
 *
 * THE SOURCE IS ALSO ONE CHOICE NOW. Callers disagreed about which position
 * wins — board.js took `walkFromLL || homeLL`, track.js took
 * `homeLL || walkFromLL`. A place the reader set themselves beats a GPS fix,
 * as everywhere else in the app; `userLL()` is that rule, in one place.
 *
 * @param {L.LayerGroup|L.Map} layer
 * @param {{lat:number, lon:number}} ll
 */
let _glidVist = null;
/** Den glidde posisjonen prikken står på nå (eller null): kartet sentreres på den, ikke på råfiksen, så de ikke drar fra hverandre. */
export const glidVist = () => _glidVist;   // sist viste (glidde) posisjon, så en ny tegning av kartet ikke hopper tilbake til råfiksen
export function userDot(layer, ll, opts = {}) {
  // STØRRE OG MED PULS (v1.218.217). Rapportert: prikken druknet blant
  // plattformbokstaver, stoppikon og linjer. Proven (Apple/Google): ~20 px,
  // tykk hvit kant; Apple pulserer rolig når posisjonen er fersk.
  const { radius = BRUKER_RADIUS, tooltip = 'Din posisjon' } = opts;
  // DEN KJENTE PRIKKEN (v1.218.137): blå med hvit kant, ring for nøyaktigheten,
  // grå når posisjonen er gammel — som Google og Apple, så den leses uten
  // forklaring. Et sted du satte selv er ingen måling: ingen ring, aldri grå.
  const grp = L.layerGroup();
  // ØVERST (v1.218.152). Spurt: «Bør ikke brukers gps pos være øverst slik at
  // den ikke maskeres av annen symbolikk?» Prikken lå i overlayPane (400),
  // under stoppikonene (600) og lappene (650). Nå i eget lag over begge.
  const pane = brukerLag(layer);
  // Ringen finnes alltid, tom når den ikke skal vises, så en oppdatering kan
  // slå den av og på uten å bygge prikken på nytt.
  // FAST I KARTET (v1.218.166). Rapportert: «Gps pos markøren er ikke festet til
  // kartet så posisjonen endres når man panorerer kartet.» En SVG-prikk i et
  // lag rett i mapPane fulgte ikke leaflet-rotate sin panorering. Prikken er
  // nå en DOM-markør i brukerlaget inne i norotatePane, som stoppikonene;
  // ringen (meter) blir i overlayPane, som følger kartet.
  const ring = L.circle([ll.lat, ll.lon], { radius: 0, stroke: true, weight: 1, opacity: 0,
    fillOpacity: 0, interactive: false }).addTo(grp);
  const m = L.marker([ll.lat, ll.lon], { icon: prikkIkon(BRUKER_BLÅ, false, radius), keyboard: false, ...(pane ? { pane } : {}) }).addTo(grp);
  // Trykk på prikken (v1.218.221): Auto-kartet åpner stedvelgeren.
  if (opts.påTrykk && m.on) m.on('click', () => opts.påTrykk());
  let sistIkon = BRUKER_BLÅ + '|false';
  /** Stilen fra tilstanden NÅ. Kalles ved tegning og ved hver flytting
   * (v1.218.138): Utforsk og Underveis flytter prikken i stedet for å tegne
   * den på nytt, og da hang fargen og ringen igjen. */
  const restil = () => {
    const manuell = opts.manuell != null ? opts.manuell : !!hvorErDu().valgt;
    const st = prikkStil(manuell ? null : posState(posNå()), manuell);
    // Kursen på skjermen: dit du går, PLUSS kartets egen dreining (v1.218.838: det sto minus, og kjeglen pekte feil på et dreid kart).
    const kart = layer && (layer.getBearing ? layer : layer._map);
    // `opts.kurs` (v1.218.837): kursen fra en annen kilde enn sporet (telefonens kompass). Den dreies direkte på kjeglen, uten å bygge ikonet om.
    const egen = typeof opts.kurs === 'function';
    const k = manuell ? null : egen ? opts.kurs() : kursNå(state.posTrail);
    const kursSkjerm = Number.isFinite(k) ? retningPåSkjerm(k, kart && kart.getBearing ? kart.getBearing() : 0) : null;
    const nøkkel = st.fyll + '|' + st.grå + '|' + manuell + '|' + (Number.isFinite(kursSkjerm) ? (egen ? 'k' : Math.round(kursSkjerm / 10)) : '-');
    if (nøkkel !== sistIkon && m.setIcon) { sistIkon = nøkkel; m.setIcon(prikkIkon(st.fyll, st.grå, radius, kursSkjerm, !st.grå && !manuell)); }
    if (egen && Number.isFinite(kursSkjerm)) { const el = m.getElement && m.getElement(), kj = el && el.querySelector('.bruker-kjegle'); if (kj) kj.style.transform = 'rotate(' + Math.round(kursSkjerm) + 'deg)'; }
    if (ring.setRadius) ring.setRadius(st.ringM || 0);
    if (ring.setStyle) ring.setStyle(st.ringM ? { color: st.fyll, opacity: 0.35, fillColor: st.fyll, fillOpacity: 0.12 } : { opacity: 0, fillOpacity: 0 });
    const tekst = [tooltip, st.merk].filter(Boolean).join(' · ');
    if (tekst) { if (m.setTooltipContent && m.getTooltip && m.getTooltip()) m.setTooltipContent(tekst); else m.bindTooltip(tekst, { className: 'map-label', direction: 'bottom', offset: [0, 6] }); }
    grp._stil = st;
  };
  restil();
  grp.setLatLng = (p) => { ring.setLatLng && ring.setLatLng(p); m.setLatLng && m.setLatLng(p); restil(); return grp; };
  grp.restil = restil;
  /** Bare flytt (v1.218.848): for hvert bilde i fart; stilen har sitt eget tikk. */
  grp.flytt = p => { ring.setLatLng && ring.setLatLng(p); m.setLatLng && m.setLatLng(p); return grp; };
  // OGSÅ NÅR INGENTING FLYTTER SEG: en GPS som har tiet kaller aldri
  // setLatLng, og det er nettopp da prikken skal bli grå.
  let tikk = null;
  grp.on && grp.on('add', () => { clearInterval(tikk); tikk = setInterval(restil, PRIKK_TIKK_MS); });
  grp.on && grp.on('remove', () => { clearInterval(tikk); tikk = null; });
  // GLIDNING (v1.218.789, kjøremodus): `opts.glid()` gir hvor du er NÅ (fremskrevet, med tak) eller null. Prikken og ringen flyttes direkte (uten restil og uten å tegne kartet på nytt).
  // Kartet tegnes på nytt for hver fiks, så den glidde posisjonen huskes mellom tegningene (`_glidVist`): ellers hoppet prikken tilbake til råfiksen hvert sekund.
  if (opts.glid) {
    const flytt = p => { ring.setLatLng && ring.setLatLng(p); m.setLatLng && m.setLatLng(p); };
    if (_glidVist && metresBetween(_glidVist, ll) < GLID_SNAP_M) flytt(_glidVist);
    let g = null;
    grp.on && grp.on('add', () => {
      if (g) g.stopp();
      const s = m.getLatLng ? m.getLatLng() : ll;
      g = startGlid({ start: { lat: s.lat, lon: s.lng != null ? s.lng : s.lon }, hent: opts.glid, sett: p => { _glidVist = p; flytt(p); if (opts.etterFlytt) opts.etterFlytt(p); } });
    });
    grp.on && grp.on('remove', () => { if (g) { g.stopp(); g = null; } });
  } else _glidVist = null;
  return grp.addTo(layer);
}

/** Prikken som DOM-ikon: fylt sirkel med hvit kant, diameter 2·radius. */
/** Prikkens radius i px (20 px bred) — én definisjon. */
export const BRUKER_RADIUS = 10;
/** Den hvite kanten. */
export const BRUKER_KANT_PX = 3;
export function prikkIkon(fyll, grå, radius = BRUKER_RADIUS, kursSkjerm = null, puls = false) {
  const d = radius * 2;
  // RETNINGSKJEGLE (v1.218.192): dit du går, fra sporet. Utprøvd (Google,
  // Apple): kjeglen svarer «hvilken vei» bedre enn noen tekst. Ingen kjegle
  // når kursen er ukjent eller prikken er grå — da vet vi den ikke.
  const K = d * 3.2;
  const kjegle = Number.isFinite(kursSkjerm) && !grå
    ? '<span class="bruker-kjegle" style="position:absolute;left:' + (radius - K / 2) + 'px;top:' + (radius - K / 2) + 'px;width:' + K + 'px;height:' + K
      + 'px;border-radius:50%;transform:rotate(' + Math.round(kursSkjerm) + 'deg);background:conic-gradient(from -28deg,' + fyll + 'b3 0deg,' + fyll + '22 56deg,transparent 56deg);'
      + '-webkit-mask:radial-gradient(circle,#000 0,#000 50%,transparent 50%);mask:radial-gradient(circle,#000 0,#000 50%,transparent 50%)"></span>'
    : '';
  return L.divIcon({ className: 'bruker-prikk' + (grå ? ' bruker-prikk-gammel' : ''), iconSize: [d, d], iconAnchor: [radius, radius],
    // PULSEN: bare fersk, målt posisjon — aldri grå (gammel) eller manuell.
    html: kjegle + (puls ? '<span class="bruker-puls"></span>' : '')
      + '<span style="position:relative;display:block;width:' + d + 'px;height:' + d + 'px;border-radius:50%;box-sizing:border-box;background:' + fyll
      + ';border:' + BRUKER_KANT_PX + 'px solid ' + BRUKER_KANT + ';box-shadow:0 1px 4px rgba(0,0,0,.5)"></span>', fyll });
}
/** Laget prikken ligger i: over markører (600) og lapper (650), under popups (700). */
export const BRUKER_LAG = 'bruker';
export const BRUKER_LAG_Z = 660;
/** Kartets brukerlag, laget én gang. Null når laget ikke er på et kart ennå. */
export function brukerLag(layer) {
  const kart = layer && (typeof layer.createPane === 'function' ? layer : layer._map);
  if (!kart || typeof kart.getPane !== 'function') return null;
  if (!kart.getPane(BRUKER_LAG)) {
    // INNE I norotatePane (v1.218.166), der markørene er, så laget følger
    // panorering og rotasjon. Uten leaflet-rotate: kartets vanlige plass.
    const p = kart.createPane(BRUKER_LAG, kart._norotatePane || undefined);
    p.style.zIndex = String(BRUKER_LAG_Z);
    p.style.pointerEvents = 'none';   // trykk går gjennom laget; prikken selv tar dem
  }
  return BRUKER_LAG;
}

/** Fargene for «deg», faste på tvers av tema: konvensjonen er det som leses. */
export const BRUKER_BLÅ = '#4285f4';
export const BRUKER_GRÅ = '#9aa0a6';
export const BRUKER_KANT = '#ffffff';
/** Ringen tegnes ikke over dette: en ring større enn kartet sier ingenting. */
export const RING_MAKS_M = 2000;
/** Hvor ofte prikken ser på posisjonens alder selv. */
export const PRIKK_TIKK_MS = 15_000;
// Én definisjon, i position.js (v1.218.180).

/**
 * Hvordan prikken tegnes for en posisjonstilstand (posState). Ren.
 * → { fyll, grå, ringM (meter eller null), merk (tekst til lappen) }
 */
export function prikkStil(ps, manuell = false) {
  if (manuell || !ps) return { fyll: BRUKER_BLÅ, grå: false, ringM: null, merk: manuell ? 'satt av deg' : '' };
  const grå = posGrå(ps);
  const sigma = ps.kind === 'framskrevet' ? Number((ps.label.match(/±(\d+)/) || [])[1]) : ps.acc;
  const ringM = !grå && Number.isFinite(sigma) && sigma > 0 && sigma <= RING_MAKS_M ? sigma : null;
  return { fyll: grå ? BRUKER_GRÅ : BRUKER_BLÅ, grå, ringM, merk: grå ? ps.label : (ringM ? '±' + Math.round(ringM) + ' m' : '') };
}

/**
 * Kartstilen for gangkartet (MapLibre): det kartet som vises ellers. `navnRettVei`: bare Stadias vektorkart holder gatenavnene rett når det dreier.
 * Kartverkets er ferdige bilder (v1.218.842), fra samme adresse som kartet under. Full flisstørrelse også på skarpe skjermer: målt på skrå gir det dobbelt så store gatenavn
 * og 2,7 MB i stedet for 7,1. Tonene er `.basemap-kartverket` i settings.css regnet om til en rett linje (bundet av test).
 */
export function gangkartStil(map) {
  const mørk = erMørk(), e = [..._live].find(x => x.map === map);
  if (kartVises() === 'kartverket' && e && e.gangLag && !e.gangSvikt) return { navnRettVei: false, stil: {
    version: 8,
    sources: { kart: { type: 'raster', tiles: [gangkartUrl(mørk, gangPx()).replace('{bbox}', '{bbox-epsg-3857}')], tileSize: GANG_FLIS, maxzoom: 19 } },
    // Mørkt: samme regnestykke som CSS-filteret `.basemap-gang` (lys = 1,8 · (1 − x)), skrevet med det MapLibre har.
    layers: [{ id: 'kart', type: 'raster', source: 'kart', paint: { ...(mørk ? { 'raster-contrast': 8 / 9, 'raster-brightness-min': 1, 'raster-brightness-max': 0.8 } : {}), 'raster-fade-duration': 0 } }],
  } };
  if (kartVises() === 'kartverket') return { navnRettVei: false, stil: {
    version: 8,
    sources: { kart: { type: 'raster', tiles: [RESERVE_URL], tileSize: 256, maxzoom: 18 } },
    layers: [{ id: 'kart', type: 'raster', source: 'kart', paint: { 'raster-brightness-min': mørk ? 0.72 : 0.25, 'raster-brightness-max': mørk ? 0 : 1, 'raster-fade-duration': 0 } }],
  } };
  const url = 'https://tiles.stadiamaps.com/styles/' + (mørk ? 'alidade_smooth_dark' : 'alidade_smooth') + '.json';
  return { navnRettVei: true, stil: KEY ? url + '?api_key=' + encodeURIComponent(KEY) : url };
}
/** Prikken din som HTML, samme ikon og stil som `userDot`, for et kart som ikke er Leaflet. `kursSkjerm` er retningen på skjermen. */
export function brukerPrikk(kursSkjerm, radius = BRUKER_RADIUS) {
  const manuell = !!hvorErDu().valgt, st = prikkStil(manuell ? null : posState(posNå()), manuell);
  return { html: prikkIkon(st.fyll, st.grå, radius, manuell ? null : kursSkjerm, !st.grå && !manuell).options.html, ringM: st.ringM || 0 };
}

/** Swap every live map onto the tile set matching the current theme. */
export function retileMaps() {
  const url = currentTileUrl(), kart = lagNøkkel();
  _live.forEach(e => {
    if (!e.tiles) return;
    if (e.kart === kart) { e.tiles.setUrl(url); if (e.gang) _gangTegn(e); return; }
    // Et annet kart er et annet lag: zoomgrense, mørkt filter og kreditering følger med.
    e.kart = kart; e.tiles.remove(); e.tiles = tileLayer().addTo(e.map);
    if (e.gang) _gangTegn(e);
  });
}
onKartLeverandør(retileMaps);

// Swap basemaps the moment the theme does, so a light canvas never lingers
// under a dark UI.
onThemeChange(retileMaps);

/**
 * Faste merkelapper i `el` som overlapper en tidligere: skjult (klassen
 * `lapp-skjult`), så den viser seg som verktøytips ved trykk i stedet.
 * Første merkelapp vinner. Returnerer hvor mange som ble skjult.
 */
// tømLag bor i ./tomLag.js (v1.218.196), så stasjonslaget kan bruke den uten importsirkel.
export { tømLag } from './tomLag.js';

export function ryddMerkelapper(el, klasse) {
  // Bare denne tegningens merkelapper (`klasse`): de forrige kan ligge i
  // kartet et øyeblikk til, og da ble de nye skjult bak de gamle.
  const lapper = [...(el ? el.querySelectorAll('.leaflet-tooltip.' + (klasse || 'map-label')) : [])];
  const tatt = [];
  let skjult = 0;
  lapper.forEach(t => {
    const r = t.getBoundingClientRect();
    if (tatt.some(a => r.left < a.right && a.left < r.right && r.top < a.bottom && a.top < r.bottom)) { t.classList.add('lapp-skjult'); skjult++; }
    else tatt.push(r);
  });
  return skjult;
}

/** KREDITERINGEN SOM ⓘ (v1.218.674). Lisensene (OSM, OpenMapTiles, Stadia, OpenRailwayMap) krever at kreditteringen er tilgjengelig, ikke at den dekker kartet
 *  hele tiden. Lukket: bare et lite ⓘ; trykk åpner hele linja (lenkene virker), og den lukker seg ved nytt trykk eller etter KREDIT_ÅPEN_MS. Innholdet er Leaflets
 *  eget, så lag som legger til attribusjon (turruter, spor) kommer med i lista som før. Én definisjon for alle kart (alle lages i createMap). */
export const KREDIT_ÅPEN_MS = 8000;
export function kompaktKreditering(map, doc = typeof document !== 'undefined' ? document : null) {
  const c = map && map.attributionControl && map.attributionControl.getContainer && map.attributionControl.getContainer();
  if (!c || c._kompakt) return c || null;
  c._kompakt = true; c.classList.add('attr-kompakt');
  c.setAttribute('role', 'group'); c.setAttribute('aria-label', 'Kartkreditering'); c.setAttribute('aria-expanded', 'false');
  let t = null;
  const sett = åpen => { clearTimeout(t); c.classList.toggle('attr-åpen', åpen); c.setAttribute('aria-expanded', String(åpen)); if (åpen) t = setTimeout(() => sett(false), KREDIT_ÅPEN_MS); };
  c.addEventListener('click', e => {
    const lenke = e.target && e.target.closest && e.target.closest('a');
    if (!c.classList.contains('attr-åpen')) { e.preventDefault(); e.stopPropagation(); sett(true); }
    else if (!lenke) sett(false);
  });
  return c;
}
