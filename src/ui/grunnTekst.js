import { clkDay } from './fmt.js';

/**
 * ÉN DEFINISJON av begrunnelsen (v1.218.783): anbefalingskortets fold og Fokus-kortet sier det samme, med ord fra det appen faktisk har regnet ut. Aldri «beste».
 * `ro` = stabiliserAnbefalt beholdt forrige stopp (ikke tidligst-framme). Ukjent grunn gir tom tekst. Ren.
 */
export function grunnTekst(grunn, { ank = null, ms = null } = {}) {
  const a = Number.isFinite(ank) ? ank : null;
  if (grunn === 'mest-margin') return 'Mest tid før du må gå av avgangene du rekker.';
  if (grunn === 'ro') return 'Samme stopp som sist, så anbefalingen ikke hopper.';
  if (grunn === 'tidligst-framme' && a != null) return 'Tidligst framme (' + clkDay(a, ms) + ') av avgangene du rekker.';
  if (grunn === 'tidligst-framme' || grunn === 'første-du-rekker') return 'Første avgang du rekker' + (a != null ? ', framme ' + clkDay(a, ms) : '') + '.';
  return '';
}
