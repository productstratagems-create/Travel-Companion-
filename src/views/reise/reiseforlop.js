/** REISE: reiseforløpet (DOM): hele reisen i kronologisk rekkefølge, aktiv etappe fremhevet, tidligere og kommende synlige. Snarveier (mot sentrum/hjemover) i DISCOVER. */
import { varighetTekst } from '../../ui/fmt.js';
import { el } from '../pakkerDom.js';
import { linjemerke } from '../../ui/linjemerke.js';
import { tavleRadHtml } from '../../ui/tavleRad.js';

/** Linjemerket er appens felles (ui/linjemerke.js, `.lm`) — samme merke som Auto og Rute. `rs-linje` beholdes som krok. */
export const badge = (doc, l) => { const w = doc.createElement('span'); w.innerHTML = linjemerke({ kode: (l && l.code) || '?', farge: l && l.bg, tekst: l && l.fg, modus: l && l.mode, logo: false, klasse: 'rs-linje' }); return w.firstChild; };

function etappe(doc, r) {
  return el(doc, 'li', { class: `rs-etappe rs-etappe--${r.status}`, 'aria-current': r.status === 'aktiv' ? 'step' : null },
    el(doc, 'div', { class: 'rs-etappe-skinne', 'aria-hidden': 'true' }, el(doc, 'span', { class: 'rs-etappe-prikk' })),
    el(doc, 'div', { class: 'rs-etappe-tekst' },
      el(doc, 'div', { class: 'rs-etappe-topp' }, badge(doc, r.linje), ' ', el(doc, 'strong', { text: r.mot ? `mot ${r.mot}` : `${r.fra} → ${r.til}` }), r.status === 'aktiv' ? el(doc, 'span', { class: 'rs-nå', text: 'nå' }) : null),
      el(doc, 'div', { class: 'rs-etappe-tid', text: [r.fra && r.til ? `${r.fra} ${r.fraKl || ''} → ${r.til} ${r.tilKl || ''}`.replace(/\s+/g, ' ').trim() : [r.fraKl, r.tilKl].filter(Boolean).join(' → '), r.spor ? `spor ${r.spor}` : null].filter(Boolean).join(' · ') }),
      r.gåEtterMin != null ? el(doc, 'div', { class: 'rs-etappe-gang', text: `${varighetTekst(r.gåEtterMin)} å gå etterpå` }) : null));
}

export function fyllForløp(doc, rot, forløp, vekt, h) {
  rot.textContent = ''; rot.dataset.vekt = vekt || 'middels';
  if (forløp.type === 'oppgaver') {
    rot.append(el(doc, 'h3', { class: 'rs-h3', text: 'Snarveier' }));
    if (!forløp.rader.length) { rot.append(el(doc, 'p', { class: 'rs-tom', text: forløp.tom })); return; }
    for (const g of forløp.rader) rot.append(el(doc, 'div', { class: 'rs-oppgave' }, el(doc, 'h4', { class: 'rs-h4', text: g.tittel }), el(doc, 'ul', { class: 'rs-rader' }, g.rader.map(r => radLi(doc, r, h)))));
    return;
  }
  rot.append(el(doc, 'h3', { class: 'rs-h3', text: 'Reiseforløp' }), el(doc, 'ol', { class: 'rs-etapper' }, forløp.rader.map(r => etappe(doc, r))));
  if (forløp.stopp && forløp.stopp.length > 1 && h && h.onAnkomst && forløp.stopp.some(s => s.fra)) {
    fyllStoppvalg(doc, rot, forløp.stopp.filter(s => !s.fra), h.onAnkomst);
  } else if (forløp.stopp && forløp.stopp.length > 1) rot.append(el(doc, 'details', { class: 'rs-stopp' }, el(doc, 'summary', { text: `${forløp.stopp.length} stopp på turen` }), el(doc, 'ol', { class: 'rs-stopp-liste' }, forløp.stopp.map(s => el(doc, 'li', {}, el(doc, 'span', { class: 'rs-stopp-kl', text: s.kl || '–' }), ' ', s.navn)))));
  if (forløp.ankomst) rot.append(el(doc, 'p', { class: 'rs-ankomst', text: `Forventet ankomst ${forløp.ankomst}` }));
  if (forløp.fremdrift && forløp.fremdrift.neste) rot.append(el(doc, 'div', { class: 'rs-strip', id: 'rs-strip', 'aria-label': 'Fremdrift' }));
}

/**
 * «OFTE BRUKT» + «HVOR GÅR DU AV?»: ÉN definisjon av stoppvalget (som Autos «ofte brukt» / «alle stopp»), brukt i Reise valgt og i hypotesekortet. Ett trykk velger.
 * `stopp`: [{navn, kl, mål, ofte}] — alle stopp etter påstigning, i turens rekkefølge; `mål` = valgt.
 */
export function fyllStoppvalg(doc, rot, stopp, onVelg, { overskrifter = true } = {}) {
  const knapp = s => { const b = el(doc, 'button', { type: 'button', class: `rs-ank-stopp${s.mål ? ' rs-ank-stopp--valgt' : ''}`, 'data-ankomst': s.navn, 'aria-pressed': s.mål ? 'true' : 'false' }, el(doc, 'strong', { text: s.navn }), el(doc, 'span', { text: (s.mål ? 'går av her · ' : '') + (s.kl ? 'framme ' + s.kl : '') })); b.addEventListener('click', () => onVelg(s.navn)); return b; };
  const fav = stopp.filter(s => s.ofte);
  if (fav.length) rot.append(overskrifter ? el(doc, 'h3', { class: 'rs-h3', text: 'Ofte brukt å gå av' }) : el(doc, 'p', { class: 'rs-ank-merke', text: 'Ofte brukt å gå av' }), el(doc, 'div', { class: 'rs-ank-liste' }, fav.map(knapp)));
  rot.append(overskrifter ? el(doc, 'h3', { class: 'rs-h3', text: 'Hvor går du av?' }) : el(doc, 'p', { class: 'rs-ank-merke', text: 'Alle stopp' }), el(doc, 'div', { class: 'rs-ank-liste' }, stopp.map(knapp)));
}

/**
 * REISES RAD = AUTO-TAVLAS RAD (v1.218.371). Samme markup og stil som Auto-tavle (`tavleRadHtml`, ui/tavleRad.js: stort «GÅ OM N MIN», linjemerke + destinasjon, «til …», «○ fra … · N min å gå»,
 * FRAMME / går / reisetid, SPOR-boks, aksentstripe på anbefalt, dempet «rekker ikke»), så de to skjermene ER samme app. Reise-radens data gjøres om til tavleradens form her, og ingen egen radmarkup finnes lenger.
 * @param r { id, linje:{code,bg,fg,mode}, mot, ms, min, gåOmMin, rekker:'rekker'|'rekker-ikke'|'vet-ikke', til, frammeMs, fra, gangMin, spor, anbefalt }
 */
export function radTilTavle(r) {
  const l = r.linje || {}, ankKjent = Number.isFinite(r.frammeMs) && r.til;
  return { d: { lines: [{ code: l.code, colour: l.bg, tekst: l.fg, id: l.id, mode: l.mode }], frontText: r.mot || '' }, ms: r.ms, innstilt: false,
    call: { quay: { publicCode: r.spor || null }, _fra: r.fra ? { name: r.fra } : null },
    rekker: r.rekker !== 'rekker-ikke', gåOm: Number.isFinite(r.gåOmMin) ? r.gåOmMin : null, gang: Number.isFinite(r.gangMin) ? r.gangMin : null, herNavn: null,
    ank: ankKjent ? { navn: r.til, ms: r.frammeMs } : null, best: !!r.anbefalt, stedMerke: r.merke || null };
}
// «Nå» regnes tilbake fra radens egen tid og minutter (stabilt: ingen flyktig klokke i modellen, som ville bygget DOM på nytt hvert sekund). Uten begge: klokka.
const tavleNå = r => (Number.isFinite(r.ms) && Number.isFinite(r.min) ? r.ms - r.min * 60000 : Date.now());
/** Radens HTML (tavleradens), som element: en `<button class="at-rad">`. `div` = ikke klikkbar (toppkortets hero). */
export function tavleRadEl(doc, r, { knapp = true } = {}) {
  const w = doc.createElement('div');
  const ms = Number.isFinite(r.ms) ? r.ms : tavleNå(r) + (Number(r.min) || 0) * 60000;
  let html = tavleRadHtml(radTilTavle({ ...r, ms }), tavleNå(r), 0);
  if (!knapp) html = html.replace(/^<button type="button"/, '<div').replace(/<\/button>$/, '</div>');
  w.innerHTML = html;
  return w.firstChild;
}
/** HERO-RADEN i toppkortet: samme rad, men ikke en knapp (knappen «Velg denne» står under). */
export function heroRad(doc, r) { const x = tavleRadEl(doc, { ...r, anbefalt: true }, { knapp: false }); x.classList.add('at-hero'); return x; }

/** En avgangsrad i lista: tavleradens, med «Anbefalt»-pille når den er anbefalt (Reises egen tydelighet), og klikk som velger den. */
export function radLi(doc, r, h) {
  const li = el(doc, 'li', { class: `rs-rad at-li${r.anbefalt ? ' rs-rad--anbefalt' : ''}` });
  const rad = tavleRadEl(doc, r);
  if (r.anbefalt) { const midt = rad.querySelector('.at-midt'); if (midt) midt.append(el(doc, 'span', { class: 'rs-anbefalt rs-anbefalt--stjerne', text: '★', title: 'Anbefalt', 'aria-label': 'Anbefalt' })); }
  li.append(rad);
  if (h && h.onVelg) li.addEventListener('click', () => h.onVelg(r.id));   // også klikk på selve li (testbar), knappen inni boble hit
  return li;
}

/**
 * ÉN KORTSTIL for avganger (Reise): navn + «framme hh:mm / reisetid» til høyre, grunn-linje, og linjemerke + «går · spor · gå om».
 * Brukes av «Steder du har valgt før»-kortene OG av toppkortet, så de ser ut som samme ting. Ren DOM, ingen hendelser (kalleren knytter dem).
 * @param k { navn, framme, reisetid, grunn, linje, mot, går, om, spor, gåOm, flere, anbefalt }
 */
export function kortInnhold(doc, k) {
  const hvordan = [k.mot ? `mot ${k.mot}` : null, k.går ? `går ${k.går}` : null, k.om || null, k.spor ? `spor ${k.spor}` : null].filter(Boolean).join(' · ');
  return [
    el(doc, 'span', { class: 'rs-kort-topp' }, el(doc, 'strong', { class: `rs-kort-navn${k.erTopp ? ' rs-neste-tittel' : ''}`, text: k.navn }), k.framme ? el(doc, 'span', { class: 'rs-kort-framme' }, k.framme, k.reisetid ? el(doc, 'small', { text: k.reisetid }) : null) : null),
    k.anbefalt || k.grunn ? el(doc, 'span', { class: 'rs-kort-grunn' }, k.anbefalt ? el(doc, 'span', { class: 'rs-anbefalt', text: 'Anbefalt' }) : null, k.anbefalt && k.grunn ? ' ' : null, k.grunn ? doc.createTextNode(k.grunn) : null) : null,
    el(doc, 'span', { class: 'rs-kort-hvordan' }, k.linje ? badge(doc, k.linje) : null, k.linje ? ' ' : null, hvordan, k.gåOm ? el(doc, 'span', { class: `rs-gaa${k.gåOm === 'gå nå' ? ' rs-gaa--nå' : ''}`, text: ' · ' + k.gåOm }) : null, k.flere ? el(doc, 'span', { class: 'rs-kort-flere', text: ' · ' + k.flere }) : null),
  ].filter(Boolean);
}

/**
 * «STOPP FORAN» (Reise, om bord): stoppene som ligger foran på turen med ETA, og overgangene fra de nærmeste. Hvert stopp er en sammenleggbar linje; det første står åpent som standard.
 * Åpen/lukket-valget eies av kalleren (`åpen(id, i)`, `onToggle(id, åpen)`), så ombygging (nytt minutt) ikke lukker det brukeren åpnet.
 * Ærlig om hva vi ikke vet: «henter …», «fikk ikke hentet», «ingen overganger innen 30 min» er tre ulike setninger.
 */
export function fyllForan(doc, rot, foran, { åpen, onToggle, onAvstigning } = {}) {
  rot.textContent = ''; rot.hidden = !foran;
  if (!foran) return;
  rot.append(el(doc, 'h3', { class: 'rs-h3', text: 'Stopp foran' }));
  rot.append(el(doc, 'p', { class: 'rs-foran-kilde', text: foran.kilde === 'gps' ? (foran.ved ? `Du er ved ${foran.ved} (fra GPS).` : 'Fra GPS-sporet ditt.') : 'Etter rutetid – vi har ikke bekreftet hvor du er.' }));
  if (foran.mangler || !foran.stopp.length) { rot.append(el(doc, 'p', { class: 'rs-tom', text: 'Vi har ikke stoppene foran på denne turen ennå.' })); return; }
  const tekstFor = o => !o ? 'Overganger hentes for de nærmeste stoppene.' : o.status === 'venter' || o.status === 'henter' ? 'Henter overgangsmuligheter …' : o.status === 'feil' ? 'Fikk ikke hentet overgangsmuligheter.' : (o.rader.length ? null : 'Ingen overganger innen 30 min.');
  const favoritter = foran.stopp.filter(s => s.ofte && !s.mål);
  if (onAvstigning && favoritter.length) {
    rot.append(el(doc, 'h3', { class: 'rs-h3', text: 'Ofte brukt å gå av' }));
    rot.append(el(doc, 'div', { class: 'rs-foran-ofte' }, favoritter.map(s => { const b = el(doc, 'button', { type: 'button', class: 'rs-foran-ofte-knapp', 'data-gaav': s.navn }, el(doc, 'strong', { text: s.navn }), el(doc, 'span', { text: s.kl ? 'framme ' + s.kl : '' })); b.addEventListener('click', () => onAvstigning(s.navn)); return b; })));
    rot.append(el(doc, 'h3', { class: 'rs-h3', text: 'Alle stopp' }));
  }
  rot.append(el(doc, 'ul', { class: 'rs-foran-liste' }, foran.stopp.map((s, i) => {
    const o = s.overganger, tekst = tekstFor(o);
    const d = el(doc, 'details', { class: 'rs-foran-stopp', 'data-stopp': s.id }, el(doc, 'summary', {}, el(doc, 'strong', { text: s.navn }), s.mål ? el(doc, 'span', { class: 'rs-foran-mål', text: 'går av her' }) : null, el(doc, 'span', { class: 'rs-foran-tid', text: [s.kl, s.om].filter(Boolean).join(' · ') }), o && o.status === 'ok' && o.totalt ? el(doc, 'small', { class: 'rs-foran-ant', text: o.totalt === 1 ? '1 overgang' : o.totalt + ' overganger' }) : null),
      s.mål || !onAvstigning ? null : (() => { const b = el(doc, 'button', { type: 'button', class: 'rs-knapp rs-foran-gaav', 'data-gaav': s.navn, text: 'Gå av her' }); b.addEventListener('click', () => onAvstigning(s.navn)); return b; })(),
      tekst ? el(doc, 'p', { class: 'rs-tom', text: tekst }) : el(doc, 'ul', { class: 'rs-ov' }, o.rader.map(r => el(doc, 'li', { class: `rs-ov-rad${r.relevant ? ' rs-ov-rad--relevant' : ''}` }, badge(doc, r.linje), ' ', el(doc, 'strong', { text: r.mot }), el(doc, 'span', { class: 'rs-ov-tid', text: [r.kl, r.mins != null ? `${r.mins} min etter ankomst` : null, r.spor ? `spor ${r.spor}` : null].filter(Boolean).join(' · ') })))));
    if (åpen ? åpen(s.id, i) : i === 0) d.open = true;
    d.addEventListener('toggle', () => { if (onToggle) onToggle(s.id, d.open); });
    return el(doc, 'li', {}, d);
  })));
}
