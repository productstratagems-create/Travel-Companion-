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
/**
 * HVA ANBEFALINGEN OPTIMALISERER FOR (v1.218.459, bestilt: «la bruker bestemme»). Én definisjon av «anbefalt» for avgangsrader; Reise og Auto-kort leser den samme.
 * tidligst-framme (standard, som før) · første-du-rekker · mest-margin (mest tid før du må gå). Ukjent verdi leses som standard. Lagringen ligger i anbefalingValg.js (denne er ren).
 */
import { GEVINST_SAGT_MIN } from './terskler.js';
import { fmtMins, varighetTekst } from './ui/fmt.js';
export { grunnTekst } from './ui/grunnTekst.js';   // ÉN definisjon av begrunnelsen bor i ui/ (kortene importerer den derfra)
export const OPTIMALISER = Object.freeze(['tidligst-framme', 'første-du-rekker', 'mest-margin']);

/** To raders framme-tid regnes som lik innenfor ett minutt (tiebreak på gange). */
export const LIK_FRAMME_MS = 60000;
const _ok = x => x && x.rekker && !x.innstilt && Number.isFinite(x.ms);

/** @returns {{rad:object, grunn:'tidligst-framme'|'første-du-rekker'|'mest-margin', alternativer:object[]}|null} */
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
    const tidligst = medAnk.reduce((a, b) => (b.ank.ms < a.ank.ms ? b : a));
    // SAMME FRAMME-TID (±1 min) = samme reise sett fra ulike stopp: kortest gange vinner (mest margin), ikke det som tilfeldigvis står først. Ren.
    const likt = medAnk.filter(x => x.ank.ms - tidligst.ank.ms <= LIK_FRAMME_MS);
    const best = likt.reduce((a, b) => (Number.isFinite(b.gang) && (!Number.isFinite(a.gang) || b.gang < a.gang) ? b : a), likt.includes(tidligst) ? tidligst : likt[0]);
    if (best !== liste[0] || medAnk.some(x => x.ank.ms !== best.ank.ms)) { rad = best; grunn = 'tidligst-framme'; }
  }
  return { rad, grunn, alternativer: liste.filter(x => x !== rad) };
}

/**
 * Margin for anbefalt avgang. `gåOm` er minutter til du må gå (gangtiden inkluderer allerede `buf`, ekstra tiden du har lagt inn).
 * @returns {{tone:'ok'|'stram'|'usikker', tekst:string}}
 */
export function marginTekst({ gåOm, buf = 0, målt = true, posGrå = false, ved = false, minTilAvgang = null }) {
  // `min` = minutter margin du har lagt inn (tallet i den lukkede folden, Reisekort iterasjon 2); null når vi ikke kan stå inne for et tall (anslått gangtid, grå posisjon, ukjent, stram). Ukjent er ikke 0.
  if (posGrå) return { tone: 'usikker', tekst: 'Posisjonen er gammel — marginen er usikker.', min: null };
  // VED STOPPET (v1.218.552): ingen gange å ha margin på; det som gjelder er tiden til avgang. Bufferen din er ikke en margin når ingen går.
  if (ved && Number.isFinite(minTilAvgang)) return { tone: 'ok', tekst: minTilAvgang < 1 ? 'Du står ved stoppet — avgangen går nå.' : 'Du står ved stoppet — avgangen går om ' + varighetTekst(minTilAvgang) + '.', min: null, ved: true };
  if (!målt) return { tone: 'usikker', tekst: 'Gangtiden er anslått — marginen er usikker.', min: null };
  if (!Number.isFinite(gåOm)) return { tone: 'usikker', tekst: 'Vi vet ikke gangtiden ennå.', min: null };
  if (gåOm < 0) return { tone: 'stram', tekst: 'Stramt: du må løpe for å rekke den.', min: null };
  const ekstra = Math.max(0, Math.round(buf));
  if (gåOm === 0) return { tone: ekstra >= 1 ? 'ok' : 'stram', tekst: ekstra >= 1 ? 'Gå nå — du rekker med ca. ' + varighetTekst(ekstra) + ' margin.' : 'Stramt: gå nå.', min: ekstra >= 1 ? ekstra : null };
  return ekstra >= 1
    ? { tone: 'ok', tekst: 'Går du om ' + varighetTekst(gåOm) + ', rekker du med ca. ' + varighetTekst(ekstra) + ' margin.', min: ekstra }
    : { tone: 'ok', tekst: 'Går du om ' + varighetTekst(gåOm) + ', rekker du akkurat — ingen ekstra margin.', min: 0 };
}

/**
 * GJENNOMFØRBARHET for regnskapet (S1, v1.218.616) — fire verdier, aldri en tone alene. Ren; måler, avgjør ingenting i visningen.
 *   bekreftet    · nok grunnlag til å si at avgangen kan nås (målt gangtid, fersk posisjon, margin)
 *   liten-margin · kan nås, men med liten margin (marginTekst-tonen «stram»)
 *   ikke         · nok grunnlag til å si at du ikke rekker den (målt gangtid, fersk posisjon, gåOm < 0)
 *   ukjent       · grunnlaget er for tynt: grå posisjon (ALLTID, også med en gammel gangtid å regne på), manglende eller anslått gangtid
 * «Ikke avvist av reglene» er ikke «bekreftet». KOMPONERER `marginTekst` (margin-dimensjonen er tonen derfra, ikke en egen terskel).
 * Innstilt avgang er avgangsstatus, ikke gjennomførbarhet — den holdes utenfor (egen verdi i posten).
 * @returns {{verdi:'bekreftet'|'liten-margin'|'ikke'|'ukjent', grunn:string|null}}
 */
export function gjennomførbarhet(inn) {
  const { gåOm, målt = true, posGrå = false, ved = false } = inn || {};
  if (posGrå) return { verdi: 'ukjent', grunn: 'posisjon-grå' };
  if (!ved && !Number.isFinite(gåOm)) return { verdi: 'ukjent', grunn: 'ingen-gangtid' };
  if (!ved && målt === false) return { verdi: 'ukjent', grunn: 'anslått-gangtid' };
  if (!ved && gåOm < 0) return { verdi: 'ikke', grunn: 'rekker-ikke' };
  const m = marginTekst({ gåOm, buf: inn.buf, målt, posGrå, ved, minTilAvgang: inn.minTilAvgang });
  return { verdi: m.tone === 'stram' ? 'liten-margin' : m.tone === 'ok' ? 'bekreftet' : 'ukjent', grunn: m.tone === 'usikker' ? 'usikker-margin' : null };
}

/** «10 min senere framme» / «6 min senere» (mot anbefalt) for en alternativ rad: kort nok til å stå på én linje under raden. Tom når forskjellen er under ett minutt. Ren. */
export function merTekst(rad, anbefalt, { utenFramme = false } = {}) {   // utenFramme: ingen felles destinasjon («alle» retninger, v1.218.746): framme-tider er til ulike steder og sammenlignes ikke
  if (!rad || !anbefalt) return '';
  const harAnk = !utenFramme && rad.ank && anbefalt.ank && Number.isFinite(rad.ank.ms) && Number.isFinite(anbefalt.ank.ms);
  const diff = Math.round(((harAnk ? rad.ank.ms - anbefalt.ank.ms : rad.ms - anbefalt.ms)) / 60000);
  let tid = '';
  if (diff) tid = harAnk ? (diff > 0 ? fmtMins(diff) + ' senere framme' : fmtMins(-diff) + ' tidligere framme') : (diff > 0 ? fmtMins(diff) + ' senere' : '');   // en tidligere avgang er ingen «kostnad» (den går fra et annet stopp, og gangen dit er lengre)
  return [tid, gangForskjellTekst(rad, anbefalt)].filter(Boolean).join(' · ');
}

/** Forskjellen i gange mot anbefalt («+4 min å gå» / «3 min kortere å gå»); tom når en av dem ikke kjenner gangtiden eller den er lik (samme stopp). Ren (Reisekort iterasjon 5). */
export function gangForskjellTekst(rad, anbefalt) {
  if (!rad || !anbefalt || !Number.isFinite(rad.gang) || !Number.isFinite(anbefalt.gang)) return '';
  const d = Math.round(rad.gang - anbefalt.gang);
  return d > 0 ? '+' + fmtMins(d) + ' å gå' : d < 0 ? fmtMins(-d) + ' kortere å gå' : '';
}

/** Så mye tidligere framme en reise med bytte må være enn beste direkte for å vises som alternativ og for å bli «anbefalt» (v1.218.285/489). Én definisjon: reiseTil.js og Reise leser den herfra. */
export const KOMBI_MIN_GEVINST_MIN = GEVINST_SAGT_MIN;
/**
 * RO PÅ ANBEFALINGEN, IKKE PÅ OVERSKRIFTEN (v1.218.727). Rapportert: «beste stopp herfra» sa Smørblomstvegen mens kortet sa «fra Slettaelva». `velgHodeStopp` holdt forrige stopp
 * (ro, ≥ KOMBI_MIN_GEVINST_MIN tidligere framme for å bytte), men kortet fulgte rådataene — to svar på «hvor skal jeg gå?». Nå stabiliseres ANBEFALINGEN: går den anbefalte avgangen fra et annet
 * stopp enn forrige, og forrige stopp har en avgang du rekker som ikke er `gevinstMin` min senere framme, står kortet på den (overskriften følger kortet). Ukjent ankomst på noen av dem, eller ingen
 * slik avgang: uendret (følger anbefalingen, som før). Ren.
 * @param anb          velgAnbefalt-resultatet (eller null) · @param rekker radene · @param forrigeStoppId stoppet overskriften navnga sist · @param stoppAv rad → stopp-id
 * @param vedId        stoppet du står ved (v1.218.849): går den anbefalte derfra, holder ikke roen deg på et annet stopp
 */
export function stabiliserAnbefalt(anb, rekker, forrigeStoppId, stoppAv, gevinstMin = KOMBI_MIN_GEVINST_MIN, vedId = null) {
  if (!anb || !anb.rad || !forrigeStoppId || stoppAv(anb.rad) === forrigeStoppId || stoppAv(anb.rad) === vedId) return anb;
  const a = anb.rad.ank && anb.rad.ank.ms;
  if (!Number.isFinite(a)) return anb;
  const fra = (rekker || []).filter(x => _ok(x) && stoppAv(x) === forrigeStoppId && x.ank && Number.isFinite(x.ank.ms));
  if (!fra.length) return anb;
  const rad = fra.reduce((p, q) => (q.ank.ms < p.ank.ms ? q : p));
  if (rad.ank.ms - a >= gevinstMin * 60_000) return anb;   // det nye er minst gevinstMin tidligere framme: bytt
  return { ...anb, rad, grunn: 'ro', alternativer: (rekker || []).filter(x => _ok(x) && x !== rad) };   // ro: det er ikke tidligst-framme som holdt den (v1.218.783)
}

/** Gangtiden står i anbefalt-kortet, så topplinja utelater den: kortet vises og gjelder samme stopp som overskriften (Reisekort iterasjon 6). Ren. */
export function gangStårIKortet({ anbefaltStoppId, hodeStoppId } = {}) {
  return !!anbefaltStoppId && !!hodeStoppId && anbefaltStoppId === hodeStoppId;
}

/**
 * Kan tegningen hoppes over? Bare når HTML-en er identisk med sist skrevne, DOM-noden fortsatt er den vi skrev (ingen andre skrivere har byttet innholdet) og underlaget (`data`, f.eks. `_dirs`) er samme objekt — lytterne fra forrige tegning peker da på riktige rader. Ren (Reisekort iterasjon 7).
 */
export function uendretTegning({ sist, ny, sistNode, node, sistData, data } = {}) {
  return typeof sist === 'string' && sist === ny && sistNode != null && sistNode === node && sistData === data;
}

/** Kartets tegnenøkkel for kortets anbefaling (stopp + avgang): endres anbefalingen, tegnes markeringen på nytt — ikke først ved neste minutt (Reisekort iterasjon 7b). Ren. */
export function anbefalingKartNøkkel(a) {
  return a && a.stoppId ? a.stoppId + '@' + (Number.isFinite(a.ms) ? Math.floor(a.ms / 60000) : '-') : '-';
}

/**
 * Stoppet kartet skal gå til = stoppet KORTETS anbefalte avgang går fra (Reisekort iterasjon 12). Null når det er ankerstoppet (ingenting å bytte) eller stedet mangler koordinat.
 * `rad.rekk` («rekk den lenger ned») er det neste stoppet; ellers radens `call._fra`. Ren: `medKoord` og `målt` sendes inn.
 */
export function anbefaltStoppForKart(rad, ankerId, medKoord, målt, kaiKoord = null) {
  if (!rad) return null;
  // v1.218.734: kortets stopp er et ANNET enn ankeret, men uten koordinater → `ukjentKoord` (ikke `null`, som betyr «ankerstoppet»). Kartet tegner da ingen annen rute i stedet (ikke «øverste alternativ»).
  const ukjent = (id, name) => ({ id, name, ukjentKoord: true });
  if (rad.rekk && rad.rekk.stopp && rad.rekk.stopp.id) {
    const k = rad.rekk.stopp;
    if (k.id === ankerId) return null;
    return !Number.isFinite(k.lat) ? ukjent(k.id, k.navn) : { id: k.id, name: k.navn, lat: k.lat, lon: k.lon, gangMin: rad.rekk.gangMin, målt: rad.rekk.målt };
  }
  const f = rad.call && rad.call._fra;
  if (!f) return null;
  let k = medKoord(f);
  if (!k || !Number.isFinite(k.lat)) {
    // Kaien avgangen går fra har koordinater fra Entur selv (v1.218.734).
    const kai = kaiKoord && rad.call ? kaiKoord(rad.call) : null;
    k = kai && Number.isFinite(kai.lat) ? { id: f.id, name: f.name, lat: kai.lat, lon: kai.lon } : null;
  }
  if (!k) return f.id && f.id !== ankerId ? ukjent(f.id, f.name) : null;
  if (k.id === ankerId) return null;
  return { id: k.id, name: k.name, lat: k.lat, lon: k.lon, gangMin: rad.gang, målt: målt(k) };
}

/** Gangrutene kartet tegner: har kortet et anbefalt stopp med kjent rute, er det den ene ruten (ett tema); ellers som før. «Gå hit»-ruta legges alltid til. Ren. */
export function gangRuterForKart({ ankerRute, altRute, anbefalt, gåHitRute } = {}) {
  const har = r => Array.isArray(r) && r.length > 0;
  const ut = [];
  if (anbefalt && har(altRute)) ut.push(altRute);
  else { if (har(ankerRute)) ut.push(ankerRute); if (har(altRute)) ut.push(altRute); }
  if (har(gåHitRute)) ut.push(gåHitRute);
  return ut;
}

/** Minuttet som tall: kartnøkkelen endres hvert minutt (brikketekster «N min» følger klokka), aldri hvert sekund. Ren (Reisekort iterasjon 14). */
export function minuttNøkkel(nå) { return Math.floor(nå / 60000); }
