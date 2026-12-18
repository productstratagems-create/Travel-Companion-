/**
 * MERKET «DU SITTER PÅ …» (v1.218.453, del D). Produkteierens valg: Rute og Auto-tavla får bare et merke — ingen rader skjules, ingen navigasjon. Én tekst, to ord for sikkerheten: «du sitter på 3 mot
 * Kolsås» (bekreftet: låst med sikre bevis, valgt, eller fra en reise du startet) og «ser ut som du er på 3 mot Kolsås» (sannsynlig). Dataene kommer fra den delte om bord-tilstanden (`turAv`).
 * En reise brukeren selv har startet (`state.jny`) har sitt eget merke (ui/chip.js) og dekkes ikke dobbelt. Auto-reise og Reise viser alt dette selv og har ikke elementet. Tegnes sentralt fra tikket,
 * og byttes bare når teksten er en annen (ro).
 */
import { state } from '../state.js';
import { hent, avvis, bekreftTur, turAv, turK } from '../ombordTilstand.js';
import { lastHånd } from '../haand.js';
import { underveisStatus, underveisTekst } from '../ombordStatus.js';
import { loadFreq } from '../api/usage.js';
import { clk } from './fmt.js';
import { esc } from './fmt.js';

/** Elementene merket tegnes i: Rute og Reisekort/Auto-kort. */
export const TUR_MERKE_IDER = Object.freeze(['board-tur', 'rk-tur']);

/** Ren: HTML-en for en tur, eller '' (ukjent bekreftelse gir ingenting). */
export function turMerkeHtml(tur, status = null) {
  if (!tur || (tur.bekreftelse !== 'bekreftet' && tur.bekreftelse !== 'sannsynlig')) return '';
  const ord = (tur.bekreftelse === 'bekreftet' ? 'du sitter på ' : 'ser ut som du er på ') + [tur.linje, tur.front ? 'mot ' + tur.front : ''].filter(Boolean).join(' ');
  const nei = '<button type="button" class="tur-nei" data-tur-nei="' + esc(tur.nøkkel) + '" aria-label="Nei, ikke på denne">' + (tur.bekreftelse === 'sannsynlig' ? '✕ Nei' : '×') + '</button>';
  const ja = tur.bekreftelse === 'sannsynlig' ? '<button type="button" class="tur-ja" data-tur-ja="' + esc(tur.nøkkel) + '" aria-label="Ja, jeg sitter på denne">✓ Ja</button>' : '';
  // SVAR PÅ MERKET (v1.218.593): brukerens ord slår appens antakelse. Ved «ser ut som» spørres det (Ja/Nei); ved «du sitter på» står bare × (gikk av / feil).
  return '<span class="tur-merke tur-' + tur.bekreftelse + '" role="status" data-hand="' + lastHånd() + '"><span class="tur-tekst">' + esc(ord) + '</span>' + ja + nei + '</span>';
}

/** Tegn merket i alle elementene (skjult uten tur, og når en reise er startet). Billig: byttes bare når html er en annen. */
export function oppdaterTurMerker() {
  if (typeof document === 'undefined') return;
  const tur = state.jny ? null : turAv(hent());
  const snap = hent(), k = tur ? turK(snap) : null;
  const st = k ? underveisTekst(underveisStatus({ k, nå: Date.now(), ofte: loadFreq('arr').map(p => p.name) }), clk) : null;   // neste stopp og avstigning (v1.218.578)
  const html = turMerkeHtml(tur) + (turMerkeHtml(tur) && st ? '<span class="tur-status" role="status"><span>' + esc(st.neste) + '</span><span>' + esc(st.av) + '</span></span>' : '');
  for (const id of TUR_MERKE_IDER) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.hidden = !html;
    if (el._tur === html) continue;
    el._tur = html; el.innerHTML = html;
    const b = el.querySelector('[data-tur-nei]');
    if (b) b.addEventListener('click', () => { avvis([b.dataset.turNei]); oppdaterTurMerker(); });
    const j = el.querySelector('[data-tur-ja]');
    if (j) j.addEventListener('click', () => { bekreftTur(j.dataset.turJa); oppdaterTurMerker(); });
  }
}
