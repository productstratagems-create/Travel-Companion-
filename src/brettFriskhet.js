/**
 * BRETTET HOLDER SEG FERSKT OG PRØVER SELV PÅ NYTT (v1.218.582). Rapportert: «bruker må ofte refreshe for å få opp avganger». Årsaker (lest i auto.js): avgangene ble hentet ÉN gang per stopp
 * (`_askedFor`) — feilet den, eller var svaret tomt, ble det stående til ↻ ble trykket; ingen periodisk oppfriskning (`_hentetMs` ble bare vist); ingen gjenopptakelse når appen ble synlig/nett kom tilbake.
 * Ren: «trenger vi å hente brettet nå, og i så fall stille (behold lista, ingen blink)?». Ingen timer her — kalleren spør i render-tikken (1 s).
 */
/** Brettet regnes fersk så lenge (samme 60 s som geo.js kaller brettets ferskhet). */
export const FERSK_MS = 60_000;
/** Etter å ha vært borte (skjult/uten nett): hent på nytt hvis brettet er eldre enn dette. */
export const GJENOPPTA_MS = 30_000;
/** Et tomt svar får én ekstra prøve etter dette, før det får stå som tomt. */
export const TOM_PRØV_MS = 10_000;
/** Ventetid mellom forsøk etter feil: 2, 5, 15, 30 s, deretter hvert 30. s. */
export const BACKOFF_MS = Object.freeze([2000, 5000, 15000, 30000]);
export const backoffMs = n => BACKOFF_MS[Math.max(0, Math.min((n | 0) - 1, BACKOFF_MS.length - 1))];

/**
 * @param o { nå, hentetMs (siste vellykkede henting | null), forsøkMs (siste forsøk | 0), feilTeller (feil på rad), henter, tomt (listen er tom), tomtPrøvd, synlig, påNett, tving (gjenopptatt: synlig/online/pageshow nettopp) }
 * @returns {{henting:boolean, stille:boolean, grunn:string|null, omMs:number|null}} `omMs` = ms til neste forsøk når vi venter på backoff
 */
export function trengerHenting(o = {}) {
  const { nå, hentetMs = null, forsøkMs = 0, feilTeller = 0, henter = false, tomt = false, tomtPrøvd = false, synlig = true, påNett = true, tving = false } = o;
  const nei = (omMs = null) => ({ henting: false, stille: true, grunn: null, omMs });
  if (henter || !synlig || !påNett || !Number.isFinite(nå)) return nei();
  if (feilTeller > 0) {
    const om = (forsøkMs || 0) + backoffMs(feilTeller) - nå;
    return om <= 0 ? { henting: true, stille: !tomt, grunn: 'feil', omMs: 0 } : nei(om);
  }
  if (!Number.isFinite(hentetMs)) return { henting: true, stille: false, grunn: 'aldri', omMs: 0 };
  const alder = nå - hentetMs;
  if (tving && alder > GJENOPPTA_MS) return { henting: true, stille: true, grunn: 'gjenopptatt', omMs: 0 };
  if (alder >= FERSK_MS) return { henting: true, stille: true, grunn: 'gammel', omMs: 0 };
  if (tomt && !tomtPrøvd && alder >= TOM_PRØV_MS) return { henting: true, stille: true, grunn: 'tom', omMs: 0 };
  return nei();
}
