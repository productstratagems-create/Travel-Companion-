/**
 * REISE: DEN EKSPANDERBARE BUNNFLATEN (DOM, ingen state/GPS/nett). Tre trinn: `peek` (handle + det viktigste + inngangene),
 * `halv` og `full`. Kartet ligger bak og forblir synlig; flaten viser mer uten at brukeren forlater kartet.
 *
 * Styring: handle-knappen (klikk/Enter/Space = neste trinn, piltaster hopper opp/ned) og vertikalt sveip på HANDLE (alle trinn) og på toppen BARE i kompakt trinn.
 * I halv/full scroller flaten selv med fingeren (toppen har da `touch-action:pan-y`, og ingen sveip-lyttere som kan stjele scroll-gesten).
 * Valgt trinn eies av kalleren (`onTrinn`), ikke av modellen: å dra i flaten bygger ingen DOM på nytt.
 * Høyden følger ikke fingeren underveis (første versjon): trinnet snapper når sveipet slippes.
 */
export const TRINN = Object.freeze(['peek', 'halv', 'full']);
export const SVEIP_PX = 40;

/** Neste trinn i rekken (ren). `retning`: +1 opp, −1 ned, 0 = syklus (peek → halv → full → peek). */
export function nesteTrinn(trinn, retning = 0) {
  const i = Math.max(0, TRINN.indexOf(trinn));
  if (retning === 0) return TRINN[(i + 1) % TRINN.length];
  return TRINN[Math.min(TRINN.length - 1, Math.max(0, i + (retning > 0 ? 1 : -1)))];
}
/** Trinn etter et sveip: dy < 0 er oppover (ren). Under SVEIP_PX skjer ingenting (null = ikke et sveip). */
export function trinnEtterSveip(trinn, dy) {
  if (!Number.isFinite(dy) || Math.abs(dy) < SVEIP_PX) return null;
  return nesteTrinn(trinn, dy < 0 ? 1 : -1);
}

const NAVN = { peek: 'kompakt', halv: 'halvt åpen', full: 'helt åpen' };

/**
 * @param opt { trinn?, onTrinn?(trinn) }
 * @returns { rot, topp, innhold, sett(trinn), trinn() } — `topp` (alltid synlig) og `innhold` (synlig fra `halv`) fylles av kalleren.
 */
export function byggBunnflate(doc, { trinn = 'peek', onTrinn } = {}) {
  let nå = TRINN.includes(trinn) ? trinn : 'peek', sveip = null, ignorerKlikk = false;
  const rot = doc.createElement('section'), handle = doc.createElement('button'), topp = doc.createElement('div'), innhold = doc.createElement('div');
  rot.className = 'rs-ark'; rot.id = 'rs-ark'; rot.setAttribute('aria-label', 'Reiseinformasjon');
  handle.type = 'button'; handle.className = 'rs-ark-handle'; handle.id = 'rs-ark-handle'; handle.setAttribute('aria-controls', 'rs-ark-innhold');
  const strek = doc.createElement('span'); strek.className = 'rs-ark-strek'; strek.setAttribute('aria-hidden', 'true'); handle.append(strek);
  topp.className = 'rs-ark-topp'; topp.id = 'rs-ark-topp';
  innhold.className = 'rs-ark-innhold'; innhold.id = 'rs-ark-innhold';
  rot.append(handle, topp, innhold);

  const vis = () => {
    rot.dataset.trinn = nå; handle.setAttribute('aria-expanded', String(nå !== 'peek')); innhold.hidden = nå === 'peek';
    handle.setAttribute('aria-label', `Reiseinformasjon, ${NAVN[nå]}. ${nå === 'full' ? 'Trykk for å lukke' : 'Trykk for å utvide'}`);
  };
  const sett = (t, { varsle = true } = {}) => { if (!TRINN.includes(t) || t === nå) return; nå = t; vis(); if (varsle && onTrinn) onTrinn(nå); };

  handle.addEventListener('click', () => { if (ignorerKlikk) { ignorerKlikk = false; return; } sett(nesteTrinn(nå, 0)); });
  handle.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp') { e.preventDefault(); sett(nesteTrinn(nå, 1)); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); sett(nesteTrinn(nå, -1)); }
    else if (e.key === 'Escape' && nå !== 'peek') { e.preventDefault(); sett('peek'); }
  });
  // Sveip bare fra handle og toppliste: innholdet scroller selv (overscroll-behavior:contain), kartet drar selv.
  for (const el of [handle, topp]) {
    el.addEventListener('pointerdown', e => { if (el === topp && nå !== 'peek') return; sveip = { y: e.clientY, el }; try { if (el === handle && e.pointerId != null && el.setPointerCapture) el.setPointerCapture(e.pointerId); } catch   /* FANGST BARE PÅ HANDLE: å fange pekeren på toppen retter «click» til toppen i stedet for knappen under fingeren (Velg denne, Start reisen, Følg reisen …) */ { /* */ } });
    el.addEventListener('pointerup', e => {
      if (!sveip) return; const dy = e.clientY - sveip.y; sveip = null;
      const t = trinnEtterSveip(nå, dy); if (t) { ignorerKlikk = true; sett(t); setTimeout(() => { ignorerKlikk = false; }, 0); }
    });
    el.addEventListener('pointercancel', () => { sveip = null; });
  }
  vis();
  return { rot, topp, innhold, sett, trinn: () => nå };
}
