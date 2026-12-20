/**
 * BRUKERKONTEKST (#809 steg 2, v1.218.330) — det appen VET om brukeren akkurat nå, i én struktur.
 *
 * DATAGRUNNLAG, IKKE FUNKSJONALITET: modulen samler signaler som finnes fra før og har INGEN konsument.
 * Ingen rangering, anbefaling eller visning leser den ennå. Den er ren (ingen state.js, geo.js, DOM, nett) og
 * kortlivet: den lagres aldri, og en utløpt eller ubrukelig posisjon gir en TOM kontekst (alt `unknown`).
 *
 * REGLER
 *  - `unknown` er ikke «nei». I særdeleshet er ombord-svaret `vet-ikke` → `transit.state: 'unknown'`, ALDRI «ikke ombord»
 *    (det avgjøres først når appen kan si det, steg 4).
 *  - Posisjonskvalitetene holdes adskilt: `position.kind` er `posState().kind` uendret (avslatt, utilgjengelig, tidsavbrudd,
 *    leter, ikke-spurt, unoyaktig, gammel …) — de slås ikke sammen til én generell status. `available` følger `posState().usable`
 *    (også `unoyaktig` er brukbar i posState: posisjonen holdes mens nye fikser forkastes) og utløpet under.
 *  - `movement` (steg 3): `state` = `stationary` | `moving` | `unknown` fra `inferBevegelse` (src/bevegelse.js) når kalleren gir `spor`;
 *    uten spor, med ubrukbar/utløpt posisjon eller for svakt grunnlag er den `unknown`. `moving` betyr bare «grunnlag for bevegelse» —
 *    ikke «går». `fartMS` er den OBSERVERTE Kalman-farten (uendret fra steg 2), `forflytningMps` er forflytningsfarten over vinduet,
 *    `confidence` er styrken på datagrunnlaget (ikke en sannsynlighet; se bevegelse.js), `windowSeconds`/`evidenceCount` sier hva vurderingen bygger på.
 *  - `stopRelation` er 'unknown' til steg 5.
 *
 * UTLØP: `KONTEKST_UTLØP_MS` = 60 s er en FORELØPIG, UMÅLT grense (samme tall som POS_STALE_MS, posisjonsporten) — ikke en
 * empirisk validert verdi. Den er en navngitt konstant slik at den kan justeres når ekte turer er målt (#395).
 */
import { POS_STALE_MS } from './position.js';
import { inferBevegelse } from './bevegelse.js';
import { inferFerdsel } from './ferdsel.js';
import { vurderFerdsel } from './ferdselVurdering.js';
import { approach, metres } from './trail.js';

export const KONTEKST_UTLØP_MS = POS_STALE_MS;   // FORELØPIG, ikke målt
/** `ombord().kind` → transit.state. `vet-ikke` er `unknown`, ikke «ikke ombord». */
export const TRANSIT_AV_OMBORD = Object.freeze({ ombord: 'onboard', 'ombord-tvil': 'uncertain', 'vet-ikke': 'unknown' });

/** «Ved stopp»: samme tall som geo.js AT_STOP_M (userContext kan ikke importere geo; bundet av en test). Måles som LUFTLINJE; fasen (kontekstFase) og kortets «Ved X» måler GANGDISTANSE mot samme tall — ulike mål, samme regel, bevisst ikke slått sammen (S2a). */
export const STOPP_VED_M = 120;
/**
 * Brukerens forhold til ETT stopp (kalleren velger stoppet): ved | nærmer | forlater | unknown.
 * Beskriver, avgjør ikke. `ved` gjelder uansett bevegelse (innenfor STOPP_VED_M); `nærmer`/`forlater` bare når bevegelse er
 * `moving` og approach() har grunnlag. Alt annet: unknown (aldri en gjetning).
 */
export function stoppRelasjon({ stopp, pos, spor, movement }) {
  const u = { state: 'unknown', stopId: stopp && stopp.id != null ? stopp.id : null };
  if (!stopp || !pos || ![stopp.lat, stopp.lon, pos.lat, pos.lon].every(Number.isFinite)) return u;
  if (metres(pos, stopp) <= STOPP_VED_M) return { ...u, state: 'ved' };
  if (!movement || movement.state !== 'moving') return u;
  const a = approach(spor, stopp);
  return { ...u, state: a.kind === 'mot' ? 'nærmer' : a.kind === 'fra' ? 'forlater' : 'unknown' };
}

const posisjonTom = kind => ({ available: false, lat: null, lon: null, accuracyM: null, observedAt: null, ageMs: null, kind, usable: false });
const bunn = (position, nå, expiresAt = null) => ({
  position,
  movement: { state: 'unknown', fartMS: null, forflytningMps: null, confidence: 0, windowSeconds: 0, evidenceCount: 0, reason: 'ingen-grunnlag', mode: 'unknown', modeConfidence: 0, modeReason: 'ingen-grunnlag', modeKilde: 'ingen', modeGjelderTil: null, modeUtløpt: null, modeKonflikt: false },
  transit: { state: 'unknown', confidence: null },
  stopRelation: { state: 'unknown', stopId: null },
  updatedAt: nå, expiresAt,
});

/**
 * @param {{pos?:{lat,lon,at,acc}|null, posTilstand?:{kind,usable}|null, fartMS?:number|null, spor?:Array, forrigeBevegelse?:{state}|null,
 *          forrigeFerdsel?:{mode,bekreftetVed}|null, ferdselBruker?:{type,mode,gittVed,sensorVedSvar,episodeVedSvar}|null, ferdselEpisode?:number, ombord?:{kind:string}|null, nå?:number, utløpMs?:number}} o
 *   `posTilstand` er svaret fra `posState()` (kalleren kjører den) — kvaliteten avgjøres der, ikke her.
 * @returns userContext (se toppen). Aldri null.
 */
export function byggUserContext(o) {
  const c = o || {};
  const nå = Number.isFinite(c.nå) ? c.nå : Date.now();
  const utløp = Number.isFinite(c.utløpMs) ? c.utløpMs : KONTEKST_UTLØP_MS;
  const kind = (c.posTilstand && c.posTilstand.kind) || 'ukjent';
  const p = c.pos;
  // Ingen brukbar posisjon, eller ingen å bygge på: tom kontekst, med årsaken bevart.
  if (!c.posTilstand || !c.posTilstand.usable || !p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon) || !Number.isFinite(p.at)) {
    return bunn(posisjonTom(kind), nå);
  }
  const ageMs = Math.max(0, nå - p.at), expiresAt = p.at + utløp;
  // Utløpt: ingen foreldet tilstand lever videre. Årsaken beholdes (`gammel` forblir `gammel`); bare uten annen årsak heter den `utløpt`.
  if (nå >= expiresAt) return bunn(posisjonTom(kind === 'ok' ? 'utløpt' : kind), nå);
  const ctx = bunn({
    available: true, lat: p.lat, lon: p.lon, accuracyM: Number.isFinite(p.acc) ? Math.round(p.acc) : null,
    observedAt: p.at, ageMs, kind, usable: true,
  }, nå, expiresAt);
  ctx.movement.fartMS = Number.isFinite(c.fartMS) && c.fartMS >= 0 ? c.fartMS : null;   // OBSERVERT fart, ingen tolkning
  if (Array.isArray(c.spor)) {
    const b = inferBevegelse({ spor: c.spor, fartMS: ctx.movement.fartMS, nå, forrige: c.forrigeBevegelse });
    Object.assign(ctx.movement, { state: b.state, forflytningMps: b.speedMps, confidence: b.confidence, windowSeconds: b.windowSeconds, evidenceCount: b.evidenceCount, reason: b.reason, bekreftetVed: b.bekreftetVed ?? null });
    // Gange eller kjøretøy (steg 4): bare når bevegelse er bekreftet; skyggeverdi, ingen konsument.
    const f = inferFerdsel({ spor: c.spor, nå, bevegelse: b, forrige: c.forrigeFerdsel });
    ctx.movement._sensor = f; ctx.movement.ferdselBekreftetVed = f.bekreftetVed ?? null;
  }
  ctx.stopRelation = stoppRelasjon({ stopp: c.stopp, pos: p, spor: c.spor, movement: ctx.movement });
  ctx.transit.state = TRANSIT_AV_OMBORD[c.ombord && c.ombord.kind] || 'unknown';
  // Ferdselsmåte = sensor (inferFerdsel) + EKSTERN kontekst (`ombord()`: sporet mot kjøretøyets forventede posisjon — en inferens, ikke et brukersvar) + brukerens bekreftelse/korreksjon (`c.ferdselBruker`, tidsavgrenset;
  // se ferdselVurdering.js). Tydelig uenighet mellom ekstern og sensor gir unknown, ikke en gjetning.
  const f = ctx.movement._sensor || { mode: 'unknown', confidence: 0, reason: 'ingen-spor' }; delete ctx.movement._sensor;
  const ekstern = ctx.transit.state === 'onboard' ? { mode: 'vehicle', confidence: 0.9, observertVed: nå } : ctx.transit.state === 'uncertain' ? { mode: 'vehicle', confidence: 0.4, observertVed: nå } : null;
  const v = vurderFerdsel({ sensor: { mode: f.mode, confidence: f.confidence }, ekstern, bruker: c.ferdselBruker, episode: c.ferdselEpisode, nå });
  Object.assign(ctx.movement, { mode: v.mode, modeConfidence: v.confidence, modeReason: v.kilde === 'sensor' || v.begrunnelse === 'ingen-grunnlag' ? f.reason : v.begrunnelse, modeKilde: v.kilde, modeGjelderTil: v.gjelderTil, modeUtløpt: v.utløpt, modeKonflikt: v.konflikt });
  return ctx;
}
/** Gyldig akkurat nå? Utløpet selv (`nå === expiresAt`) er utløpt. Tom kontekst er aldri gyldig. */
export const userContextGyldig = (ctx, nå = Date.now()) => !!(ctx && ctx.position && ctx.position.available && Number.isFinite(ctx.expiresAt) && nå < ctx.expiresAt);
