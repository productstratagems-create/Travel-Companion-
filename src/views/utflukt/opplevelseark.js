/** DETALJARK for én opplevelse i turen (leveranse 1). Ren DOM. Viser først det appen alt vet (type, kilde, gange, åpning, opphold) og fyller inn
 *  kreditert bilde + Wikipedia-ingress når `berik` (hentBerikelse) svarer. Svikter henting, står det som er kjent — arket tomt for ingress sier det ikke som feil. */
import { el } from '../pakkerDom.js';
import { ikon } from './ikoner.js';
import { smilefjesSvg } from '../../smilefjesVisning.js';
import { byggOppslag, byggStedHandlinger } from './oppslag.js';

export const OA = Object.freeze({ lukk: 'Lukk', gange: m => `${m} min å gå`, gangeFra: (m, fra) => `${m} min å gå fra ${fra}`, opphold: m => `ca. ${m} min der (et anslag)`, lesMer: 'Les mer på Wikipedia', laster: 'Henter bilde og tekst …',
  ingenTekst: 'Vi har ikke mer tekst om stedet.', åpning: { åpen: 'Åpent når du kommer', ukjent: 'Åpningstid ukjent – sjekk før du drar', stengt: 'Stengt når du kommer' }, kilde: 'Kilde' });
const klokke = ms => { try { return new Date(ms).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Oslo' }); } catch { return ''; } };

/** @param o turmodellens `tidslinje[].opplevelse`  @param h { onLukk, onKart (stedet i kart; arket lukkes først), berik: (o)=>Promise<{ingress,bilde}|null> }  @returns { lukk(), ferdig: Promise } */
export function byggOpplevelseArk(doc, rot, o, h) {
  rot.querySelector('#uf-ark')?.remove();
  const å = o.åpning, ånøkkel = å && (å.status === 'åpen' || å.status === 'stengt') ? å.status : 'ukjent';
  const bildeBoks = el(doc, 'div', { class: 'uf-ark-bilde', 'data-tilstand': 'laster' }), tekstBoks = el(doc, 'p', { class: 'uf-ark-ingress', text: OA.laster, 'aria-live': 'polite' });
  const lukk = el(doc, 'button', { type: 'button', class: 'uf-rundknapp uf-ark-lukk', id: 'uf-ark-lukk', 'aria-label': OA.lukk }, ikon(doc, 'tilbake'));
  const fakta = [['stjerne', o.etikett], o.gåMin != null ? ['gange', o.gåFra ? OA.gangeFra(o.gåMin, o.gåFra) : OA.gange(o.gåMin)] : null, o.oppholdMin ? ['klokke', OA.opphold(o.oppholdMin)] : null,
    ['klokke', OA.åpning[ånøkkel] + (ånøkkel === 'åpen' && å.åpenTil ? ` (til ${klokke(å.åpenTil)})` : '')]].filter(Boolean);
  // Spisested fra Mattilsynet (v1.218.683): smilefjeset som skiltet, med tilsynsdato. Utflukts egne ark har ikke feltet og er uendret.
  const smil = o.smilefjes ? el(doc, 'p', { class: 'uf-ark-smil' }) : null;
  if (smil) { smil.innerHTML = smilefjesSvg(o.smilefjes, 28); smil.append(' ', el(doc, 'span', { text: o.smilefjes.tekst })); }
  const kilder = el(doc, 'p', { class: 'uf-liten uf-ark-kilde', text: o.fakta.length ? `${OA.kilde}: ${o.fakta.join(' · ')}` : null });
  const lenke = el(doc, 'div', { class: 'uf-ark-lenker' });
  const ark = el(doc, 'section', { class: 'uf-ark', id: 'uf-ark', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'uf-ark-tittel' }, bildeBoks, lukk,
    el(doc, 'div', { class: 'uf-ark-innhold' }, el(doc, 'h3', { id: 'uf-ark-tittel', class: 'uf-ark-tittel', text: o.navn }),
      el(doc, 'ul', { class: 'uf-meta uf-meta--detalj' }, fakta.map(([i, t]) => el(doc, 'li', {}, el(doc, 'span', { class: 'uf-meta-ikon' }, ikon(doc, i)), ' ', t))), ...(smil ? [smil] : []), tekstBoks, lenke, byggStedHandlinger(doc, o, h.onKart ? () => { lukkArk(); h.onKart(); } : null), byggOppslag(doc, o.lenker, null), kilder));
  const lukkArk = () => { ark.remove(); doc.removeEventListener('keydown', esc); if (h.onLukk) h.onLukk(); };
  const esc = e => { if (e.key === 'Escape') lukkArk(); };
  lukk.addEventListener('click', lukkArk); doc.addEventListener('keydown', esc);
  rot.append(ark); lukk.focus();
  const ferdig = Promise.resolve(h.berik ? h.berik(o) : null).catch(() => null).then(b => {
    if (!ark.isConnected) return;
    const bi = b && b.bilde, ing = b && b.ingress;
    bildeBoks.setAttribute('data-tilstand', bi ? 'bilde' : 'ingen');
    if (bi) { bildeBoks.append(el(doc, 'img', { src: bi.url, alt: o.navn, loading: 'lazy', referrerpolicy: 'no-referrer' }), el(doc, 'span', { class: 'uf-bilde-kreditt', text: `Foto: ${bi.fotograf}, ${bi.lisens}` })); }
    tekstBoks.textContent = ing && ing.tekst ? ing.tekst : OA.ingenTekst;
    if (ing && ing.url) lenke.append(el(doc, 'a', { href: ing.url, target: '_blank', rel: 'noopener noreferrer', class: 'uf-knapp', text: OA.lesMer }));
    if (bi && bi.side) lenke.append(el(doc, 'a', { href: bi.side, target: '_blank', rel: 'noopener noreferrer', class: 'uf-liten', text: 'Om bildet' }));
  });
  return { lukk: lukkArk, ferdig };
}
