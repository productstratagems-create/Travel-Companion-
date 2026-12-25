/**
 * SMILEFJES SOM MATTILSYNET VISER DEM (v1.218.683): farget sirkel med ansikt (glad = grønn, strek = gul, sur = rød) og tilsynsdatoen ved siden av. Faktum med dato, aldri «beste».
 * Dataene er Mattilsynets siste tilsyn per spisested (`src/api/smilefjesData.js`, `public/data/smilefjes`); her er bare visningen. Rene funksjoner; ingen DOM, ingen nett.
 * Eldre enn to år sies («gammelt»); mangler tilsynet, står det at det mangler, aldri et glad ansikt.
 */
export const GAMMELT_MS = 2 * 365 * 24 * 3600e3;
export const SMIL_FARGE = Object.freeze({ glad: '#2e9e4f', strek: '#e0b000', sur: '#d23a2e' });
export const SMIL_TEKST = Object.freeze({ mangler: 'ikke tilsyn funnet', gammelt: 'eldre enn 2 år', tilsyn: d => 'tilsyn ' + d, ord: o => 'Smilefjes: ' + o });

/** «2025-03-12» → «12.03.2025», ellers null. Ren. */
export function datoNorsk(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : null; }

/** Det visningen trenger om et smilefjes: { ord, farge, dato, gammelt, tekst, aria } — eller `{ mangler: true, tekst }` når det ikke finnes. Ren. */
export function smilefjesInfo(s, nå = Date.now()) {
  const ord = s && SMIL_FARGE[s.ord] ? s.ord : null;
  if (!ord) return { mangler: true, ord: null, farge: null, dato: null, gammelt: false, tekst: SMIL_TEKST.mangler, aria: SMIL_TEKST.mangler };
  const dato = datoNorsk(s.dato), ms = Date.parse(s.dato), gammelt = Number.isFinite(ms) && nå - ms > GAMMELT_MS;
  const tekst = [dato ? SMIL_TEKST.tilsyn(dato) : null, gammelt ? SMIL_TEKST.gammelt : null].filter(Boolean).join(' · ') || SMIL_TEKST.tilsyn('ukjent dato');
  return { mangler: false, ord, farge: SMIL_FARGE[ord], dato, gammelt, tekst, aria: SMIL_TEKST.ord(ord) + (dato ? ', ' + SMIL_TEKST.tilsyn(dato) : '') };
}

/** Ansiktet som SVG-tekst (fast, ingen brukerdata i markupen). Mangler/ukjent → grå sirkel med spørsmålstegn. Ren. */
export function smilefjesSvg(info, px = 18) {
  const i = info || { mangler: true };
  const munn = i.ord === 'glad' ? 'M6 11.5 Q9 14.5 12 11.5' : i.ord === 'strek' ? 'M6.5 12.5 H11.5' : i.ord === 'sur' ? 'M6 13.5 Q9 10.5 12 13.5' : null;
  const farge = i.farge || '#8a93a3';
  const ansikt = munn
    ? '<circle cx="6.8" cy="7.2" r="1" fill="#1b1b1b"/><circle cx="11.2" cy="7.2" r="1" fill="#1b1b1b"/><path d="' + munn + '" fill="none" stroke="#1b1b1b" stroke-width="1.4" stroke-linecap="round"/>'
    : '<text x="9" y="13" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">?</text>';
  return '<svg class="smil" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 18" width="' + px + '" height="' + px + '" role="img" aria-label="' + (i.aria || SMIL_TEKST.mangler) + '"><circle cx="9" cy="9" r="8.5" fill="' + farge + '"/>' + ansikt + '</svg>';
}
