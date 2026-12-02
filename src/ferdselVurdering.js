/**
 * FERDSELSMÅTE SOM SAMARBEID (#809). Appen estimerer; brukeren kan bekrefte eller korrigere; og appen lar være å spørre når svaret ikke har betydning. Ren modell (ingen UI, ingen state, ingen lagring), isolert
 * som steg 3 og 4: ingen konsument utenom userContext. Tre kilder:
 *   sensor   — inferFerdsel (walking | vehicle | unknown med konfidens)
 *   ekstern  — kontekst utenfra, f.eks. kjøretøyets posisjon mot valgt avgang (`ombord()` i api/ombord.js): { mode, confidence, observertVed }
 *   bruker   — { type: 'bekreftet' | 'korrigert', mode, gittVed, sensorVedSvar, episodeVedSvar }
 * Prioritet: gjeldende brukersvar > sikker, fersk ekstern > sensor > unknown. Er ekstern og sensor tydelig uenige, er svaret `unknown` (ingen gjetning).
 * RETTLEDNINGEN ER IKKE PERMANENT: et brukersvar gjelder til (a) en NY tydelig tilstand er identifisert (`sporEpisode`: en annen tydelig sensortilstand holdt i EPISODE_HOLD_MS) eller (b) KORREKSJON_TTL_MS etter svaret,
 * det som kommer først (produkteierens valg). Utløpt svar faller tilbake til sensor/ekstern, aldri til «ikke ombord». «Jeg sitter på» gjør ingen til «ombord» resten av dagen.
 * Alle tall er HYPOTESER, ikke målt på ekte turer. `unknown` er et fullgodt svar. `confidence` er styrke på grunnlaget, ikke en sannsynlighet.
 */
export const FERDSEL_KILDER = Object.freeze(['sensor', 'ekstern', 'bruker-bekreftet', 'bruker-korrigert', 'ingen']);
export const KORREKSJON_TTL_MS = 20 * 60_000;   // brukerens valg: ny tydelig tilstand ELLER 20 min
export const EPISODE_HOLD_MS = 15_000;          // en annen tydelig tilstand må holde så lenge før den regnes som identifisert
export const TYDELIG_KONF = 0.5;                // sensorens konfidens som regnes som «tydelig»
export const EKSTERN_MIN_KONF = 0.6;            // ekstern kontekst under dette brukes ikke
export const EKSTERN_FERSK_MS = 60_000;         // ekstern kontekst eldre enn dette (eller fra fremtiden) brukes ikke
export const BRUKER_KONF = 0.9;                 // styrken på grunnlaget et brukersvar gir
export const SPØR_PAUSE_BESVART_MS = 10 * 60_000, SPØR_PAUSE_IGNORERT_MS = 20 * 60_000;
export const SPØR_SIKKER_KONF = 0.8;            // over dette er appen sikker nok til å la være å spørre
export const SPØR_MIN_KONF = 0.25;              // under dette finnes ingen konkret hypotese å bekrefte

const MODER = ['walking', 'vehicle'];
const rund05 = x => Math.round(x * 20) / 20;
const tall = x => typeof x === 'number' && Number.isFinite(x);
const gyldigSensor = s => (s && typeof s === 'object' && (MODER.includes(s.mode) || s.mode === 'unknown') && tall(s.confidence) ? { mode: s.mode, confidence: Math.max(0, Math.min(1, s.confidence)) } : { mode: 'unknown', confidence: 0 });
const tydelig = s => s.mode !== 'unknown' && s.confidence >= TYDELIG_KONF;

/** Sporer episoder: en ny episode åpnes når en tydelig tilstand ulik den gjeldende har holdt i EPISODE_HOLD_MS. unknown og svake målinger endrer ingenting. Ren: forrige inn, ny ut. */
export function sporEpisode(forrige, sensor, nå) {
  const f = forrige && tall(forrige.episode) ? forrige : { episode: 0, mode: null, kandidat: null }, s = gyldigSensor(sensor);
  if (!tydelig(s) || !tall(nå)) return { episode: f.episode, mode: f.mode ?? null, kandidat: f.kandidat ?? null };
  if (s.mode === f.mode) return { episode: f.episode, mode: f.mode, kandidat: null };
  const siden = f.kandidat && f.kandidat.mode === s.mode ? f.kandidat.siden : nå;
  if (nå - siden >= EPISODE_HOLD_MS) return { episode: f.episode + 1, mode: s.mode, kandidat: null };
  return { episode: f.episode, mode: f.mode ?? null, kandidat: { mode: s.mode, siden } };
}

function gyldigBruker(b, nå) {
  if (!b || typeof b !== 'object' || !['bekreftet', 'korrigert'].includes(b.type) || !MODER.includes(b.mode) || !tall(b.gittVed) || b.gittVed > nå) return null;
  return { type: b.type, mode: b.mode, gittVed: b.gittVed, episodeVedSvar: tall(b.episodeVedSvar) ? b.episodeVedSvar : 0 };
}
const gyldigEkstern = (e, nå) => (e && typeof e === 'object' && MODER.includes(e.mode) && tall(e.confidence) && tall(e.observertVed) && e.observertVed <= nå && nå - e.observertVed < EKSTERN_FERSK_MS && e.confidence >= EKSTERN_MIN_KONF ? { mode: e.mode, confidence: e.confidence, observertVed: e.observertVed } : null);

/**
 * @param {{sensor?:{mode,confidence}, ekstern?:{mode,confidence,observertVed}, bruker?:object, episode?:number, nå:number}} o   `episode` = gjeldende episodenummer fra sporEpisode
 * @returns {{mode, confidence, kilde, begrunnelse, sensorMode, gjelderTil:number|null, utløpt:'tid'|'ny-tilstand'|null, konflikt:boolean}}
 */
export function vurderFerdsel(o) {
  const c = o || {}, nå = tall(c.nå) ? c.nå : Date.now(), s = gyldigSensor(c.sensor), e = gyldigEkstern(c.ekstern, nå), b = gyldigBruker(c.bruker, nå), episode = tall(c.episode) ? c.episode : 0;
  const ut = (mode, confidence, kilde, begrunnelse, ekstra = {}) => ({ mode, confidence: rund05(confidence), kilde, begrunnelse, sensorMode: s.mode, gjelderTil: null, utløpt: null, konflikt: false, ...ekstra });
  let utløpt = null;
  if (b) { if (nå - b.gittVed >= KORREKSJON_TTL_MS) utløpt = 'tid'; else if (episode > b.episodeVedSvar) utløpt = 'ny-tilstand'; }
  if (b && !utløpt) {
    const konflikt = !!(e && e.mode !== b.mode && e.confidence >= 0.8);
    return ut(b.mode, BRUKER_KONF, b.type === 'korrigert' ? 'bruker-korrigert' : 'bruker-bekreftet', b.type === 'korrigert' ? 'brukeren-korrigerte' : 'brukeren-bekreftet', { gjelderTil: b.gittVed + KORREKSJON_TTL_MS, konflikt });
  }
  const medUtløp = { utløpt };
  if (e) {
    if (tydelig(s) && s.mode !== e.mode) return ut('unknown', 0, 'ingen', 'motstridende', medUtløp);
    return ut(e.mode, e.confidence, 'ekstern', 'ekstern-kontekst', medUtløp);
  }
  if (tydelig(s) || (s.mode !== 'unknown' && s.confidence > 0)) return ut(s.mode, s.confidence, 'sensor', 'sensor', medUtløp);
  return ut('unknown', 0, 'ingen', 'ingen-grunnlag', medUtløp);
}

/**
 * Er et spørsmål verdt det? Spør bare når: det finnes en konkret hypotese, konfidensen er utilstrekkelig, svaret endrer hvordan appen oppfører seg (`harBetydning`, oppgis av kalleren; mangler den, spørres det ikke),
 * ingen relevant bekreftelse allerede gjelder, og vi ikke nylig har spurt (pause etter besvart / ignorert spørsmål). Spør aldri selv: UI venter. @returns {{spør:boolean, grunn:string}}
 */
export function børSpørre(o) {
  const c = o || {}, nå = tall(c.nå) ? c.nå : Date.now(), v = c.vurdering && typeof c.vurdering === 'object' ? c.vurdering : null, s = gyldigSensor(c.sensor), ikke = grunn => ({ spør: false, grunn });
  if (!v) return ikke('ingen-vurdering');
  if (c.harBetydning !== true) return ikke('uten-betydning');
  if (v.kilde === 'bruker-bekreftet' || v.kilde === 'bruker-korrigert') return ikke('allerede-bekreftet');
  const hypotese = MODER.includes(s.mode) && s.confidence >= SPØR_MIN_KONF; if (!hypotese) return ikke('ingen-hypotese');
  if (tall(v.confidence) && v.confidence >= SPØR_SIKKER_KONF) return ikke('sikker-nok');
  const q = c.sisteSpørsmål;
  if (q && tall(q.ved)) { if (q.ved > nå) return ikke('ugyldig-spørsmålstid'); if (nå - q.ved < (q.svar ? SPØR_PAUSE_BESVART_MS : SPØR_PAUSE_IGNORERT_MS)) return ikke('nylig-spurt'); }
  return { spør: true, grunn: 'konkret-hypotese-usikker' };
}
