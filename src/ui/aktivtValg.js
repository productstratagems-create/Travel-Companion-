/**
 * AKTIVT RETNINGSVALG (v1.218.701): begrenser et valg (retning eller «hvor langt») lista og kartet, står én linje over avgangene som sier det, med ett trykk tilbake til alle.
 * Før sto valget i en panelrad («husk valget · nullstill · gjelder 12 t»); et gammelt valg kunne tømme lista uten at noe sa hvorfor. Ren.
 */
export function aktivtValgHtml({ tekst = '' } = {}, esc = s => s) {
  if (!tekst) return '';
  return '<div class="at-aktivt-valg" data-aktivt-valg>Viser bare: <b>' + esc(tekst) + '</b> <button type="button" class="auto-fra-knapp at-nullstill" data-nullstill-valg="1">Vis alle</button></div>';
}

/** Teksten linja sier: retningen, og «hvor langt» når den gjelder. Tom når ingenting begrenser. */
export function aktivtValgTekst({ retning = 'alle', retningTekst = '', rekkevidde = null, rekkeTekst = '' } = {}) {
  const deler = [];
  if (retning && retning !== 'alle') deler.push(retningTekst);
  if (rekkevidde) deler.push(rekkeTekst);
  return deler.filter(Boolean).join(' · ');
}
