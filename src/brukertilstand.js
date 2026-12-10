/**
 * BRUKERTILSTAND (v1.218.427): FAKTA FØRST, fase avledet (docs/brukertilstand.md). Bestilt: alle skjermer skal kjenne igjen brukers posisjon og tilstand like godt.
 * Dette er en TYNN ADAPTER over det som finnes (`geo.js`, `position.js`, `reisefase.js`, `ombordTilstand.js`); den eier ingen vurdering. `bygg` er ren (tester); `hent` leser appen.
 *
 * Fakta (hver sann eller usann, uavhengige av hverandre):
 *   harPosisjon · posisjonGrå · harValgtReise · reisefase ('vent'|'ombord'|'bytte'|'framme'|'ferdig'|null) · venterPåValgtReise · omBordPåValgtReise · ombordDom (den delte «om bord»-dommen)
 * Fase er AVLEDET av faktaene, ikke en egen sannhet: 'på-reise' | 'venter-på-reise' | 'fri'.
 * Ikke med ennå (senere steg): ved/neste stopp og gå-retning.
 */
import { reiseFase } from './reisefase.js';

/** @returns {{posisjon:object, fakta:object, fase:string}} */
export function bygg({ nå, posisjon, jny, ombord }) {
  const p = posisjon || { ll: null, kilde: null, kvalitet: null, grå: true };
  const legs = jny && Array.isArray(jny.legs) ? jny.legs : null;
  const rf = legs ? reiseFase(legs, nå) : { fase: null };
  const reisefase = rf.fase || null;
  const fakta = {
    harPosisjon: !!p.ll,
    posisjonGrå: !!p.grå,
    harValgtReise: !!(jny && jny.dest) && !!legs,
    reisefase,
    venterPåValgtReise: reisefase === 'vent',
    // «Sitter du på»: en valgt reise som har gått og ikke er ferdig. Bytte og framme regnes med: du er fortsatt i reisen.
    omBordPåValgtReise: reisefase === 'ombord' || reisefase === 'bytte' || reisefase === 'framme',
    ombordDom: (ombord && ombord.dom && ombord.dom.kind) || null,
  };
  const fase = fakta.omBordPåValgtReise ? 'på-reise' : fakta.venterPåValgtReise ? 'venter-på-reise' : 'fri';
  return { posisjon: p, fakta, fase };
}

/** Snapshot av appen akkurat nå (leser geo.js, position.js, ombordTilstand.js, state). */
export function hentBrukertilstandFra(kilder, nå = Date.now()) {
  const { state, ll: hentLL, posState, posNå, posGrå, hentOmbord } = kilder;
  const ps = posState(posNå(nå));
  const ll = hentLL();
  const posisjon = { ll, kilde: hvorErDu().valgt ? 'valgt' : hvorErDu().gps ? 'gps' : null, kvalitet: ps.kind, grå: !!posGrå(ps), nøyaktighetM: ps.acc, alderMs: Number.isFinite(state.posAt) ? Math.max(0, nå - state.posAt) : null };
  return bygg({ nå, posisjon, jny: state.jny, ombord: hentOmbord() });
}

// Den ekte appen. Namespace-import og try/catch: tester som mocker deler av geo.js/ombordTilstand.js tåles (da er alle fakta usanne), og en feil her skal aldri stoppe en navigasjon.
import { state } from './state.js';
import * as geo from './geo.js';
import * as position from './position.js';
import * as ombordTilstand from './ombordTilstand.js';
export function hentBrukertilstand(nå = Date.now()) {
  try {
    return hentBrukertilstandFra({ state, ll: () => geo.hvorErDu().ll, posState: position.posState, posNå: geo.posNå, posGrå: position.posGrå, hentOmbord: ombordTilstand.hent }, nå);
  } catch {
    return bygg({ nå, posisjon: null, jny: state.jny, ombord: null });
  }
}
