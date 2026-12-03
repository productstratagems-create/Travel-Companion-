/** REISE: reiseforløpet (DOM): hele reisen i kronologisk rekkefølge, aktiv etappe fremhevet, tidligere og kommende synlige. Snarveier (mot sentrum/hjemover) i DISCOVER. */
import { el } from '../pakkerDom.js';

export const badge = (doc, l) => el(doc, 'span', { class: 'rs-linje', style: l && l.bg ? `background:${l.bg};color:${l.fg ? (String(l.fg).startsWith('#') ? l.fg : '#' + l.fg) : '#fff'}` : null, text: (l && l.code) || '?' });

function etappe(doc, r) {
  return el(doc, 'li', { class: `rs-etappe rs-etappe--${r.status}`, 'aria-current': r.status === 'aktiv' ? 'step' : null },
    el(doc, 'div', { class: 'rs-etappe-skinne', 'aria-hidden': 'true' }, el(doc, 'span', { class: 'rs-etappe-prikk' })),
    el(doc, 'div', { class: 'rs-etappe-tekst' },
      el(doc, 'div', { class: 'rs-etappe-topp' }, badge(doc, r.linje), ' ', el(doc, 'strong', { text: r.mot ? `mot ${r.mot}` : `${r.fra} → ${r.til}` }), r.status === 'aktiv' ? el(doc, 'span', { class: 'rs-nå', text: 'nå' }) : null),
      el(doc, 'div', { class: 'rs-etappe-tid', text: [r.fra && r.til ? `${r.fra} ${r.fraKl || ''} → ${r.til} ${r.tilKl || ''}`.replace(/\s+/g, ' ').trim() : [r.fraKl, r.tilKl].filter(Boolean).join(' → '), r.spor ? `spor ${r.spor}` : null].filter(Boolean).join(' · ') }),
      r.gåEtterMin != null ? el(doc, 'div', { class: 'rs-etappe-gang', text: `${r.gåEtterMin} min å gå etterpå` }) : null));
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
  if (forløp.stopp && forløp.stopp.length > 1) rot.append(el(doc, 'details', { class: 'rs-stopp' }, el(doc, 'summary', { text: `${forløp.stopp.length} stopp på turen` }), el(doc, 'ol', { class: 'rs-stopp-liste' }, forløp.stopp.map(s => el(doc, 'li', {}, el(doc, 'span', { class: 'rs-stopp-kl', text: s.kl || '–' }), ' ', s.navn)))));
  if (forløp.ankomst) rot.append(el(doc, 'p', { class: 'rs-ankomst', text: `Forventet ankomst ${forløp.ankomst}` }));
  if (forløp.fremdrift && forløp.fremdrift.neste) rot.append(el(doc, 'div', { class: 'rs-strip', id: 'rs-strip', 'aria-label': 'Fremdrift' }));
}

/** En avgangsrad: linjemerke, mål, tid, hvor lenge til, gangtid og om du rekker den (bare fra god posisjon). */
export function radLi(doc, r, h) {
  const rekk = r.rekker === 'rekker' ? 'Rekker' : r.rekker === 'rekker-ikke' ? 'Rekker ikke' : null;
  const b = el(doc, 'li', { class: `rs-rad${r.rekker === 'rekker-ikke' ? ' rs-rad--ikke' : ''}${r.anbefalt ? ' rs-rad--anbefalt' : ''}` },
    badge(doc, r.linje), el(doc, 'div', { class: 'rs-rad-tekst' }, el(doc, 'strong', { text: r.mot }), r.anbefalt ? el(doc, 'span', { class: 'rs-anbefalt', text: 'Anbefalt' }) : null, el(doc, 'span', { class: 'rs-rad-under', text: [r.fra, r.gangMin != null ? (r.gangMin <= 0 ? 'ved stoppet' : `${r.gangMin} min å gå${r.gangM ? ' (' + r.gangM + ' m)' : ''}`) : null, r.direkte ? 'direkte' : null, r.framme ? r.framme + (r.reisetid ? ' · ' + r.reisetid : '') : null, r.neste && r.neste.length ? `deretter ${r.neste.join(', ')}` : null].filter(Boolean).join(' · ') })),
    r.spor ? el(doc, 'div', { class: 'rs-rad-spor', 'aria-label': `spor ${r.spor}` }, el(doc, 'small', { text: 'spor' }), el(doc, 'strong', { text: String(r.spor) })) : null,
    el(doc, 'div', { class: 'rs-rad-tid' }, el(doc, 'strong', { text: r.tid || '–' }), el(doc, 'span', { text: r.om || '' }), r.gåOm ? el(doc, 'span', { class: `rs-gaa${r.gåOm === 'gå nå' ? ' rs-gaa--nå' : ''}`, text: r.gåOm }) : rekk ? el(doc, 'span', { class: `rs-rekker rs-rekker--${r.rekker}`, text: rekk }) : null));
  if (h && h.onVelg) { b.tabIndex = 0; b.setAttribute('role', 'button'); b.setAttribute('aria-label', `Velg ${r.mot} ${r.tid || ''}`.trim()); b.addEventListener('click', () => h.onVelg(r.id)); b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); h.onVelg(r.id); } }); }
  return b;
}
