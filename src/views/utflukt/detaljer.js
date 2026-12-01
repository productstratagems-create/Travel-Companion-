/** TURDETALJER: hele dagsprogrammet kronologisk (tidslinje) eller på kart. Ren DOM; tekst fra turmodellen. Kartet monteres av kontrolleren (Leaflet, appens egne kartkomponenter). */
import { el } from '../pakkerDom.js';
import { byggBilde } from './motiv.js';
import { UF } from './oppdag.js';

export const DT = Object.freeze({ tidslinje: 'Tidslinje', kart: 'Kart', seHele: 'Se hele turen', lagre: 'Lagre', lagret: 'Lagret', sjekk: 'Sjekk at det henger sammen', fane: 'Visning', program: 'Dagsprogram',
  typer: { transport: 'Transport', gange: 'Gange', opplevelse: 'Opplevelse', mat: 'Mat' }, ikkeBeregnet: 'ikke beregnet', kartNote: 'Markørene viser stedene på turen i rekkefølge. Kartet viser ikke gange- eller transportruten.' });
const flertall = (n, en, fl) => (n === 1 ? en : fl);

const TRANSPORT_IKON = [[/^t-bane/i, '🚇'], [/^tog/i, '🚆'], [/^trikk/i, '🚋'], [/^ferje/i, '⛴'], [/^taxi/i, '🚕'], [/./, '🚌']];
export const ikonFor = e => (e.type === 'transport' ? TRANSPORT_IKON.find(([r]) => r.test(e.tittel))[1] : e.type === 'gange' ? '🚶' : e.type === 'opplevelse' ? '⭐' : '☕');

export function byggDetaljer(doc, rot, tur, { lagret = false, fane = 'tidslinje' } = {}, h) {
  rot.textContent = '';
  const k = (id, klasse, tekst, f, attr = {}) => { const b = el(doc, 'button', { type: 'button', id, class: klasse, text: tekst, ...attr }); b.addEventListener('click', f); return b; };
  const meta = [['⏱', tur.varighetTekst], ['★', `${tur.antallOpplevelser} ${flertall(tur.antallOpplevelser, UF.opplevelse, UF.opplevelser)}`], tur.matpauser ? ['☕', `${tur.matpauser} ${flertall(tur.matpauser, UF.matpause, UF.matpauser)}`] : null].filter(x => x && x[1]);
  const hode = el(doc, 'header', { class: 'uf-detalj-hode' }, byggBilde(doc, tur, { kreditering: true, klasse: 'uf-bilde--stor' }), k('uf-tilbake', 'uf-rundknapp', '←', () => h.onTilbake(), { 'aria-label': 'Tilbake til oversikten' }),
    k('uf-lagre', 'uf-rundknapp uf-rundknapp--hoyre', lagret ? '★' : '☆', () => h.onLagre(), { 'aria-pressed': String(lagret), 'aria-label': lagret ? DT.lagret : DT.lagre }));
  const info = el(doc, 'section', { class: 'uf-detalj-info' }, el(doc, 'h2', { class: 'uf-detalj-tittel', id: 'uf-detalj-tittel', text: tur.navn }), el(doc, 'p', { class: 'uf-detalj-beskr', text: tur.beskrivelse }),
    el(doc, 'ul', { class: 'uf-meta uf-meta--detalj' }, meta.map(([i, t]) => el(doc, 'li', {}, el(doc, 'span', { class: 'uf-meta-ikon', 'aria-hidden': 'true', text: i }), ' ', t))), el(doc, 'p', { class: 'uf-transport', text: tur.transport }),
    el(doc, 'p', { class: `uf-status uf-status--${tur.status}` }, el(doc, 'span', { class: 'uf-status-tegn', 'aria-hidden': 'true', text: UF.status[tur.status].tegn }), ' ', el(doc, 'span', { class: 'uf-status-tekst', text: UF.status[tur.status].tekst })));
  const faner = el(doc, 'div', { class: 'uf-faner', role: 'tablist', 'aria-label': DT.fane }, [['tidslinje', DT.tidslinje], ['kart', DT.kart]].map(([id, t]) => k('uf-fane-' + id, 'uf-fane', t, () => h.onFane(id), { role: 'tab', 'aria-selected': String(fane === id), 'aria-controls': 'uf-panel-' + id })));
  const tid = el(doc, 'ol', { class: 'uf-tid', 'aria-label': DT.program }, tur.tidslinje.map(e => el(doc, 'li', { class: `uf-tid-rad uf-tid-rad--${e.type}${e.bekreftet ? '' : ' uf-tid-rad--tomt'}`, 'data-type': e.type },
    el(doc, 'span', { class: 'uf-tid-kl', text: e.klokke || '–' }), el(doc, 'span', { class: 'uf-tid-ikon', 'aria-hidden': 'true', text: ikonFor(e) }),
    el(doc, 'div', { class: 'uf-tid-innhold' }, el(doc, 'span', { class: 'uf-tid-type', text: DT.typer[e.type] }), el(doc, 'strong', { class: 'uf-tid-tittel', text: e.tittel }), el(doc, 'span', { class: 'uf-tid-tekst', text: e.tekst }), e.varighetMin ? el(doc, 'span', { class: 'uf-tid-varighet', text: ` ${e.varighetMin} min` }) : null))));
  const panelTid = el(doc, 'div', { id: 'uf-panel-tidslinje', role: 'tabpanel', 'aria-labelledby': 'uf-fane-tidslinje', hidden: fane !== 'tidslinje' }, tid);
  const panelKart = el(doc, 'div', { id: 'uf-panel-kart', role: 'tabpanel', 'aria-labelledby': 'uf-fane-kart', hidden: fane !== 'kart' }, el(doc, 'div', { id: 'uf-kart', class: 'uf-kart', role: 'img', 'aria-label': 'Kart over turen' }), el(doc, 'p', { class: 'uf-liten', text: DT.kartNote }));
  const handl = el(doc, 'div', { class: 'uf-handlinger' }, k('uf-sjekk', 'uf-knapp uf-knapp--primaer', DT.sjekk, () => h.onSjekk()), k('uf-sehele', 'uf-knapp', DT.seHele, () => h.onFane('tidslinje', { rull: true })));
  rot.append(el(doc, 'div', { class: 'uf uf--detalj', id: 'uf-rot' }, hode, info, faner, panelTid, panelKart, handl));
}
