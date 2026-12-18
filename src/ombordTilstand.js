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

/**
 * BRUKERENS «JA» (v1.218.593): turen holdes som valgt (`kilde:'valgt'` → bekreftet) i ALLE visninger. Selve låsen bor i views/auto.js, som registrerer funksjonen; modulen holder ingen lås selv.
 * Brukerens svar slår appens antakelse: Ja = bekreftet, Nei = `avvis` (husket for turen).
 */
let bekrefter = null;
export function registrerBekreft(fn) { bekrefter = typeof fn === 'function' ? fn : null; }
export function bekreftTur(nøkkel, nå = Date.now()) {
  if (!nøkkel || !bekrefter) return sist;
  try { bekrefter(nøkkel); } catch { /* en feil her skal ikke stoppe tegningen */ }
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
/**
 * TUREN OG HVOR SIKKER VI ER (v1.218.453, del C). Ren, over et snapshot. `bekreftelse`: `bekreftet` når turen er låst fra GPS med sikre bevis (`sikker`), valgt av brukeren (`valgt`) eller kommer fra en
 * reise brukeren startet (`reise`); `sannsynlig` når låsen bare er gjettet (`gjettet`) eller dommen er «ombord» med én kandidat uten at låsen er tatt ennå; `ukjent` for en lås-kilde vi ikke kjenner (ukjent er ikke ja).
 * Ingen tur identifiseres ved tvil (`ombord-tvil`) eller «vet ikke». Låsen går foran dommen. Null når ingen tur er identifisert.
 * @returns {{nøkkel:string, linje:string, front:string, bekreftelse:'bekreftet'|'sannsynlig'|'ukjent'}|null}
 */
export function turAv(s) {
  if (!s) return null;
  const ut = (k, bekreftelse) => ({ nøkkel: k.nøkkel, linje: k.linje || '', front: k.front || '', bekreftelse });
  if (s.lås && s.lås.k && s.lås.k.nøkkel) {
    const kilde = s.lås.kilde;
    return ut(s.lås.k, kilde === 'gjettet' ? 'sannsynlig' : (kilde === 'sikker' || kilde === 'tolket' || kilde === 'valgt' || kilde === 'reise') ? 'bekreftet' : 'ukjent');
  }
  const d = s.dom;
  if (d && d.kind === 'ombord' && Array.isArray(d.kandidater) && d.kandidater.length === 1 && d.kandidater[0].nøkkel) return ut(d.kandidater[0], 'sannsynlig');
  return null;
}
/**
 * TURENS ID (v1.218.574): `serviceJourney.id` for turen du sitter på (låst eller én kandidat i fart), eller null. Ren, over et snapshot.
 * Lista bruker den til å la være å tilby turen du allerede sitter på som en avgang («du rekker ikke» var feil ord).
 */
/** Kandidaten (turen med sine stopp) bak `turSjId`, eller null (v1.218.575). */
export function turK(s) {
  const t = turAv(s);
  if (!t || (t.bekreftelse !== 'bekreftet' && t.bekreftelse !== 'sannsynlig')) return null;
  return (s.lås && s.lås.k && s.lås.k.nøkkel === t.nøkkel ? s.lås.k : (s.dom && s.dom.kandidater || []).find(x => x && x.nøkkel === t.nøkkel)) || null;
}
export function turSjId(s) {
  const k = turK(s);
  const id = k && k.call && k.call.serviceJourney && k.call.serviceJourney.id;
  return id || null;
}
/**
 * MODUS FOR KORT OG KART (v1.218.594): `'ombord'` bare når turen er BEKREFTET (sikker GPS-lås eller brukerens Ja) og brukeren ikke har startet en egen reise; ellers `'stopp'`.
 * «Ser ut som» (sannsynlig) endrer verken kort eller kart: da spørres det (✓/✕ på merket). Én definisjon for alle flater.
 */
export function ombordModus(s, harEgenReise = false) {
  if (harEgenReise) return 'stopp';
  const t = turAv(s);
  return t && t.bekreftelse === 'bekreftet' ? 'ombord' : 'stopp';
}
/** Siste kjente svar (kan være null før første beregning). */
export const hent = () => sist;
export function abonner(fn) { abonnenter.add(fn); return () => abonnenter.delete(fn); }
/** Bare for tester. */
export function _tilbakestill() { AVVIST_OMBORD.clear(); beregner = null; bekrefter = null; sist = null; sistNå = -Infinity; sig = null; abonnenter.clear(); }
