import { reisetidMin, reisetidTekst } from './reisetid.js';
import { rekkTekst, rekkLinje } from '../rekkLengerNed.js';
import { flyAvTekst } from '../api/flyplasser.js';
import { endretFraRekk, endretMerkeHtml, fraMerke, vedMerke } from './endretSted.js';
export { endretMerkeHtml, fraMerke, vedMerke };
/** Wrapper (v1.218.491): raden → endret avgangssted, eller null. */
export function endretSted(x, nå) { return endretFraRekk(x && x.rekk, nå, x && ((x.call && x.call._fra && x.call._fra.name) || x.herNavn)); }
/** TIDEN RADEN VISER (v1.218.781): endret avgangssted → tiden der, ellers radens egen. ÉN definisjon for kortets tall og for rekkefølgen av kortene. */
export function avgangMs(x, nå) { const e = endretSted(x, nå); return e ? e.går : (x ? x.ms : NaN); }
/**
 * TAVLERADEN for Auto-tavle (v1.218.107). Bestilt: «Lag en testside som
 * kombinerer alt som er typisk "proven" i både tavla og Auto-reise.»
 *
 * Det tavla har som alle kjenner fra perrongskjermen: stor nedtelling,
 * linjemerket i linjens farge, retningen, klokkeslettet og sporet. Én rad
 * per AVGANG, ikke per retning. Data fra auto-reise (`groupDirections`),
 * og «rekker du den» med auto-reisens egen regel (`kanRekke`), så de to
 * aldri sier hvert sitt. Ren.
 */
import { esc, clk, clkDay, dayPrefix, NEDTELLING_MAKS_MIN, gåOmTekstLinje, varighetTekst } from './fmt.js';
import { plattformTekst } from '../bytte.js';
import { kaiKode, stoppType } from '../api/kaiKode.js';
import { bestillTekst } from '../api/bestilling.js';
import { linjemerke } from './linjemerke.js';

export const TAVLE_PER_RETNING = 3;
export const TAVLE_MAKS = 12;

/** Retnings-chipen (v1.218.740). Med id (v1.218.747) er den en lenke som velger retningen som knappen i menyen — `span role=button`, ikke `<button>`: raden den står i er selv en knapp. Ren. */
export function retningChipHtml(tekst, id, ekstraKlasse = '') {
  const k = 'rad-retning' + (ekstraKlasse ? ' ' + ekstraKlasse : '');
  return id ? '<span class="' + k + ' rad-retning-lenke" role="button" tabindex="0" data-retning-valg="' + esc(id) + '" aria-label="Vis bare ' + esc(tekst) + '">' + esc(tekst) + '</span>'
    : '<span class="' + k + '">' + esc(tekst) + '</span>';
}

/**
 * @param {Array} dirs groupDirections-rader
 * @param {number} nå
 * @param {(ms:number)=>boolean} kanRekke
 */
export function tavleUtvalg(dirs, nå, kanRekke = () => true, perRetning = TAVLE_PER_RETNING, maks = TAVLE_MAKS) {
  const sett = new Set();   // samme tur fra to sider er én avgang (v1.218.109)
  return (dirs || []).flatMap(d => (d.calls || [])
    .filter(x => { const id = x && x.call && x.call.serviceJourney && x.call.serviceJourney.id;
      if (!id) return true; if (sett.has(id)) return false; sett.add(id); return true; })
    // INNSTILTE STÅR (v1.218.126), overstrøket — som tavla. De ble filtrert
    // bort, og en som ventet på den så bare at den manglet.
    .filter(x => x && Number.isFinite(x.ms) && x.ms >= nå - 60_000)
    .sort((a, b) => a.ms - b.ms)
    .slice(0, perRetning)
    .map(x => ({ d, ms: x.ms, call: x.call, innstilt: !!x.innstilt, rekker: !!kanRekke(x.ms, x.call) })))
    .sort((a, b) => a.ms - b.ms)
    .slice(0, maks);
}

/**
 * @param {(linjeId)=>Array} [meldinger] avvikene for en linje (byLine), så
 *   raden kan merke dem uten å lese global tilstand (v1.218.126)
 */
/** Er «gå om» det store tallet på raden? Når du går, rekker den og den ikke er innstilt. Ren. */
/** «går 07:27» under «framme»: AVGANGSTIDEN (v1.218.538, bestilt: den var for liten til å sammenligne mellom avganger). Ordet «går» er lite, klokkeslettet stort og lyst. Én definisjon for tavlerader og kombirader. `tekst`: ferdig formatert klokkeslett. Ren. */
export function gårKlokkeHtml(tekst) {
  return '<small class="at-klokke-gaar"><i class="at-gaar-ord">går</i> <b class="at-gaar-tid">' + esc(tekst) + '</b></small>';
}
/** «gå kl. 07:13» (avgang − gangtid): KLOKKESLETTET du må gå, på fra-linja i anbefalingskortet (Reisekort iterasjon 3, v1.218.544). Nedtellingen «gå om N min» endrer seg mens du leser; klokkeslettet står stille. «gå ca. kl.» når gangtiden er anslått. Tom uten tall. Ren. */
export function gåKlokkeTekst(avgangMs, gangMin, ca = false) {
  if (!Number.isFinite(avgangMs) || !Number.isFinite(gangMin)) return '';
  return 'gå ' + (ca ? 'ca. ' : '') + 'kl. ' + clk(avgangMs - gangMin * 60000);
}
/** Marginen etter gangen som faktum («3 min margin»), aldri som kommando. Én definisjon for rad og fokusboks. */
export function margTekst(gåOm) { return gåOm <= 0 ? 'ingen margin' : varighetTekst(gåOm) + ' margin'; }
export function gåStort(x) {
  return !!(x && x.rekker && !x.innstilt && Number.isFinite(x.gåOm) && x.gåOm < NEDTELLING_MAKS_MIN);
}
export function tavleRadHtml(x0, nå, i, meldinger = () => []) {
  // Endret avgangssted: resten av raden tegnes for det nye stedet (avgang, gå om, reisetid; sporet kjenner vi ikke der).
  const e = endretFraRekk(x0 && x0.rekk, nå, x0 && ((x0.call && x0.call._fra && x0.call._fra.name) || x0.herNavn));
  const x = e ? { ...x0, ms: e.går, gåOm: e.gåOm, rekker: true } : x0;
  const l = (x.d.lines && x.d.lines[0]) || {};
  const avvik = (l.id && meldinger(l.id)) || [];
  const tittel = avvik.length ? avvik.map(m => (m && m.summary && m.summary[0] && m.summary[0].value) || 'melding').join(' · ') : '';
  const rutetid = x.call && x.call.realtime === false;
  const min = Math.floor((x.ms - nå) / 60_000);
  const spor = !e && x.call && x.call.quay && (x.call.quay.publicCode || kaiKode(x.call.quay.id));   // v1.218.592: Ruters plattformnummer fra registeret når Journey Planner mangler den
  const merke = linjemerke({ kode: l.code, farge: l.colour, tekst: l.tekst, linjeId: l.id, modus: l.mode });
  // ANKOMSTEN TIL HØYRE (v1.218.286). Bestilt: «valg av hvilken avgang denne
  // faktisk velger er … også avhengig av når ankomsten er. Det tallet kan være
  // litt krevende å se.» Proven (Google, Citymapper, Ruter): ankomsten på fast
  // plass, så den kan sammenlignes nedover. Venstre sier når du må gå; høyre
  // når du er framme; avgangen smått under. Uten kjent mål: som før.
  const medAnk = !!(x.ank && Number.isFinite(x.ank.ms) && !x.innstilt);
  return '<button type="button" class="at-rad' + (x.rekker ? '' : ' at-rekker-ikke') + (x.best ? ' at-best' : '') + (x.innstilt ? ' at-innstilt' : '') + (x.dinReise ? ' at-din' : '') + '" data-i="' + i + '"'
    + (l.code && Number.isFinite(x0.ms) ? ' data-linje="' + esc(String(l.code)) + '" data-ms="' + x0.ms + '"' : '')   // kart ↔ rad (v1.218.553): brikken på kartet bærer det samme
    + ' aria-label="' + esc((l.code || '') + ' mot ' + (x.d.frontText || '') + ', ' + (min < 1 ? 'nå' : min >= NEDTELLING_MAKS_MIN ? 'kl. ' + clkDay(x.ms, nå) : 'om ' + varighetTekst(min))
      + (medAnk ? ', framme ' + clkDay(x.ank.ms, x.ms) + (reisetidMin(x.ms, x.ank.ms) ? ', reisetid ' + reisetidTekst(reisetidMin(x.ms, x.ank.ms)) : '') : '')
      + (spor ? ', spor ' + spor : '') + (x.innstilt ? ', innstilt' : x.rekker ? '' : ', rekker ikke')
      + (rutetid ? ', etter rutetid' : '') + (tittel ? ', avvik: ' + tittel : '')) + '"'
    + (tittel ? ' title="' + esc(tittel) + '"' : '') + '>'
    // FÆRRE MINUTT-TALL (v1.218.244). Rapportert: seks minutt-tall med fire
    // betydninger på én skjerm. Det store tallet er HANDLINGEN når du går til
    // stoppet — «gå om N min» / «gå nå» — klokkeslettet står til høyre.
    // Uten gangtid (om bord, i fart) står nedtellingen til avgang som før.
    + (gåStort(x) && x.gangVed
      // VED STOPPET (v1.218.551): du skal ikke gå noe sted; det store tallet er tiden til avgang.
      ? '<span class="at-min at-min-gaa"><small>' + (min < 1 ? '' : 'går om') + '</small>' + (min < 1 ? 'går nå' : min) + (min < 1 ? '' : '<small>min</small>') + '</span>'
      // Klokkeslett fra NEDTELLING_MAKS_MIN, som tavla (v1.218.111).
      : min >= NEDTELLING_MAKS_MIN
      ? '<span class="at-min at-min-klokke">' + (dayPrefix(x.ms, nå) ? '<small class="at-min-dag">' + esc(dayPrefix(x.ms, nå).trim()) + '</small>' : '') + esc(clk(x.ms)) + '</span>'   // reise en annen dag enn i dag: dagen sammen med klokkeslettet (v1.218.780)
      : '<span class="at-min">' + (min < 1 ? 'nå' : min) + (min < 1 ? '' : '<small>min</small>') + '</span>')
    + '<span class="at-midt">' + merke + (avvik.length ? '<span class="at-avvik" aria-hidden="true">!</span>' : '')
    + '<span class="at-front">' + esc(x.d.frontText || '') + '</span>'
    + (x.stedMerke ? '<span class="at-sted">' + esc(x.stedMerke) + '</span>' : '')   // kommune/fylke og hvor langt, bare utenfor nærområdet (v1.218.445)
    + (x.dinReise ? '<span class="at-merk at-merk-din">din reise</span>' : '')   // reisen du følger står her før avgang (v1.218.420)
    + (x.mer ? '<span class="at-mer">' + esc(x.mer) + '</span>' : '')   // alternativkostnad (v1.218.423)
    + (x.innstilt ? '<span class="at-merk">innstilt</span>' : '')
    // ANKOMST (v1.218.193): bare til et vanlig mål på turen — samme ord som Rute («ank.»).
    + (medAnk ? '<span class="at-ank">til ' + esc(x.ank.navn) + '</span>' + (x.stederTekst ? '<span class="at-ank-steder">' + esc(x.stederTekst) + '</span>' : '') : '')   // «☕ 4 · 🍽 2» bare fra cachen (v1.218.719)
    // Fra et nabostopp i knutepunktet (v1.218.119): hvor du går om bord.
    // Rekkes den lenger ned, sier den linja hvor; «fra» ville sagt et sted du ikke går til.
    // FRA-STOPPET PÅ HVER RAD (v1.218.225). Rapportert: «Fra-stasjon er ikke
    // tydelig nok visualisert på kortene — gitt at det kan være ulike
    // fra-stasjoner på ulike kort.» Hver rad bærer stoppet den går fra, som et
    // merke med stoppikon, i full tekstfarge — også når det er stoppet ditt.
    // Gangtiden står én gang — i overskriften for stoppet ditt (v1.218.244);
    // på raden bare når den går fra et annet stopp — og i anbefalt-kortet (`gangVises`, v1.218.542), som må kunne leses alene.
    + (e ? endretMerkeHtml(e, x0.rekk, ((x0.call && x0.call.serviceJourney && x0.call.serviceJourney.id) || x0.d.frontText || '') + '|' + e.navn, clk)
    // Typen bare på rad fra ET ANNET stopp (v1.218.809: før kastet anbefalt-kortet fra eget stopp — `_fra` finnes ikke der).
    : (() => { const fra = x.call && x.call._fra && x.call._fra.name; const n = fra || x.herNavn; if (n && x.gangVises && x.gangVed) return vedMerke(n); return n ? fraMerke(n, (fra && fra !== x.herNavn) || x.gangVises ? x.gang : null, !!x.gangCa, x.gangVises && x.gåOm > 0 ? gåKlokkeTekst(x.ms, x.gang, !!x.gangCa) : '', fra && fra !== x.herNavn ? stoppType(x.call._fra.id) : null) : ''; })())
    // FLYPLASS (v1.218.565): stoppet på turen som ligger nærmest flyplassen, når «mot flyplassen» er valgt.
    + (x.flyAv ? '<span class="at-fly-av">' + esc(flyAvTekst(x.flyAv)) + '</span>' : '')
    // NÅR DU MÅ GÅ (v1.218.171), til fots.
    + (!gåStort(x) && x.rekker && !x.innstilt && Number.isFinite(x.gåOm) ? '<span class="at-gaa-om">' + gåOmTekstLinje(x.gåOm, nå) + '</span>' : '')
    // MARGINEN SOM FAKTA (v1.218.751): avgangen er det store tallet; tiden du har igjen etter gangen står i vanlig skrift, ikke som kommando.
    + (gåStort(x) && !x.gangVed ? '<span class="at-gaa-om at-margin">' + margTekst(x.gåOm) + '</span>' : '')
    // «bak deg» står ikke lenger (v1.218.219): rapportert «hjelper ikke bruker».
    // Den sto på hver rad når du gikk bort fra stoppet — og sa ikke hva du skulle
    // gjøre. `x.bak` brukes fortsatt i rekkefølgen (tavleFrigjort).
    // MÅ BESTILLES (v1.218.256): fleksibel tur — hvordan og innen når.
    + (x.bestill ? '<span class="at-bestill">' + esc(bestillTekst(x.bestill)) + '</span>' : '')
    // Hjemover med bytte (v1.218.151): hvor du bytter.
    // Med hele reisen (v1.218.303): «bytt på Brynseng T til T-bane 3 · hjemme 17:58».
    + (x.bytte ? '<span class="at-fra">' + esc(x.byttTekst || 'bytt på ' + x.bytte) + '</span>' : '')
    + (x.rekker || x.innstilt ? '' : '<span class="at-merk">rekker ikke</span>') + '</span>'
    // Ikke samme klokkeslett to ganger: står det til venstre, er høyre tom.
    + (medAnk
      ? '<span class="at-klokke at-klokke-ank"><small class="at-klokke-ord">framme</small>' + esc(clkDay(x.ank.ms, x.ms))
        + gårKlokkeHtml(min >= NEDTELLING_MAKS_MIN ? clk(x.ms) : clkDay(x.ms, nå))   // dagen står alt i venstre kolonne når klokkeslettet er der (v1.218.780)
        + (reisetidMin(x.ms, x.ank.ms) ? '<small class="at-klokke-reise">' + esc(reisetidTekst(reisetidMin(x.ms, x.ank.ms))) + '</small>' : '')
        + (rutetid ? '<small class="at-rutetid">rutetid</small>' : '') + '</span>'
      // I en liste der andre rader viser «framme», sier denne «går» (v1.218.286).
      : '<span class="at-klokke">' + (x.klokkeOrd && min < NEDTELLING_MAKS_MIN ? '<small class="at-klokke-ord">går</small>' : '') + (min >= NEDTELLING_MAKS_MIN ? '' : esc(clkDay(x.ms, nå)))
        + (rutetid ? '<small class="at-rutetid">rutetid</small>' : '') + '</span>')
    + '<span class="at-spor">' + (spor ? '<small>' + (plattformTekst('x', l.mode) || 'spor').split(' ')[0] + '</small>' + esc(spor) : (x.sporUkjent ? '<small class="at-spor-ukjent">spor ukjent</small>' : '')) + '</span>'
    // RETNINGS-CHIPEN (v1.218.740): med «alle» valgt, hvilken retningsknapp raden hører til — liten, øverst til høyre (v1.218.776). Står på anbefalt-kortets tittellinje i stedet når den finnes (`retningMerkeISummary`): aldri to steder.
    + (x.retningMerke && !x.retningMerkeISummary ? retningChipHtml(x.retningMerke, x.retningMerkeId) : '')
    + (x.bussKort ? '<span class="rad-buss">' + esc(x.bussKort) + '</span>' : '')   // «Bussen 1,8 km unna» (v1.218.745): bare der Entur har fersk posisjon
    + '</button>';
}

/** Så mange rader til per side når du ruller (v1.218.109). */
export const TAVLE_SIDE = 12;

/**
 * DE DU IKKE REKKER, FOR SEG (v1.218.109). Bestilt: «Legg de avganger bruker
 * ikke ser ut til å rekke i en egen kollapset gruppering, som bruker kan
 * velge om denne vil se.» Og: «Infinite scroll på lista.» Alle avganger,
 * sortert på tid som tavla (ingen grense per retning); de du rekker kuttes
 * ved `grense`, og `tomForLokale` sier at neste side må hentes. Ren.
 */
/**
 * Radene uten turen du sitter på (v1.218.574). Den er ikke en avgang du skal rekke: den sto som «rekker ikke» og kunne bli anbefalt. Bare akkurat DEN turen (id) — de andre
 * avgangene på samme linje blir stående. Ren; `egenId` tom = uendret. Ingenting kastes ut av appen: turen står i merket øverst («du sitter på …») og kommer tilbake når × trykkes.
 */
export function utenEgenTur(del, egenId) {
  if (!egenId || !del) return del;
  const egen = x => !!(x && x.call && x.call.serviceJourney && x.call.serviceJourney.id === egenId);
  return { ...del, ikke: del.ikke.filter(x => !egen(x)), rekker: del.rekker.filter(x => !egen(x)) };
}
export function tavleDel(dirs, nå, kanRekke, grense) {
  const alle = tavleUtvalg(dirs, nå, kanRekke, Infinity, Infinity);
  // INNSTILTE HØRER TIL GRUPPEN DU IKKE KAN TA (v1.218.399). Rapportert (skjermbilde): en innstilt avgang du rekker TIDSMESSIG sto som første rad i hovedlista, med «første du rekker»-streken.
  // En innstilt avgang kan ikke tas: samme test som «ikke rekker». Den foldes (ikke kastes, v1.218.126: den som venter på den skal se at den er innstilt).
  const rekker = alle.filter(x => x.rekker && !x.innstilt);
  return { ikke: alle.filter(x => !x.rekker || x.innstilt), rekker: rekker.slice(0, grense),
    tomForLokale: rekker.length <= grense, sisteMs: alle.length ? alle[alle.length - 1].ms : null };
}

/** Kort form til chip-raden i Reisekort (v1.218.584): «1 ikke rekker», «2 ikke rekker · 1 innstilt», «3 innstilt». Samme tall som `ikkeTekst`. Ren. */
export function ikkeKort(ikke) {
  const l = ikke || [], inn = l.filter(x => x && x.innstilt).length, ikkeRekker = l.filter(x => x && !x.innstilt).length;
  if (!inn && !ikkeRekker) return '';
  if (!inn) return ikkeRekker + ' ikke rekker';
  if (!ikkeRekker) return inn + ' innstilt';
  return ikkeRekker + ' ikke rekker · ' + inn + ' innstilt';
}

/**
 * Overskriften på den sammenfoldede gruppen (v1.218.399): «N avganger du ikke rekker», «N innstilte avganger», eller begge («2 avganger du ikke rekker · 1 innstilt»).
 * En innstilt avgang telles som innstilt, ikke også som «ikke rekker». Ren.
 */
export function ikkeTekst(ikke) {
  const l = ikke || [];
  const inn = l.filter(x => x && x.innstilt).length, ikkeRekker = l.filter(x => x && !x.innstilt).length;
  const a = n => (n === 1 ? ' avgang' : ' avganger');
  if (!inn && !ikkeRekker) return '';
  if (!inn) return ikkeRekker + a(ikkeRekker) + ' du ikke rekker';
  if (!ikkeRekker) return inn + (inn === 1 ? ' innstilt avgang' : ' innstilte avganger');
  return ikkeRekker + a(ikkeRekker) + ' du ikke rekker · ' + inn + ' innstilt';
}

/**
 * RUTE-KORTET (Auto-rute, v1.218.490): avgangene du ikke rekker (eller som er innstilt) foldes bort som i Reisekort — ÉN definisjon av «ikke» (missed eller innstilt, som `tavleDel`).
 * Radene er ferdig tegnet HTML ({id, html, missed, innstilt}); ingenting slettes. Ren.
 */
export function ruteDel(rader) {
  const l = rader || [];
  return { hoved: l.filter(x => !(x.missed || x.innstilt)), ikke: l.filter(x => x.missed || x.innstilt) };
}
/** Lista som HTML: foldlinja «N avganger du ikke rekker · M innstilt» OVER hovedradene (lukket med mindre `åpen`), og «ingen avganger du kan ta nå» når alt er i folden. Ren. */
export function ruteListeHtml(rader, { åpen = false } = {}) {
  const { hoved, ikke } = ruteDel(rader);
  if (!ikke.length) return hoved.map(x => x.html).join('');
  const fold = '<details class="at-ikke dep-ikke" data-fold="rute-ikke"' + (åpen ? ' open' : '') + '><summary>' + esc(ikkeTekst(ikke)) + '</summary>' + ikke.map(x => x.html).join('') + '</details>';
  return (hoved.length ? '' : '<div class="dest-prev-empty">ingen avganger du kan ta nå</div>') + fold + hoved.map(x => x.html).join('');
}

