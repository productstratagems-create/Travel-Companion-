/** REISE: alternativene (DOM): andre avganger/reiser, uten å forstyrre hovedoppgaven (egen, dempet seksjon). I DISCOVER med et søkefelt som filtrerer direkte avganger mot et reisemål. */
import { el } from '../pakkerDom.js';
import { radLi } from './reiseforlop.js';

export function fyllAlternativer(doc, rot, alt, vekt, h, { søkbar = false, søk = '', søkTreff = null } = {}) {
  const fokus = doc.activeElement && doc.activeElement.id === 'rs-søk';   // behold fokus og markør i søkefeltet når lista tegnes på nytt
  rot.textContent = ''; rot.dataset.vekt = vekt || 'liten';
  rot.append(el(doc, 'h3', { class: 'rs-h3', text: alt.tittel }));
  if (søkbar) {
    const inp = el(doc, 'input', { type: 'search', id: 'rs-søk', class: 'rs-søk', placeholder: 'Søk etter reisemål', value: søk || '', 'aria-label': 'Søk etter reisemål', autocomplete: 'off', enterkeyhint: 'search' });
    inp.addEventListener('input', () => h.onSøk(inp.value)); rot.append(inp);
    if (søk && søkTreff === 0) rot.append(el(doc, 'p', { class: 'rs-tom', text: `Ingen direkte avgang herfra til «${søk}». For reisesøk med bytte: åpne Auto-reise.` }));
  }
  rot.append(alt.rader.length ? el(doc, 'ul', { class: 'rs-rader' }, alt.rader.map(r => radLi(doc, r, h))) : el(doc, 'p', { class: 'rs-tom', text: alt.tom }));
  if (fokus) { const i = rot.querySelector('#rs-søk'); if (i) { i.focus(); try { i.setSelectionRange(i.value.length, i.value.length); } catch { /* */ } } }
}
