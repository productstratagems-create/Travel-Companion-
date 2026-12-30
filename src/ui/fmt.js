import { reisetidTekst } from './reisetid.js';
/**
 * Shared time-duration formatters.
 * Convention: seconds < 1 min · minutes 1–59 · hours+minutes ≥ 1 h
 */

/**
 * Format an integer number of minutes as inline text.
 * e.g. fmtMins(0) → 'nå', fmtMins(5) → '5 min', fmtMins(75) → '1 t 15 min'
 */
export function fmtMins(m) {
  if (m <= 0) return 'nå';
  return reisetidTekst(m);   // «5 min», «1 t», «1 t 15 min»: én skrivemåte (v1.218.721)
}

/** Et tidsrom i minutter (gangtid, ventetid, margin …) som tekst: «0 min» under ett minutt, ellers `fmtMins` («5 min», «1 t 5 min»). EN definisjon for all rå «N min» i appen (v1.218.728). */
export function varighetTekst(m) {
  const r = Math.round(m);
  return !Number.isFinite(r) || r < 1 ? '0 min' : fmtMins(r);
}

/**
 * A countdown, or the clock time when counting down is the wrong form.
 *
 * «19t 53m igjen» was a real string on the detail screen. The number is
 * correct and useless: nobody plans by counting down nineteen hours, and the
 * fact that is actually wanted — WHEN it goes — was one field away the whole
 * time. board.js:1897 has acknowledged this in a comment since v1.86.3
 * («reads fine at 9 and badly at 1209») without acting on it.
 *
 * THE HORIZON IS NOT TESTED HERE. It is read off reachCls's verdict, which the
 * caller already computed for the row's colour. Comparing against
 * REACH_FAR_MINS a second time would be two numbers that must agree — and they
 * would agree right up until someone changed one.
 *
 * @param {string} rcls  the bucket from reachCls, already in the caller's hand
 * @param {number} mtl   minutes until you must leave
 * @param {number} depTs departure timestamp, for the clock face
 * @param {number} [now] for the day prefix
 * @returns {{text: string, counting: boolean}} `counting` false means this is
 *   a clock time, so a caller can drop the word «igjen» that only fits a
 *   duration.
 */
export function countdownText(rcls, mtl, depTs, now) {
  if (rcls === 'r-far' && Number.isFinite(depTs)) {
    return { text: clkDay(depTs, now), counting: false };
  }
  return { text: mtl > 0 ? fmtMins(mtl) : '0 min', counting: true };
}

const _pad = (n) => String(n).padStart(2, '0');

/** HH:MM, local. The one definition; board.js used to keep its own. */
/**
 * Fra så mange minutter viser en avgangsrad klokkeslett i stedet for
 * nedtelling (v1.218.111). ÉN regel for tavla og Auto-tavle: «Lista i
 * Auto-tavle skal vise klokkeslett for avganger som ligger mer enn 60
 * minutter unna, sånn som for Tavla.»
 */
export const NEDTELLING_MAKS_MIN = 60;

export function clk(v) {
  const d = new Date(v);
  return _pad(d.getHours()) + ':' + _pad(d.getMinutes());
}

/** man tir ons tor fre lør søn — Sunday first, as getDay() counts. */
const _DAYS = ['søn', 'man', 'tir', 'ons', 'tor', 'fre', 'lør'];
const _MND = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'des'];

/**
 * Which day a time falls on, when that is not today.
 *
 * The app has never formatted a date. It never needed one: before v1.86.3 the
 * trip planner's search window was sized by local frequency and effectively
 * never reached past midnight, so every departure on screen was today's. With
 * a full day of window a rural stop routinely answers with tomorrow's 07:05 —
 * and "07:05" alone is then a time that has already passed.
 *
 * COMPARED BY DATE, NOT BY DIFFERENCE. 23:59 to 00:01 is two minutes and IS
 * tomorrow; 00:30 to 23:30 is twenty-three hours and is NOT. A duration
 * threshold gets both of those wrong, which is exactly the mistake worth
 * naming in a helper that exists to answer "which day".
 *
 * @returns {string} '' today · 'i morgen ' · 'lør 3. jan ' further out (v1.218.780: med dato)
 */
export function dayPrefix(v, now) {
  const d = new Date(v);
  const n = new Date(now == null ? Date.now() : now);
  if (Number.isNaN(d.getTime())) return '';
  const day = (x) => Math.floor((x - x.getTimezoneOffset() * 60000) / 86400000);
  const diff = day(d) - day(n);
  if (diff <= 0) return '';
  if (diff === 1) return 'i morgen ';
  return _DAYS[d.getDay()] + ' ' + d.getDate() + '. ' + _MND[d.getMonth()] + ' ';   // v1.218.780: dato sammen med ukedag («lør 3. jan»), ikke bare ukedagen
}

/** HH:MM, with the day in front when it is not today. */
export function clkDay(v, now) {
  return dayPrefix(v, now) + clk(v);
}

/**
 * «GÅ OM N MIN» NÅR N ER STORT (v1.218.720). Rapportert: «gå om 340 min» og «gå om 435 min» på bytterader. Avgangens nedtelling slår alt om til klokkeslett fra
 * NEDTELLING_MAKS_MIN (60); «når DU må gå» (avgang minus gangtid) fulgte ingen regel og sto i fem renderere. ÉN definisjon her:
 * under 60 min som før («gå om 12 min», «gå nå»), 60–179 min «gå om 2 t 15 min» (samme skrivemåte som reisetid), fra GÅ_KLOKKE_MIN klokkeslett: «gå kl. 05:50» /
 * «gå kl. i morgen 05:50». Klokkeslettet regnes fra `nå + gåOm·60000` (aldri ved å legge til timer), så døgnskifte og sommertid følger lokal dato.
 * @returns {{ord: string, verdi: string, klokke: boolean}}
 */
export const GÅ_VARIGHET_MIN = 60, GÅ_KLOKKE_MIN = 180;
export function gåOmDel(gåOm, nå = Date.now()) {
  if (!Number.isFinite(gåOm)) return null;
  if (gåOm <= 0) return { ord: 'gå nå', verdi: '', klokke: false };
  if (gåOm >= GÅ_KLOKKE_MIN) return { ord: 'gå kl.', verdi: clkDay(nå + gåOm * 60000, nå), klokke: true };
  if (gåOm >= GÅ_VARIGHET_MIN) return { ord: 'gå om', verdi: reisetidTekst(gåOm), klokke: false, stor: Math.floor(gåOm / 60) + ' t', under: gåOm % 60 ? (gåOm % 60) + ' min' : '' };   // stor/under: det smale tallet i radens venstre kolonne
  return { ord: 'gå om', verdi: String(gåOm), klokke: false, min: true };
}
/** Hele linja som tekst: «gå nå», «gå om 12 min», «gå om 2 t 15 min», «gå kl. 05:50». */
export function gåOmTekstLinje(gåOm, nå = Date.now()) {
  const d = gåOmDel(gåOm, nå); if (!d) return '';
  return d.ord === 'gå nå' ? 'gå nå' : d.ord + ' ' + d.verdi + (d.min ? ' min' : '');
}

/**
 * Escape a string for safe interpolation into innerHTML.
 */
export function esc(s) {
  // null/undefined render as empty, not as the literal text "null". Numbers
  // and everything else still stringify normally.
  if (s == null) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Map a Pelias category array to a colored badge descriptor.
 * Used by all suggestion dropdowns to show transit-type icons.
 */
export function placeIcon(cats) {
  // BRUKT FØR, UTEN Å GJETTE (v1.218.170): et lagret sted uten kategori.
  if (cats && cats.includes('_historikk'))                                   return { cls: 'si-hist',  txt: '\u21BA' };
  if (cats && cats.includes('metroStation'))                                 return { cls: 'si-metro', txt: 'T' };
  if (cats && (cats.includes('tramStation') || cats.includes('onstreetTram'))) return { cls: 'si-tram',  txt: 'Tr' };
  if (cats && (cats.includes('busStation') || cats.includes('onstreetBus'))) return { cls: 'si-bus',   txt: 'B' };
  if (cats && cats.includes('ferryStop'))                                    return { cls: 'si-ferry', txt: 'F' };
  return { cls: 'si-addr', txt: '◉' };
}

/**
 * Build a suggestion-dropdown button with a place-type icon badge.
 * The mousedown preventDefault is always applied (prevents input blur before click fires).
 */
export function makeSuggBtn(label, cats, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  const pi = placeIcon(cats);
  const ic = document.createElement('span');
  ic.className = 'si ' + pi.cls;
  ic.textContent = pi.txt;
  const lb = document.createElement('span');
  lb.textContent = label;
  btn.appendChild(ic);
  btn.appendChild(lb);
  btn.addEventListener('mousedown', e => e.preventDefault());
  btn.addEventListener('click', onClick);
  return btn;
}

import { cuisineLabel } from '../kjokken.js';
export { cuisineLabel };

/**
 * Compact facts about a venue, from tags both place sources already return.
 * Deliberately terse: these sit under a name in a narrow list, so each is a
 * glyph or one word. Returns '' when there is nothing worth saying.
 */
export function venueDetailHtml(p) {
  if (!p) return '';
  const bits = [];
  const type = p.type ? esc(p.type) : null;
  const cuisine = cuisineLabel(p.cuisine);
  // Cuisine is more specific than the category, so it wins when both exist.
  if (cuisine) bits.push('<span class="vd-type">' + esc(cuisine) + '</span>');
  else if (type) bits.push('<span class="vd-type">' + type + '</span>');
  if (p.wheelchair && p.wheelchair !== 'no') bits.push('<span class="vd-chip" title="rullestolvennlig">♿</span>');
  if (p.toilets) bits.push('<span class="vd-chip" title="toalett">🚻</span>');
  if (p.outdoor) bits.push('<span class="vd-chip" title="uteservering">⛱</span>');
  if (!bits.length) return '';
  return '<div class="venue-detail">' + bits.join('') + '</div>';
}

/**
 * KATEGORIENE TIL ET LAGRET STED (v1.218.170). Spurt: «Rart at Bjørvika legger
 * seg som t-bane stopp?» — lagrede stopp fikk alltid T-bane-merket. Nå fra
 * søkets treff for samme sted (id, så navn), ellers «brukt før». Rent; tar
 * både geokoderfeatures og geocodeDest-rader.
 */
export function kategorierFor(p, treff) {
  const navn = s => String(s || '').toLowerCase().split(',')[0].replace(/\s+t$/, '').trim();
  const t = (treff || []).find(f => {
    const id = (f && f.properties && f.properties.id) || (f && f.id);
    const n = (f && f.properties && (f.properties.name || f.properties.label)) || (f && f.label);
    return (p.stopId && id === p.stopId) || (navn(n) && navn(n) === navn(p.name));
  });
  const cats = t && ((t.properties && t.properties.category) || t.category);
  return cats && cats.length ? cats : ['_historikk'];
}
