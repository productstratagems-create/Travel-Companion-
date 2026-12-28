/** SPISESTEDARK (lunsjen i turen). Ren DOM, samme bunnark som opplevelsene (`.uf-ark*`). Viser bare det vi vet: type/kjøkken, gange, åpningstid (status + kartdata-tekst ordrett),
 *  egenskaper, adresse og handlinger (nettside, kart, ring). Felt vi ikke har utelates; aldri en rad med «ukjent» for hvert manglende felt. Kilde: OpenStreetMap / Geoapify. */
import { el } from '../pakkerDom.js';
import { ikon } from './ikoner.js';
import { byggOppslag, byggStedHandlinger } from './oppslag.js';

export const MA = Object.freeze({ lukk: 'Lukk', kilde: 'Kilde: OpenStreetMap / Geoapify', gangeFra: (m, fra) => (fra ? `${m} min å gå fra ${fra}` : `${m} min å gå`), opphold: m => `ca. ${m} min der (et anslag)`,
  åpning: { åpen: 'Åpent hele lunsjen', ukjent: 'Åpningstid ukjent – sjekk før du drar', stengt: 'Stengt når du kommer' } });
const klokke = iso => { try { return new Date(iso).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo' }); } catch { return ''; } };

/** @param s turmodellens `tidslinje[].sted`  @param h { onLukk, onKart } @returns { lukk() } */
export function byggMatArk(doc, rot, s, h = {}) {
  rot.querySelector('#uf-ark')?.remove();
  const å = s.åpning || {}, nøkkel = å.status === 'åpen' || å.status === 'stengt' ? å.status : 'ukjent';
  const åpningTekst = MA.åpning[nøkkel] + (nøkkel === 'åpen' && å.åpenTil ? ` (til ${klokke(å.åpenTil)})` : '');
  const fakta = [s.type ? ['kopp', s.type] : null, s.gåMin != null ? ['gange', MA.gangeFra(s.gåMin, s.gåFra)] : null, s.oppholdMin ? ['klokke', MA.opphold(s.oppholdMin)] : null, ['klokke', åpningTekst], s.adresse ? ['pin', s.adresse] : null].filter(Boolean);
  const lukk = el(doc, 'button', { type: 'button', class: 'uf-rundknapp uf-ark-lukk uf-ark-lukk--flyt', id: 'uf-ark-lukk', 'aria-label': MA.lukk }, ikon(doc, 'tilbake'));
  const ark = el(doc, 'section', { class: 'uf-ark', id: 'uf-ark', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'uf-ark-tittel' }, lukk,
    el(doc, 'div', { class: 'uf-ark-innhold' }, el(doc, 'h3', { id: 'uf-ark-tittel', class: 'uf-ark-tittel', text: s.navn || 'Lunsj' }),
      el(doc, 'ul', { class: 'uf-meta uf-meta--detalj' }, fakta.map(([i, t]) => el(doc, 'li', {}, el(doc, 'span', { class: 'uf-meta-ikon' }, ikon(doc, i)), ' ', t))),
      s.hvorfor && s.hvorfor.length ? el(doc, 'ul', { class: 'uf-egenskaper uf-hvorfor', 'aria-label': 'Om lunsjstedet' }, s.hvorfor.map(t => el(doc, 'li', { class: 'uf-egenskap', text: t }))) : null,
      s.egenskaper && s.egenskaper.length ? el(doc, 'ul', { class: 'uf-egenskaper', 'aria-label': 'Egenskaper' }, s.egenskaper.map(t => el(doc, 'li', { class: 'uf-egenskap', text: t }))) : null,
      byggStedHandlinger(doc, s, h.onKart ? () => { lukkArk(); h.onKart(); } : null), byggOppslag(doc, s.lenker, å.rå), el(doc, 'p', { class: 'uf-liten uf-ark-kilde', text: MA.kilde })));
  const lukkArk = () => { ark.remove(); doc.removeEventListener('keydown', esc); if (h.onLukk) h.onLukk(); };
  const esc = e => { if (e.key === 'Escape') lukkArk(); };
  lukk.addEventListener('click', lukkArk); doc.addEventListener('keydown', esc); rot.append(ark); lukk.focus();
  return { lukk: lukkArk };
}
