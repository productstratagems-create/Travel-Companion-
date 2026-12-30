/**
 * FOKUSVISNING: HANDLINGSBOKSEN (v1.218.639). «Din neste avgang» — det brukeren skal GJØRE, ikke et kort å lese (docs/fokusvisning.md).
 *
 * Bygget av SAMME inndata som anbefalingskortet (`anbefalingKortHtml`): den anbefalte raden, gangtiden og `marginTekst`. «Gå om», «går nå» og
 * «ved stoppet» følger tavleradens egne grener (`gåStort`, `endretSted`), så boksen og kortet aldri sier hvert sitt (tester/fokusHandling.test.js
 * binder tallet i alle grener). «Rekker» står bare når appen kan stå inne for det: usikker margin gir «Usikkert», aldri «Rekker».
 * Presentasjon av det motoren allerede vet — ingen ny regel. Ren.
 *
 * KONTEKSTSTYRT (v1.218.645, docs/fokusvisning.md): kortet har tre faste plasser (hvilket tog / hero / støtte), og HVER opplysning står bare i de fasene den svarer på et spørsmål brukeren har —
 * `KORT_ELEMENTER` er den ene tabellen. Vet appen lite om konteksten (fase «orienterer»), står mest: du trenger hjelp til å velge. Statusord står bare ved AVVIK (usikkert / rekker ikke / innstilt);
 * i normaltilstand bærer heroen («gå nå», «gå om N») både handlingen og marginen. Ingen opplysning står to ganger (test).
 */
import { esc, clk, clkDay, dayPrefix, NEDTELLING_MAKS_MIN, fmtMins } from './fmt.js';
import { gåStort, endretSted, avgangMs, retningChipHtml } from './tavleRad.js';
import { linjemerke } from './linjemerke.js';
import { grunnTekst } from './grunnTekst.js';
import { plattformTekst } from '../bytte.js';
import { kaiKode } from '../api/kaiKode.js';

/** Faser kortet kjenner. '' (ingen påstand) og «orienterer» er samme: appen vet ikke hvor du er i reisen → mest informasjon. `ombord` har eget kort (skive 2) og gir ingen boks her. */
export const KORT_FASER = Object.freeze(['orienterer', 'på vei', 'venter']);
export const faseFor = f => (f === 'på vei' || f === 'venter' || f === 'ombord') ? f : 'orienterer';

/**
 * ÉN DEFINISJON av hva som står når. `spørsmål` = det brukeren spør om; hvert element svarer på ÉTT, og to elementer deler aldri spørsmål.
 * `faser` = der spørsmålet er levende. Elementer uten data vises ikke (aldri en tom plass).
 */
export const KORT_ELEMENTER = Object.freeze([
  { id: 'tog',      spørsmål: 'Er dette riktig tog?',                faser: ['orienterer', 'på vei', 'venter'] },
  { id: 'hero',     spørsmål: 'Hva gjør jeg nå, og hvor haster det?', faser: ['orienterer', 'på vei', 'venter'] },
  { id: 'avgang',   spørsmål: 'Hvilken avgang er det?',              faser: ['orienterer', 'på vei', 'venter'] },
  { id: 'sted',     spørsmål: 'Hvor går jeg?',                       faser: ['orienterer', 'på vei'] },
  { id: 'gang',     spørsmål: 'Hvor langt er det?',                  faser: ['orienterer', 'på vei'] },
  { id: 'spor',     spørsmål: 'Hvor på stedet?',                     faser: ['orienterer', 'på vei', 'venter'] },
  { id: 'av',       spørsmål: 'Hvor går jeg av, og når er jeg framme?', faser: ['orienterer'] },
  { id: 'hvorfor',  spørsmål: 'Hvorfor akkurat denne?',              faser: ['orienterer', 'på vei'] },
]);

/** Hvilke elementer som står i fasen (rekkefølge = tabellens). Ren. */
export function kortElementer(fase) {
  const f = faseFor(fase);
  return KORT_ELEMENTER.filter(e => e.faser.includes(f)).map(e => e.id);
}

/** Statusordet — BARE ved avvik: appen sier hva den ikke vet eller ikke kan stå inne for. Normaltilstand: null (heroen sier det). */
export function fokusStatus(x, margin) {
  if (x.innstilt) return { tekst: 'Innstilt', klasse: 'fh-ikke' };
  if (!x.rekker) return { tekst: 'Rekker ikke', klasse: 'fh-ikke' };
  if (margin && margin.tone === 'usikker') return { tekst: 'Usikkert om du rekker', klasse: 'fh-usikker' };
  return null;
}

/** @param {{a:object, gang?:{mins:number,målt?:boolean,ved?:boolean}|null, margin?:object|null, nå:number, fase?:string, av?:{navn:string, ms:number}|null}} o */
export function fokusHandlingHtml({ a, gang = null, margin = null, nå, fase = '', av = null, avUkjent = '', retningMerke = null }) {
  if (!a || !a.rad) return '';
  if (fase === 'ombord') return '';   // eget kort (skive 2); lista under står som før
  const vis = new Set(kortElementer(fase));
  const x0 = a.rad;
  const e = endretSted(x0, nå);   // endret avgangssted: samme grunnlag som raden (avgang, gå om; sporet kjenner vi ikke der)
  const x1 = e ? { ...x0, ms: avgangMs(x0, nå), gåOm: e.gåOm, rekker: true } : x0;
  const x = gang && Number.isFinite(gang.mins) ? { ...x1, gang: gang.mins, gangVed: gang.ved === true, gangCa: gang.målt === false } : x1;
  const l = (x.d && x.d.lines && x.d.lines[0]) || {};
  const min = Math.floor((x.ms - nå) / 60_000);
  const st = fokusStatus(x, margin);
  const spor = !e && x.call && x.call.quay && (x.call.quay.publicCode || kaiKode(x.call.quay.id));
  const sporTekst = spor ? plattformTekst(spor, l.mode) : null;
  const fra = e ? e.navn : ((x.call && x.call._fra && x.call._fra.name) || x.herNavn || '');

  // HEROEN: tavleradens egne grener (én definisjon).
  let stor = '', heroKlokke = false;
  if (!x.innstilt) {
    if (gåStort(x) && x.gangVed) stor = min < 1 ? '<b>går nå</b>' : '<small>går om</small><b>' + min + '</b><small>min</small>';
    // dagen sammen med klokkeslettet når reisen ikke er i dag (v1.218.780)
    else if (min >= NEDTELLING_MAKS_MIN) { stor = (dayPrefix(x.ms, nå) ? '<small>' + esc(dayPrefix(x.ms, nå).trim()) + '</small>' : '') + '<b>' + esc(clk(x.ms)) + '</b>'; heroKlokke = true; }
    else stor = min < 1 ? '<b>nå</b>' : '<small>avgang om</small><b>' + min + '</b><small>min</small>';
  }
  const stram = !st && margin && margin.tone === 'stram';
  // Avgangstiden står bare når den ikke allerede ER heroen (ellers to like tall) og ikke ved innstilt.
  const visAvgang = vis.has('avgang') && !heroKlokke && !x.innstilt;
  const gangTekst = vis.has('gang') && gang && Number.isFinite(gang.mins) && !gang.ved
    ? (fase === 'på vei' ? fmtMins(gang.mins) + ' igjen' : (gang.målt === false ? 'ca. ' : '') + fmtMins(gang.mins) + ' å gå') : '';
  const stedHtml = vis.has('sted') && fra ? '<span class="fh-ledd" data-el="sted"><b>' + esc(fra) + '</b></span>' : '';
  const gangHtml = gangTekst ? '<span class="fh-ledd" data-el="gang">' + esc(gangTekst) + '</span>' : '';
  const sporHtml = vis.has('spor') && sporTekst ? '<span class="fh-ledd" data-el="spor"><b>' + esc(sporTekst) + '</b></span>' : '';
  const avHtml = vis.has('av') && av && av.navn && Number.isFinite(av.ms) && !x.innstilt && x.rekker
    ? '<div class="fh-av" data-el="av"><small>Av</small> <b>' + esc(av.navn) + '</b> <span>' + esc(clkDay(av.ms, x.ms)) + '</span>' + (av.bytte ? ' <small>bytte</small>' : '') + '</div>' : '';
  const avUkjentHtml = !avHtml && avUkjent && vis.has('av') ? '<div class="fh-av-ukjent" data-el="av-ukjent">' + esc(avUkjent) + '</div>' : '';
  // «SE ETTER» (v1.218.784): ved stoppet står plattformen i linja sammen med linjemerket og «mot X» — ÉN linje å lete etter, ikke to rader. Aldri begge steder.
  const sporILinja = faseFor(fase) === 'venter';
  const støtte = stedHtml + gangHtml + (sporILinja ? '' : sporHtml);
  // «Hvorfor akkurat denne?» (v1.218.783): bare når det fantes noe å velge mellom, og bare med ord fra det appen har regnet ut (`grunnTekst`, samme som anbefalingskortets fold).
  const hvorforTekst = vis.has('hvorfor') && a.alternativer && a.alternativer.length ? grunnTekst(a.grunn, { ank: x0.ank && x0.ank.ms, ms: x.ms }) : '';
  const hvorforHtml = hvorforTekst ? '<div class="fh-hvorfor" data-el="hvorfor">' + esc(hvorforTekst) + '</div>' : '';

  return '<section class="fokus-handling" data-fase="' + faseFor(fase) + '" aria-label="Din neste avgang">'
    + (retningMerke && retningMerke.tekst ? '<div class="fh-topp">' + retningChipHtml(retningMerke.tekst, retningMerke.id || '') + '</div>' : '')   // v1.218.776: «alle» retninger → hvert kort sier hva det gjelder, øverst til høyre
    + '<div class="fh-linje' + (sporILinja ? ' fh-se-etter' : '') + '" data-el="tog">' + linjemerke({ kode: l.code, farge: l.colour, tekst: l.tekst, linjeId: l.id, modus: l.mode, logo: false }) + '<span class="fh-retning">mot ' + esc((x.d && x.d.frontText) || '') + '</span>' + (sporILinja ? sporHtml : '')
    + (visAvgang ? '<span class="fh-avgang" data-el="avgang">' + esc(clkDay(x.ms, nå)) + '</span>' : '') + '</div>'
    + (st ? '<div class="fh-status ' + st.klasse + '" data-el="status">' + esc(st.tekst) + '</div>' : '')
    + (stor ? '<div class="fh-tall' + (stram ? ' fh-stram' : '') + '" data-el="hero">' + stor + '</div>' : '')
    + (stor && stram && margin.tekst ? '<div class="fh-margin" data-el="margin">' + esc(margin.tekst) + '</div>' : '')   // gult tall sier hvorfor (v1.218.781)
    + (støtte ? '<div class="fh-rad">' + støtte + '</div>' : '')
    + avHtml + avUkjentHtml
    + hvorforHtml
    + '</section>';
}
