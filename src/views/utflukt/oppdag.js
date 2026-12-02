/** OPPDAG: oversikten over foreslåtte utflukter (store kort, filter, sortering, ærlig søkestatus). Ren DOM (tar `doc`); all tekst kommer fra turmodellen, visSøk eller ETIKETTER. */
import { el } from '../pakkerDom.js';
import { byggBilde } from './motiv.js';
import { ikon } from './ikoner.js';
import { bindPlaceInput } from '../../ui/suggest.js';
import { SORTERINGER } from '../../pakker/turmodell.js';

export const UF = Object.freeze({
  antall: 'Antall opplevelser', lunsj: 'Lunsj', lunsjPå: 'Med lunsj', lunsjAv: 'Uten lunsj',
  tittel: 'Utflukt', under: 'Hva kunne du tenke deg å gjøre i dag?', tilbake: 'Tilbake', fra: 'Fra', start: 'Finn dagsturer', avbryt: 'Avbryt søket', pånytt: 'Søk på nytt', dato: 'Dato', tid: 'Starter', alle: 'Alle', sorter: 'Sorter',
  omSoket: 'Om søket', ingenStart: 'Vi vet ikke hvor du er, så vi kan ikke søke ennå. Åpne appen med posisjon på, eller velg et startsted i en annen skjerm først.', kunneIkkeStarte: 'Søket kunne ikke startes. Prøv igjen.',
  ingenMelding: 'Ingen melding ennå.', stedSok: 'Søk etter sted eller adresse', nærmeste: 'Nærmeste stasjon', endreSted: 'Endre startsted', utdatert: 'Oppsettet er endret. Søk på nytt for å oppdatere turene.', åpne: 'Åpne', lagret: 'Lagrede utflukter', lagretNote: 'Lagret — kontroller på nytt før du drar.', saaLangt: 'Så langt:',
  status: { gjennomførbar: { ikon: 'hake', tekst: 'Gjennomførbar' }, usikker: { ikon: 'spørsmål', tekst: 'Usikker' }, kandidat: { ikon: 'tid', tekst: 'Kandidat — ikke ferdig kontrollert' } },
  filterIkon: { natur: 'blad', kultur: 'bygning', rolig: 'gange' },
  min: 'min', opplevelser: 'opplevelser', opplevelse: 'opplevelse', matpause: 'matpause', matpauser: 'matpauser', vurdert: 'vurdert', bekreftet: 'bekreftet', sek: 's',
});

const flertall = (n, en, fl) => (n === 1 ? en : fl);

export function byggOppdag(doc, rot, h) {
  rot.textContent = '';
  const knapp = (id, klasse, tekst, f) => { const b = el(doc, 'button', { type: 'button', id, class: klasse, text: tekst }); b.addEventListener('click', f); return b; };
  const tilbake = el(doc, 'button', { type: 'button', id: 'uf-tilbake', class: 'uf-rundknapp uf-rundknapp--topp', 'aria-label': UF.tilbake }, ikon(doc, 'tilbake')); tilbake.addEventListener('click', () => h.onTilbake());
  const topp = el(doc, 'header', { class: 'uf-topp' }, tilbake, el(doc, 'h2', { class: 'uf-tittel', id: 'uf-tittel', text: UF.tittel }), el(doc, 'p', { class: 'uf-under', text: UF.under }));
  const valg = (id, ikonNavn, merke) => { const s = el(doc, 'select', { id, class: 'uf-valg', 'aria-label': merke }); return [s, el(doc, 'label', { class: 'uf-pille uf-pille--valg' }, ikon(doc, ikonNavn), s, ikon(doc, 'chevron'))]; };
  const [tid, tidPille] = valg('uf-tid', 'klokke', UF.tid); tid.addEventListener('change', () => h.onTid(Number(tid.value)));
  // Dato: en ekte datovelger (hvilken som helst dato fra i dag, ingen øvre grense).
  const dato = el(doc, 'input', { type: 'date', id: 'uf-dato', class: 'uf-valg uf-valg--dato', 'aria-label': UF.dato }); dato.addEventListener('change', () => h.onDato(dato.value));
  const datoPille = el(doc, 'label', { class: 'uf-pille uf-pille--valg' }, ikon(doc, 'kalender'), dato);
  // Startsted: pillen åpner et søkepanel (samme stedssøk som Utforsk). Tastaturstyrt, Escape lukker.
  const fra = el(doc, 'button', { type: 'button', class: 'uf-pille uf-pille--fast', id: 'uf-fra', 'aria-expanded': 'false', 'aria-controls': 'uf-sted' }, ikon(doc, 'pin'), el(doc, 'span', { id: 'uf-fra-tekst' }), ikon(doc, 'chevron')); fra.addEventListener('click', () => h.onStedKnapp());
  const sted = el(doc, 'input', { type: 'search', id: 'uf-sted-input', class: 'uf-sted-input', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: UF.stedSok, 'aria-label': UF.stedSok }), sugg = el(doc, 'div', { class: 'stop-sugg uf-sugg', id: 'uf-sted-sugg', hidden: true });
  sted.addEventListener('keydown', e => { if (e.key === 'Escape') h.onStedLukk(); }); bindPlaceInput(sted, sugg, q => h.finnSteder(q), r => h.onVelgSted(r));
  const panel = el(doc, 'section', { class: 'uf-sted', id: 'uf-sted', hidden: true, 'aria-label': UF.endreSted }, sted, sugg, knapp('uf-sted-nærmeste', 'uf-knapp', UF.nærmeste, () => h.onNærmeste()));
  // Antall opplevelser (1–3) som en gruppe valgknapper, og lunsj som bryter. Begge er oppsett som endrer søket: «Oppsettet er endret» vises som for dato og tid.
  const antallKnapper = [1, 2, 3].map(n => { const b = el(doc, 'button', { type: 'button', class: 'uf-segment', id: 'uf-antall-' + n, role: 'radio', 'aria-checked': 'false', text: String(n) }); b.addEventListener('click', () => h.onAntall(n)); return b; });
  const antallGruppe = el(doc, 'div', { class: 'uf-antall', role: 'radiogroup', 'aria-labelledby': 'uf-antall-etikett' }, el(doc, 'span', { class: 'uf-antall-etikett', id: 'uf-antall-etikett', text: UF.antall }), el(doc, 'div', { class: 'uf-segmenter' }, antallKnapper));
  const lunsjBryter = el(doc, 'button', { type: 'button', class: 'uf-bryter', id: 'uf-lunsj', role: 'switch', 'aria-checked': 'true' }, el(doc, 'span', { class: 'uf-bryter-etikett', text: UF.lunsj }), el(doc, 'span', { class: 'uf-bryter-tekst', id: 'uf-lunsj-tekst', text: UF.lunsjPå })); lunsjBryter.addEventListener('click', () => h.onLunsj());
  const oppsett = el(doc, 'section', { class: 'uf-oppsett', 'aria-label': 'Oppsett' }, fra, panel, el(doc, 'div', { class: 'uf-valgrad' }, datoPille, tidPille), el(doc, 'div', { class: 'uf-valgrad uf-valgrad--antall' }, antallGruppe, lunsjBryter), knapp('uf-start', 'uf-knapp uf-knapp--primaer', UF.start, () => h.onStartKnapp()), el(doc, 'p', { class: 'uf-utdatert', id: 'uf-utdatert', role: 'status', hidden: true, text: UF.utdatert }));
  const stat = el(doc, 'div', { class: 'uf-statuslinje', id: 'uf-statuslinje', hidden: true }, el(doc, 'strong', { class: 'uf-kicker', id: 'uf-kicker' }), el(doc, 'span', { class: 'uf-teller', id: 'uf-teller', 'aria-hidden': 'true' }));
  const sr = el(doc, 'p', { class: 'pk-sr', id: 'uf-sr' }, el(doc, 'span', { id: 'uf-status', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', text: UF.ingenMelding }));
  const sort = el(doc, 'select', { id: 'uf-sort', class: 'uf-valg', 'aria-label': UF.sorter }, SORTERINGER.map(s => el(doc, 'option', { value: s.id, text: s.navn, title: s.forklaring })));
  sort.addEventListener('change', () => h.onSort(sort.value));
  const verktøy = el(doc, 'div', { class: 'uf-verktøy', id: 'uf-verktøy', hidden: true }, el(doc, 'div', { class: 'uf-filter', id: 'uf-filter', role: 'group', 'aria-label': 'Filter' }),
    el(doc, 'div', { class: 'uf-sortrad' }, el(doc, 'label', { class: 'uf-pille uf-pille--valg uf-pille--sort' }, el(doc, 'span', { class: 'uf-pille-etikett', text: UF.sorter + ':' }), sort, ikon(doc, 'chevron'))), el(doc, 'p', { class: 'uf-sort-forklaring', id: 'uf-sort-forklaring' }));
  const liste = el(doc, 'div', { class: 'uf-liste', id: 'uf-liste' }), tom = el(doc, 'p', { class: 'uf-tom', id: 'uf-tom', hidden: true });
  const om = el(doc, 'details', { class: 'uf-om', id: 'uf-om', hidden: true }, el(doc, 'summary', { text: UF.omSoket }), el(doc, 'div', { id: 'uf-om-innhold' }));
  const lagret = el(doc, 'section', { class: 'uf-lagret', id: 'uf-lagret', hidden: true, 'aria-labelledby': 'uf-lagret-h' }, el(doc, 'h3', { class: 'uf-h3', id: 'uf-lagret-h', text: UF.lagret }), el(doc, 'div', { class: 'uf-liste', id: 'uf-lagret-liste' }));
  rot.append(el(doc, 'div', { class: 'uf uf--oppdag', id: 'uf-rot' }, topp, oppsett, sr, stat, verktøy, liste, tom, lagret, om));
}

/** Ett stort kort: bilde/motiv med navn og beskrivelse over, så fakta og status. Hele kortet er klikkbart via tittelknappen (strukket flate). */
/** «10:15–13:47 (3 t 15 min)»: start og slutt foran varigheten; uten dem bare varigheten (ingen oppdiktet tid). Kort og hero deler den. */
export const tidTekst = tur => (tur.start && tur.slutt ? `${tur.start}–${tur.slutt} (${tur.varighetTekst})` : tur.varighetTekst);
export function byggTurKort(doc, tur, h, { lagret = false } = {}) {
  const s = UF.status[tur.status], meta = [];
  if (tur.dato) meta.push(['kalender', tur.dato]);
  if (tur.varighetTekst) meta.push(['klokke', tidTekst(tur)]);
  meta.push(['stjerne', `${tur.antallOpplevelser} ${flertall(tur.antallOpplevelser, UF.opplevelse, UF.opplevelser)}`]);
  if (tur.matpauser) meta.push(['kopp', `${tur.matpauser} ${flertall(tur.matpauser, UF.matpause, UF.matpauser)}`]);
  const b = el(doc, 'button', { type: 'button', class: 'uf-kort-lenke', 'data-id': tur.id }, tur.navn); b.addEventListener('click', () => h.onÅpne(tur.id));
  return el(doc, 'article', { class: `uf-kort uf-kort--${tur.status}`, 'data-id': tur.id, 'data-status': tur.status },
    el(doc, 'div', { class: 'uf-kort-bilde' }, byggBilde(doc, tur), el(doc, 'div', { class: 'uf-kort-tekst' }, el(doc, 'h3', { class: 'uf-kort-tittel' }, b), el(doc, 'p', { class: 'uf-kort-beskr', text: tur.beskrivelse }))),
    el(doc, 'div', { class: 'uf-kort-fot' },
      el(doc, 'ul', { class: 'uf-meta' }, meta.map(([i, t]) => el(doc, 'li', {}, el(doc, 'span', { class: 'uf-meta-ikon' }, ikon(doc, i)), ' ', t))),
      el(doc, 'p', { class: 'uf-transport', text: tur.transport }),
      el(doc, 'p', { class: `uf-status uf-status--${tur.status}` }, el(doc, 'span', { class: 'uf-status-tegn' }, ikon(doc, s.ikon)), ' ', el(doc, 'span', { class: 'uf-status-tekst', text: s.tekst }), lagret ? el(doc, 'span', { class: 'uf-lagret-note', text: ' · ' + UF.lagretNote }) : null)));
}

/**
 * Oppdaterer Oppdag. `turer` = ferdig filtrert og sortert (turmodellen); `alle` = alle (for filtervalg).
 * `oppsett` = { start, datoer:[{v,l}], dato, tider:[{v,l}], tid }.
 */
export function oppdaterOppdag(doc, { turer, filterValg, filter, sortering, v, kjorer, harStartet, oppsett, melding, lagrede, h }) {
  const $ = id => doc.getElementById(id), pågår = !!(v && v.pågår);
  $('uf-fra-tekst').textContent = oppsett.start ? `${UF.fra} ${oppsett.start}` : UF.ingenStart;
  const sett = (sel, valg, verdi) => { if (!sel.options.length || sel.dataset.sig !== JSON.stringify(valg)) { sel.textContent = ''; for (const o of valg) sel.append(el(doc, 'option', { value: String(o.v), text: o.l })); sel.dataset.sig = JSON.stringify(valg); } sel.value = String(verdi); };
  sett($('uf-tid'), oppsett.tider, oppsett.tid); { const d = $('uf-dato'); d.min = oppsett.min || ''; if (d.value !== oppsett.dato) d.value = oppsett.dato; d.disabled = $('uf-tid').disabled = $('uf-fra').disabled = kjorer; }
  for (const n of [1, 2, 3]) { const b = $('uf-antall-' + n); b.setAttribute('aria-checked', String(oppsett.antall === n)); b.disabled = kjorer; }
  { const b = $('uf-lunsj'); b.setAttribute('aria-checked', String(!!oppsett.lunsj)); b.disabled = kjorer; $('uf-lunsj-tekst').textContent = oppsett.lunsj ? UF.lunsjPå : UF.lunsjAv; }
  $('uf-sted').hidden = !oppsett.stedÅpen || kjorer; $('uf-fra').setAttribute('aria-expanded', String(!!oppsett.stedÅpen && !kjorer)); $('uf-utdatert').hidden = !oppsett.utdatert;
  const st = $('uf-start'); st.dataset.kjorer = kjorer ? 'ja' : 'nei'; st.textContent = kjorer ? UF.avbryt : harStartet ? UF.pånytt : UF.start; st.disabled = !kjorer && !oppsett.start;
  if (melding) { const s = $('uf-status'); if (s.textContent !== melding) s.textContent = melding; }
  $('uf-statuslinje').hidden = !v;
  if (v) { $('uf-kicker').textContent = v.tilstand.status; $('uf-teller').textContent = pågår ? ` · ${v.oversikt.totalt} ${UF.vurdert} · ${v.oversikt.bekreftet} ${UF.bekreftet}${v.tidSek != null ? ` · ${String(v.tidSek).replace('.', ',')} ${UF.sek}` : ''}` : ''; }
  // verktøy: filter + sortering (vises når det finnes turer)
  const vk = $('uf-verktøy'); vk.hidden = !(turer.length || filter); const fe = $('uf-filter'); fe.textContent = '';
  const chip = (id, tekst) => { const b = el(doc, 'button', { type: 'button', class: 'uf-chip', 'aria-pressed': String((filter || null) === id), 'data-filter': id || '' }, id && UF.filterIkon[id] ? ikon(doc, UF.filterIkon[id]) : null, el(doc, 'span', { text: tekst })); b.addEventListener('click', () => h.onFilter(id)); return b; };
  if (filterValg.length || filter) { fe.append(chip(null, UF.alle), ...filterValg.map(f => chip(f.id, f.navn))); } fe.hidden = !fe.childNodes.length;
  $('uf-sort').value = sortering; $('uf-sort-forklaring').textContent = (SORTERINGER.find(s => s.id === sortering) || {}).forklaring || '';
  // kort — nøkkelstyrt (stabil node-identitet; nye kort settes inn, fokus bevares)
  const liste = $('uf-liste'), har = new Map([...liste.children].map(c => [c.dataset.id, c])), ønsket = turer.map(t => t.id);
  for (const [id, node] of har) if (!ønsket.includes(id)) node.remove();
  let forrige = null; for (const t of turer) { let n = har.get(t.id); if (!n) n = byggTurKort(doc, t, h); if (forrige ? forrige.nextSibling !== n : liste.firstChild !== n) liste.insertBefore(n, forrige ? forrige.nextSibling : liste.firstChild); forrige = n; }
  [...liste.children].forEach((k, i) => k.classList.toggle('uf-kort--hero', i === 0));   // første kort er hero (bare visuelt)
  const tom = $('uf-tom'); tom.hidden = !(v && !pågår && !turer.length); tom.textContent = tom.hidden ? '' : (filter ? 'Ingen av turene passer dette filteret.' : v.tilstand.overskrift);
  // lagrede
  const ls = $('uf-lagret'); ls.hidden = !lagrede.length; const ll = $('uf-lagret-liste'); ll.textContent = ''; for (const t of lagrede) ll.append(byggTurKort(doc, t, { onÅpne: id => h.onÅpneLagret(id) }, { lagret: true }));
  // om søket (omfang og tilstandstekst — ærligheten flyttet hit fra den gamle resultatlisten)
  const om = $('uf-om'); om.hidden = !v; if (v) { const oi = $('uf-om-innhold'); oi.textContent = ''; oi.append(el(doc, 'p', { class: 'uf-p', text: v.tilstand.tekst }), el(doc, 'ul', { class: 'pk-ul' }, v.omfang.linjer.map(t => el(doc, 'li', { text: t }))));
    if (v.omfang.stoppårsak) oi.append(el(doc, 'p', { class: 'uf-p', text: v.omfang.stoppårsak })); if (v.omfang.årsaker.length) oi.append(el(doc, 'p', { class: 'uf-liten', text: 'Det som ikke er undersøkt, og hvorfor:' }), el(doc, 'ul', { class: 'pk-ul' }, v.omfang.årsaker.map(a => el(doc, 'li', { text: `${a.tekst} (${a.antallTekst})` }))));
    if (v.omfang.merknader.length) oi.append(el(doc, 'ul', { class: 'pk-ul' }, v.omfang.merknader.map(t => el(doc, 'li', { text: t })))); }
}
