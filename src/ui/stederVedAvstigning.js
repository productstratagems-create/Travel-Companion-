/**
 * STEDER VED AVSTIGNINGEN (v1.218.706). «Hvorfor»-valget (bar, kaffe, mat …) viser hva som finnes der den anbefalte turen går av — ingen rangering, ingen dom om «beste».
 * Ren: tar det som er hentet (`stederVedStopp`) og sier det i ord. «Henter», «ingen funnet» og «kunne ikke hente» sies hver for seg (AGENTS.md: si hva du ikke vet).
 */
import { STEDSGRUPPER } from '../stedsgrupper.js';
import { esc } from './fmt.js';

export const AV_HENT_MAKS = 3;   // aldri flere hentinger enn dette per tegning (ingen spørring vokser med tettheten)

/** Avstigningen vi kan slå opp: navn + koordinater, ellers null (da hentes og vises ingenting). */
export const avstigningAnker = av => (av && av.navn && Number.isFinite(av.lat) && Number.isFinite(av.lon) ? { id: av.stoppId || ('av:' + av.navn), name: av.navn, lat: av.lat, lon: av.lon } : null);

/** Antall per valgt gruppe i valgt rekkefølge: [{ kort, n }]. Ren. */
export function tallPerGruppe(steder, valgte) {
  return STEDSGRUPPER.filter(g => (valgte || []).includes(g.id)).map(g => ({ kort: g.kort, n: (steder || []).filter(s => s.gruppe === g.id).length }));
}

/** Linja under anbefalingen. `v`: svaret fra hentingen (null = ikke hentet ennå). Tom streng når ingenting er valgt eller avstigningen er ukjent. */
export function stederVedAvstigningHtml({ anker, valgte, v }) {
  if (!anker || !(valgte || []).length) return '';
  const ved = ' ved ' + esc(anker.name);
  if (!v) return '<div class="at-filter at-steder-av">✦ henter steder' + ved + ' …</div>';
  if (v.status === 'feil') return '<div class="at-filter at-steder-av">✦ kunne ikke hente steder' + ved + (v.grunn ? ' (' + esc(v.grunn) + ')' : '') + '</div>';
  const tall = tallPerGruppe(v.steder, valgte).filter(x => x.n > 0);
  if (!tall.length) return '<div class="at-filter at-steder-av">✦ ingen ' + esc(valgte.length ? tallPerGruppe([], valgte).map(x => x.kort).join(' / ') : '') + ' funnet' + ved + ' i OpenStreetMap</div>';
  return '<div class="at-filter at-steder-av">✦' + ved + ': ' + tall.map(x => esc(x.kort) + ' ' + x.n).join(' · ') + (v.delvis ? ' · noen grupper kunne ikke hentes' : '') + '</div>';
}
