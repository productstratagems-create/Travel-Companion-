import { linjemerke } from './linjemerke.js';
import { state } from '../state.js';
import { confirmTap } from './confirm.js';
import { ankomstMs } from '../ankomst.js';
import { clk } from './fmt.js';

/**
 * STRIPA I KORTET SKJULES NÅR REISEN STÅR I RADEN (v1.218.420): reisen du følger står én gang i kortet. Før avgang står den i avgangsraden (merket «din reise»),
 * underveis i stripa. Auto-tavle sier fra via `settKortStripeSkjult`; valget overlever ny tegning. Stripa over menyen er uendret.
 */
let _kortSkjult = false;
export function settKortStripeSkjult(skjult) {
  const s = !!skjult;
  if (s === _kortSkjult) return;
  _kortSkjult = s;
  const kort = typeof document !== 'undefined' && document.getElementById('rk-chip');
  if (kort) kort.style.display = state.jny && !_kortSkjult ? 'flex' : 'none';
}

export function updateOnboardChip() {
  const chip = document.getElementById('onboard-chip');
  // REISEKORT / AUTO-KORT (v1.218.410): samme stripe som i Auto-rute, men inne i kortet, rett under tittelen (#rk-chip).
  const kort = document.getElementById('rk-chip');
  if (!chip && !kort) return;
  if (state.jny) {
    document.body.classList.add('jny-chip-visible');
    [chip, kort].forEach(el => { if (el) fyllChip(el); });
    if (chip) chip.style.display = 'flex';
    if (kort) kort.style.display = _kortSkjult ? 'none' : 'flex';
  } else {
    [chip, kort].forEach(el => { if (el) el.style.display = 'none'; });
    document.body.classList.remove('jny-chip-visible');
  }
}

function fyllChip(chip) {
  chip.innerHTML =
    '<button class="chip-main" aria-label="Vis reise underveis">'
    + linjemerke({ kode: state.jny.lineCode, farge: state.jny.lineBg, tekst: state.jny.legs && state.jny.legs[0] && state.jny.legs[0].lineFg, linjeId: state.jny.legs && state.jny.legs[0] && state.jny.legs[0].lineRef })
    + '<span class="chip-status">' + chipStatus(state.jny) + '</span>'
    // Samme kilde som hodet i auto-reise (v1.218.69).
    + (ankomstMs(state.jny) != null
      ? '<span class="chip-arrival">ank ' + clk(ankomstMs(state.jny)) + ' →</span>'
      : '<span class="chip-arrival chip-arrival-plain">→ underveis</span>')
    + '</button>'
    + '<button class="chip-end" aria-label="Avslutt reise">×</button>';
  chip.querySelector('.chip-main').addEventListener('click', () => {
    window.jnyGoTracking && window.jnyGoTracking();
  });
  const endBtn = chip.querySelector('.chip-end');
  endBtn.addEventListener('click', e => {
    e.stopPropagation();
    confirmTap(endBtn, '✓', () => {
      window._clearJny && window._clearJny();
    });
  });
}

/**
 * Teksten i stripen (v1.218.40). Rapportert: «underveis · mot kolsås · ANK
 * 07:58» — retningen ved siden av ankomsten til DIN holdeplass, som leses som
 * «ankommer Kolsås 07:58». Med en ankomst står målet ditt («til
 * jernbanetorget»); retningen står på «underveis»-skjermen. Uten ankomst er
 * retningen ikke misvisende, og står som før.
 */
export function chipStatus(jny) {
  if (!jny) return '';
  if (jny.arrival && jny.dest) return 'underveis · til ' + String(jny.dest).toLowerCase();
  return 'underveis · mot ' + String(jny.frontText || jny.dest || '').toLowerCase();
}
