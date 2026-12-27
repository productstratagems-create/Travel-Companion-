import { LINJE_FARGE, modusGlyf } from './linjemerke.js';
import { gåOmTekstLinje, fmtMins, varighetTekst } from './fmt.js';
import L from 'leaflet';
import { stoppNavnSynlig } from './kartNivå.js';

const _BUS_SVG = '<svg viewBox="0 0 16 16" width="13" height="13" fill="white" xmlns="http://www.w3.org/2000/svg">'
  + '<rect x="1" y="3" width="14" height="9" rx="2"/>'
  + '<rect x="3" y="1" width="10" height="3" rx="1" opacity=".8"/>'
  + '<circle cx="4" cy="13" r="1.5"/><circle cx="12" cy="13" r="1.5"/>'
  + '<rect x="2" y="5" width="5" height="3" rx=".5" fill="#c0005e"/>'
  + '<rect x="9" y="5" width="5" height="3" rx=".5" fill="#c0005e"/>'
  + '</svg>';

const _TRAM_SVG = '<svg viewBox="0 0 16 16" width="13" height="13" fill="white" xmlns="http://www.w3.org/2000/svg">'
  + '<rect x="1" y="4" width="14" height="8" rx="2"/>'
  + '<rect x="4" y="2" width="8" height="3" rx="1" opacity=".8"/>'
  + '<circle cx="4.5" cy="13" r="1.5"/><circle cx="11.5" cy="13" r="1.5"/>'
  + '<line x1="1" y1="14.5" x2="15" y2="14.5" stroke="white" stroke-width="1.5" opacity=".4"/>'
  + '<rect x="2" y="5.5" width="5" height="2.5" rx=".4" fill="#5c2b77"/>'
  + '<rect x="9" y="5.5" width="5" height="2.5" rx=".4" fill="#5c2b77"/>'
  + '</svg>';

// A ring in the canvas ink's inverse. Markers carried only a drop shadow,
// which disappears against dark tiles and leaves their edges muddy.
/** The ring that separates a marker from whichever basemap is under it. */
export function mapHalo() { return _halo(); }

function _halo() {
  const ink = (typeof getComputedStyle !== 'undefined'
    ? (getComputedStyle(document.documentElement).getPropertyValue('--map-ink') || '').trim()
    : '') || '#05070d';
  // --map-ink is dark on a light canvas, so the halo is its opposite.
  return ink === '#ffffff' ? '#1e293b' : '#ffffff';
}

/**
 * A vehicle, seen from above, with its nose pointing the way it is going.
 *
 * Two earlier shapes are worth knowing about, because this one is answering
 * both. First a 28px saturated disc with the line code stamped across it,
 * pulsing white every 2.4 seconds — an abstract marker, not a train, and the
 * pulse asserted liveness for a position that is usually computed. Then a
 * plain rounded rectangle: honest, oriented, and — reported — boring. Four
 * transport modes rendered as two capsules, metro and rail identical.
 *
 * The old comment here claimed a per-mode pictogram was invisible detail at
 * this size. That was true of a 22×10 capsule. At around 27×12, with the map
 * now drawing about three vehicles instead of fifteen (v1.48.0), it is not: a
 * tapered nose and two cross-lines are the difference between "a pill" and
 * "an articulated vehicle facing that way".
 *
 * PLAN VIEW is forced, not chosen. The marker is rotated to the heading by
 * CSS, so a side-on bus would lie on its side heading east. Everything here
 * is what you would see looking straight down: the roof, the windscreen, and
 * the joints between carriages.
 *
 * Every detail is drawn INSIDE the body's silhouette. `.veh-live` animates
 * `filter: drop-shadow(...)`, which traces the union of everything rendered,
 * so anything sticking out would grow its own halo.
 *
 * @param {string} mode  metro | rail | tram | bus | water — anything else gets metro
 * @param {string} color line colour; falls back to the mode's own when the
 *   caller has none (track.js passes leg.lineBg, which can be empty)
 * @param {{bearing?:number|null, estimated?:boolean}} [opts]
 *   bearing is degrees clockwise from north; the body is drawn pointing north,
 *   so it maps straight onto a CSS rotation. estimated draws the quieter
 *   variant, for a position derived from the timetable rather than measured.
 */
const _VEH_BOX = 30;   // room for the longest body plus its outline

/**
 * What each mode looks like from above.
 *
 * `long`/`wide` are the body and `rx` rounds its tail. The character is in the
 * other two: `nose` is how far back the front tapers, and `cars` is how many
 * carriages the divider lines cut the body into. A bus is short, wide and
 * blunt with no joints; a train is long, streamlined and in four parts.
 */
const _VEH_SHAPE = {
  //                                     nose = how far back the taper runs
  metro: { long: 27, wide: 11.5, rx: 3,   nose: 6.5, cars: 3 },
  rail:  { long: 28, wide: 11.5, rx: 3,   nose: 9,   cars: 4 },
  tram:  { long: 25, wide: 10.5, rx: 2.5, nose: 4.5, cars: 4 },
  bus:   { long: 19, wide: 13,   rx: 2.5, nose: 2.5, cars: 1 },
  // A boat is beamy and sharply pointed — the one silhouette here that is
  // wider than it is car-like. One "car", because a hull has no joints.
  water: { long: 24, wide: 14,   rx: 5,   nose: 11,  cars: 1 },
};

/**
 * The body: a box with a tapered nose, drawn pointing north.
 *
 * A rounded rectangle was tried first and rejected by looking at it. Both ends
 * were identical, so the only thing saying which way the vehicle faced was a
 * 2.6px band that read as one more joint line — and every mode came out as the
 * same capsule at a different length. Silhouette does at 27px what interior
 * detail cannot: the eye finds a pointed end before it finds anything drawn
 * inside a shape this small.
 *
 * `nose` is how far back the taper runs, and it is most of the character:
 * 9px on rail is streamlined, 2.5px on a bus is a flat front with mirrors'
 * worth of shoulder.
 */
function _bodyPath(x, y, w, long, rx, nose) {
  const r = (n) => Math.round(n * 100) / 100;
  const right = x + w, bottom = y + long;
  return 'M' + r(x + w / 2) + ' ' + r(y)
    + 'Q' + r(right) + ' ' + r(y) + ' ' + r(right) + ' ' + r(y + nose)
    + 'L' + r(right) + ' ' + r(bottom - rx)
    + 'Q' + r(right) + ' ' + r(bottom) + ' ' + r(right - rx) + ' ' + r(bottom)
    + 'L' + r(x + rx) + ' ' + r(bottom)
    + 'Q' + r(x) + ' ' + r(bottom) + ' ' + r(x) + ' ' + r(bottom - rx)
    + 'L' + r(x) + ' ' + r(y + nose)
    + 'Q' + r(x) + ' ' + r(y) + ' ' + r(x + w / 2) + ' ' + r(y)
    + 'Z';
}
/**
 * Markøralternativene for et kjøretøy på kartet. Én definisjon for alle tre
 * skjermene som tegner et.
 *
 * leaflet-rotate holder markører rett opp på SKJERMEN som standard. Ikonet
 * dreies til kursen mot nord, så når kartet var dreid, pekte bussen mot nord
 * mens linja den kjører på var dreid bort. Rapportert med skjermbilde: linja
 * kom inn fra vest, bussen pekte nord-nordøst. `rotateWithView` legger
 * kartets dreining til, så nesen følger linja slik den står på skjermen.
 */
export const VEHICLE_MARKER_OPTS = Object.freeze({ rotateWithView: true });

export function makeVehicleIcon(mode, color, opts = {}) {
  const { bearing = null, estimated = false } = opts;

  const shape = _VEH_SHAPE[mode] || _VEH_SHAPE.metro;
  const { long, wide, rx, nose, cars } = shape;
  // An empty colour reaches here from track.js, where leg.lineBg is '' for a
  // line with no presentation colour — and `fill=""` renders as black.
  const body = color || _MODE_COLOUR[mode] || _MODE_COLOUR.rail;

  const halo = _halo();
  // Both variants are filled. v1.11.0 drew the estimated one as a hollow
  // dashed outline in the line's own colour, directly on top of a corridor
  // drawn in that same colour: correctly placed, in the DOM, and invisible on
  // a phone. Since metro has no live feed, that was the only variant anyone
  // saw. The distinction is spent on fill strength and the headlights instead,
  // never on whether the thing is drawn at all.
  const fillOpacity = estimated ? 0.72 : 1;

  const x = (_VEH_BOX - wide) / 2;
  const y = (_VEH_BOX - long) / 2;
  const r = (n) => Math.round(n * 100) / 100;

  // The windscreen, sitting in the taper where the cab actually is, and cut to
  // the width the body has at that point so it reads as glass in a nose rather
  // than a stripe laid across a box. On BOTH variants: a timetable position
  // still points somewhere, so it should look like something facing that way.
  // Stripping the front off the estimated variant is what left metro — which
  // has no live feed at all, so is always estimated — with the emptiest marker
  // in the app.
  const wsY = y + nose * 0.55 + 1.4;
  const wsW = wide - 3.6;
  const windscreen = '<rect class="veh-glass" x="' + r(x + (wide - wsW) / 2) + '" y="' + r(wsY) + '"'
    + ' width="' + r(wsW) + '" height="2.9" rx="1.3"'
    + ' fill="' + halo + '" opacity="' + (estimated ? '.72' : '.9') + '"/>';

  // The joints between carriages: thin, and deliberately quieter than the
  // windscreen. When they carried the same weight the marker read as a ladder
  // with no front.
  const jointTop = wsY + 3.6;
  const jointSpan = (y + long) - jointTop - 1.5;
  let joints = '';
  for (let i = 1; i < cars; i++) {
    joints += '<rect class="veh-joint" x="' + r(x + 0.7) + '" y="' + r(jointTop + (jointSpan * i) / cars) + '"'
      + ' width="' + r(wide - 1.4) + '" height="0.9" rx="0.45"'
      + ' fill="' + halo + '" opacity="' + (estimated ? '.32' : '.45') + '"/>';
  }

  // Headlights, and only on a measured position. This is what the nose band
  // used to be — but it is now an ADDITION to a front that both variants have,
  // rather than the only thing separating a vehicle from a capsule.
  const lightW = wide - nose * 0.5 - 4.5;
  const lights = estimated ? ''
    : '<rect class="veh-lamp" x="' + r(x + (wide - lightW) / 2) + '" y="' + r(y + nose * 0.16 + 0.6) + '"'
      + ' width="' + r(lightW) + '" height="1.5" rx="0.75"'
      + ' fill="' + halo + '"/>';

  // The halo outline is what separates the body from the corridor beneath it,
  // which is drawn in the same colour — so it stays solid and full strength
  // for both variants.
  const svg = '<svg width="' + _VEH_BOX + '" height="' + _VEH_BOX + '" viewBox="0 0 ' + _VEH_BOX + ' ' + _VEH_BOX + '"'
    + ' xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'
    + '<path class="veh-body" d="' + _bodyPath(x, y, wide, long, rx, nose) + '"'
    + ' fill="' + body + '" fill-opacity="' + fillOpacity + '"'
    + ' stroke="' + halo + '" stroke-width="1.7" stroke-linejoin="round"/>'
    + windscreen
    + joints
    + lights
    + '</svg>';

  // Unrotated when the heading is unknown, rather than snapped north — a
  // confident wrong direction is worse than none.
  const rot = bearing == null ? '' : 'transform:rotate(' + Math.round(bearing) + 'deg);';
  // Only a measured position earns an animation. See the note above.
  const cls = estimated ? 'veh veh-est' : 'veh veh-live';
  const html = '<div class="' + cls + '" style="' + rot
    + 'width:' + _VEH_BOX + 'px;height:' + _VEH_BOX + 'px;line-height:0">' + svg + '</div>';

  return L.divIcon({
    className: '',
    html,
    iconSize: [_VEH_BOX, _VEH_BOX],
    iconAnchor: [_VEH_BOX / 2, _VEH_BOX / 2],
  });
}

/**
 * The same vehicle, seen from the SIDE, with its minutes written on the flank.
 *
 * The departure strip is a time axis, not a map: it has no heading to rotate
 * to, and a train on a timeline is something you watch go past. So the map's
 * plan view would be wrong here, and the rounded countdown pill this replaces
 * said nothing about what was coming — bus, tram and metro were one shape in
 * one accent colour. The silhouettes and the colour rule are the map's, so the
 * strip and the map say the same thing about the same train.
 *
 * @param {string} mode  metro | rail | tram | bus — anything else gets metro
 * @param {string} color line colour; the mode's own when the caller has none
 * @param {string} label what to write on the flank
 * @param {boolean} [dim] the quieter treatment for a train already gone
 */
const _SIDE = {
  // With the panes and wheels gone, the nose is the ONLY shape left to tell
  // the modes apart, so it carries the whole spread: a rail set rakes back
  // half its length, a bus front is square. Checked by rendering all four in
  // one colour — at 34/36/32/30 with a gentle rake they were the same lozenge.
  metro: { len: 34, nose: 10 },
  rail:  { len: 38, nose: 16 },
  tram:  { len: 32, nose: 6 },
  bus:   { len: 30, nose: 0 },
  // The longest rake of the lot: a bow is the most recognisable profile on
  // this strip, and it is what stops a ferry reading as a train.
  water: { len: 32, nose: 18 },
};

/** A stable id per glyph shape, so two strips on a page cannot share a clip. */
function _hash(str) {
  let h = 0;
  for (let i = 0; i < String(str).length; i++) h = (h * 31 + String(str).charCodeAt(i)) | 0;
  return h;
}

export function sideVehicleSvg(mode, color, label, dim) {
  // Resolve the mode ONCE. Looking the shape and the colour up separately
  // gave an unknown mode a metro body in rail grey — a vehicle that belongs
  // to neither mode, and nothing on screen would have said so.
  const m = _SIDE[mode] ? mode : 'metro';
  const sh = _SIDE[m];
  const body = color || _MODE_COLOUR[m];
  const w = sh.len, h = 22;
  const bh = 18;
  const y = 2;
  const r = (n) => Math.round(n * 100) / 100;
  // Nose to the RIGHT: the strip runs left to right towards your stop, so the
  // vehicle faces the way it is travelling and the way the reader is reading.
  // The rake is gentler than v1.59.0's — at this size a hard wedge reads as a
  // shape being clever rather than as a front.
  const d = 'M0 ' + (y + 3)
    + 'Q0 ' + y + ' 3 ' + y
    + 'L' + r(w - sh.nose) + ' ' + y
    + 'Q' + r(w - sh.nose * 0.2) + ' ' + r(y + 0.5) + ' ' + w + ' ' + r(y + bh * 0.55)
    + 'L' + w + ' ' + r(y + bh - 3)
    + 'Q' + w + ' ' + r(y + bh) + ' ' + r(w - 3) + ' ' + r(y + bh)
    + 'L3 ' + r(y + bh) + 'Q0 ' + r(y + bh) + ' 0 ' + r(y + bh - 3) + 'Z';
  // Body, colour, number. Nothing else.
  //
  // v1.59.0 had a window band cut into panes and wheels under the road modes,
  // and they worked — you could tell a bus from a train. Reported since: they
  // are what you see FIRST, and the minutes are what you act on. So the body
  // shrank by a quarter while the number stayed 11px, which inverts the two
  // without making the number any harder to read; and the decoration went,
  // because at 30px it was texture rather than information. Mode is still
  // carried by length, by the rake of the nose, and above all by colour.
  // The label is clipped to the body, and that is structural rather than
  // cosmetic. It used to be minutes, unbounded: at twenty hours out "1241" is
  // 26px of ink centred in a 30px box, and with the cluster's "+1" beside it
  // the strip read "12411209". Reported as a garbled name. A line number is
  // short, but NW180 is five characters, and the next thing to end up here
  // should be cut off rather than spill.
  const cid = 'vc' + Math.abs(_hash(m + w + body)).toString(36);
  return '<svg class="ls-veh" width="' + w + '" height="' + h + '"'
    + ' viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true" focusable="false">'
    + '<defs><clipPath id="' + cid + '"><path d="' + d + '"/></clipPath></defs>'
    + '<path d="' + d + '" fill="' + body + '" fill-opacity="' + (dim ? '.55' : '1') + '"/>'
    + '<text clip-path="url(#' + cid + ')"'
    + ' x="' + r((w - sh.nose * 0.7) / 2) + '" y="' + r(y + bh / 2 + 3.9) + '"'
    + ' text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace"'
    + ' font-size="11" font-weight="700" fill="#fff"'
    + ' opacity="' + (dim ? '.85' : '1') + '">' + label + '</text>'
    + '</svg>';
}

/** How wide the widest glyph is, so the strip can space them without guessing. */
export const SIDE_VEHICLE_MAX_PX = Math.max(...Object.values(_SIDE).map(v => v.len));

// Transit brand colours, kept because they carry meaning rather than style.
/* Linjes fargetokens (v1.218.12) — én tabell, i ui/linjemerke.js. Var egne
 * verdier her; båtene hadde ingen og fikk tog-grått (se merknad i git-loggen
 * for v1.218.11 og tidligere). */
const _MODE_COLOUR = LINJE_FARGE;

/**
 * A stop.
 *
 * This used to be a 28px disc with a white "T" set in Arial for metro, and
 * rounded squares carrying 13px vehicle glyphs for bus and tram — three shape
 * languages, four sizes across the map, and a typeface the app uses nowhere
 * else. The letter told you nothing the colour and the mode filter above the
 * map did not already say.
 *
 * Now it matches the vehicle marker: a filled shape with the same halo
 * outline, no lettering, and one size scale. Mode is carried by colour alone.
 *
 * @param {string} mode  metro | tram | bus | rail
 * @param {number} count how many modes this stop serves
 * @param {{primary?:boolean}} [opts] the stop you are departing from
 */
/** Flere transportmidler (eller flere stopp slått sammen) her. Ren. */
export function erKnutepunkt(count) { return Number(count) > 1; }

export function makeStopIcon(mode, count, opts = {}) {
  const colour = _MODE_COLOUR[mode] || _MODE_COLOUR.rail;
  // Your own stop reads a step louder than the ones merely nearby.
  // Et viktig stopp (flest transportmidler og linjer innen gangavstand,
  // v1.218.11) et halvt steg høyere enn de andre — men lavere enn ditt eget.
  const size = opts.primary ? 15 : (opts.viktig ? 13 : 11);
  const halo = _halo();

  // KNUTEPUNKT SOM RING, IKKE TALL (v1.218.84). Rapportert: «Hvorfor 2-tallet
  // ved oransje sirkel?» — tallet var antall transportmidler (eller stopp slått
  // sammen på tavla), og leste som et spor eller en plattform ved siden av
  // «1» og «B». Informasjonen beholdes: et knutepunkt får en ytre ring.
  // Rangeringen (viktigst, ditt eget) er størrelsen, som før.
  const knutepunkt = erKnutepunkt(count);
  const dot = '<span style="display:block;width:' + size + 'px;height:' + size + 'px;'
    + 'background:' + colour + ';border-radius:50%;'
    + 'border:1.7px solid ' + halo + ';box-sizing:border-box;'
    + 'box-shadow:' + (knutepunkt ? '0 0 0 2px ' + colour + ',0 0 0 3.5px ' + halo + ',' : '') + '0 1px 3px rgba(0,0,0,.35)"></span>';

  const html = '<div style="position:relative;display:block;line-height:0" data-knutepunkt="' + (knutepunkt ? '1' : '0') + '">' + dot + '</div>';
  return L.divIcon({ className: '', html, iconSize: [size, size],
                     iconAnchor: [Math.round(size / 2), Math.round(size / 2)] });
}

/**
 * Where you get on, where you change, where you get off.
 *
 * Reported with a screenshot: a two-leg journey drawn as one unbroken red
 * string, because both legs were RUT buses and nothing marked the seam. Six
 * symbols were on that map and not one of them said «here is where you
 * change» — the single thing on a two-leg trip that a reader can get wrong.
 *
 * THE LABEL IS THE ICON. The map already has five kinds of coloured circle,
 * and a sixth would have been one more thing to decode. These say what they
 * are in words, which is the only shape nobody has to learn — and it is what
 * the app does everywhere else it can (the strip names its next stop, the
 * banner spells out «Avgangen er innstilt»).
 *
 * `change` is the loud one on purpose. Boarding is where you already are and
 * alighting is next to a destination pin that is drawn anyway; the change is
 * the one that is neither, and the one this release exists for.
 */
const _POINT_WORD = { board: 'på', change: 'bytt', alight: 'av' };

export function makeJourneyPointIcon(kind, color) {
  const halo = _halo();
  const word = _POINT_WORD[kind] || '';
  const loud = kind === 'change';
  const bg = loud ? (color || _MODE_COLOUR.rail) : halo;
  const fg = loud ? halo : (halo === '#ffffff' ? '#1e293b' : '#f8fafc');
  const pad = loud ? '2px 7px' : '1px 6px';
  const html = '<span style="display:inline-block;padding:' + pad + ';'
    + 'background:' + bg + ';color:' + fg + ';'
    + 'border:1.7px solid ' + (loud ? halo : (color || _MODE_COLOUR.rail)) + ';'
    + 'border-radius:9px;'
    + "font-family:'JetBrains Mono',ui-monospace,monospace;"
    + 'font-size:' + (loud ? '10px' : '9px') + ';font-weight:700;line-height:1.1;'
    + 'letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;'
    + 'box-shadow:0 1px 3px rgba(0,0,0,.4)">' + word + '</span>';
  // Anchored at its middle so the word sits ON the stop it names, the way the
  // line badges already do. Width varies with the word, so it is measured
  // rather than assumed — a fixed anchor put «bytt» a few pixels off its stop.
  const w = word.length * (loud ? 7 : 6) + (loud ? 18 : 14);
  const h = loud ? 18 : 15;
  return L.divIcon({ className: '', html, iconSize: [w, h],
    iconAnchor: [Math.round(w / 2), Math.round(h / 2)] });
}

export function makeRouteStopIcon(color) {
  // Demoted: these are context, not decisions. Smaller and quieter than the
  // markers that answer a question.
  const size = 7;
  const html = '<div style="background:' + color + ';border-radius:50%;width:' + size + 'px;height:' + size + 'px;'
    + 'opacity:.8;border:1.7px solid ' + _halo() + ';box-shadow:0 1px 2px rgba(0,0,0,.35)"></div>';
  return L.divIcon({ className: '', html, iconSize: [size, size], iconAnchor: [Math.round(size / 2), Math.round(size / 2)] });
}


/**
 * What a group of scooters IS: one place, one operator, one badge.
 *
 * Both maps drew mobility markers, in two different ways — track.js with CSS
 * classes, board.js with inline styles — so anything decided here had to be
 * decided twice. This is the one place that says what a cluster means, and
 * both call it.
 *
 * The centroid rather than the nearest one's spot: a marker that sat on one
 * scooter of four would point at a single vehicle while claiming to be all of
 * them. The BEST battery, because that is the one you would take. The nearest
 * distance, because that is how far you must walk to reach any of them.
 *
 * @param {Array} group vehicles from one clusterByDistance group
 */
export function mobilityCluster(group) {
  const list = group || [];
  const n = list.length;
  if (!n) return null;
  const lat = list.reduce((a, v) => a + v.lat, 0) / n;
  const lon = list.reduce((a, v) => a + v.lon, 0) / n;
  // The best of the group — the one you would take. A percentage only when
  // the feed gave one; the range is what we always know.
  const pcts = list.map(v => v.pct).filter(b => b != null);
  const pct = pcts.length ? Math.max(...pcts) : null;
  const ranges = list.map(v => v.rangeM).filter(r => r != null);
  const rangeM = ranges.length ? Math.max(...ranges) : null;
  const dist = Math.min(...list.map(v => (v.dist == null ? Infinity : v.dist)));
  const operator = list[0].operator || 'Sparkesykkel';
  return {
    lat, lon, count: n, operator, pct, rangeM,
    dist: Number.isFinite(dist) ? dist : null,
    tooltip: operator + (n > 1 ? ' · ' + n + ' stk' : '')
      + (pct != null ? ' · ' + pct + '%' : '')
      + (pct == null && rangeM != null ? ' · ca ' + (Math.round(rangeM / 100) / 10) + ' km' : '')
      + (Number.isFinite(dist) ? ' · ' + dist + ' m' : ''),
  };
}

/**
 * The colour that says which operator.
 *
 * ONE table. It was written twice: VENDOR_COLORS in board.js and a `.vnd-*`
 * palette in board.css that carried the same four colours and was applied
 * nowhere at all — dead CSS shadowing live JS.
 */
export const VENDOR_COLOUR = {
  Bolt: '#22c55e',
  Voi:  '#f87171',
  Tier: '#60a5fa',
  Ryde: '#a78bfa',
  Dott: '#38bdf8',
};

/** An operator's colour, or a neutral one for a name we do not know. */
export function vendorColour(operator) {
  return VENDOR_COLOUR[operator] || '#94a3b8';
}

/**
 * Stoppmarkør med avgangsetikett (Reise): prikk + «300 · 8 min» (første avgang), «+N» når flere. Ren HTML-streng (testes).
 * @param {{avg?:Array<{linje:string,min:number|null}>, navn?:string}} e
 */
const _esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Tekst på én avgangsbrikke: «linje · N min», «gå om N min» (rekker) eller «gå nå»; «rekker ikke» dempes av klassen, ikke av tekst. Ren. */
export function avgTekst(a) {
  const tid = a && Number.isFinite(a.min) ? (a.min <= 0 ? 'nå' : fmtMins(a.min)) : '';
  const gå = a && !a.dempet && a.rekker === 'rekker' && Number.isFinite(a.gåOm) ? gåOmTekstLinje(a.gåOm) : '';
  return [a && a.linje, gå || tid].filter(Boolean).join(' · ');
}
/**
 * @param nivå  symbolnivå 0–3 (src/ui/kartNivå.js): 0 glyf alene · 1 + gåtid · 2 + beste avgang · 3 full. Utelatt = full (Reise uten nivåsystem er uendret).
 */
export function stoppEtikettHtml(e, nivå) {
  const full = nivå == null || nivå >= 3;
  let a = (e && e.avg) || [];
  // Nivå 2: bare den viktigste brikken (anbefalt, ellers den første).
  if (!full && nivå === 2 && a.length) a = [a.find(x => x.anbefalt) || a[0]];
  if (!full && nivå < 2) a = [];
  const vis = a.slice(0, 2), flere = full && a.length > 2 ? ' +' + (a.length - 2) : '';
  const brikker = vis.map((x, i) => {
    const t = avgTekst(x) + (i === vis.length - 1 ? flere : '');
    return '<span class="rs-mark-tekst' + (x.anbefalt ? ' rs-mark-anbefalt' : '') + (x.dempet ? ' rs-mark-dempet' : '') + (x.rekker === 'rekker-ikke' ? ' rs-mark-ikke' : '') + '"' + (x.radId ? ' data-rad="' + _esc(x.radId) + '"' : '') + (x.linje && Number.isFinite(x.ms) ? ' data-linje="' + _esc(x.linje) + '" data-ms="' + x.ms + '"' : '') + '>' + _esc(t) + '</span>';
  }).join('');
  // TILBUDET RUNDT DEG: stoppet er nærmeste for disse transportmidlene → modusglyf(er) i modusfarge i stedet for prikken, og gangtiden («gå 4 min»).
  const tb = (e && Array.isArray(e.tilbud)) ? e.tilbud : [];
  const glyfer = tb.map(t => '<span class="rs-mark-glyf" style="--g:' + (LINJE_FARGE[t.modus] || '#475569') + '" data-modus="' + _esc(t.modus) + '">' + modusGlyf(t.modus, 13) + '</span>').join('');
  const visGang = full || nivå >= 1;
  // STOPPNAVNET (v1.218.486): fra samme trinn som gåtid (`stoppNavnSynlig`, ui/kartNivå.js), over gåtid: «hvor» før «når». Stille prikker (uten tilbud) har ingen lapper og dermed intet navn.
  const navn = tb.length && e && e.navn && stoppNavnSynlig(nivå) ? '<span class="rs-mark-navn">' + _esc(e.navn) + '</span>' : '';
  const gang = visGang && tb.length && Number.isFinite(tb[0].gangMin) ? '<span class="rs-mark-gang">' + (tb[0].gangMin <= 0 ? 'ved stoppet' : 'gåtid: ' + varighetTekst(tb[0].gangMin)) + '</span>' : '';
  // GÅTID PÅ ØVERSTE LINJE, AVGANGENE UNDER (v1.218.384): «gå 8 min» var tvetydig ved siden av «73 · 2 min»; nå står «gåtid: 8 min» alene, og linje + minutter ligger på linja under.
  if (glyfer) return '<div class="rs-mark rs-mark--tilbud' + (e && e.anbefalt ? ' rs-mark--anbefalt' : '') + (e && e.mål ? ' rs-mark--mål' : '') + (!full ? ' rs-mark--n' + nivå : '') + '">' + navn + '<span class="rs-mark-rad"><span class="rs-mark-glyfer">' + glyfer + '</span>' + gang + '</span>' + (brikker ? '<span class="rs-mark-avgr">' + brikker + '</span>' : '') + '</div>';
  const hode = '<span class="rs-mark-prikk"></span>';
  return '<div class="rs-mark' + (e && e.anbefalt ? ' rs-mark--anbefalt' : '') + (e && e.mål ? ' rs-mark--mål' : '') + (glyfer ? ' rs-mark--tilbud' : '') + (!full ? ' rs-mark--n' + nivå : '') + '">' + hode + brikker + '</div>';
}
export function makeStoppEtikettIcon(e, nivå) {
  return L.divIcon({ className: 'rs-mark-ikon', html: stoppEtikettHtml(e, nivå), iconSize: [0, 0], iconAnchor: [7, 7] });
}
