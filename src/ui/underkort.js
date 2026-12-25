/**
 * UNDERKORT (v1.218.682): et nytt bunnkort INNE I det originale bunnkortet (`#rk-ark`). Brukt av opplevelsesarket på avgangsdetaljene: kortet skyver opp fra bunnen av avgangskortet, har eget håndtak
 * og kan trekkes opp (fyller da det originale kortet, aldri utenfor det) og ned (dras det under terskelen, lukkes det). Det ligger inni det originale kortet, så det følger det når det flyttes.
 * Høyderegningen er ren og eksportert; DOM-delen er liten og lager bare håndtaket og rotelementet arket bygges i.
 */
export const RU_MIN_PX = 150;          // håndtak + tittel skal synes
export const RU_START_ANDEL = 0.6;
export const RU_LUKK_MARGIN_PX = 60;   // slippes kortet så mye under minimum (eller mer), lukkes det
export const RU_TASTESTEG = 48;
export const RU_DRAG_TERSKEL_PX = 6;

/** Ren: laveste og høyeste høyde for et underkort i et kort som er `arkH` høyt. Aldri høyere enn kortet; laveste høyde krymper med et lavt kort. */
export function underGrenser(arkH) {
  const maks = Math.max(0, Math.floor(Number(arkH) || 0)), min = Math.min(RU_MIN_PX, maks);
  return { min, maks };
}
/** Ren: høyden klemt til grensene. */
export function klemUnder(h, arkH) { const g = underGrenser(arkH); return Math.min(g.maks, Math.max(g.min, Number.isFinite(h) ? h : g.min)); }
/** Ren: startøyden. */
export function underStart(arkH) { return klemUnder(Math.round((Number(arkH) || 0) * RU_START_ANDEL), arkH); }
/** Ren: høyden mens fingeren dras. dy < 0 er oppover og gjør kortet høyere. Ikke klemt: slippet avgjør om det lukkes. */
export function underDrag(startH, startY, y) { return startH + (startY - y); }
/** Ren: skal kortet lukkes når det slippes i høyde `h`? */
export function lukkesVedSlipp(h, arkH) { return h < underGrenser(arkH).min - RU_LUKK_MARGIN_PX; }

/**
 * @param ark   det originale bunnkortet (`#rk-ark`)
 * @param opt   { onLukk }
 * @returns {{ rot: HTMLElement, lukk: ()=>void, høyde: ()=>number }}
 */
export function åpneUnderkort(ark, { onLukk } = {}) {
  const doc = ark.ownerDocument, win = doc.defaultView;
  ark.querySelector(':scope > .rk-under')?.remove();
  const rot = doc.createElement('section'), håndtak = doc.createElement('button'), strek = doc.createElement('span'), innhold = doc.createElement('div');
  rot.className = 'rk-under'; håndtak.type = 'button'; håndtak.className = 'rk-under-handle';
  håndtak.setAttribute('role', 'slider'); håndtak.setAttribute('aria-orientation', 'vertical'); håndtak.setAttribute('aria-label', 'Høyden på opplevelseskortet. Dra, eller bruk piltastene. Dra helt ned for å lukke.');
  strek.className = 'rk-strek'; strek.setAttribute('aria-hidden', 'true'); håndtak.append(strek);
  innhold.className = 'rk-under-innhold'; rot.append(håndtak, innhold); ark.append(rot);
  const arkH = () => ark.clientHeight || ark.getBoundingClientRect().height || 0;
  let h = underStart(arkH()), lukket = false;
  const sett = v => { h = v; rot.style.setProperty('--ru-h', Math.round(v) + 'px'); const g = underGrenser(arkH()); håndtak.setAttribute('aria-valuemin', String(g.min)); håndtak.setAttribute('aria-valuemax', String(g.maks)); håndtak.setAttribute('aria-valuenow', String(Math.round(Math.max(g.min, Math.min(g.maks, v))))); };
  const lukk = () => { if (lukket) return; lukket = true; win.removeEventListener('pointermove', flytt); win.removeEventListener('pointerup', slipp); win.removeEventListener('pointercancel', slipp); doc.removeEventListener('keydown', esc); rot.remove(); doc.documentElement.classList.remove('rk-under-åpen'); if (onLukk) onLukk(); };
  let drag = null;
  const flytt = e => { if (!drag) return; if (!drag.drar && Math.abs(e.clientY - drag.y) >= RU_DRAG_TERSKEL_PX) { drag.drar = true; rot.classList.add('rk-drar'); } if (drag.drar) sett(Math.min(underGrenser(arkH()).maks, underDrag(drag.h, drag.y, e.clientY))); };
  const slipp = () => {
    if (!drag) return; const d = drag; drag = null; win.removeEventListener('pointermove', flytt); win.removeEventListener('pointerup', slipp); win.removeEventListener('pointercancel', slipp); rot.classList.remove('rk-drar');
    if (!d.drar) return;
    if (lukkesVedSlipp(h, arkH())) lukk(); else sett(klemUnder(h, arkH()));
  };
  håndtak.addEventListener('pointerdown', e => { if (e.button != null && e.button > 0) return; drag = { y: e.clientY, h, drar: false }; win.addEventListener('pointermove', flytt); win.addEventListener('pointerup', slipp); win.addEventListener('pointercancel', slipp); });
  håndtak.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp') { e.preventDefault(); sett(klemUnder(h + RU_TASTESTEG, arkH())); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); if (h - RU_TASTESTEG < underGrenser(arkH()).min) lukk(); else sett(h - RU_TASTESTEG); }
    else if (e.key === 'Home') { e.preventDefault(); sett(underGrenser(arkH()).maks); }
    else if (e.key === 'End') { e.preventDefault(); sett(underGrenser(arkH()).min); }
  });
  const esc = e => { if (e.key === 'Escape') lukk(); };
  doc.addEventListener('keydown', esc);
  doc.documentElement.classList.add('rk-under-åpen');
  sett(h);
  return { rot: innhold, lukk, høyde: () => h };
}
