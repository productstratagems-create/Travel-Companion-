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
    hode.pille ? el(doc, 'span', { class: 'rs-brikke rs-pille', text: hode.pille }) : null,
    hode.ankomst ? el(doc, 'span', { class: 'rs-brikke rs-ankomst-brikke', text: hode.ankomst }) : null,
    hode.datagrunnlag ? el(doc, 'span', { class: `rs-brikke rs-grunnlag rs-grunnlag--${hode.datagrunnlag}`, text: hode.datagrunnlag === 'sanntid' ? 'sanntid' : 'etter rutetid' }) : null,
    ...hode.status.map(s => el(doc, 'span', { class: `rs-brikke rs-status rs-status--${s}`, text: s })),
  ];
  rot.append(el(doc, 'div', { class: 'rs-brikker', 'aria-label': hode.etikett }, brikker));
}

/** Ett neste-kort (ikon, tittel, fakta-rad, setning, knapper). Brukes alene eller som kort i karusellen. */
export function byggNesteKort(doc, neste, h) {
  const kort = el(doc, 'div', { class: `rs-neste ${TONE[neste.tone] || TONE.info}` },
    el(doc, 'div', { class: 'rs-neste-innhold' },
      neste.anbefalt ? el(doc, 'span', { class: 'rs-anbefalt', text: 'Anbefalt' }) : null,
      el(doc, 'h2', { class: 'rs-neste-tittel', text: neste.tittel }),
      neste.framme || neste.reisetid ? el(doc, 'p', { class: 'rs-neste-meta', text: [neste.framme ? 'Framme ' + neste.framme : null, neste.reisetid, neste.direkte ? 'Direkte' : null].filter(Boolean).join(' · ') }) : null,
      neste.fakta && neste.fakta.length ? el(doc, 'dl', { class: 'rs-fakta' }, neste.fakta.map(f => el(doc, 'div', { class: `rs-faktum rs-faktum--${f.etikett}` }, el(doc, 'dt', { text: f.etikett }), el(doc, 'dd', { text: f.verdi })))) : null,
      neste.under ? el(doc, 'p', { class: 'rs-neste-under', text: neste.under }) : null,
      neste.utforsk && neste.utforsk.length ? el(doc, 'div', { class: 'rs-utforsk' }, el(doc, 'h3', { class: 'rs-h3', text: 'Eller utforsk videre' }), neste.utforsk.map(u => { const b = el(doc, 'button', { type: 'button', class: 'rs-utforsk-knapp', 'data-handling': u.id }, el(doc, 'strong', { text: u.tekst }), el(doc, 'small', { text: u.under })); b.addEventListener('click', () => h.onHandling(u.id, u)); return b; })) : null,
      neste.knapper && neste.knapper.length ? el(doc, 'div', { class: 'rs-knapper' }, neste.knapper.map((k, i) => { const b = el(doc, 'button', { type: 'button', class: `rs-knapp cta-btn${i === 0 ? ' rs-knapp--hoved' : ' secondary'}`, 'data-handling': k.id, text: k.tekst }); b.addEventListener('click', () => h.onHandling(k.id, k)); return b; })) : null));
  if (Number.isFinite(neste.tid)) kort.dataset.tid = String(neste.tid);
  return kort;
}

/** Neste handling som en kompakt linje i bunnflatens topp (ikke et eget stort kort): tittel, fakta, setning og knapper. */
export function fyllNeste(doc, rot, neste, h) {
  rot.textContent = '';
  const kort = byggNesteKort(doc, neste, h);
  rot.className = kort.className; if (kort.dataset.tid) rot.dataset.tid = kort.dataset.tid; else delete rot.dataset.tid;
  rot.append(...kort.childNodes);
}

/**
 * «Mot sentrum» og «Hjemover» som selvstendige innganger (Finn): to store knapper som alltid står i bunnflatens topp.
 * Trykk velger retningen (lagres som i Tavla) og åpner bunnflaten. «Mot sentrum» uten avganger den veien herfra er deaktivert og sier det; hjemover uten hjemstopp forklares av alternativlisten (`visHjem`).
 */
export function fyllInnganger(doc, rot, valg, visHjem, h) {
  rot.textContent = ''; rot.hidden = !valg;
  if (!valg) return;
  const lag = (id, tekst, tomTekst) => {
    const k = (valg.knapper || []).find(x => x.id === id), tom = id === 'mot' && !k, på = !!(k && k.aktiv) || (id === 'hjem' && visHjem);
    const b = el(doc, 'button', { type: 'button', class: `rs-inngang${på ? ' rs-inngang--på' : ''}`, 'data-inngang': id, 'aria-pressed': String(på), 'aria-disabled': tom ? 'true' : null, title: tom ? tomTekst : null }, el(doc, 'strong', { text: tekst }), k && k.linjer ? el(doc, 'small', { text: k.linjer }) : tom ? el(doc, 'small', { text: 'ingen avganger herfra' }) : null);
    b.addEventListener('click', () => { if (!tom) h.onRetning(id); });
    return b;
  };
  rot.append(lag('mot', 'Mot sentrum', 'Ingen avganger mot sentrum herfra'), lag('hjem', 'Hjemover', ''));
}
