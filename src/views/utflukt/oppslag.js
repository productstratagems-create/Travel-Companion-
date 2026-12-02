/** OPPSLAG: handlinger for å slå opp åpningstiden til et sted som mangler den (nettside, kart, telefon) + råteksten fra kartdata når vi har den men ikke kan tolke den. Ren DOM. */
import { el } from '../pakkerDom.js';

export const OPPSLAG = Object.freeze({ rå: 'Slik står det i kartdata:', nyFane: 'åpner i ny fane', grupper: 'Slå opp åpningstid', visPåKartet: 'Vis på kartet', sted: 'Stedet i kart' });

/** @param lenker [{type,tekst,href}] fra pakker/lenker.js  @param rå ordrett åpningstidstekst eller null  @returns element eller null når det ikke er noe å vise */
export function byggOppslag(doc, lenker, rå) {
  const l = Array.isArray(lenker) ? lenker : [];
  if (!l.length && !rå) return null;
  const knapper = l.map(x => { const ekstern = x.type !== 'telefon'; return el(doc, 'a', { class: `uf-lenkeknapp uf-lenkeknapp--${x.type}`, href: x.href, text: x.tekst, ...(ekstern ? { target: '_blank', rel: 'noopener noreferrer' } : {}), 'aria-label': ekstern ? `${x.tekst} (${OPPSLAG.nyFane})` : x.tekst }); });
  return el(doc, 'div', { class: 'uf-oppslag', role: 'group', 'aria-label': OPPSLAG.grupper }, rå ? el(doc, 'p', { class: 'uf-oppslag-rå' }, `${OPPSLAG.rå} `, el(doc, 'q', { text: rå })) : null, knapper.length ? el(doc, 'div', { class: 'uf-oppslag-knapper' }, knapper) : null);
}

/** STEDET I KART: «Vis på kartet» (bytter til appens kart med stedet i fokus) + «Åpne i kartapp» (ekstern lenke). Opplevelse og lunsj deler den, på raden og i arket.
 *  Bare det vi har: uten koordinat finnes ingen «Vis på kartet», uten lenke ingen kartapp-knapp, og uten begge returneres null. @param x { navn, koordinat, kartLenke }  @param onKart () => void */
export function byggStedHandlinger(doc, x, onKart) {
  const vis = x && x.koordinat && Number.isFinite(x.koordinat.lat) && Number.isFinite(x.koordinat.lon) && onKart, lenke = x && x.kartLenke;
  if (!vis && !lenke) return null;
  const knapp = vis ? el(doc, 'button', { type: 'button', class: 'uf-lenkeknapp uf-lenkeknapp--stedvis', text: OPPSLAG.visPåKartet, 'aria-label': `${OPPSLAG.visPåKartet}: ${x.navn}` }) : null; if (knapp) knapp.addEventListener('click', () => onKart());
  const a = lenke ? el(doc, 'a', { class: 'uf-lenkeknapp uf-lenkeknapp--sted', href: lenke.href, text: lenke.tekst, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${lenke.tekst}: ${x.navn} (${OPPSLAG.nyFane})` }) : null;
  return el(doc, 'div', { class: 'uf-sted-handlinger', role: 'group', 'aria-label': OPPSLAG.sted }, el(doc, 'div', { class: 'uf-oppslag-knapper' }, [knapp, a].filter(Boolean)));
}
