/** REISE: situasjonshodet og NESTE HANDLING (DOM). Neste handling er alltid det tydeligste på skjermen: størst tekst, egen farge etter tone, og handlingsknappene rett under. */
import { el } from '../pakkerDom.js';
import { kortInnhold, badge, fyllStoppvalg, heroRad, tavleRadEl } from './reiseforlop.js';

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

/**
 * Neste handling som ET KORT I SAMME STIL som kortene under (`kortInnhold`: navn + framme/reisetid, grunn-linje, linjemerke + går/spor/gå om). Avgangsvalg (`neste.rik`) får den rike stilen;
 * øvrige situasjoner (gå til stoppet, om bord, bytte …) bruker samme ramme med tittel, fakta-rad og setning.
 */
export function byggNesteKort(doc, neste, h) {
  // KOMPAKT (v1.218.472, «alt for høye kort»): i DISCOVER er toppen BARE stopplinja («Bogerud · 7 min å gå · mot sør»), og bare en dempet avviks-linje når gangtid/posisjon er usikker eller stram. Avgangene er raden(e) under; trykk på en rad velger den.
  if (neste.stopplinje) {
    const s = neste.stopplinje, k = el(doc, 'div', { class: `rs-neste rs-neste--linje ${TONE[neste.tone] || TONE.info}` },
      el(doc, 'div', { class: 'rs-stopplinje' }, el(doc, 'strong', { class: 'rs-stopplinje-navn', text: s.navn }), s.gang ? el(doc, 'span', { class: 'rs-stopplinje-gang', text: s.gang }) : null),
      s.avvik ? el(doc, 'span', { class: `rs-margin rs-margin--${s.avvik.tone}`, text: s.avvik.tekst }) : null);
    if (Number.isFinite(neste.tid)) k.dataset.tid = String(neste.tid);
    return k;
  }
  const rik = neste.rik;
  const grunn = rik && (neste.grunn || (neste.anbefalt ? 'Første du rekker' : null));
  const sh = rik && neste.stopphode;
  const innhold = rik
    // TOPPKORTET I TAVLAS SPRÅK: stopphode (etikett + stort stoppnavn + gangtid), så SAMME rad som i Auto-tavle (stort «GÅ OM N MIN», til/fra, FRAMME, SPOR) som «hero», og under den Reises egen tydelighet: Anbefalt-pille + grunn. «Velg denne» under (knapper).
    ? [sh ? el(doc, 'div', { class: 'rs-stopphode' }, el(doc, 'div', { class: 'set-label', text: sh.etikett }), el(doc, 'div', { class: 'auto-stop-name' }, el(doc, 'span', { class: 'auto-stop-label', text: sh.navn }), sh.gang ? el(doc, 'span', { class: 'rs-stopphode-gang', text: sh.gang }) : null)) : null,
      heroRad(doc, { ...rik, mot: rik.navn, anbefalt: !!neste.anbefalt, id: null, fra: sh ? null : rik.fra, gangMin: sh ? null : rik.gangMin }),   // gangtiden står én gang: i stopphodet (som i Auto-tavle)
      neste.anbefalt || grunn ? el(doc, 'span', { class: 'rs-kort-grunn' }, neste.anbefalt ? el(doc, 'span', { class: 'rs-anbefalt', text: 'Anbefalt' }) : null, neste.anbefalt && grunn ? ' ' : null, grunn ? doc.createTextNode(grunn) : null) : null,
      neste.margin ? el(doc, 'span', { class: `rs-margin rs-margin--${neste.margin.tone}`, text: neste.margin.tekst }) : null].filter(Boolean)
    : [el(doc, 'strong', { class: 'rs-kort-navn rs-neste-tittel', text: neste.tittel }),
      neste.fakta && neste.fakta.length ? el(doc, 'dl', { class: 'rs-fakta' }, neste.fakta.map(f => el(doc, 'div', { class: `rs-faktum rs-faktum--${f.etikett}` }, el(doc, 'dt', { text: f.etikett }), el(doc, 'dd', { text: f.verdi })))) : null];
  const kort = el(doc, 'div', { class: `rs-neste ${TONE[neste.tone] || TONE.info}` },
    el(doc, 'div', { class: 'rs-kort-boks' }, innhold,
      neste.under ? el(doc, 'p', { class: 'rs-neste-under', text: neste.under }) : null,
      neste.utforsk && neste.utforsk.length ? el(doc, 'div', { class: 'rs-utforsk' }, el(doc, 'h3', { class: 'rs-h3', text: 'Eller utforsk videre' }), neste.utforsk.map(u => { const b = el(doc, 'button', { type: 'button', class: 'rs-utforsk-knapp', 'data-handling': u.id }, el(doc, 'strong', { text: u.tekst }), el(doc, 'small', { text: u.under })); b.addEventListener('click', () => h.onHandling(u.id, u)); return b; })) : null,
      neste.knapper && neste.knapper.length ? el(doc, 'div', { class: 'rs-knapper' }, neste.knapper.map((k, i) => { const b = el(doc, 'button', { type: 'button', class: `rs-knapp cta-btn${i === 0 && k.id !== 'avslutt' ? ' rs-knapp--hoved' : ' secondary'}`, 'data-handling': k.id, text: k.tekst }); b.addEventListener('click', () => h.onHandling(k.id, k)); return b; })) : null));
  if (Number.isFinite(neste.tid)) kort.dataset.tid = String(neste.tid);
  return kort;
}

/** Neste handling i bunnflatens topp. */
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
    const k = (valg.knapper || []).find(x => x.id === id), tom = id === 'mot' && (!k || !!k.tom), på = !!(k && k.aktiv) || (id === 'hjem' && visHjem);
    // SAMME BRIKKE SOM AUTO-TAVLE (`.auto-fra-knapp`): pille med navnet og linjene i liten skrift. `rs-inngang` beholdes som krok.
    const b = el(doc, 'button', { type: 'button', class: `auto-fra-knapp rs-inngang${på ? ' valgt rs-inngang--på' : ''}`, 'data-inngang': id, 'aria-pressed': String(på), 'aria-disabled': tom ? 'true' : null, title: tom ? tomTekst : null }, tekst, k && k.linjer ? el(doc, 'small', { class: 'omr-linjer', text: k.linjer }) : tom ? el(doc, 'small', { class: 'omr-linjer', text: 'ingen avganger herfra' }) : null);
    b.addEventListener('click', () => { if (!tom) h.onRetning(id); });
    return b;
  };
  rot.append(lag('mot', 'Mot sentrum', 'Ingen avganger mot sentrum herfra'), lag('hjem', 'Hjemover', ''));
}

/**
 * «Sammenlign»: beste avgang pr. transportmiddel med «Foretrekk» (brukerens eget valg, delt via t.autoSort). Skjules uten to ulike moduser. `aria-pressed` = foretrukket; samme knapp igjen fjerner valget.
 */
export function fyllSammenlign(doc, rot, sml, h) {
  rot.textContent = ''; rot.hidden = !sml;
  if (!sml) return;
  rot.append(el(doc, 'h3', { class: 'rs-h3', text: 'Sammenlign transportmiddel' }), el(doc, 'ul', { class: 'rs-sml' }, sml.rader.map(r => {
    const b = el(doc, 'button', { type: 'button', class: `rs-foretrekk${r.foretrukket ? ' rs-foretrekk--på' : ''}`, 'data-foretrekk': r.modus, 'aria-pressed': String(!!r.foretrukket), 'aria-label': `${r.foretrukket ? 'Fjern' : 'Foretrekk'} ${r.navn}`, text: r.foretrukket ? 'Foretrukket ✓' : 'Foretrekk' });
    b.addEventListener('click', () => h.onForetrekk(r.modus));
    // SAMME RAD SOM AUTO-TAVLE (ikke klikkbar; «Foretrekk» er knappen): modusnavn + Anbefalt + Foretrekk over, tavleraden under.
    return el(doc, 'li', { class: `rs-sml-rad${r.anbefalt ? ' rs-sml-rad--anbefalt' : ''}`, 'data-modus': r.modus },
      el(doc, 'div', { class: 'rs-sml-topp' }, el(doc, 'strong', { class: 'rs-sml-navn', text: r.navn }), r.anbefalt ? el(doc, 'span', { class: 'rs-anbefalt', text: 'Anbefalt' }) : null, b),
      tavleRadEl(doc, { ...r, mot: r.mot || r.navn, anbefalt: !!r.anbefalt }, { knapp: false }));
  })));
}

/**
 * «DU SER UT TIL Å VÆRE PÅ …» (Reise, uten startet reise): GPS-sporet følger en tur. Én knapp pr. kandidat («Følg reisen») og × («Nei, ikke på noen av disse»); ved tvil er ingen valgt for deg.
 * Samme kortstil som resten (`.rs-kort-boks`). Skjult uten hypotese.
 */
export function fyllHypotese(doc, rot, hyp, h) {
  rot.textContent = ''; rot.hidden = !hyp;
  if (!hyp) return;
  const kort = el(doc, 'div', { class: 'rs-kort-boks rs-hypotese' },
    el(doc, 'div', { class: 'rs-hypotese-topp' }, el(doc, 'strong', { class: 'rs-kort-navn', text: hyp.tittel }), (() => { const x = el(doc, 'button', { type: 'button', class: 'rs-hypotese-x', 'aria-label': 'Nei, ikke på noen av disse', text: '×' }); x.addEventListener('click', () => h.onAvvis(hyp.kandidater.map(k => k.id))); return x; })()),
    el(doc, 'ul', { class: 'rs-hypotese-liste' }, hyp.kandidater.map(k => {
      const b = el(doc, 'button', { type: 'button', class: 'rs-knapp cta-btn rs-knapp--hoved', 'data-følg': k.id, text: 'Følg reisen' }); b.addEventListener('click', () => h.onFølg(k.id, k.valgt));
      const valg = k.stopp && k.stopp.length && h.onHypoteseMål ? (() => { const d = el(doc, 'details', { class: 'rs-hypotese-mal' }, el(doc, 'summary', { text: k.valgt ? `Går av: ${k.valgt}` : 'Hvor går du av? (valgfritt)' })); fyllStoppvalg(doc, d, k.stopp, navn => h.onHypoteseMål(k.id, navn), { overskrifter: false }); if (k.valgt) d.open = true; return d; })() : null;
      return el(doc, 'li', { class: 'rs-hypotese-rad' }, el(doc, 'div', { class: 'rs-hypotese-tekst' }, badge(doc, k.linje), ' ', el(doc, 'strong', { text: k.mot ? `mot ${k.mot}` : '' }), k.neste ? el(doc, 'span', { class: 'rs-hypotese-neste', text: `neste stopp: ${k.neste}` }) : null), valg, b);
    })));
  rot.append(kort);
}
