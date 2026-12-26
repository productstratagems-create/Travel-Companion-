/** Modalen «Takk til tjenestene» (v1.218.711): bunnark med rullbart innhold. Lukkes av Lukk, Esc og trykk utenfor; fokus tilbake til `tilbake`. Én om gangen. */
import { takkHtml } from './takkTjenester.js';

export function åpneTakk(doc, tilbake) {
  const gammel = doc.getElementById('takk-bakgrunn'); if (gammel) gammel.remove();
  const bakgrunn = doc.createElement('div'); bakgrunn.className = 'takk-bakgrunn'; bakgrunn.id = 'takk-bakgrunn';
  const ark = doc.createElement('div'); ark.className = 'takk-ark'; ark.setAttribute('role', 'dialog'); ark.setAttribute('aria-modal', 'true'); ark.setAttribute('aria-labelledby', 'takk-tittel'); ark.tabIndex = -1;
  ark.innerHTML = '<div class="takk-topp"><strong id="takk-tittel">Takk til tjenestene bak Reisefølge</strong></div><div class="takk-innhold">' + takkHtml() + '</div><button type="button" class="takk-lukk" data-takk-lukk="1">Lukk</button>';
  const lukk = () => { bakgrunn.remove(); doc.removeEventListener('keydown', esc, true); if (tilbake && tilbake.focus) try { tilbake.focus(); } catch { /* */ } };
  const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); lukk(); } };
  bakgrunn.addEventListener('click', e => { if (e.target === bakgrunn || (e.target.closest && e.target.closest('[data-takk-lukk]'))) lukk(); });
  bakgrunn.append(ark); doc.body.append(bakgrunn); doc.addEventListener('keydown', esc, true);
  try { ark.focus(); } catch { /* */ }
  return { lukk };
}
