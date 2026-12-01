/**
 * DOM for «Utflukt» (opplevelsespakker) i appen. Bygger og oppdaterer skjermen fra visSøk-objektet (src/pakker/visningsmodell.js). Tar `doc` som parameter (jsdom i tester).
 * Kortene er portert fra prototypen (prototype/pakker/dom.js, C1 stoppunkt 2); tests/c1/utflukt.test.js binder dem (samme HTML for samme pakke).
 * Utelatt fra produktet: scenariovelger, avspilling, proveniensmerker (registrert/beregnet/konstruert), hendelseslogg. Ingen spinner, ingen prosent.
 * Oppdatering er nøkkelstyrt (pakke-id): eksisterende kort gjenbrukes (stabil node-identitet), nye settes inn — fokus og åpne `details` bevares.
 */
import { oversiktTekst } from '../pakker/visningsmodell.js';

/** Alle faste UI-tekster (utenom visSøk-teksten). Testen krever at all synlig tekst er enten fra visningsobjektet eller står her. */
export const ETIKETTER = Object.freeze({
  tittel: 'utflukt', tilbake: '← tilbake', sok: 'Søket', start: 'Finn dagsturer', avbryt: 'Avbryt søket', pånytt: 'Søk på nytt', undersokt: 'Hva er undersøkt', tomGruppe: 'Ingen i denne gruppen ennå.',
  visPakkene: 'Vis pakkene', seHeleDagen: 'Se hele dagen', bekreftet: 'Bekreftet', usikkert: 'Usikkert', mangler: 'Mangler opplysninger', kildefeil: 'Datakilde feilet', ikkeBeregnet: 'Ikke beregnet', ikkeVurdert: 'Ikke vurdert', hvorfor: 'Hvorfor den ikke går',
  ikkeUndersoktHvorfor: 'Det som ikke er undersøkt, og hvorfor:', saaLangt: 'Så langt:', statusMelding: 'Siste melding til skjermleser', ingenMelding: 'Ingen melding ennå.',
  introTittel: 'Dagsturer med to opplevelser og lunsj', ingenStart: 'Vi vet ikke hvor du er, så vi kan ikke søke ennå. Åpne appen med posisjon på, eller velg et startsted i en annen skjerm først.',
  kunneIkkeStarte: 'Søket kunne ikke startes. Prøv igjen.', ruteTid: 'Tidene er rutetid, ikke sanntid.',
  gruppeTegn: { bekreftet: '✓', usikre: '?', ikkeVurdertFerdig: '…', avviste: '✕' },
  // Dagsforløpet (UI-etiketter; selve ordene for typen kommer fra pakken)
  dagsforløp: 'Dagsforløp', dagAvreise: 'Avreise', dagLunsj: 'Lunsj', dagHjemme: 'Hjemme', dagOpplevelse: 'Opplevelse', tellerVurdert: 'vurdert', tellerBekreftet: 'bekreftet', tellerSek: 's',
});
/** Ikon pr. ledd (bare dekor, aria-hidden): typen i klartekst står ved siden av. */
const LEDD_IKON = Object.freeze({ avreise: '🚆', lunsj: '🍽', hjemme: '🏠' }), TYPE_IKON = Object.freeze({ turrute: '🥾', 'nasjonal turrute': '🥾', 'regional turrute': '🥾', 'utfartsområde': '🏞' });
export const GRUPPER = Object.freeze(['bekreftet', 'usikre', 'ikkeVurdertFerdig', 'avviste']);

export const el = (doc, tag, o = {}, ...barn) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(o)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v); } for (const b of barn.flat()) if (b != null) e.append(b); return e; };
export const liste = (doc, klasse, tekster, ordnet = false) => el(doc, ordnet ? 'ol' : 'ul', { class: klasse }, tekster.map(t => el(doc, 'li', { text: t })));

/* ── Kort (portert fra prototypen) ─────────────────────────────────────────────────────────── */
export function byggKort(doc, p) {
  const T = ETIKETTER, a = el(doc, 'article', { class: `pk-kort pk-kort--${p.gruppe}`, 'data-id': p.id, 'data-gruppe': p.gruppe });
  a.append(el(doc, 'h3', { class: 'pk-kort-tittel', text: p.overskrift }), el(doc, 'p', { class: 'pk-status-merke' }, el(doc, 'span', { class: 'pk-tegn', 'aria-hidden': 'true', text: T.gruppeTegn[p.gruppe] }), ' ', el(doc, 'span', { class: 'pk-status-tekst', text: p.status.tekst })));
  // Dagsforløp: avreise → opplevelse → (lunsj) → opplevelse → hjemme. Klokkeslett fra visPakke.dagsforløp; et ikke-beregnet ledd er tomt (strek), aldri et gjettet klokkeslett.
  a.append(el(doc, 'ol', { class: 'pk-dag', 'aria-label': T.dagsforløp }, (p.dagsforløp || []).map(x => el(doc, 'li', { class: 'pk-dag-ledd' + (x.bekreftet ? '' : ' pk-dag-ledd--tomt'), 'data-nokkel': x.nøkkel },
    el(doc, 'span', { class: 'pk-dag-ikon', 'aria-hidden': 'true', text: x.nøkkel === 'opplevelse' ? (TYPE_IKON[x.type] || '📍') : LEDD_IKON[x.nøkkel] }),
    el(doc, 'span', { class: 'pk-dag-kl', text: x.klokke || '–' }),
    el(doc, 'span', { class: 'pk-dag-navn', text: x.nøkkel === 'avreise' ? T.dagAvreise : x.nøkkel === 'lunsj' ? T.dagLunsj : x.nøkkel === 'hjemme' ? T.dagHjemme : (x.type || T.dagOpplevelse) })))));
  a.append(liste(doc, 'pk-innhold', p.innhold), el(doc, 'ul', { class: 'pk-chips pk-nokkel' }, p.nøkkeltall.map(t => el(doc, 'li', { class: 'pk-chip', text: t }))));
  const boks = (klasse, tittel, items) => el(doc, 'div', { class: 'pk-boks ' + klasse }, el(doc, 'h4', { class: 'pk-boks-tittel', text: tittel }), items);
  if (p.bekreftet.length) a.append(boks('pk-bekreftet', T.bekreftet, liste(doc, 'pk-ul', p.bekreftet)));
  if (p.usikkert.length) a.append(boks('pk-usikkert', T.usikkert, el(doc, 'ul', { class: 'pk-ul' }, p.usikkert.map(u => el(doc, 'li', {}, el(doc, 'span', { text: u.tekst }), ' ', el(doc, 'span', { class: 'pk-rad', text: u.konsekvens }))))));
  const medKonsekvens = items => el(doc, 'ul', { class: 'pk-ul' }, items.map(u => el(doc, 'li', {}, el(doc, 'span', { text: u.tekst }), ' ', el(doc, 'span', { class: 'pk-rad', text: u.konsekvens }))));
  if (p.mangler.length) a.append(boks('pk-mangler', T.mangler, medKonsekvens(p.mangler)));
  if (p.kildefeil.length) a.append(boks('pk-kildefeil', T.kildefeil, medKonsekvens(p.kildefeil)));
  if (p.ikkeBeregnetTekst) a.append(boks('pk-ikkeberegnet', T.ikkeBeregnet, el(doc, 'p', { class: 'pk-p', text: p.ikkeBeregnetTekst })));
  if (p.ikkeVurdertForklaring) a.append(boks('pk-ikkevurdert', T.ikkeVurdert, el(doc, 'p', { class: 'pk-p', text: p.ikkeVurdertForklaring })));
  if (p.hvorfor.length) a.append(boks('pk-hvorfor', T.hvorfor, liste(doc, 'pk-ul', p.hvorfor)));
  if (p.avvistNotat) a.append(el(doc, 'p', { class: 'pk-avvistnotat', text: p.avvistNotat }));
  a.append(el(doc, 'details', { class: 'pk-dag' }, el(doc, 'summary', { text: T.seHeleDagen }), el(doc, 'ol', { class: 'pk-tidslinje' }, p.tidslinje.map(r => el(doc, 'li', { class: r.bekreftet ? '' : 'pk-ikkebekreftet' }, el(doc, 'span', { class: 'pk-kl', text: r.klokke }), ' ', el(doc, 'span', { text: r.tekst + (r.bekreftet ? '' : ' (ikke bekreftet)') }))))));
  a.append(el(doc, 'p', { class: 'pk-merknad', text: p.merknader.join(' ') }));
  return a;
}

/* ── Skjerm ────────────────────────────────────────────────────────────────────────────────── */
/** `h` = { onStart(), onAvbryt(), onTilbake() }. Bygger ett skall; oppdater() fyller det. */
export function byggSkjerm(doc, rot, h) {
  const T = ETIKETTER; rot.textContent = '';
  const topp = el(doc, 'div', { class: 'pk-topp' }, (() => { const b = el(doc, 'button', { type: 'button', class: 'nav-back', id: 'pk-tilbake', text: T.tilbake }); b.addEventListener('click', () => h.onTilbake()); return b; })(), el(doc, 'h2', { class: 'pk-tittel', id: 'pk-tittel', text: T.tittel }));
  const oppsett = el(doc, 'section', { class: 'pk-oppsett', 'aria-labelledby': 'pk-h-intro' }, el(doc, 'h3', { class: 'pk-h3', id: 'pk-h-intro', text: T.introTittel }), el(doc, 'p', { class: 'pk-p', id: 'pk-oppsett-tekst' }),
    (() => { const b = el(doc, 'button', { type: 'button', class: 'pk-knapp pk-knapp--primaer', id: 'pk-start', text: T.start }); b.addEventListener('click', () => (b.dataset.kjorer === 'ja' ? h.onAvbryt() : h.onStart())); return b; })());
  const sok = el(doc, 'section', { class: 'pk-seksjon pk-sok', id: 'pk-sok', hidden: true, 'aria-labelledby': 'pk-h-sok' }, el(doc, 'h3', { id: 'pk-h-sok', class: 'pk-h2', text: T.sok }),
    // Meldingen til skjermleser er et live-område som er VISUELT skjult (ro: ingen teknisk linje i bildet), men leses opp.
    el(doc, 'p', { class: 'pk-sr', id: 'pk-statuslinje' }, el(doc, 'span', { id: 'pk-status', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', text: T.ingenMelding })),
    el(doc, 'p', { class: 'pk-teller', id: 'pk-teller', 'aria-hidden': 'true', hidden: true }),
    el(doc, 'div', { class: 'pk-tilstand', id: 'pk-tilstand' }, el(doc, 'p', { class: 'pk-kicker', id: 'pk-t-status' }), el(doc, 'h3', { class: 'pk-h3', id: 'pk-t-overskrift' }), el(doc, 'p', { class: 'pk-p', id: 'pk-t-tekst' })),
    el(doc, 'details', { class: 'pk-omfang', id: 'pk-omfang', open: true }, el(doc, 'summary', { text: T.undersokt }), el(doc, 'div', { id: 'pk-omfang-innhold' })));
  const resultater = el(doc, 'div', { id: 'pk-resultater', class: 'pk-resultater', tabindex: '-1', 'aria-busy': 'false' }, GRUPPER.map(g => el(doc, 'section', { class: `pk-gruppe pk-gruppe--${g}`, 'data-gruppe': g, 'aria-labelledby': 'pk-g-' + g },
    el(doc, 'h3', { class: 'pk-h2 pk-gruppe-tittel', id: 'pk-g-' + g }), el(doc, 'p', { class: 'pk-tom', text: T.tomGruppe }), el(doc, 'details', { class: 'pk-gr-detaljer', open: g !== 'avviste' }, el(doc, 'summary', { text: T.visPakkene }), el(doc, 'div', { class: 'pk-liste' })))));
  rot.append(el(doc, 'div', { class: 'pk', id: 'pk-rot' }, topp, oppsett, sok, resultater));
}

/** Tekst til oppsettlinjen (hvor og når), skilt med « · ». Kun det appen vet. */
export function oppsettTekst(start, dato) { return start ? `Fra ${start} · ${dato || ''}`.trim() : ETIKETTER.ingenStart; }

/** Milepælsmelding til skjermleser: bare noen få, korte (aldri hele listen). Samme oversikt som overskriften. */
export function melding(forrige, v) {
  const pågår = v.pågår === true, o = v.oversikt, tid = v.tidSek != null ? ` etter ${String(v.tidSek).replace('.', ',')} sekunder` : '';
  if (!pågår && (!forrige || forrige.pågår)) return `${v.tilstand.status}${tid}. ${oversiktTekst(o)}${v.omfang.stoppårsak || v.tilstand.status === 'Søket stoppet av deg' ? ' Ikke alt er undersøkt.' : ''}`;
  if (pågår && o.totalt >= 1 && (!forrige || forrige.oversikt.totalt === 0)) return o.bekreftet ? `Første pakke funnet${tid}, og den er bekreftet gjennomførbar.` : `Første pakke funnet${tid}. Den er ikke bekreftet gjennomførbar.`;
  if (pågår && o.bekreftet >= 1 && (!forrige || forrige.oversikt.bekreftet === 0)) return `Første bekreftet gjennomførbare pakke funnet${tid}.`;
  return null;
}

/** Oppdaterer skjermen fra visSøk-objektet. `kjorer`: søket går (Avbryt vises). */
export function oppdater(doc, { v, melding: mel, kjorer, harStartet, oppsett }) {
  const T = ETIKETTER, $ = id => doc.getElementById(id), pågår = v ? v.pågår === true : false;
  { const o = $('pk-oppsett-tekst'); o.textContent = ''; const deler = (oppsett || '').split(' · ').filter(Boolean); if (deler.length > 1 && oppsett_ok(oppsett)) deler.forEach((d, i) => { if (i) o.append(' · '); o.append(el(doc, 'span', { class: 'pk-chip' }, d)); }); else o.textContent = oppsett || ''; }
  const startKnapp = $('pk-start'); startKnapp.dataset.kjorer = kjorer ? 'ja' : 'nei'; startKnapp.textContent = kjorer ? T.avbryt : (harStartet ? T.pånytt : T.start); startKnapp.disabled = !kjorer && !oppsett_ok(oppsett);
  $('pk-sok').hidden = !v;
  if (!v) return;
  // Tellerband (bare mens søket går): faktiske tall fra oversikten og tiden, ingen prosent/spinner. Visuelt: live-regionen leser milepælene.
  { const t = $('pk-teller'); t.hidden = !pågår; t.textContent = pågår ? `${v.oversikt.totalt} ${T.tellerVurdert} · ${v.oversikt.bekreftet} ${T.tellerBekreftet}${v.tidSek != null ? ` · ${String(v.tidSek).replace('.', ',')} ${T.tellerSek}` : ''}` : ''; }
  // Et delresultat skal aldri lese som et ferdig resultat: mens søket pågår og overskriften ikke selv sier «så langt», settes «Så langt:» foran.
  const sålangt = pågår && !/så langt/i.test(v.tilstand.overskrift) && v.tilstand.overskrift !== 'Søker …';
  $('pk-t-overskrift').textContent = sålangt ? `${T.saaLangt} ${v.tilstand.overskrift.charAt(0).toLowerCase()}${v.tilstand.overskrift.slice(1)}` : v.tilstand.overskrift; $('pk-t-tekst').textContent = v.tilstand.tekst;
  const kick = $('pk-t-status'); kick.textContent = ''; kick.append(el(doc, 'strong', { text: v.tilstand.status })); $('pk-tilstand').dataset.pågår = String(pågår);
  const oi = $('pk-omfang-innhold'); oi.textContent = ''; oi.append(liste(doc, 'pk-ul', v.omfang.linjer));
  if (v.omfang.stoppårsak) oi.append(el(doc, 'p', { class: 'pk-p', text: v.omfang.stoppårsak }));
  if (v.omfang.årsaker && v.omfang.årsaker.length) oi.append(el(doc, 'p', { class: 'pk-liten', text: T.ikkeUndersoktHvorfor }), liste(doc, 'pk-ul', v.omfang.årsaker.map(a => `${a.tekst} (${a.antallTekst})`)));
  if (v.omfang.merknader && v.omfang.merknader.length) oi.append(liste(doc, 'pk-ul', v.omfang.merknader));
  if (mel) { const s = $('pk-status'); if (s.textContent !== mel) s.textContent = mel; }
  const res = $('pk-resultater'); res.setAttribute('aria-busy', pågår ? 'true' : 'false');
  for (const g of GRUPPER) {
    const sek = res.querySelector(`[data-gruppe="${g}"]`), liste_ = sek.querySelector('.pk-liste');
    sek.querySelector('h3').textContent = v.gruppeOverskrifter[g]; sek.querySelector('.pk-tom').hidden = v.grupper[g].length > 0; sek.querySelector('details').hidden = v.grupper[g].length === 0;
    const ønsket = v.grupper[g].map(x => x.id), har = new Map([...liste_.children].map(c => [c.dataset.id, c]));
    for (const [id, node] of har) if (!ønsket.includes(id)) node.remove();
    let forrige = null;
    for (const x of v.grupper[g]) { let node = har.get(x.id); if (!node) node = byggKort(doc, x); if (forrige ? forrige.nextSibling !== node : liste_.firstChild !== node) liste_.insertBefore(node, forrige ? forrige.nextSibling : liste_.firstChild); forrige = node; }
    if (g === 'bekreftet') [...liste_.children].forEach((k, i) => k.classList.toggle('pk-kort--hero', i === 0));   // første bekreftede kort: større tittel (bare visuelt)
  }
}
const oppsett_ok = t => !!t && t !== ETIKETTER.ingenStart;
