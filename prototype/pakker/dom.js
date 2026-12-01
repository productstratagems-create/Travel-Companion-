/**
 * DOM-LAG (C1 stoppunkt 2). Bygger og oppdaterer skjermen fra visningsobjekter (visningsmodell.js / delvis.js). Tar `doc` som parameter (jsdom i tester, nettleser i prototypen).
 * Ingen nett, ingen lagring. Alle tekster kommer fra visningsobjektene eller UI_ETIKETTER (hviteliste, testet). Ingen spinner/progress/prosent.
 * Oppdatering er nøkkelstyrt (pakke-id): eksisterende kort gjenbrukes (stabil node-identitet), nye settes inn — fokus og åpne `details` bevares.
 */
import { PROVENIENS_FORKLARING, loggTid } from './delvis.js';

/** Alle faste UI-tekster (utenom data). Testen krever at all synlig tekst er enten fra visningsobjektene eller står her. */
export const UI_ETIKETTER = Object.freeze({
  tittel: 'Utflukt', tittelTillegg: '(prototype)', merke: 'Avspilling av innspilt søk – ikke live', hopp: 'Hopp til resultatene',
  utseende: 'Utseende', lys: 'Lys', mørk: 'Mørk', auto: 'Auto', standard: 'Standard', blågrå: 'Blågrå',
  velgScenario: 'Velg scenario', scenarier: 'Scenarier', avspilling: 'Avspilling', spill: 'Spill', pause: 'Pause', neste: 'Neste hendelse', tilStart: 'Til start', hastighet: 'Hastighet', tempoMerke: 'Pausene mellom hendelsene er avspillingstempo, ikke måledata.',
  sok: 'Søket', statusMelding: 'Siste melding til skjermleser', ingenMelding: 'Ingen melding ennå.', undersokt: 'Hva er undersøkt', hendelser: 'Hendelser', ingenHendelser: 'Ingen hendelser ennå.',
  tomGruppe: 'Ingen i denne gruppen ennå.', visPakkene: 'Vis pakkene', seHeleDagen: 'Se hele dagen', bekreftet: 'Bekreftet', usikkert: 'Usikkert', mangler: 'Mangler opplysninger', kildefeil: 'Datakilde feilet', ikkeBeregnet: 'Ikke beregnet', ikkeVurdert: 'Ikke vurdert', hvorfor: 'Hvorfor den ikke går', innhold: 'Innhold',
  kildeRegistrert: 'Kilde: registrert opptak (B4/B3).', kildeRegistrertAvspilt: 'Kilde: registrert opptak (B4). Mellomtilstandene er beregnet fra de registrerte pakkene.', kildeKonstruert: 'Kilde: KONSTRUERT strøm fra deterministiske testdata — ikke et opptak av et ekte søk.',
  ikkeUndersoktHvorfor: 'Det som ikke er undersøkt, og hvorfor:', palett: 'Palett', stegForSteg: 'Steg for steg', soketPagar: 'Søket pågår', soketFerdig: 'Søket er ferdig', soketStoppet: 'Søket stoppet', saaLangt: 'Så langt:',
  bunnTittel: 'Om merkene', bunnDesign: 'Designet er en frosset kopi av appens visuelle språk (se DESIGN-KILDE.md).', konstruertTag: 'konstruert', registrertTag: 'registrert',
  gruppeOverskrift: { bekreftet: 'Bekreftet gjennomførbare', usikre: 'Mulige, men usikre', ikkeVurdertFerdig: 'Kunne ikke vurderes ferdig', avviste: 'Går ikke' },
  gruppeTegn: { bekreftet: '✓', usikre: '?', ikkeVurdertFerdig: '…', avviste: '✕' },
});
export const GRUPPER = Object.freeze(['bekreftet', 'usikre', 'ikkeVurdertFerdig', 'avviste']);

const el = (doc, tag, o = {}, ...barn) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(o)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : v); } for (const b of barn.flat()) if (b != null) e.append(b); return e; };
const chip = (doc, p) => el(doc, 'span', { class: 'pk-prov pk-prov--' + p, 'data-proveniens': p, title: PROVENIENS_FORKLARING[p], text: p });
const liste = (doc, klasse, tekster, ordnet = false) => el(doc, ordnet ? 'ol' : 'ul', { class: klasse }, tekster.map(t => el(doc, 'li', { text: t })));

/* ── Tema ──────────────────────────────────────────────────────────────────────────────────── */
export function settTema(doc, valg, mm) {
  const rot = doc.documentElement, mørk = valg === 'mørk' || (valg === 'auto' && mm && mm('(prefers-color-scheme: dark)').matches !== false && !(mm('(prefers-color-scheme: light)').matches));
  if (valg === 'lys' || (valg === 'auto' && !mørk)) rot.setAttribute('data-theme', 'light'); else rot.removeAttribute('data-theme');
  rot.setAttribute('data-tema-valg', valg);
}
export function settPalett(doc, valg) { const r = doc.documentElement; if (valg === 'blågrå') r.setAttribute('data-palette', 'bluegrey'); else r.removeAttribute('data-palette'); r.setAttribute('data-palett-valg', valg); }

/* ── Kort ──────────────────────────────────────────────────────────────────────────────────── */
export function byggKort(doc, p) {
  const T = UI_ETIKETTER, a = el(doc, 'article', { class: `pk-kort pk-kort--${p.gruppe}`, 'data-id': p.id, 'data-gruppe': p.gruppe });
  a.append(el(doc, 'h3', { class: 'pk-kort-tittel', text: p.overskrift }), el(doc, 'p', { class: 'pk-status-merke' }, el(doc, 'span', { class: 'pk-tegn', 'aria-hidden': 'true', text: T.gruppeTegn[p.gruppe] }), ' ', el(doc, 'span', { class: 'pk-status-tekst', text: p.status.tekst })));
  a.append(liste(doc, 'pk-innhold', p.innhold), el(doc, 'p', { class: 'pk-nokkel', text: p.nøkkeltall.join(' · ') }));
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

/* ── Skjelett ──────────────────────────────────────────────────────────────────────────────── */
export function byggSkjerm(doc, rot, scenarier, h) {
  const T = UI_ETIKETTER; rot.textContent = '';
  const knappGruppe = (klasse, label, items, onClick, pressed) => el(doc, 'div', { class: klasse, role: 'group', 'aria-label': label }, items.map(x => { const b = el(doc, 'button', { type: 'button', class: 'pk-knapp', 'data-id': x.id, 'aria-pressed': pressed(x) ? 'true' : 'false' }, el(doc, 'span', { class: 'pk-knapp-tekst', text: x.etikett }), x.tag ? el(doc, 'span', { class: 'pk-tag pk-tag--' + x.tag, text: ' ' + x.tag }) : null); b.addEventListener('click', () => onClick(x.id)); return b; }));
  const hopp = el(doc, 'a', { class: 'pk-hopp', href: '#pk-resultater', text: T.hopp });
  const header = el(doc, 'header', { class: 'pk-header' }, el(doc, 'h1', { class: 'pk-title' }, T.tittel + ' ', el(doc, 'span', { class: 'pk-title-tillegg', text: T.tittelTillegg })), el(doc, 'p', { class: 'pk-merke', text: T.merke }),
    knappGruppe('pk-tema', T.utseende, [{ id: 'lys', etikett: T.lys }, { id: 'mørk', etikett: T.mørk }, { id: 'auto', etikett: T.auto }], h.onTema, x => x.id === 'mørk'),
    knappGruppe('pk-palett', T.palett, [{ id: 'standard', etikett: T.standard }, { id: 'blågrå', etikett: T.blågrå }], h.onPalett, x => x.id === 'standard'));
  const velger = el(doc, 'section', { class: 'pk-seksjon', 'aria-labelledby': 'pk-h-velg' }, el(doc, 'h2', { id: 'pk-h-velg', class: 'pk-h2', text: T.velgScenario }),
    el(doc, 'div', { class: 'pk-velger' }, el(doc, 'label', { for: 'pk-scenario', class: 'pk-liten', text: T.scenarier + ' ' }), (() => { const s = el(doc, 'select', { id: 'pk-scenario', class: 'pk-select' }, scenarier.map(x => el(doc, 'option', { value: x.id, text: `${x.id} ${x.tittel} (${x.kilde === 'konstruert' ? T.konstruertTag : T.registrertTag})` }))); s.addEventListener('change', () => h.onVelg(s.value)); return s; })()),
    el(doc, 'p', { class: 'pk-kilde', id: 'pk-kilde' }),
    el(doc, 'div', { class: 'pk-kontroll', role: 'group', 'aria-label': T.avspilling }, ...['spill', 'neste', 'tilStart'].map(id => { const b = el(doc, 'button', { type: 'button', class: 'pk-knapp pk-knapp--kontroll', id: 'pk-k-' + id, text: T[id] }); b.addEventListener('click', () => h.onKontroll(id)); return b; })),
    el(doc, 'div', { class: 'pk-hastighet', role: 'group', 'aria-label': T.hastighet }, ['steg', '1', '10', '50'].map(id => { const b = el(doc, 'button', { type: 'button', class: 'pk-knapp pk-knapp--liten', 'data-hastighet': id, 'aria-pressed': id === '10' ? 'true' : 'false', text: id === 'steg' ? T.stegForSteg : id + '×' }); b.addEventListener('click', () => h.onHastighet(id)); return b; })),
    el(doc, 'p', { class: 'pk-liten', text: T.tempoMerke }));
  const sok = el(doc, 'section', { class: 'pk-seksjon pk-sok', 'aria-labelledby': 'pk-h-sok' }, el(doc, 'h2', { id: 'pk-h-sok', class: 'pk-h2', text: T.sok }),
    el(doc, 'p', { class: 'pk-statuslinje', id: 'pk-statuslinje' }, el(doc, 'span', { class: 'pk-liten', text: T.statusMelding + ': ' }), el(doc, 'span', { id: 'pk-status', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', text: T.ingenMelding })),
    el(doc, 'div', { class: 'pk-tilstand', id: 'pk-tilstand' }, el(doc, 'p', { class: 'pk-kicker', id: 'pk-t-status' }), el(doc, 'h3', { class: 'pk-h3', id: 'pk-t-overskrift' }), el(doc, 'p', { class: 'pk-p', id: 'pk-t-tekst' }), el(doc, 'p', { class: 'pk-pagar', id: 'pk-pagar' })),
    el(doc, 'details', { class: 'pk-omfang', id: 'pk-omfang', open: true }, el(doc, 'summary', { text: T.undersokt }), el(doc, 'div', { id: 'pk-omfang-innhold' })),
    el(doc, 'details', { class: 'pk-logg', id: 'pk-logg', open: true }, el(doc, 'summary', { id: 'pk-logg-sammendrag' }), el(doc, 'div', { class: 'pk-logg-rull', tabindex: '0', role: 'region', 'aria-label': T.hendelser }, el(doc, 'ol', { class: 'pk-logg-liste', id: 'pk-logg-liste' }))));
  const resultater = el(doc, 'div', { id: 'pk-resultater', class: 'pk-resultater', tabindex: '-1', 'aria-busy': 'false' }, GRUPPER.map(g => el(doc, 'section', { class: `pk-gruppe pk-gruppe--${g}`, 'data-gruppe': g, 'aria-labelledby': 'pk-g-' + g },
    el(doc, 'h2', { class: 'pk-h2 pk-gruppe-tittel', id: 'pk-g-' + g }), el(doc, 'p', { class: 'pk-tom', text: T.tomGruppe }), el(doc, 'details', { class: 'pk-gr-detaljer', open: g !== 'avviste' }, el(doc, 'summary', { text: T.visPakkene }), el(doc, 'div', { class: 'pk-liste' })))));
  const bunn = el(doc, 'footer', { class: 'pk-fot' }, el(doc, 'h2', { class: 'pk-h2', text: T.bunnTittel }), el(doc, 'ul', { class: 'pk-ul' }, ['registrert', 'beregnet', 'konstruert'].map(p => el(doc, 'li', {}, chip(doc, p), ' ', el(doc, 'span', { text: PROVENIENS_FORKLARING[p] })))), el(doc, 'p', { class: 'pk-liten', text: T.bunnDesign }));
  rot.append(hopp, el(doc, 'main', { class: 'pk-main' }, header, velger, sok, resultater, bunn));
}

/* ── Oppdatering (nøkkelstyrt) ─────────────────────────────────────────────────────────────── */
export function oppdater(doc, { scenario, steg, spiller, melding }) {
  const T = UI_ETIKETTER, v = steg.visning, $ = id => doc.getElementById(id), pågår = v.pågår === true;
  const kildeTekst = scenario.kilde === 'konstruert' ? T.kildeKonstruert : scenario.visning === 'avspilling' ? T.kildeRegistrertAvspilt : T.kildeRegistrert;
  $('pk-kilde').textContent = kildeTekst; $('pk-kilde').dataset.proveniens = scenario.kilde;
  // tilstand + «Søket pågår» (beregnet)
  // Et delresultat skal aldri lese som et ferdig resultat: mens søket pågår og overskriften ikke selv sier «så langt», settes «Så langt:» foran.
  const sålangt = pågår && !/så langt/i.test(v.tilstand.overskrift) && v.tilstand.overskrift !== 'Søker …' && v.tilstand.overskrift !== 'Søket er i gang';
  $('pk-t-overskrift').textContent = sålangt ? `${T.saaLangt} ${v.tilstand.overskrift.charAt(0).toLowerCase()}${v.tilstand.overskrift.slice(1)}` : v.tilstand.overskrift; $('pk-t-tekst').textContent = v.tilstand.tekst;
  const p = v.proveniens || {}, tek = $('pk-t-overskrift'); tek.dataset.proveniens = p.tilstand || '';
  // Søkets status står som kicker RETT OVER overskriften (så overskriften alltid leses sammen med om søket pågår, er ferdig eller stoppet). «Søket pågår» er beregnet, aldri registrert.
  const statusTekst = v.tilstand.status || (pågår ? T.soketPagar : v.omfang.stoppårsak ? T.soketStoppet : T.soketFerdig);
  const kick = $('pk-t-status'); kick.textContent = ''; kick.append(el(doc, 'strong', { text: statusTekst }), ' ', chip(doc, v.status ? v.status.proveniens : pågår ? (scenario.kilde === 'konstruert' ? 'konstruert' : 'beregnet') : (p.tilstand || scenario.kilde)));
  const pagar = $('pk-pagar'); pagar.textContent = '';
  if (v.status && v.status.begrunnelse) pagar.append(el(doc, 'span', { class: 'pk-liten', text: v.status.begrunnelse }));
  const th = $('pk-tilstand'); th.dataset.pågår = String(pågår);
  // omfang
  const oi = $('pk-omfang-innhold'); oi.textContent = '';
  oi.append(el(doc, 'p', { class: 'pk-prov-rad' }, chip(doc, p.omfang || scenario.kilde)), liste(doc, 'pk-ul', v.omfang.linjer));
  if (v.omfang.stoppårsak) oi.append(el(doc, 'p', { class: 'pk-p', text: v.omfang.stoppårsak }));
  if (v.omfang.årsaker && v.omfang.årsaker.length) oi.append(el(doc, 'p', { class: 'pk-liten', text: T.ikkeUndersoktHvorfor }), liste(doc, 'pk-ul', v.omfang.årsaker.map(a => `${a.tekst} (${a.antallTekst})`)));
  if (v.omfang.merknader && v.omfang.merknader.length) oi.append(liste(doc, 'pk-ul', v.omfang.merknader));
  // logg
  const ll = $('pk-logg-liste'); ll.textContent = '';
  const likt = steg.logg.length > 0 && steg.logg.every(l => l.proveniens === steg.logg[0].proveniens);   // ett merke i overskriften når alle hendelser har samme proveniens
  if (!steg.logg.length) ll.append(el(doc, 'li', { class: 'pk-liten', text: T.ingenHendelser }));
  for (const l of steg.logg) ll.append(el(doc, 'li', { 'data-proveniens': l.proveniens }, l.tid != null ? el(doc, 'span', { class: 'pk-kl', text: loggTid(l) }) : null, l.tid != null ? ' ' : null, el(doc, 'span', { text: l.tekst }), likt ? null : ' ', likt ? null : chip(doc, l.proveniens)));
  const sam = $('pk-logg-sammendrag'); sam.textContent = `${T.hendelser} (${steg.logg.length}) `; if (likt) sam.append(chip(doc, steg.logg[0].proveniens));
  const rull = ll.parentNode; rull.scrollTop = rull.scrollHeight;
  // melding til skjermleser (kun milepæler; setter ikke tekst hvis uendret)
  if (melding) { const s = $('pk-status'); if (s.textContent !== melding) s.textContent = melding; }
  // grupper — nøkkelstyrt
  const res = $('pk-resultater'); res.setAttribute('aria-busy', pågår ? 'true' : 'false');
  for (const g of GRUPPER) {
    const sek = res.querySelector(`[data-gruppe="${g}"]`), liste_ = sek.querySelector('.pk-liste'), tittel = sek.querySelector('h2');
    tittel.textContent = v.gruppeOverskrifter[g]; sek.querySelector('.pk-tom').hidden = v.grupper[g].length > 0;
    sek.querySelector('details').hidden = v.grupper[g].length === 0;
    const ønsket = v.grupper[g].map(x => x.id), har = new Map([...liste_.children].map(c => [c.dataset.id, c]));
    for (const [id, node] of har) if (!ønsket.includes(id)) node.remove();
    let forrige = null;
    for (const x of v.grupper[g]) { let node = har.get(x.id); if (!node) { node = byggKort(doc, x); node.dataset.proveniens = p.grupper || scenario.kilde; } if (forrige ? forrige.nextSibling !== node : liste_.firstChild !== node) liste_.insertBefore(node, forrige ? forrige.nextSibling : liste_.firstChild); forrige = node; }
  }
  // kontroller
  const ferdig = spiller.ferdig;
  const set = (id, tekst, disabled) => { const b = $(id); if (!b) return; if (tekst) b.textContent = tekst; b.disabled = !!disabled; };
  set('pk-k-spill', spiller.spiller ? T.pause : T.spill, scenario.visning === 'sluttresultat' || spiller.hastighet === 'steg'); set('pk-k-neste', null, spiller.ferdig); set('pk-k-tilStart', null, spiller.i < 0);
  for (const b of doc.querySelectorAll('[data-hastighet]')) b.setAttribute('aria-pressed', String(b.dataset.hastighet === spiller.hastighet));
  void ferdig;
}
