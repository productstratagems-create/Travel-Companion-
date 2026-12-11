/**
 * ANBEFALINGEN ØVERST I REISEKORTET (v1.218.423). Utkast: «la Reisekortet bli en aktiv anbefaling i stedet for en samling avganger» — handling først, forklart margin,
 * alternativkostnad, alternativene synlige. Tre regler, alle ærlige om hva de bygger på (AGENTS.md: ikke kall noe «best» uten å kunne forklare kriteriet):
 *
 * 1. VELG: med kjent ankomst på minst TO rader du rekker → tidligst framme («tidligst-framme»). Ellers første du rekker («første-du-rekker», det lista alt gjør).
 *    Én rad med ankomst er ikke nok til å rangere: feil anbefaling er verre enn ingen.
 * 2. MARGIN: bygd av gangtid, avgang og ekstra tiden du har lagt inn (`buf`) — ikke en generell grønn status. Usikker gangtid eller gammel posisjon sies høyt.
 * 3. ALTERNATIVKOSTNAD: «10 min senere enn anbefalt» (framme-tid når begge kjenner den, ellers avgangstid).
 * Alt er ren; radene er `tavleUtvalg`-radene (ms, gåOm, rekker, innstilt, ank).
 */
import { storage } from './storage.js';

/**
 * HVA ANBEFALINGEN OPTIMALISERER FOR (v1.218.459, bestilt: «la bruker bestemme»). Én definisjon av «anbefalt» for avgangsrader; Reise og Auto-kort leser den samme.
 * tidligst-framme (standard, som før) · første-du-rekker · mest-margin (mest tid før du må gå). Ukjent verdi leses som standard.
 */
export const OPTIMALISER = Object.freeze(['tidligst-framme', 'første-du-rekker', 'mest-margin']);
const OPT_KEY = 't.optimaliser';
export function lesOptimalisering() { try { const v = storage.get(OPT_KEY); return OPTIMALISER.includes(v) ? v : 'tidligst-framme'; } catch { return 'tidligst-framme'; } }
export function lagreOptimalisering(v) { if (v == null) storage.remove(OPT_KEY); else if (OPTIMALISER.includes(v)) storage.set(OPT_KEY, v); }

const _ok = x => x && x.rekker && !x.innstilt && Number.isFinite(x.ms);

/** @returns {{rad:object, grunn:'tidligst-framme'|'første-du-rekker', alternativer:object[]}|null} */
export function velgAnbefalt(rekker, kriterium = 'tidligst-framme') {
  const liste = (rekker || []).filter(_ok);
  if (!liste.length) return null;
  if (kriterium === 'mest-margin') {
    const m = liste.filter(x => Number.isFinite(x.gåOm));
    if (m.length) { const rad = m.reduce((a, b) => (b.gåOm > a.gåOm ? b : a)); return { rad, grunn: 'mest-margin', alternativer: liste.filter(x => x !== rad) }; }
  }
  if (kriterium === 'første-du-rekker') return { rad: liste[0], grunn: 'første-du-rekker', alternativer: liste.slice(1) };
  const medAnk = liste.filter(x => x.ank && Number.isFinite(x.ank.ms));
  let rad = liste[0], grunn = 'første-du-rekker';
  if (medAnk.length >= 2) {
    const best = medAnk.reduce((a, b) => (b.ank.ms < a.ank.ms ? b : a));
    if (best !== liste[0] || medAnk.some(x => x.ank.ms !== best.ank.ms)) { rad = best; grunn = 'tidligst-framme'; }
  }
  return { rad, grunn, alternativer: liste.filter(x => x !== rad) };
}

/**
 * Margin for anbefalt avgang. `gåOm` er minutter til du må gå (gangtiden inkluderer allerede `buf`, ekstra tiden du har lagt inn).
 * @returns {{tone:'ok'|'stram'|'usikker', tekst:string}}
 */
export function marginTekst({ gåOm, buf = 0, målt = true, posGrå = false }) {
  if (posGrå) return { tone: 'usikker', tekst: 'Posisjonen er gammel — marginen er usikker.' };
  if (!målt) return { tone: 'usikker', tekst: 'Gangtiden er anslått — marginen er usikker.' };
  if (!Number.isFinite(gåOm)) return { tone: 'usikker', tekst: 'Vi vet ikke gangtiden ennå.' };
  if (gåOm < 0) return { tone: 'stram', tekst: 'Stramt: du må løpe for å rekke den.' };
  const ekstra = Math.max(0, Math.round(buf));
  if (gåOm === 0) return { tone: ekstra >= 1 ? 'ok' : 'stram', tekst: ekstra >= 1 ? 'Gå nå — du rekker med ca. ' + ekstra + ' min margin.' : 'Stramt: gå nå.' };
  return ekstra >= 1
    ? { tone: 'ok', tekst: 'Går du om ' + gåOm + ' min, rekker du med ca. ' + ekstra + ' min margin.' }
    : { tone: 'ok', tekst: 'Går du om ' + gåOm + ' min, rekker du akkurat — ingen ekstra margin.' };
}

/** «10 min senere framme» / «6 min senere» (mot anbefalt) for en alternativ rad: kort nok til å stå på én linje under raden. Tom når forskjellen er under ett minutt. Ren. */
export function merTekst(rad, anbefalt) {
  if (!rad || !anbefalt) return '';
  const harAnk = rad.ank && anbefalt.ank && Number.isFinite(rad.ank.ms) && Number.isFinite(anbefalt.ank.ms);
  const diff = Math.round(((harAnk ? rad.ank.ms - anbefalt.ank.ms : rad.ms - anbefalt.ms)) / 60000);
  if (!diff) return '';
  if (harAnk) return diff > 0 ? diff + ' min senere framme' : -diff + ' min tidligere framme';
  return diff > 0 ? diff + ' min senere' : '';   // en tidligere avgang er ingen «kostnad» (den går fra et annet stopp, og gangen dit er lengre)
}
