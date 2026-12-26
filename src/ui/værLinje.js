/** VÆRLINJA VED ANKOMST (v1.218.713): «3° · føles som 0° · 49% regn · mørkt». Én definisjon for Underveis («Fremme ved») og Reisekort («Ved målet»). Ren. Tom streng når vi ikke vet. */
import { forecastAt, darknessNote } from '../api/weather.js';

export function værLinjeTekst(w, iso) {
  if (!w || w._err) return '';
  const fc = iso ? forecastAt(w.forecast, iso) : null, src = fc || w;
  if (src.temp == null) return '';
  const main = (src.icon ? src.icon + ' ' : '') + src.temp + '°'
    + (src.feels != null && Math.abs(src.feels - src.temp) >= 2 ? ' · føles som ' + src.feels + '°' : '')
    + (src.wind >= 12 ? ' · ' + src.wind + ' m/s vind' : '')
    + (src.precipProb != null && src.precipProb >= 20 ? ' · ' + src.precipProb + '% regn' : src.precip >= 0.3 ? ' · ' + src.precip.toFixed(1) + ' mm' : '');
  const dark = darknessNote(w, iso);
  return main + (dark ? ' · ' + dark : '');
}
