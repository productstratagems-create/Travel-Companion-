/** REISE: situasjonshodet og NESTE HANDLING (DOM). Neste handling er alltid det tydeligste på skjermen: størst tekst, egen farge etter tone, og handlingsknappene rett under. */
import { el } from '../pakkerDom.js';
import { ikon } from '../utflukt/ikoner.js';

const IKON = { søk: 'kart', pin: 'pin', feil: 'info', avgang: 'buss', gå: 'gange', buss: 'buss', bytte: 'tog', avstigning: 'pin', ferdig: 'hake', ukjent: 'spørsmål' };
const TONE = { ok: 'rs-tone-ok', varsel: 'rs-tone-varsel', ukjent: 'rs-tone-ukjent', info: 'rs-tone-info' };

/** Posisjonsstatus som en liten brikke med prikk (grå = vi vet ikke), teksten er følgen for brukeren, ikke sensoren. */
export function fyllHode(doc, rot, hode) {
  rot.textContent = '';
  rot.dataset.situasjon = hode.situasjon;
  const brikker = [
    hode.visPosisjon === false ? null : el(doc, 'span', { class: `rs-brikke rs-pos${hode.posisjon.grå ? ' rs-pos--grå' : ''}` }, el(doc, 'span', { class: 'rs-prikk', 'aria-hidden': 'true' }), ' ', hode.posisjon.tekst),
    hode.stopp ? el(doc, 'span', { class: 'rs-brikke rs-stopp', text: hode.stopp }) : null,
    hode.datagrunnlag ? el(doc, 'span', { class: `rs-brikke rs-grunnlag rs-grunnlag--${hode.datagrunnlag}`, text: hode.datagrunnlag === 'sanntid' ? 'sanntid' : 'etter rutetid' }) : null,
    ...hode.status.map(s => el(doc, 'span', { class: `rs-brikke rs-status rs-status--${s}`, text: s })),
  ];
  rot.append(el(doc, 'p', { class: 'rs-etikett', text: hode.etikett }), el(doc, 'div', { class: 'rs-brikker' }, brikker));
}

/** @param h { onHandling(id, data) } */
export function fyllNeste(doc, rot, neste, h) {
  rot.textContent = '';
  rot.className = `rs-neste ${TONE[neste.tone] || TONE.info}`;
  const tid = Number.isFinite(neste.tid) ? new Date(neste.tid) : null;
  rot.append(
    el(doc, 'div', { class: 'rs-neste-ikon', 'aria-hidden': 'true' }, ikon(doc, IKON[neste.ikon] || 'info')),
    el(doc, 'div', { class: 'rs-neste-innhold' },
      el(doc, 'h2', { class: 'rs-neste-tittel', text: neste.tittel }),
      neste.fakta && neste.fakta.length ? el(doc, 'dl', { class: 'rs-fakta' }, neste.fakta.map(f => el(doc, 'div', { class: `rs-faktum rs-faktum--${f.etikett}` }, el(doc, 'dt', { text: f.etikett }), el(doc, 'dd', { text: f.verdi })))) : null,
      neste.under ? el(doc, 'p', { class: 'rs-neste-under', text: neste.under }) : null,
      neste.knapper && neste.knapper.length ? el(doc, 'div', { class: 'rs-knapper' }, neste.knapper.map((k, i) => { const b = el(doc, 'button', { type: 'button', class: `rs-knapp${i === 0 ? ' rs-knapp--hoved' : ''}`, 'data-handling': k.id, text: k.tekst }); b.addEventListener('click', () => h.onHandling(k.id, k)); return b; })) : null),
  );
  if (tid) rot.dataset.tid = String(tid.getTime());
}
