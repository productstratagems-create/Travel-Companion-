/** OPPSLAG: handlinger for å slå opp åpningstiden til et sted som mangler den (nettside, kart, telefon) + råteksten fra kartdata når vi har den men ikke kan tolke den. Ren DOM. */
import { el } from '../pakkerDom.js';

export const OPPSLAG = Object.freeze({ rå: 'Slik står det i kartdata:', nyFane: 'åpner i ny fane', grupper: 'Slå opp åpningstid' });

/** @param lenker [{type,tekst,href}] fra pakker/lenker.js  @param rå ordrett åpningstidstekst eller null  @returns element eller null når det ikke er noe å vise */
export function byggOppslag(doc, lenker, rå) {
  const l = Array.isArray(lenker) ? lenker : [];
  if (!l.length && !rå) return null;
  const knapper = l.map(x => { const ekstern = x.type !== 'telefon'; return el(doc, 'a', { class: `uf-lenkeknapp uf-lenkeknapp--${x.type}`, href: x.href, text: x.tekst, ...(ekstern ? { target: '_blank', rel: 'noopener noreferrer' } : {}), 'aria-label': ekstern ? `${x.tekst} (${OPPSLAG.nyFane})` : x.tekst }); });
  return el(doc, 'div', { class: 'uf-oppslag', role: 'group', 'aria-label': OPPSLAG.grupper }, rå ? el(doc, 'p', { class: 'uf-oppslag-rå' }, `${OPPSLAG.rå} `, el(doc, 'q', { text: rå })) : null, knapper.length ? el(doc, 'div', { class: 'uf-oppslag-knapper' }, knapper) : null);
}
