/**
 * HOLD INNE FOR Å FJERNE (v1.218.500) — gest, bunnark og angre-linje for Hjem. Ingen state utenom det som sendes inn; DOM via `doc`.
 * Mønster fra hjemskjermer/Spotify: hold ~500 ms → liten meny «Fjern / Avbryt», og «Angre» etterpå. Tastatur: Delete/Backspace/ContextMenu/Shift+F10.
 */
export const HOLD_MS = 500, HOLD_TOLERANSE_PX = 8, ANGRE_MS = 6000;

/** Binder gesten til ett element. `onHold()` kalles ved langt trykk, høyreklikk eller tastatur. Klikket som følger et langt trykk undertrykkes. */
export function holdGest(el, onHold, o = {}) {
  const set = o.setT || setTimeout, clr = o.clearT || clearTimeout;
  let t = null, x0 = 0, y0 = 0, utløst = false;
  const stopp = () => { if (t) { clr(t); t = null; } el.classList.remove('hold-trykker'); };
  const fyr = () => { t = null; utløst = true; el.classList.remove('hold-trykker'); try { if (o.vibrer !== false && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(10); } catch { /* */ } onHold(); };
  el.addEventListener('pointerdown', e => {
    if (e.button > 0 || e.isPrimary === false) return;
    utløst = false; stopp(); x0 = e.clientX; y0 = e.clientY; el.classList.add('hold-trykker'); t = set(fyr, o.ms || HOLD_MS);
  });
  el.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - x0, e.clientY - y0) > HOLD_TOLERANSE_PX) stopp(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, stopp));
  el.addEventListener('contextmenu', e => { e.preventDefault(); stopp(); if (!utløst) { utløst = true; onHold(); } });
  el.addEventListener('click', e => { if (utløst) { utløst = false; e.stopImmediatePropagation(); e.preventDefault(); } });   // må bindes FØR vanlige klikk-handlere
  el.addEventListener('keydown', e => { if (e.key === 'Delete' || e.key === 'Backspace' || e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) { e.preventDefault(); onHold(); } });
}

/**
 * Bunnark med tittel og valg. `valg`: [{ id, tekst, fare? }]; Avbryt legges til sist. `onValg(id)` kan returnere { tittel, tekst, valg } for å bytte innhold (bekreftelse) eller ingenting for å lukke.
 * Lukkes av Avbryt, Esc og trykk utenfor; fokus tilbake til `tilbake`.
 */
export function bunnark(doc, { tittel, tekst, valg, onValg, tilbake }) {
  const bakgrunn = doc.createElement('div'); bakgrunn.className = 'hold-bakgrunn';
  const ark = doc.createElement('div'); ark.className = 'hold-ark'; ark.setAttribute('role', 'dialog'); ark.setAttribute('aria-modal', 'true'); ark.tabIndex = -1;
  const lukk = () => { bakgrunn.remove(); doc.removeEventListener('keydown', esc, true); if (tilbake && tilbake.focus) try { tilbake.focus(); } catch { /* */ } };
  const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); lukk(); } };
  const tegn = ({ tittel: t, tekst: u, valg: v }) => {
    ark.textContent = ''; ark.setAttribute('aria-label', t);
    const h = doc.createElement('strong'); h.className = 'hold-tittel'; h.textContent = t; ark.append(h);
    if (u) { const p = doc.createElement('p'); p.className = 'hold-tekst'; p.textContent = u; ark.append(p); }
    v.concat([{ id: 'avbryt', tekst: 'Avbryt' }]).forEach(x => {
      const b = doc.createElement('button'); b.type = 'button'; b.className = 'hold-valg' + (x.fare ? ' hold-fare' : '') + (x.id === 'avbryt' ? ' hold-avbryt' : ''); b.textContent = x.tekst; b.dataset.valg = x.id;
      b.addEventListener('click', () => { if (x.id === 'avbryt') return lukk(); const neste = onValg(x.id); if (neste && neste.valg) tegn(neste); else lukk(); });
      ark.append(b);
    });
    const første = ark.querySelector('.hold-valg'); if (første) første.focus();
  };
  bakgrunn.addEventListener('click', e => { if (e.target === bakgrunn) lukk(); });
  bakgrunn.append(ark); doc.body.append(bakgrunn); doc.addEventListener('keydown', esc, true);
  tegn({ tittel, tekst, valg });
  return { lukk };
}

/** Rolig angre-linje nederst (aria-live). Én om gangen; forsvinner etter ANGRE_MS. */
export function angreLinje(doc, tekst, onAngre, o = {}) {
  const gammel = doc.querySelector('.hold-angre'); if (gammel) gammel.remove();
  const rad = doc.createElement('div'); rad.className = 'hold-angre'; rad.setAttribute('role', 'status'); rad.setAttribute('aria-live', 'polite');
  const t = doc.createElement('span'); t.textContent = tekst;
  const b = doc.createElement('button'); b.type = 'button'; b.textContent = 'Angre';
  let timer = null; const bort = () => { if (timer) (o.clearT || clearTimeout)(timer); rad.remove(); };
  b.addEventListener('click', () => { bort(); onAngre(); });
  rad.append(t, b); doc.body.append(rad); timer = (o.setT || setTimeout)(bort, o.ms || ANGRE_MS);
  return { bort };
}
