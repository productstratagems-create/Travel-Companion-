/** TURDETALJER: hele dagsprogrammet kronologisk (tidslinje) eller på kart. Ren DOM; tekst fra turmodellen. Kartet monteres av kontrolleren (Leaflet, appens egne kartkomponenter). */
import { el } from '../pakkerDom.js';
import { byggBilde } from './motiv.js';
import { UF, tidTekst } from './oppdag.js';
import { ikon, transportIkon } from './ikoner.js';
import { SYMBOLER, tidslinjeSymbol } from './symboler.js';
import { byggOppslag, byggStedHandlinger, OPPSLAG } from './oppslag.js';
import { værTekst } from './gjennomforbarhet.js';

export const DT = Object.freeze({ tidslinje: 'Tidslinje', kart: 'Kart', seHele: 'Se hele turen', lagre: 'Lagre', visIReiser: 'Vis i reiser', lagret: 'Lagret', sjekk: 'Sjekk at det henger sammen', fane: 'Visning', program: 'Dagsprogram',
  typer: { transport: 'Transport', gange: 'Gange', opplevelse: 'Opplevelse', mat: 'Mat' }, ikkeBeregnet: 'ikke beregnet', kartNote: 'Markørene viser stedene på turen i rekkefølge. Stiplede linjer er gangrutene appen har målt tiden på; transport er ikke tegnet.', gangrute: 'Gangruta', visPåKartet: OPPSLAG.visPåKartet, kartstil: { gruppe: 'Kartstil', standard: 'Standard', topo: 'Topografisk', note: 'Topografisk kart: © Kartverket (CC BY 4.0). Dekker Norge; utenfor og når fliser ikke lastes, vises standardkartet.' }, kartappNote: 'Kartappen beregner sin egen rute og tid, som kan avvike litt.', vær: { tittel: 'Vær', laster: 'Henter værvarsel …', ingen: 'Værvarsel er ikke tilgjengelig for datoen.' } });
/** Værkortet over tidslinja fylles av kontrolleren (asynkront). null → ikke tilgjengelig (sies, ikke tiet). */
export function oppdaterDetaljVær(doc, vær) { const t = doc.getElementById('uf-vær-detalj'); if (t) t.textContent = vær ? værTekst(vær) : DT.vær.ingen; }
const flertall = (n, en, fl) => (n === 1 ? en : fl);

/** Ikonnavn for et tidslinjeledd (type + tittel). */
/** Tidslinjens ikon per radtype, fra den felles symboltabellen (samme glyf som kartet); transport velger buss/tog/ferje etter tittelen. */
export const ikonNavnFor = e => (e.type === 'transport' ? transportIkon(e.tittel) : (SYMBOLER[tidslinjeSymbol(e.type)] || SYMBOLER.lunsj).ikon);
/** Tegnforklaring under kartet: samme glyf og form som markørene og tidslinjen, med ord. Bare symboler som finnes på turen. */
function forklaring(doc, tur) {
  const rader = [['start'], ...(tur.antallOpplevelser > 0 ? [['opplevelse']] : []), ...(tur.matpauser > 0 ? [['lunsj']] : []), ['gange']];
  return el(doc, 'ul', { class: 'uf-forklaring', 'aria-label': 'Tegnforklaring' }, rader.map(([n]) => el(doc, 'li', { 'data-symbol': n }, el(doc, 'span', { class: `uf-symbol uf-symbol--${SYMBOLER[n].form} uf-symbol--t-${n}` }, ikon(doc, SYMBOLER[n].ikon)), el(doc, 'span', { text: SYMBOLER[n].forklaring }))));
}

export function byggDetaljer(doc, rot, tur, { lagret = false, fane = 'tidslinje', kartstil = 'standard' } = {}, h) {
  rot.textContent = '';
  const k = (id, klasse, tekst, f, attr = {}, ...barn) => { const b = el(doc, 'button', { type: 'button', id, class: klasse, text: tekst || null, ...attr }, ...barn); b.addEventListener('click', f); return b; };
  const meta = [tur.dato ? ['kalender', tur.dato] : null, ['klokke', tur.varighetTekst ? tidTekst(tur) : null], ['stjerne', `${tur.antallOpplevelser} ${flertall(tur.antallOpplevelser, UF.opplevelse, UF.opplevelser)}`], tur.matpauser ? ['kopp', `${tur.matpauser} ${flertall(tur.matpauser, UF.matpause, UF.matpauser)}`] : null].filter(x => x && x[1]);
  const kreditt = el(doc, 'div', { class: 'uf-kreditt-plass' }), bilde = byggBilde(doc, tur, { klasse: 'uf-bilde--stor', onKreditt: l => kreditt.replaceChildren(...(l ? [l] : [])), ...(h.hentKreditt ? { hent: h.hentKreditt } : {}) });   // kreditten står i overlegget, ikke i bildet: aldri oppå teksten
  const hode = el(doc, 'header', { class: 'uf-detalj-hode' }, bilde,
    k('uf-tilbake', 'uf-rundknapp', null, () => h.onTilbake(), { 'aria-label': 'Tilbake til oversikten' }, ikon(doc, 'tilbake')),
    k('uf-lagre', 'uf-rundknapp uf-rundknapp--hoyre', null, () => h.onLagre(), { 'aria-pressed': String(lagret), 'aria-label': lagret ? DT.lagret : DT.lagre }, ikon(doc, 'bokmerke', { fylt: lagret })),
    el(doc, 'div', { class: 'uf-detalj-over' }, el(doc, 'h2', { class: 'uf-detalj-tittel', id: 'uf-detalj-tittel', text: tur.navn }), el(doc, 'p', { class: 'uf-detalj-beskr', text: tur.beskrivelse }),
      el(doc, 'ul', { class: 'uf-meta uf-meta--detalj' }, meta.map(([i, t]) => el(doc, 'li', {}, el(doc, 'span', { class: 'uf-meta-ikon' }, ikon(doc, i)), ' ', t))), kreditt));
  const vær = el(doc, 'section', { class: 'uf-vaer-kort', 'aria-label': DT.vær.tittel }, el(doc, 'span', { class: 'uf-vaer-ikon' }, ikon(doc, 'sky')), el(doc, 'div', {}, el(doc, 'strong', { class: 'uf-sjekk-tittel', text: tur.dato ? `${DT.vær.tittel} ${tur.dato}` : DT.vær.tittel }), ' ', el(doc, 'span', { class: 'uf-sjekk-status', id: 'uf-vær-detalj', text: DT.vær.laster })));
  const info = el(doc, 'section', { class: 'uf-detalj-info' }, el(doc, 'p', { class: 'uf-transport', text: tur.transport }),
    el(doc, 'p', { class: `uf-status uf-status--${tur.status}` }, el(doc, 'span', { class: 'uf-status-tegn' }, ikon(doc, UF.status[tur.status].ikon)), ' ', el(doc, 'span', { class: 'uf-status-tekst', text: UF.status[tur.status].tekst })));
  const faner = el(doc, 'div', { class: 'uf-faner', role: 'tablist', 'aria-label': DT.fane }, [['tidslinje', DT.tidslinje], ['kart', DT.kart]].map(([id, t]) => k('uf-fane-' + id, 'uf-fane', t, () => h.onFane(id), { role: 'tab', 'aria-selected': String(fane === id), 'aria-controls': 'uf-panel-' + id })));
  const tid = el(doc, 'ol', { class: 'uf-tid', 'aria-label': DT.program }, tur.tidslinje.map((e, i) => el(doc, 'li', { class: `uf-tid-rad uf-tid-rad--${e.type}${e.bekreftet ? '' : ' uf-tid-rad--tomt'}`, 'data-type': e.type },
    el(doc, 'span', { class: 'uf-tid-ikon' }, ikon(doc, ikonNavnFor(e))),
    el(doc, 'div', { class: 'uf-tid-innhold' }, el(doc, 'div', { class: 'uf-tid-topp' }, el(doc, 'span', { class: 'uf-tid-kl', text: e.klokke || '–' }), e.opplevelse ? k(null, 'uf-tid-tittel uf-tid-tittel--knapp', e.tittel, () => h.onOpplevelse && h.onOpplevelse(e.opplevelse), { 'aria-haspopup': 'dialog', 'aria-label': `${e.tittel}: vis detaljer` }) : e.sted ? k(null, 'uf-tid-tittel uf-tid-tittel--knapp', e.tittel, () => h.onMat && h.onMat(e.sted), { 'aria-haspopup': 'dialog', 'aria-label': `${e.tittel}: vis detaljer om spisestedet` }) : el(doc, 'strong', { class: 'uf-tid-tittel', text: e.tittel })),
      el(doc, 'span', { class: 'uf-tid-type', text: DT.typer[e.type] }), el(doc, 'span', { class: 'uf-tid-tekst', text: e.tekst }), e.varighetMin ? el(doc, 'span', { class: 'uf-tid-varighet', text: ` ${e.varighetMin} min` }) : null,
      e.type === 'mat' ? byggOppslag(doc, e.lenker, e.rå) : null,
      e.opplevelse ? byggStedHandlinger(doc, e.opplevelse, () => h.onStedKart && h.onStedKart('opplevelse', e.opplevelse.navn)) : e.sted ? byggStedHandlinger(doc, e.sted, () => h.onStedKart && h.onStedKart('lunsj', e.sted.navn)) : null,
      e.gange ? el(doc, 'div', { class: 'uf-oppslag uf-oppslag--gange', role: 'group', 'aria-label': DT.gangrute }, el(doc, 'div', { class: 'uf-oppslag-knapper' }, e.gange.rute ? k(null, 'uf-lenkeknapp uf-lenkeknapp--vis', DT.visPåKartet, () => h.onGangKart && h.onGangKart(i), { 'aria-label': `${DT.visPåKartet}: ${e.tittel} ${e.gange.min} min` }) : null, e.gange.lenke ? byggOppslag(doc, [e.gange.lenke], null).querySelector('a') : null), e.gange.lenke ? el(doc, 'p', { class: 'uf-liten', text: DT.kartappNote }) : null) : null,
      e.rute ? k(null, 'uf-tid-rute', DT.visIReiser, () => h.onRute && h.onRute(e.rute), { 'data-etappe': e.rute, 'aria-label': `${e.tittel}: ${DT.visIReiser.toLowerCase()}` }) : null))));
  const panelTid = el(doc, 'div', { id: 'uf-panel-tidslinje', role: 'tabpanel', 'aria-labelledby': 'uf-fane-tidslinje', hidden: fane !== 'tidslinje' }, tid);
  const stil = kartstil;
  const stilvalg = el(doc, 'div', { class: 'uf-kartstil', role: 'radiogroup', 'aria-label': DT.kartstil.gruppe }, ['standard', 'topo'].map(id => k(null, `uf-kartstil-valg${stil === id ? ' uf-kartstil-valg--på' : ''}`, DT.kartstil[id], () => { if (stil !== id && h.onKartstil) h.onKartstil(id); }, { role: 'radio', 'aria-checked': String(stil === id) })));
  const panelKart = el(doc, 'div', { id: 'uf-panel-kart', role: 'tabpanel', 'aria-labelledby': 'uf-fane-kart', hidden: fane !== 'kart' }, stilvalg, el(doc, 'div', { id: 'uf-kart', class: 'uf-kart', role: 'img', 'aria-label': 'Kart over turen' }), el(doc, 'p', { class: 'uf-liten', text: DT.kartNote }), stil === 'topo' ? el(doc, 'p', { class: 'uf-liten', text: DT.kartstil.note }) : null, forklaring(doc, tur));
  const handl = el(doc, 'div', { class: 'uf-handlinger' }, k('uf-sjekk', 'uf-knapp uf-knapp--primaer', DT.sjekk, () => h.onSjekk()), k('uf-sehele', 'uf-knapp', DT.seHele, () => h.onFane('tidslinje', { rull: true })));
  rot.append(el(doc, 'div', { class: 'uf uf--detalj', id: 'uf-rot' }, hode, info, vær, faner, panelTid, panelKart, handl));
}
