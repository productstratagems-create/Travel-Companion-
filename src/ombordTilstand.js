/**
 * «HVOR ER DU I TRAFIKKEN» – ÉN delt tilstand for hele appen (Auto-reise, Auto-tavle, Reise).
 *
 * Etablerer fra GPS-sporet (siste minutter) og det delte kandidatbassenget (src/api/kandidatBasseng.js, matet fra alle avgangshentinger) hvilken tur du mest
 * sannsynlig er om bord på, hvor du er (ved/neste stopp) og om vi ikke vet det. Selve vurderingen (`ombord`, `rangerKandidater`, `oppdaterLås` …) er den
 * eksisterende, rene logikken i src/api/ombord.js og src/api/ombordLaas.js – denne modulen bestemmer bare HVEM som kjører den og HVEM som leser svaret:
 *
 *  - Beregneren registreres av views/auto.js (der låsen, hentingen av trasé og opptaket bor); modulen eier ingen vurdering selv. Den importerer ingen visning.
 *  - `beregn(nå)` kjører alltid (Auto-reise-skjermen bruker den hver tegning, som før) og lagrer siste svar.
 *  - `tikk(nå)` drives sentralt fra scheduler (hvilken som helst visning), men høyst hvert TIKK_MS og bare når ingen har beregnet nylig – slik at
 *    dommen og låsen holdes ved like også når Auto-reise-skjermen ikke er åpen, uten å regne dobbelt når den er det.
 *  - `hent()` gir siste svar; `abonner(fn)` varsles bare når dommen, låsen eller stoppet endres (ikke per tikk).
 *
 * Svar (snapshot): { nå, dom:{kind:'ombord'|'ombord-tvil'|'vet-ikke', grunn, kandidater}, lås:{nøkkel,linje,front,kilde,k}|null, påLinja }
 * der `påLinja` er det Auto-reise leser (linjer, k, ved/neste via vedOgNeste), eller null.
 */
export const TIKK_MS = 3000;
let beregner = null, sist = null, sistNå = -Infinity, sig = null;
const abonnenter = new Set();

/**
 * Turene brukeren har avvist («Nei, ikke på denne»): ÉN mengde for alle visninger, så et × i Reise også gjelder i Auto-reise og omvendt.
 * Dommen (views/auto.js) leser den; `avvis` legger til og regner på nytt.
 */
export const AVVIST_OMBORD = new Set();
export function avvis(nøkler, nå = Date.now()) {
  for (const n of nøkler || []) if (n) AVVIST_OMBORD.add(n);
  return beregn(nå);
}

/** views/auto.js registrerer beregneren ved innlasting. */
export function registrerBeregner(fn) { beregner = typeof fn === 'function' ? fn : null; }

/** Det som skiller to svar for en leser: dom, hvilken tur som er låst (og hvordan), og stoppet. */
export const signatur = s => !s ? '' : [s.dom && s.dom.kind, s.lås && s.lås.nøkkel, s.lås && s.lås.kilde, s.påLinja && s.påLinja.base && s.påLinja.base.id, s.påLinja && s.påLinja.ved && s.påLinja.ved.id, s.påLinja && s.påLinja.neste && s.påLinja.neste.id].join('|');

function varsle() {
  const s = signatur(sist);
  if (s === sig) return;
  sig = s;
  for (const fn of [...abonnenter]) { try { fn(sist); } catch { /* én abonnents feil stopper ikke de andre */ } }
}

/** Beregner nå (alltid). Gir svaret, eller siste kjente når ingen beregner er registrert. */
export function beregn(nå = Date.now()) {
  if (!beregner) return sist;
  sist = beregner(nå); sistNå = nå;
  varsle();
  return sist;
}
/** Sentral tikk: bare hvis siste beregning er eldre enn TIKK_MS (eller aldri gjort). Feil stopper aldri tegningen. */
export function tikk(nå = Date.now()) {
  if (!beregner) return sist;
  if (sist && Math.abs(nå - sistNå) < TIKK_MS) return sist;
  try { return beregn(nå); } catch { return sist; }
}
/** Siste kjente svar (kan være null før første beregning). */
export const hent = () => sist;
export function abonner(fn) { abonnenter.add(fn); return () => abonnenter.delete(fn); }
/** Bare for tester. */
export function _tilbakestill() { AVVIST_OMBORD.clear(); beregner = null; sist = null; sistNå = -Infinity; sig = null; abonnenter.clear(); }
