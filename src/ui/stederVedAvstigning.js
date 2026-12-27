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
  const ved = ' ved ' + esc(anker.name), ve = ved;
  const uten = utenTallTekst(v, valgte, ve);
  if (uten) return '<div class="at-filter at-steder-av">✦ ' + uten + '</div>';
  const tall = tallPerGruppe(v.steder, valgte).filter(x => x.n > 0);
  return '<div class="at-filter at-steder-av">✦' + ved + ': ' + tall.map(x => esc(x.kort) + ' ' + x.n).join(' · ') + (v.delvis ? ' · noen grupper kunne ikke hentes' : '') + '</div>';
}

/** Ordene når hentingen ikke ga tall — én definisjon for linja over lista og panelet (v1.218.707). `ved` er allerede escapet. null = ingenting å si (ok med tall). */
export function utenTallTekst(v, valgte, ved) {
  if (!v) return 'henter steder' + ved + ' …';
  if (v.status === 'feil') return 'kunne ikke hente steder' + ved + (v.grunn ? ' (' + esc(v.grunn) + ')' : '');
  if (!tallPerGruppe(v.steder, valgte).some(x => x.n > 0)) return 'ingen ' + esc(tallPerGruppe([], valgte).map(x => x.kort).join(' / ')) + ' funnet' + ved + ' i OpenStreetMap';
  return null;
}

/**
 * «HVORFOR»-PANELETS EGET SVAR (v1.218.707). Trykker du en chip, skal noe skje i panelet: tall ved stoppet du står ved, hva som gikk galt, og en knapp som viser stedene på kartet
 * (markører tegnes først fra zoom 16). Ingenting valgt: sier hva valget gjør. Ren.
 */
export function stederPanelStatusHtml({ valgte = [], v = null, anker = null, avLinje = '' } = {}) {
  if (!valgte.length) return '<p class="auto-steder-status">Velg hva du leter etter, så viser vi hva som finnes ved ankomststedet og langs turen.</p>';
  // v1.218.736: stedene gjelder ankomststedet og turen — ukjent ankomststed sies, i stedet for tall fra et annet stopp.
  if (!anker) return '<p class="auto-steder-status">Velg en retning, så viser vi steder ved ankomststedet og langs turen.</p>' + avLinje;
  const ved = ' ved ' + esc(anker.name);
  const uten = utenTallTekst(v, valgte, ved);
  if (uten) return '<p class="auto-steder-status">' + uten + '</p>' + avLinje;
  const tallTekst = steder => tallPerGruppe(steder, valgte).filter(x => x.n > 0).map(x => esc(x.kort) + ' ' + x.n).join(' · ');
  const alle = v.steder || [], vedS = alle.filter(p => p.rolle !== 'langs'), langs = alle.filter(p => p.rolle === 'langs');
  const del = [];
  if (vedS.length) del.push('Ved ' + esc(anker.name) + ': ' + tallTekst(vedS));
  if (langs.length) del.push('Langs turen: ' + tallTekst(langs));
  return '<p class="auto-steder-status">' + del.join(' · ') + (v.delvis ? ' · noen grupper kunne ikke hentes' : '')
    + ' <button type="button" class="auto-fra-knapp" data-steder-kart="1">vis på kartet</button></p>' + avLinje;
}
