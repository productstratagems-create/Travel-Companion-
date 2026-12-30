/**
 * ANBEFALINGSKORTET (v1.218.423): den anbefalte avgangen øverst i Reisekort, med forklart margin og en begrunnelse. Raden FLYTTES hit fra lista (står ikke to ganger) og er SAMME rad som resten
 * (`tavleRadHtml`, v1.218.425): én visning av en avgang i alle Reisekort-lister. Ren.
 */
import { faseTittel } from '../kontekstFase.js';
import { esc, clkDay, varighetTekst } from './fmt.js';
import { tavleRadHtml, retningChipHtml } from './tavleRad.js';
import { foldAttr } from './fold.js';

/** Ikon og korttekst for marginens tone: én definisjon (summary i lukket fold og ikonet i den åpne raden). Med tall (`min`, fra `marginTekst`): «4 min margin» / «Rekker akkurat»; uten: tonen alene. Stram og usikker viser aldri tall. Ren. */
export function margeTone(tone, min = null, ved = false) {
  if (tone === 'ok') {
    if (ved) return { ikon: '✓', tekst: 'Ved stoppet' };
    if (Number.isFinite(min) && min >= 1) return { ikon: '✓', tekst: varighetTekst(min) + ' margin' };
    if (min === 0) return { ikon: '✓', tekst: 'Rekker akkurat' };
    return { ikon: '✓', tekst: 'God margin' };
  }
  return tone === 'stram' ? { ikon: '!', tekst: 'Stram margin' } : { ikon: '?', tekst: 'Usikker margin' };
}

/**
 * @param {object} o { a: velgAnbefalt-resultat, i: data-i for raden, margin: marginTekst, nå, gang: {mins, målt}|null (gangen til stoppet raden går fra) }
 */
export function anbefalingKortHtml({ a, i, margin, nå, meld, gang = null, fase = '', tittel = '', avUkjent = '' }) {   // tittel: «Neste du rekker» når det ikke finnes en felles destinasjon å anbefale mot (v1.218.746)
  if (!a || !a.rad) return '';
  const x = a.rad, ank = x.ank && Number.isFinite(x.ank.ms) ? x.ank.ms : null;
  const grunn = a.grunn === 'mest-margin' ? 'Mest tid før du må gå av avgangene du rekker.' : a.grunn === 'tidligst-framme' && ank != null ? 'Tidligst framme (' + clkDay(ank, x.ms) + ') av avgangene du rekker.' : 'Første avgang du rekker' + (ank != null ? ', framme ' + clkDay(ank, x.ms) : '') + '.';
  const visFold = (!!margin && margin.tone !== 'ok') || a.grunn !== 'første-du-rekker';
  const merke = x.retningMerke || '', iToppen = !!merke;   // retnings-chipen (v1.218.776): øverst til høyre i kortet, aldri i raden og aldri to steder
  const fT = faseTittel(fase);   // appen har skjønt hvor du er (v1.218.597): tittelen sier det rolig, ingen ny boks
  return '<section class="anb-kort' + (fT ? ' anb-fase anb-fase-' + (fase === 'venter' ? 'venter' : 'vei') : '') + '" aria-label="' + (tittel ? 'Neste avgang du rekker' : 'Anbefalt avgang') + '">'
    + '<div class="anb-topp"><span class="anb-tittel">' + (fT || tittel || 'Anbefalt akkurat nå') + '</span>' + (iToppen ? retningChipHtml(merke, x.retningMerkeId) : '') + '</div>'   // ÉN gang (v1.218.567): «★ anbefalt»-merket sa det samme som tittelen
    // ÉN FELLES AVGANGSVISNING (v1.218.425): samme rad som resten av lista (tavleRadHtml), ikke et eget oppsett: gå om · linje · retning · fra stopp · framme/går/reisetid · spor.
    + tavleRadHtml(gang && Number.isFinite(gang.mins) ? { ...x, bussKort: '', best: false, retningMerkeISummary: iToppen, gang: gang.mins, gangVises: true, gangCa: gang.målt === false, gangVed: gang.ved === true } : { ...x, bussKort: '', best: false, retningMerkeISummary: iToppen }, nå, i, meld)   // gangtiden i selve kortet (v1.218.542): «fra Bøler · 2 min å gå», «ca.» når den er anslått
    + (avUkjent ? '<div class="anb-av-ukjent">' + esc(avUkjent) + '</div>' : '')   // avstigningen vi ikke vet (v1.218.752): sier det, i stedet for å tie
    + (x.bussTekst ? '<div class="anb-buss">' + esc(x.bussTekst) + '</div>' : '')   // «Bussen er 1,8 km unna · på vei hit» (v1.218.742): bare anbefalt-kortet, bare der Entur har posisjon
    // MARGIN OG BEGRUNNELSE FOLDET (v1.218.537, bestilt): lukket som standard og husket (`foldAttr`). Tonen (✓ / ! / ?) står i summary, så en stram eller usikker margin ikke skjules.
    // FOLDEN STÅR BARE NÅR DEN SIER NOE (v1.218.567, bestilt: «liten verdi … bør det kuttes?»): en stram eller usikker margin, eller en anbefaling som ikke er den første du rekker (da er «hvorfor» ikke åpenbart). OK-margin på første avgang sier kortet allerede: «gå om N min» og «gå kl.».
    + (visFold ? '<details class="anb-mer"' + foldAttr('anbefaling') + '><summary>'
    + (margin ? (() => { const t = margeTone(margin.tone, margin.min, margin.ved); return '<span class="anb-ikon anb-' + esc(margin.tone) + '" aria-hidden="true">' + t.ikon + '</span><span class="anb-mer-tekst">' + t.tekst + '</span>'; })() : '<span class="anb-mer-tekst">Hvorfor anbefalt?</span>')
    + '</summary>'
    + (margin ? '<div class="anb-margin anb-' + esc(margin.tone) + '"><span class="anb-ikon" aria-hidden="true">' + margeTone(margin.tone).ikon + '</span>' + esc(margin.tekst) + '</div>' : '')
    + '<div class="anb-hvorfor"><b>Hvorfor anbefalt?</b> ' + esc(grunn) + '</div>'
    + '</details>' : '')
    + '</section>';
}
/** Overskriften over resten av lista, når en anbefaling står øverst. */
export function anbefalingAndreHtml(a) {
  return a && a.alternativer && a.alternativer.length ? '<div class="anb-andre">Andre alternativer</div>' : '';
}
