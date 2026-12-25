/**
 * Ikoner for Utflukt: egne, enkle linjeikoner som inline SVG (`currentColor`, 24×24). Bygges som DOM (createElementNS), aldri innerHTML.
 * Alle er dekor (`aria-hidden`): informasjonen står alltid i en tekst ved siden av. Ukjent navn gir et nøytralt ikon (ingen kast).
 */
const NS = 'http://www.w3.org/2000/svg';
const c = (cx, cy, r) => ['circle', { cx, cy, r }], p = d => ['path', { d }], l = (x1, y1, x2, y2) => ['line', { x1, y1, x2, y2 }], pl = pts => ['polyline', { points: pts }], r = (x, y, w, h, rx = 0) => ['rect', { x, y, width: w, height: h, rx }];
export const IKONER = Object.freeze({
  klokke: [c(12, 12, 9), pl('12 7 12 12 15 14')], tid: [c(12, 12, 9), pl('12 7 12 12 15 14')],
  stjerne: [['polygon', { points: '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26' }]],
  kopp: [p('M17 8h1a4 4 0 0 1 0 8h-1'), p('M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z'), l(6, 2, 6, 4), l(10, 2, 10, 4), l(14, 2, 14, 4)],
  buss: [r(4, 3, 16, 14, 3), l(4, 11, 20, 11), c(8, 14, 0.6), c(16, 14, 0.6), l(6, 17, 6, 20), l(18, 17, 18, 20)],
  tog: [r(5, 3, 14, 14, 3), l(5, 11, 19, 11), c(9, 14, 0.6), c(15, 14, 0.6), l(8, 21, 10, 17), l(16, 21, 14, 17)],
  ferje: [p('M3 17l1.5-6h15L21 17'), p('M12 11V5h4'), p('M2 21c1.5 0 2-1 3.5-1S8 21 9.5 21 12 20 13.5 20s2 1 3.5 1 2-1 3.5-1')],
  gange: [c(13, 4, 2), p('M7 21l3-7'), p('M16 21l-2-5-3-3 1-5'), p('M8 11l3-3 3 2 2 3')],
  hus: [p('M3 11l9-8 9 8'), p('M5 10v10h5v-6h4v6h5V10')],
  pin: [p('M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z'), c(12, 10, 3)],
  bokmerke: [p('M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z')],
  hake: [pl('20 6 9 17 4 12')], tilbake: [l(19, 12, 5, 12), pl('12 19 5 12 12 5')], chevron: [pl('6 9 12 15 18 9')],
  sky: [p('M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z')],
  blad: [p('M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z'), p('M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12')],
  bygning: [l(3, 22, 21, 22), l(6, 18, 6, 11), l(10, 18, 10, 11), l(14, 18, 14, 11), l(18, 18, 18, 11), ['polygon', { points: '12 2 20 7 4 7' }]],
  kalender: [r(3, 4, 18, 18, 2), l(16, 2, 16, 6), l(8, 2, 8, 6), l(3, 10, 21, 10)],
  spørsmål: [c(12, 12, 10), p('M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3'), l(12, 17, 12.01, 17)],
  info: [c(12, 12, 10), l(12, 16, 12, 12), l(12, 8, 12.01, 8)],
  kart: [['polygon', { points: '1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6' }], l(8, 2, 8, 18), l(16, 6, 16, 22)],
  sti: [p('M4 20c6 0 4-6 8-6s2-8 8-8'), c(4, 20, 1.2), c(20, 6, 1.2)],
  prikk: [c(12, 12, 5)],
  nøytral: [c(12, 12, 9)],
});
/** `<svg class="uf-ikon uf-ikon--{navn}" aria-hidden="true" focusable="false">`. `fylt`: fyll i stedet for strek (bokmerke lagret). */
export function ikon(doc, navn, { fylt = false } = {}) {
  const s = doc.createElementNS(NS, 'svg'); for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: 24, height: 24, fill: fylt ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: `uf-ikon uf-ikon--${IKONER[navn] ? navn : 'nøytral'}`, 'aria-hidden': 'true', focusable: 'false' })) s.setAttribute(k, v);
  for (const [tag, a] of IKONER[navn] || IKONER.nøytral) { const e = doc.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); s.append(e); }
  return s;
}
/** Samme ikon som `ikon()` men som HTML-streng (v1.218.693): lister bygges som HTML. Én tegning for kart (DOM) og liste (streng). `px`: størrelse. */
export function ikonHtml(navn, px = 24) {
  const esc = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const deler = (IKONER[navn] || IKONER.nøytral).map(([tag, a]) => '<' + tag + ' ' + Object.entries(a).map(([k, v]) => k + '="' + esc(v) + '"').join(' ') + '/>').join('');
  return '<svg class="uf-ikon uf-ikon--' + (IKONER[navn] ? navn : 'nøytral') + '" viewBox="0 0 24 24" width="' + px + '" height="' + px + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + deler + '</svg>';
}
/** «Buss 73» → buss, «Tog 838»/«T-bane 4»/«Trikk 11» → tog, «Ferje» → ferje; resten → buss. */
export const transportIkon = tittel => (/^(tog|t-bane|trikk)/i.test(tittel) ? 'tog' : /^ferje/i.test(tittel) ? 'ferje' : 'buss');
