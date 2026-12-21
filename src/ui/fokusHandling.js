/**
 * FOKUSVISNING: HANDLINGSBOKSEN (v1.218.639). «Din neste avgang» — det brukeren skal GJØRE, ikke et kort å lese (docs/fokusvisning.md).
 *
 * Bygget av SAMME inndata som anbefalingskortet (`anbefalingKortHtml`): den anbefalte raden, gangtiden og `marginTekst`. «Gå om», «går nå» og
 * «ved stoppet» følger tavleradens egne grener (`gåStort`, `endretSted`), så boksen og kortet aldri sier hvert sitt (tester/fokusHandling.test.js
 * binder tallet i alle grener). «Rekker» står bare når appen kan stå inne for det: usikker margin gir «Usikkert», aldri «Rekker».
 * Presentasjon av det motoren allerede vet — ingen ny regel. Ren.
 */
import { esc, clk, NEDTELLING_MAKS_MIN } from './fmt.js';
import { gåStort, endretSted } from './tavleRad.js';
import { linjemerke } from './linjemerke.js';
import { margeTone } from './anbefalingKort.js';
import { plattformTekst } from '../bytte.js';
import { kaiKode } from '../api/kaiKode.js';

/** Statusordet øverst: bare det appen kan stå inne for. */
export function fokusStatus(x, margin) {
  if (x.innstilt) return { tekst: 'Innstilt', klasse: 'fh-ikke' };
  if (!x.rekker) return { tekst: 'Rekker ikke', klasse: 'fh-ikke' };
  if (margin && margin.tone === 'usikker') return { tekst: 'Usikkert om du rekker', klasse: 'fh-usikker' };
  if (margin && margin.tone === 'stram') return { tekst: 'Rekker — stramt', klasse: 'fh-stram' };
  return { tekst: 'Rekker', klasse: 'fh-ok' };
}

/** @param {{a:object, gang?:{mins:number,målt?:boolean,ved?:boolean}|null, margin?:object|null, nå:number}} o */
export function fokusHandlingHtml({ a, gang = null, margin = null, nå }) {
  if (!a || !a.rad) return '';
  const x0 = a.rad;
  const e = endretSted(x0, nå);   // endret avgangssted: samme grunnlag som raden (avgang, gå om; sporet kjenner vi ikke der)
  const x1 = e ? { ...x0, ms: e.går, gåOm: e.gåOm, rekker: true } : x0;
  const x = gang && Number.isFinite(gang.mins) ? { ...x1, gang: gang.mins, gangVed: gang.ved === true, gangCa: gang.målt === false } : x1;
  const l = (x.d && x.d.lines && x.d.lines[0]) || {};
  const min = Math.floor((x.ms - nå) / 60_000);
  const st = fokusStatus(x, margin);
  const medAnk = !!(x.ank && Number.isFinite(x.ank.ms) && !x.innstilt);
  const spor = !e && x.call && x.call.quay && (x.call.quay.publicCode || kaiKode(x.call.quay.id));
  const sporTekst = spor ? plattformTekst(spor, l.mode) : null;
  const fra = e ? e.navn : ((x.call && x.call._fra && x.call._fra.name) || x.herNavn || '');

  // DET STORE TALLET: tavleradens egne grener (én definisjon).
  let stor = '';
  if (!x.innstilt) {
    if (gåStort(x) && x.gangVed) stor = min < 1 ? '<b>går nå</b>' : '<small>går om</small><b>' + min + '</b><small>min</small>';
    else if (gåStort(x)) stor = x.gåOm <= 0 ? '<b>gå nå</b>' : '<small>gå om</small><b>' + x.gåOm + '</b><small>min</small>';
    else if (min >= NEDTELLING_MAKS_MIN) stor = '<b>' + esc(clk(x.ms)) + '</b>';
    else stor = min < 1 ? '<b>nå</b>' : '<small>avgang om</small><b>' + min + '</b><small>min</small>';
  }
  const m = margin ? margeTone(margin.tone, margin.min, margin.ved).tekst : '';
  const gangTekst = gang && Number.isFinite(gang.mins) && !gang.ved ? (gang.målt === false ? 'ca. ' : '') + gang.mins + ' min å gå' : '';

  return '<section class="fokus-handling" aria-label="Din neste avgang">'
    + '<div class="fh-topp"><span class="fh-tittel">Din neste avgang</span><span class="fh-status ' + st.klasse + '">' + esc(st.tekst) + '</span></div>'
    + '<div class="fh-linje">' + linjemerke({ kode: l.code, farge: l.colour, tekst: l.tekst, linjeId: l.id, modus: l.mode }) + '<span class="fh-retning">mot ' + esc((x.d && x.d.frontText) || '') + '</span></div>'
    + (stor ? '<div class="fh-tall">' + stor + '</div>' : '')
    + '<div class="fh-rad"><span class="fh-ledd">Avgang <b>' + esc(clk(x.ms)) + '</b></span>'
    + (fra ? '<span class="fh-ledd">Gå til <b>' + esc(fra) + '</b>' + (gangTekst ? ' · ' + esc(gangTekst) : '') + '</span>' : '')
    + (sporTekst ? '<span class="fh-ledd"><b>' + esc(sporTekst) + '</b></span>' : '') + '</div>'
    + (medAnk || m ? '<div class="fh-rad fh-sek">' + (medAnk ? '<span class="fh-ledd">Ankomst <b>' + esc(clk(x.ank.ms)) + '</b>' + (x.ank.navn ? ' · ' + esc(x.ank.navn) : '') + '</span>' : '') + (m ? '<span class="fh-ledd">' + esc(m) + '</span>' : '') + '</div>' : '')
    + '</section>';
}
