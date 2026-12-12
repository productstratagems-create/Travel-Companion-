/**
 * REISE: alternativene og utvalget (DOM) i DISCOVER, i samme rekkefølge som Auto-reise: «dit du pleier nå»-kortene, overskriften («andre reisealternativer»), retningsknappene med linjene bak,
 * sorteringsknappen, kartfilter-merknaden, søk etter reisemål og avgangsradene. I de andre situasjonene er det bare overskriften og radene (dempet, uten å forstyrre hovedoppgaven).
 */
import { el } from '../pakkerDom.js';
import { radLi, kortInnhold } from './reiseforlop.js';
import { foldÅpen, settFold } from '../../ui/fold.js';

function pleierBlokk(doc, p, h) {
  return el(doc, 'div', { class: 'rs-pleier' }, el(doc, 'h3', { class: 'rs-h3', text: p.tittel }), el(doc, 'ul', { class: 'rs-kort', 'aria-label': p.tittel }, p.kort.map(k => {
    const knapp = el(doc, 'button', { type: 'button', class: 'rs-kort-knapp', 'data-rad': k.id || null, disabled: k.id ? null : '', 'aria-label': `Velg ${k.navn}, ${k.framme}${k.reisetid ? ', ' + k.reisetid : ''}, ${k.mot}${k.spor ? ', spor ' + k.spor : ''}${k.gåOm ? ', ' + k.gåOm : ''}` }, kortInnhold(doc, k));
    if (k.id) knapp.addEventListener('click', () => h.onVelg(k.id));
    return el(doc, 'li', {}, knapp);
  })));
}

function valgRad(doc, v, h) {
  const rad = [];
  if (v.vis) rad.push(el(doc, 'div', { class: 'rs-chips', role: 'group', 'aria-label': 'Retning' }, v.knapper.map(k => {
    const b = el(doc, 'button', { type: 'button', class: `rs-chip${k.aktiv ? ' rs-chip--på' : ''}`, 'aria-pressed': String(!!k.aktiv), 'data-retning': k.id }, k.tekst, k.linjer ? el(doc, 'small', { text: ' ' + k.linjer }) : null);
    b.addEventListener('click', () => h.onRetning(k.id)); return b;
  })));
  if (v.rekkevidde) rad.push(el(doc, 'div', { class: 'rs-chips rs-hvorlangt', role: 'group', 'aria-label': 'Hvor langt' }, v.rekkevidde.knapper.map(k => {
    const b = el(doc, 'button', { type: 'button', class: `rs-chip${(v.rekkevidde.valgt || null) === k.id ? ' rs-chip--på' : ''}`, 'aria-pressed': String((v.rekkevidde.valgt || null) === k.id), 'data-rekkevidde': k.id || 'alle' }, k.tekst, k.antall != null ? el(doc, 'small', { text: ` ${k.antall}` }) : null);
    b.addEventListener('click', () => h.onRekkevidde(k.id)); return b;
  })));
  if (v.sortering && v.sortering.meningsfull) { const s = el(doc, 'button', { type: 'button', class: 'rs-sorter', id: 'rs-sorter', text: v.sortering.tekst, 'aria-label': `Sortering: ${v.sortering.tekst}` }); s.addEventListener('click', () => h.onSorter()); rad.push(s); }
  return rad;
}

export function fyllAlternativer(doc, rot, alt, vekt, h, { søkbar = false, søk = '', søkTreff = null } = {}) {
  const fokus = doc.activeElement && doc.activeElement.id === 'rs-søk';   // behold fokus og markør i søkefeltet når lista tegnes på nytt
  rot.textContent = ''; rot.dataset.vekt = vekt || 'liten';
  if (alt.pleier) rot.append(pleierBlokk(doc, alt.pleier, h));
  const oppdatert = () => {
    if (alt.oppdatert) rot.append(el(doc, 'p', { class: 'rs-oppdatert' + (alt.oppdatert.gammel ? ' rs-oppdatert--gammel' : ''), role: 'status', text: alt.oppdatert.tekst }));
  };
  const snarveier = () => {
    // ETTER REISEN (trinn 5): «Mot sentrum» og «Hjemover» fra der du står nå, som rader i lista (ikke bokser): neste mulighet uten å lete.
    if (alt.snarveier && alt.snarveier.length) for (const g of alt.snarveier) rot.append(el(doc, 'h4', { class: 'rs-h4', text: g.tittel }), el(doc, 'ul', { class: 'rs-rader rs-snarvei', 'data-snarvei': g.tittel }, g.rader.map(r => radLi(doc, r, h))));
  };
  const valg = () => {
  if (alt.valg) { const v = valgRad(doc, alt.valg, h); if (v.length) {
    // FILTERVALG BAK ÉN FOLDLINJE (trinn 4, bestilt): lukket viser linja hva som er valgt («Retning: Mot sentrum»); åpen/lukket huskes (ui/fold.js).
    const aktiv = (alt.valg.knapper || []).find(k => k.aktiv), sum = 'Retning og sortering' + (aktiv ? ': ' + aktiv.tekst : '');
    const d = el(doc, 'details', { class: 'rs-valgfold', 'data-fold': 'reise-valg' }, el(doc, 'summary', { text: sum }), el(doc, 'div', { class: 'rs-valg' }, v));
    if (foldÅpen('reise-valg')) d.open = true;
    d.addEventListener('toggle', () => settFold('reise-valg', d.open));
    rot.append(d);
  } if (alt.valg.merknad) rot.append(el(doc, 'p', { class: 'rs-merknad', id: 'rs-merknad', text: alt.valg.merknad })); }
  };
  const søkeFelt = () => {
  if (søkbar) {
    const inp = el(doc, 'input', { type: 'search', id: 'rs-søk', class: 'rs-søk', placeholder: 'Søk etter reisemål', value: søk || '', 'aria-label': 'Søk etter reisemål', autocomplete: 'off', enterkeyhint: 'search' });
    inp.addEventListener('input', () => h.onSøk(inp.value)); rot.append(inp);
    if (søk && søkTreff === 0) rot.append(el(doc, 'p', { class: 'rs-tom', text: `Ingen direkte avgang herfra til «${søk}».` }));
  }
  };
  // REISER MED BYTTE (v1.218.488): egne rader under avgangene — «73 › T3 · 1 bytte · Bogerud · gå om 5 min · framme 16:58 · 4 min senere». Trykk åpner hele reisen.
  const byttRadEl = b => {
    const merker = el(doc, 'span', { class: 'rs-bytte-merker' }, b.linjer.map(l => el(doc, 'span', { class: 'rs-bytte-merke', style: l.farge ? `background:${l.farge};color:${l.tekst ? (String(l.tekst).startsWith('#') ? l.tekst : '#' + l.tekst) : '#fff'}` : null, 'data-modus': l.modus || null, text: l.kode })));
    const knapp = el(doc, 'button', { type: 'button', class: 'rs-bytte-knapp', 'data-bytte': b.id, 'aria-label': `${b.anbefalt ? 'Anbefalt reise' : 'Reise'}${b.bytter ? ' med bytte' : ''}: ${b.linjer.map(l => l.kode).join(' til ')}, ${b.tekst}${b.gåOm ? ', ' + b.gåOm : ''}${b.framme ? ', framme ' + b.framme : ''}` },
      b.anbefalt ? el(doc, 'span', { class: 'rs-anbefalt rs-anbefalt--stjerne', text: '★', title: 'Anbefalt' }) : null, merker, el(doc, 'span', { class: 'rs-bytte-tekst', text: [b.tekst, b.gåOm, b.framme ? 'framme ' + b.framme : null, ...b.fakta].filter(Boolean).join(' · ') }));
    knapp.addEventListener('click', () => h.onBytte && h.onBytte(b.id));
    return el(doc, 'li', { class: 'rs-rad rs-rad--bytte' + (b.anbefalt ? ' rs-rad--anbefalt' : '') }, knapp);
  };
  const byttSeksjon = (tittel, liste, status, meldinger) => {
    if (status === 'henter' && !liste.length) rot.append(el(doc, 'p', { class: 'rs-merknad rs-bytte-merknad', text: meldinger.henter }));
    else if (status && status !== 'henter' && !liste.length && meldinger[status]) rot.append(el(doc, 'p', { class: 'rs-merknad rs-bytte-merknad', text: meldinger[status] }));
    if (!liste.length) return;
    rot.append(el(doc, 'h4', { class: 'rs-h4', text: tittel }), el(doc, 'ul', { class: 'rs-rader rs-bytte' }, [...liste].sort((a, b) => (b.anbefalt ? 1 : 0) - (a.anbefalt ? 1 : 0)).map(byttRadEl)));
  };
  // REISER MED BYTTE (v1.218.488) og REISER TIL SØKESTEDET (v1.218.489): egne rader under avgangene. Trykk åpner hele reisen.
  const bytte = () => {
    if (alt.søkSted || (alt.søkReiser || []).length || alt.søkStatus) byttSeksjon(alt.søkSted ? 'Reiser til ' + alt.søkSted : 'Reiser til søkestedet', alt.søkReiser || [], alt.søkStatus, { henter: 'Slår opp stedet og ser etter reiser …', feil: 'Fant ikke reiser dit nå.', 'ingen-sted': 'Fant ikke stedet. Prøv et annet navn.' });
    else byttSeksjon('Reiser med bytte', alt.bytter || [], alt.byttStatus, { henter: 'Ser etter reiser med bytte …', feil: 'Fant ikke reiser med bytte nå.' });
  };
  const rader = () => {
  rot.append(alt.rader.length ? el(doc, 'ul', { class: 'rs-rader' }, alt.rader.map(r => radLi(doc, r, h))) : el(doc, 'p', { class: 'rs-tom', text: alt.tom }));
  if (alt.ikkeRekker && alt.ikkeRekker.length) {
    const d = el(doc, 'details', { class: 'rs-ikke', id: 'rs-ikke' }, el(doc, 'summary', { text: `${alt.ikkeRekker.length} ${alt.ikkeRekker.length === 1 ? 'avgang' : 'avganger'} du ikke rekker` }), el(doc, 'ul', { class: 'rs-rader' }, alt.ikkeRekker.map(r => radLi(doc, r, h))));
    if (rot._ikkeÅpen) d.open = true;
    d.addEventListener('toggle', () => { rot._ikkeÅpen = d.open; });
    rot.append(d);
  }
  };
  if (søkbar) {
    // RADENE FØRST i Finn (v1.218.472: «omstendelig»): kompakt søk og så avgangene; «oppdatert» og filtervalg ligger under. Ingen overskrift: stopplinja i toppen gir konteksten.
    rot.append(el(doc, 'h3', { class: 'rs-h3 rs-h3--liten', text: alt.tittel })); søkeFelt(); rader(); bytte(); oppdatert(); valg();
  } else {
    rot.append(el(doc, 'h3', { class: 'rs-h3', text: alt.tittel })); oppdatert(); snarveier(); valg(); rader(); bytte();
  }
  if (fokus) { const i = rot.querySelector('#rs-søk'); if (i) { i.focus(); try { i.setSelectionRange(i.value.length, i.value.length); } catch { /* */ } } }
}
