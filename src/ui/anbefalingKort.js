/**
 * ANBEFALINGSKORTET (v1.218.423): den anbefalte avgangen øverst i Reisekort, med handling først («gå om N min»), avgang · ankomst · spor samlet, forklart margin og en begrunnelse.
 * Raden FLYTTES hit fra lista (står ikke to ganger). Gangtid til stoppet står her bare når den ikke alt står i overskriften (annet stopp). Ren.
 */
import { esc, clk } from './fmt.js';
import { linjemerke } from './linjemerke.js';

/**
 * @param {object} o { a: velgAnbefalt-resultat, i: data-i for raden, margin: marginTekst, nå, annetStopp: {navn, mins, målt}|null }
 */
export function anbefalingKortHtml({ a, i, margin, nå, annetStopp = null }) {
  if (!a || !a.rad) return '';
  const x = a.rad, l = (x.d && x.d.lines && x.d.lines[0]) || {};
  const spor = x.call && x.call.quay && x.call.quay.publicCode;
  const ank = x.ank && Number.isFinite(x.ank.ms) ? x.ank.ms : null;
  const gå = Number.isFinite(x.gåOm) ? (x.gåOm <= 0 ? '<b class="anb-nå">gå nå</b>' : '<small>gå om</small><b>' + x.gåOm + '</b><small>min</small>') : '<small>avgang</small><b>' + esc(clk(x.ms)) + '</b>';
  const grunn = a.grunn === 'tidligst-framme' && ank != null ? 'Tidligst framme (' + clk(ank) + ') av avgangene du rekker.' : 'Første avgang du rekker' + (ank != null ? ', framme ' + clk(ank) : '') + '.';
  return '<section class="anb-kort" aria-label="Anbefalt avgang">'
    + '<div class="anb-topp"><span class="anb-tittel">Anbefalt akkurat nå</span><span class="anb-merke">★ anbefalt</span></div>'
    + '<button type="button" class="at-rad anb-rad" data-i="' + i + '">'
    + '<span class="anb-gaa">' + gå + '</span>'
    + '<span class="anb-midt">' + linjemerke({ kode: l.code, farge: l.colour, tekst: l.tekst, linjeId: l.id, modus: l.mode })
    + '<span class="anb-front">til ' + esc((x.d && x.d.frontText) || '') + '</span>'
    + (annetStopp ? '<span class="anb-gang">' + (annetStopp.målt === false ? 'ca. ' : '') + annetStopp.mins + ' min å gå til ' + esc(annetStopp.navn) + '</span>' : '')
    + '</span>'
    + '<span class="anb-tider"><small>Avgang</small><b>' + esc(clk(x.ms)) + '</b>' + (ank != null ? '<small>Ankomst</small><b>' + esc(clk(ank)) + '</b>' : '') + '</span>'
    + (spor ? '<span class="anb-spor"><small>Spor</small><b>' + esc(spor) + '</b></span>' : '')
    + '</button>'
    + (margin ? '<div class="anb-margin anb-' + margin.tone + '"><span class="anb-ikon" aria-hidden="true">' + (margin.tone === 'ok' ? '✓' : margin.tone === 'stram' ? '!' : '?') + '</span>' + esc(margin.tekst) + '</div>' : '')
    + '<div class="anb-hvorfor"><b>Hvorfor anbefalt?</b> ' + esc(grunn) + '</div>'
    + '</section>';
}
/** Overskriften over resten av lista, når en anbefaling står øverst. */
export function anbefalingAndreHtml(a) {
  return a && a.alternativer && a.alternativer.length ? '<div class="anb-andre">Andre alternativer</div>' : '';
}
