/**
 * BUSSEN OG STOPPET I ORD (v1.218.742, «Bussen nærmer seg» fase 3): teksten under anbefalt-kortets rad, bygget av `bussForhold` (src/bussForhold.js). Ren.
 * Avrundet så den ikke flimrer: under 1 km til nærmeste 50 m, 1–2 km til nærmeste 100 m, over 2 km til nærmeste 500 m. `skjult` og alt ukjent gir tom tekst: ingenting vises.
 */
const km = m => (m / 1000).toFixed(1).replace('.', ',') + ' km';

/** Avstanden som står på skjermen. Ren. */
export function avstandTekst(m) {
  if (!Number.isFinite(m) || m < 0) return '';
  if (m < 1000) { const r = Math.round(m / 50) * 50; return r >= 1000 ? '1 km' : r + ' m'; }
  if (m < 2000) return km(Math.round(m / 100) * 100);
  return km(Math.round(m / 500) * 500);
}

/** @param {{tilstand:string, avstandM:number|null}|null} f  fra `bussForhold` */
export function bussTekst(f) {
  if (!f) return '';
  if (f.tilstand === 'nærmer') { const a = avstandTekst(f.avstandM); return a ? 'Bussen er ' + a + ' unna · på vei hit' : ''; }
  if (f.tilstand === 'ved') return 'Bussen er ved stoppet';
  if (f.tilstand === 'passert') return 'Bussen har passert stoppet';
  if (f.tilstand === 'ingen') return 'Ingen posisjon fra denne bussen';
  return '';
}

/** Kort form for vanlige avgangsrader (v1.218.745): bare nærmer/ved/passert. «Ingen posisjon» og skjult gir tom tekst: på tolv rader ville det vært støy. */
export function bussKortTekst(f) {
  if (!f) return '';
  if (f.tilstand === 'nærmer') { const a = avstandTekst(f.avstandM); return a ? 'Bussen ' + a + ' unna' : ''; }
  if (f.tilstand === 'ved') return 'Bussen er ved stoppet';
  if (f.tilstand === 'passert') return 'Bussen har passert';
  return '';
}
