/**
 * VED MÅLET (v1.218.713). Det samme spørsmålet som Underveis' «Fremme ved» svarer på — hva er det ved stedet jeg skal til — men tidlig: i Reisekort, så snart avstigningen er kjent.
 * Ren (HTML-strenger) + ett lite bunnark (DOM via `doc`). Gjenbruker `utenTallTekst` (ordene for henter/ingen/feil) og `værLinjeTekst`; ingen egen kilde.
 */
import { STEDSGRUPPER } from '../stedsgrupper.js';
import { esc, varighetTekst } from './fmt.js';
import { utenTallTekst, tallPerGruppe } from './stederVedAvstigning.js';
import { værLinjeTekst } from './værLinje.js';

export const RADER_PER_GRUPPE = 3;
export const GÅ_M_PER_MIN = 80;
export const gåMin = m => Math.max(1, Math.round(m / GÅ_M_PER_MIN));

/** Rad-markup for ett sted: emoji, navn, «N min å gå». Trykk åpner arket (`data-ved-sted` = indeks i listen). */
export function stedRadHtml(s, i) {
  const g = STEDSGRUPPER.find(x => x.id === s.gruppe);
  return '<button type="button" class="vm-rad" data-ved-sted="' + i + '"><span class="vm-ikon" aria-hidden="true">' + (g ? g.emoji : '•') + '</span><span class="vm-navn">' + esc(s.name) + '</span><span class="vm-gå">' + varighetTekst(gåMin(s.dist || 0)) + ' å gå</span></button>';
}
/** Stedene som vises (de nærmeste per valgt gruppe, i valgt rekkefølge) — én liste, også det arket slår opp i. */
export function synligeSteder(steder, valgte) {
  return STEDSGRUPPER.filter(g => (valgte || []).includes(g.id)).flatMap(g => (steder || []).filter(s => s.gruppe === g.id).slice(0, RADER_PER_GRUPPE));
}
/** Seksjonen «Ved <mål>»: værlinje (om kjent), så raden for hvert sted, ellers ordene fra `utenTallTekst`. Tom uten anker eller valgte grupper. */
export function vedMåletHtml({ anker, valgte, v, vær = null, ankomstIso = null }) {
  if (!anker || !(valgte || []).length) return '';
  const ved = ' ved ' + esc(anker.name), uten = utenTallTekst(v, valgte, ved);
  const vl = værLinjeTekst(vær, ankomstIso);
  const hode = '<div class="vm-hode">Ved ' + esc(anker.name) + '</div>' + (vl ? '<div class="vm-vær">' + esc(vl) + '</div>' : '');
  if (uten) return '<section class="vm" aria-label="Ved målet">' + hode + '<p class="auto-steder-status">' + uten + '</p></section>';
  const liste = synligeSteder(v.steder, valgte);
  return '<section class="vm" aria-label="Ved målet">' + hode + '<div class="vm-rader">' + liste.map(stedRadHtml).join('') + '</div>'
    // «bar 19» fjernet (v1.218.722): et rest-tall uten handling. Bare «ikke hentet» står igjen (si hva du ikke vet).
    + (v.delvis ? '<p class="auto-steder-status">noen grupper kunne ikke hentes</p>' : '') + '</section>';
}
/** TRINN 1 (v1.218.719): halvlinja på avgangsraden, «☕ 4 · 🍽 2». BARE fra cachen — aldri en henting (ingen spørring som vokser med antall rader). Tom streng når svaret ikke er kjent, er feil/tomt, eller ingen grupper er valgt. */
export function radStederTekst(ank, valgte, cacheFn) {
  if (!ank || !ank.id || !Number.isFinite(ank.lat) || !Number.isFinite(ank.lon) || !(valgte || []).length) return '';
  const v = cacheFn({ id: ank.id, lat: ank.lat, lon: ank.lon }, valgte);
  if (!v || v.status === 'feil') return '';
  const tall = tallPerGruppe(v.steder, valgte).filter(x => x.n > 0);
  const g = id => (STEDSGRUPPER.find(x => x.kort === id) || {});
  return tall.map(x => (g(x.kort).emoji || '') + ' ' + x.n).join(' · ');
}
/** Kartlenke for ett sted — en vanlig lenke, ingen sporing. */
export const kartLenke = s => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.name + ' ' + (+s.lat.toFixed(5)) + ',' + (+s.lon.toFixed(5)));
/** Bunnark for ett sted: navn, type, «N min å gå fra <mål>», «åpne i kartapp». Lukkes av Lukk, Esc og trykk utenfor; fokus tilbake til `tilbake`. Åpningstid og telefon står bare når kilden har dem. */
export function åpneStedArk(doc, s, fra, tilbake) {
  const gammel = doc.getElementById('vm-bakgrunn'); if (gammel) gammel.remove();
  const g = STEDSGRUPPER.find(x => x.id === s.gruppe);
  const bakgrunn = doc.createElement('div'); bakgrunn.className = 'takk-bakgrunn'; bakgrunn.id = 'vm-bakgrunn';
  const ark = doc.createElement('div'); ark.className = 'takk-ark'; ark.setAttribute('role', 'dialog'); ark.setAttribute('aria-modal', 'true'); ark.setAttribute('aria-labelledby', 'vm-tittel'); ark.tabIndex = -1;
  ark.innerHTML = '<div class="takk-topp"><strong id="vm-tittel">' + esc(s.name) + '</strong></div><div class="takk-innhold"><p class="takk-gir">' + (g ? g.emoji + ' ' + esc(g.label) + ' · ' : '') + varighetTekst(gåMin(s.dist || 0)) + ' å gå fra ' + esc(fra) + ' (' + Math.round(s.dist || 0) + ' m)</p>'
    + (s.hours && s.hours.label ? '<p class="takk-gir">' + esc(s.hours.label) + '</p>' : '') + '<a class="takk-lenke" href="' + esc(kartLenke(s)) + '" target="_blank" rel="noopener noreferrer">åpne i kartapp</a></div><button type="button" class="takk-lukk" data-vm-lukk="1">Lukk</button>';
  const lukk = () => { bakgrunn.remove(); doc.removeEventListener('keydown', esc2, true); if (tilbake && tilbake.focus) try { tilbake.focus(); } catch { /* */ } };
  const esc2 = e => { if (e.key === 'Escape') { e.stopPropagation(); lukk(); } };
  bakgrunn.addEventListener('click', e => { if (e.target === bakgrunn || (e.target.closest && e.target.closest('[data-vm-lukk]'))) lukk(); });
  bakgrunn.append(ark); doc.body.append(bakgrunn); doc.addEventListener('keydown', esc2, true);
  try { ark.focus(); } catch { /* */ }
  return { lukk };
}
