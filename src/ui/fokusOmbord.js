/**
 * FOKUSVISNING: OMBORD-KORTET (v1.218.646). Samme tre plasser som handlingskortet (hvilket tog / hero / støtte), men for deg som SITTER PÅ: hero = når du går av, støtte = hvor, og hva som skjer etterpå.
 * Tallene er Underveis' egne (`underveisStatus`, src/ombordStatus.js): «Av ved X» når appen kjenner målet ditt, ellers ærlig «Siste stopp X» — appen vet ikke hvor DU skal av uten et kjent mål.
 * «Så …» (bytte eller gange etter avstigningen) står bare når appen har sett reisen som anbefalte akkurat dette stoppet (src/avstigningsanbefaling.js, `slåOppEtter`); ellers står ingenting.
 * Ingen opplysning står to ganger: neste stopp vises bare når det ikke ER avstigningen. Presentasjon av det appen vet — ingen ny regel. Ren.
 */
import { esc, clk, varighetTekst } from './fmt.js';
import { linjemerke } from './linjemerke.js';
import { underveisStatus } from '../ombordStatus.js';
import { stoppIgjenTekst } from './stoppOrd.js';
import { stopKey } from '../stopId.js';

/** @param {{k:object, nå:number, ofte?:string[], etter?:{stopp:{name:string}, gangMin:number|null, bytte:{kode:string,front:string}|null, slutt:boolean}|null}} o */
export function fokusOmbordHtml({ k, nå, ofte = [], etter = null } = {}) {
  const st = k ? underveisStatus({ k, nå, ofte }) : null;
  if (!st || !st.av) return '';
  const sj = (k.call && k.call.serviceJourney) || {}, linje = sj.line || {}, pres = linje.presentation || {};
  const min = Math.max(0, Math.round((st.av.at - nå) / 60000));
  const kjent = !st.av.sluttstopp;
  const hero = min < 1 ? '<b>' + (kjent ? 'gå av nå' : 'siste stopp nå') + '</b>'
    : '<small>' + (kjent ? 'gå av om' : 'siste stopp om') + '</small><b>' + min + '</b><small>min</small>';
  const nesteEgen = st.neste && stopKey(st.neste.name) !== stopKey(st.av.name);
  const igjen = st.av.stoppIgjen > 1 ? stoppIgjenTekst(st.av.stoppIgjen) : '';
  const så = etter && etter.stopp && stopKey(etter.stopp.name) === stopKey(st.av.name) ? sTekst(etter) : '';
  return '<section class="fokus-ombord" data-fase="ombord" aria-label="Du sitter på">'
    + '<div class="fh-linje" data-el="tog">' + linjemerke({ kode: linje.publicCode || k.linje, farge: pres.colour || k.farge, tekst: pres.textColour, linjeId: linje.id, modus: linje.transportMode, logo: false })
    + '<span class="fh-retning">mot ' + esc(k.front || '') + '</span></div>'
    + '<div class="fh-tall" data-el="hero">' + hero + '</div>'
    + '<div class="fh-rad"><span class="fh-ledd" data-el="av"><b>' + esc(st.av.name) + '</b> ' + esc(clk(st.av.at)) + (igjen ? ' · ' + esc(igjen) : '') + '</span>'
    + (nesteEgen ? '<span class="fh-ledd" data-el="neste">neste: ' + esc(st.neste.name) + '</span>' : '') + '</div>'
    + (så ? '<div class="fh-av" data-el="så">' + esc(så) + '</div>' : '')
    + '</section>';
}

/** «Så …»: bytte (linje, retning, gange mellom) eller gange til målet. Tom når mønsteret ikke sier noe. Ren. */
export function sTekst(e) {
  if (!e) return '';
  const gang = e.gangMin ? varighetTekst(e.gangMin) + ' gange' : '';
  if (e.bytte) {
    const b = 'bytt til ' + [e.bytte.kode, e.bytte.front ? 'mot ' + e.bytte.front : ''].filter(Boolean).join(' ');
    return 'Så: ' + b.trim() + (gang ? ' · ' + gang : '');
  }
  return e.slutt && gang ? 'Så: ' + gang + ' til målet' : '';
}
