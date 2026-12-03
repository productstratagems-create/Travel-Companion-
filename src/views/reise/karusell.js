/**
 * REISE: KARUSELLEN i toppkortet (DOM, ren): beste avgang først, så de neste du rekker, ett kort av gangen (scroll-snap). Kontroller for dem som ikke sveiper: pil-knapper, tastaturpiler og
 * en teller («2 av 4», `aria-live`). Valgt kort huskes på radens id av kalleren (`onValgt`) og rulles direkte til igjen når kortene bygges på nytt (ingen animasjon, ingen tilbakestilling til kort 1).
 * Sveip bygger ingenting på nytt: bare teller, prikker og piler oppdateres.
 */
import { el } from '../pakkerDom.js';

export const KARUSELL = Object.freeze({ gruppe: 'Avganger du rekker', slide: 'avgang', teller: (i, n) => `${i + 1} av ${n}`, forrige: 'Forrige avgang', neste: 'Neste avgang' });

/**
 * @param kort    [{ id, element }]  (element = ferdig tegnet neste-kort)
 * @param k       { valgtId, onValgt(id), reduser: boolean (prefers-reduced-motion) }
 * @returns element (karusellen)
 */
export function byggKarusell(doc, kort, k = {}) {
  const n = kort.length;
  let idx = Math.max(0, kort.findIndex(x => x.id === k.valgtId));
  const spor = el(doc, 'div', { class: 'rs-karusell-spor', tabindex: '0', role: 'presentation' }, kort.map((x, i) => { x.element.setAttribute('role', 'group'); x.element.setAttribute('aria-roledescription', KARUSELL.slide); x.element.setAttribute('aria-label', KARUSELL.teller(i, n)); x.element.dataset.id = x.id; return x.element; }));
  const teller = el(doc, 'span', { class: 'rs-karusell-teller', 'aria-live': 'polite' }), prikker = el(doc, 'span', { class: 'rs-prikker', 'aria-hidden': 'true' }, kort.map(() => el(doc, 'span', { class: 'rs-prikk-liten' })));
  const forrige = el(doc, 'button', { type: 'button', class: 'rs-pil rs-pil--forrige', 'aria-label': KARUSELL.forrige, text: '‹' }), neste = el(doc, 'button', { type: 'button', class: 'rs-pil rs-pil--neste', 'aria-label': KARUSELL.neste, text: '›' });
  const oppdater = () => { teller.textContent = KARUSELL.teller(idx, n); [...prikker.children].forEach((p, i) => p.classList.toggle('rs-prikk-liten--på', i === idx)); forrige.disabled = idx <= 0; neste.disabled = idx >= n - 1; };
  const rull = (animer) => { const b = spor.clientWidth || 0; if (!b) return; if (animer && !k.reduser && typeof spor.scrollTo === 'function') spor.scrollTo({ left: idx * b, behavior: 'smooth' }); else spor.scrollLeft = idx * b; };
  const sett = (i, fraRulling = false) => { const ny = Math.max(0, Math.min(n - 1, i)); if (ny === idx && fraRulling) return; const endret = ny !== idx; idx = ny; oppdater(); if (!fraRulling) rull(true); if (endret && k.onValgt) k.onValgt(kort[idx].id); };
  let rf = null;
  spor.addEventListener('scroll', () => { clearTimeout(rf); rf = setTimeout(() => { const b = spor.clientWidth || 0; if (b) sett(Math.round(spor.scrollLeft / b), true); }, 60); }, { passive: true });
  spor.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); sett(idx + (e.key === 'ArrowRight' ? 1 : -1)); } });
  forrige.addEventListener('click', () => sett(idx - 1)); neste.addEventListener('click', () => sett(idx + 1));
  const rot = el(doc, 'div', { class: 'rs-karusell', role: 'group', 'aria-roledescription': 'karusell', 'aria-label': KARUSELL.gruppe }, spor, el(doc, 'div', { class: 'rs-karusell-kontroll' }, forrige, el(doc, 'div', { class: 'rs-karusell-midt' }, teller, prikker), neste));
  oppdater(); rot._rull = () => rull(false); rot._idx = () => idx; rot._sett = sett;
  return rot;
}
