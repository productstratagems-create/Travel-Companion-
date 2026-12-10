/**
 * «Gå tilbake til posisjonen din?» som egen, delt linje (v1.218.431).
 *
 * Spørsmålet om valgt sted (src/valgtSted.js) sto bare i Auto-linja. Rute (tavla) og Underveis leser samme
 * `hvorErDu()`, så de må kunne stille det samme spørsmålet — ellers blir et gammelt valgt sted stående
 * der uten at du får vite det. ÉN tekst og ÉN håndtering: herLinjeHtml (stedVelger.js) eier ordlyden.
 * Elementet er tomt og skjult når det ikke er noe å spørre om (ro: ingenting hopper inn uten grunn).
 */
import { hvorErDu, beholdValgtSted, slettValgtSted, loadWalkFrom } from '../geo.js';
import { herLinjeHtml } from './stedVelger.js';
import { abonner } from '../hvorErDuVarsel.js';

/** Ren: HTML-en for spørsmålet, eller '' når det ikke skal stilles. */
export function valgtStedSpmHtml(h = hvorErDu(), wf = loadWalkFrom()) {
  const v = h && h.valgt ? h.valgtAvvik : null;
  if (!v || !v.spør) return '';
  return herLinjeHtml({ kind: 'manuell', navn: wf && wf.label, spør: true, flyttetM: v.flyttetM });
}

/** Tegn i `el` (byttes bare når teksten er en annen) og bind svarene. `etter` kalles når brukeren har svart. */
export function visValgtStedSpm(el, etter) {
  if (!el) return;
  // Steg 6: spørsmålet tegnes på nytt når «hvor du er» endrer seg (ikke bare når skjermen tegnes); ett abonnement per element.
  if (!el._abonnert) { el._abonnert = true; abonner(() => visValgtStedSpm(el, etter)); }
  const html = valgtStedSpmHtml();
  if (el._spm === html) return;
  el._spm = html;
  el.innerHTML = html;
  el.hidden = !html;
  el.querySelectorAll('[data-her]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.her === 'gps') slettValgtSted(); else if (b.dataset.her === 'behold') beholdValgtSted();
    el._spm = null; visValgtStedSpm(el, etter); if (etter) etter();
  }));
}
