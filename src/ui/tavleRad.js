import { reisetidMin, reisetidTekst } from './reisetid.js';
import { rekkTekst, rekkLinje } from '../rekkLengerNed.js';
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
import { esc, clk, NEDTELLING_MAKS_MIN } from './fmt.js';
import { bestillTekst } from '../api/bestilling.js';
import { linjemerke } from './linjemerke.js';

export const TAVLE_PER_RETNING = 3;
export const TAVLE_MAKS = 12;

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
export function gåStort(x) {
  return !!(x && x.rekker && !x.innstilt && Number.isFinite(x.gåOm) && x.gåOm < NEDTELLING_MAKS_MIN);
}
/**
 * AVGANGSSTEDET ER ENDRET (v1.218.491): raden «rekker du ikke fra ditt stopp — rekk den på neste» (`x.rekk`, src/rekkLengerNed.js). Tidene på raden gjelder da det NYE stedet: avgang der,
 * «gå om» for gangen dit, kortere reisetid (samme tur, samme ankomst). Ren; ingen nye data — bare det raden alt har.
 */
export function endretSted(x, nå) {
  const r = x && x.rekk;
  if (!r || !r.stopp || !r.stopp.navn || !Number.isFinite(r.ms)) return null;
  const g = Number.isFinite(r.gangMin) ? r.gangMin : null;
  return { navn: r.stopp.navn, fra: r.fra || (x.call && x.call._fra && x.call._fra.name) || x.herNavn || null, gangMin: g, målt: r.målt !== false, går: r.ms, gåOm: g == null ? null : Math.floor((r.ms - g * 60_000 - nå) / 60_000) };
}
/** Hvilke «endret sted»-forklaringer brukeren har åpnet (overlever omtegningen hvert sekund). */
const _endretÅpne = new Set();
if (typeof document !== 'undefined') {
  const veksle = k => {
    const nøkkel = k.dataset.endret, åpen = !_endretÅpne.has(nøkkel);
    if (åpen) _endretÅpne.add(nøkkel); else _endretÅpne.delete(nøkkel);
    k.setAttribute('aria-expanded', String(åpen));
    const t = k.closest('.at-midt') && k.closest('.at-midt').querySelector('.at-endret-tekst'); if (t) t.hidden = !åpen;
  };
  // Fanges før radens egen klikk-håndterer: trykk på ⚠ åpner forklaringen, ikke raden.
  document.addEventListener('click', ev => { const k = ev.target && ev.target.closest && ev.target.closest('[data-endret]'); if (!k) return; ev.preventDefault(); ev.stopPropagation(); veksle(k); }, true);
  document.addEventListener('keydown', ev => { if (ev.key !== 'Enter' && ev.key !== ' ') return; const k = ev.target && ev.target.closest && ev.target.closest('[data-endret]'); if (!k) return; ev.preventDefault(); ev.stopPropagation(); veksle(k); }, true);
}
export function tavleRadHtml(x0, nå, i, meldinger = () => []) {
  // Endret avgangssted: resten av raden tegnes for det nye stedet (avgang, gå om, reisetid; sporet kjenner vi ikke der).
  const e = endretSted(x0, nå);
  const x = e ? { ...x0, ms: e.går, gåOm: e.gåOm, rekker: true } : x0;
  const l = (x.d.lines && x.d.lines[0]) || {};
  const avvik = (l.id && meldinger(l.id)) || [];
  const tittel = avvik.length ? avvik.map(m => (m && m.summary && m.summary[0] && m.summary[0].value) || 'melding').join(' · ') : '';
  const rutetid = x.call && x.call.realtime === false;
  const min = Math.floor((x.ms - nå) / 60_000);
  const spor = !e && x.call && x.call.quay && x.call.quay.publicCode;
  const merke = linjemerke({ kode: l.code, farge: l.colour, tekst: l.tekst, linjeId: l.id, modus: l.mode });
  // ANKOMSTEN TIL HØYRE (v1.218.286). Bestilt: «valg av hvilken avgang denne
  // faktisk velger er … også avhengig av når ankomsten er. Det tallet kan være
  // litt krevende å se.» Proven (Google, Citymapper, Ruter): ankomsten på fast
  // plass, så den kan sammenlignes nedover. Venstre sier når du må gå; høyre
  // når du er framme; avgangen smått under. Uten kjent mål: som før.
  const medAnk = !!(x.ank && Number.isFinite(x.ank.ms) && !x.innstilt);
  return '<button type="button" class="at-rad' + (x.rekker ? '' : ' at-rekker-ikke') + (x.best ? ' at-best' : '') + (x.innstilt ? ' at-innstilt' : '') + (x.dinReise ? ' at-din' : '') + '" data-i="' + i + '"'
    + ' aria-label="' + esc((l.code || '') + ' mot ' + (x.d.frontText || '') + ', ' + (min < 1 ? 'nå' : min >= NEDTELLING_MAKS_MIN ? 'kl. ' + clk(x.ms) : 'om ' + min + ' min')
      + (medAnk ? ', framme ' + clk(x.ank.ms) + (reisetidMin(x.ms, x.ank.ms) ? ', reisetid ' + reisetidTekst(reisetidMin(x.ms, x.ank.ms)) : '') : '')
      + (spor ? ', spor ' + spor : '') + (x.innstilt ? ', innstilt' : x.rekker ? '' : ', rekker ikke')
      + (rutetid ? ', etter rutetid' : '') + (tittel ? ', avvik: ' + tittel : '')) + '"'
    + (tittel ? ' title="' + esc(tittel) + '"' : '') + '>'
    // FÆRRE MINUTT-TALL (v1.218.244). Rapportert: seks minutt-tall med fire
    // betydninger på én skjerm. Det store tallet er HANDLINGEN når du går til
    // stoppet — «gå om N min» / «gå nå» — klokkeslettet står til høyre.
    // Uten gangtid (om bord, i fart) står nedtellingen til avgang som før.
    + (gåStort(x)
      ? '<span class="at-min at-min-gaa"><small>' + (x.gåOm <= 0 ? '' : 'gå om') + '</small>' + (x.gåOm <= 0 ? 'gå nå' : x.gåOm) + (x.gåOm <= 0 ? '' : '<small>min</small>') + '</span>'
      // Klokkeslett fra NEDTELLING_MAKS_MIN, som tavla (v1.218.111).
      : min >= NEDTELLING_MAKS_MIN
      ? '<span class="at-min at-min-klokke">' + esc(clk(x.ms)) + '</span>'
      : '<span class="at-min">' + (min < 1 ? 'nå' : min) + (min < 1 ? '' : '<small>min</small>') + '</span>')
    + '<span class="at-midt">' + merke + (avvik.length ? '<span class="at-avvik" aria-hidden="true">!</span>' : '')
    + '<span class="at-front">' + esc(x.d.frontText || '') + '</span>'
    + (x.stedMerke ? '<span class="at-sted">' + esc(x.stedMerke) + '</span>' : '')   // kommune/fylke og hvor langt, bare utenfor nærområdet (v1.218.445)
    + (x.dinReise ? '<span class="at-merk at-merk-din">din reise</span>' : '')   // reisen du følger står her før avgang (v1.218.420)
    + (x.mer ? '<span class="at-mer">' + esc(x.mer) + '</span>' : '')   // alternativkostnad (v1.218.423)
    + (x.innstilt ? '<span class="at-merk">innstilt</span>' : '')
    // ANKOMST (v1.218.193): bare til et vanlig mål på turen — samme ord som Rute («ank.»).
    + (medAnk ? '<span class="at-ank">til ' + esc(x.ank.navn) + '</span>' : '')
    // Fra et nabostopp i knutepunktet (v1.218.119): hvor du går om bord.
    // Rekkes den lenger ned, sier den linja hvor; «fra» ville sagt et sted du ikke går til.
    // FRA-STOPPET PÅ HVER RAD (v1.218.225). Rapportert: «Fra-stasjon er ikke
    // tydelig nok visualisert på kortene — gitt at det kan være ulike
    // fra-stasjoner på ulike kort.» Hver rad bærer stoppet den går fra, som et
    // merke med stoppikon, i full tekstfarge — også når det er stoppet ditt.
    // Gangtiden står én gang — i overskriften for stoppet ditt (v1.218.244);
    // på raden bare når den går fra et annet stopp.
    + (e ? (() => {
      const nøkkel = ((x0.call && x0.call.serviceJourney && x0.call.serviceJourney.id) || x0.d.frontText || '') + '|' + e.navn, åpen = _endretÅpne.has(nøkkel);
      // ⚠ FØR det nye avgangsstedet (ikke-fylt blå sirkel som vanlig); forklaringen foldet under trekanten (v1.218.491).
      return '<span class="at-endret"><span class="at-endret-knapp" role="button" tabindex="0" data-endret="' + esc(nøkkel) + '" aria-expanded="' + åpen + '" aria-label="Avgangsstedet er endret fra ' + esc(e.fra || 'ditt stopp') + ' — vis forklaring" title="Avgangsstedet er endret">⚠</span>'
        + fraMerke(e.navn, e.gangMin, !e.målt) + '</span>'
        + '<span class="at-endret-tekst"' + (åpen ? '' : ' hidden') + '>' + esc(rekkLinje(x0.rekk, clk, e.fra) + '. Tidene på raden gjelder ' + e.navn + '.') + '</span>';
    })() : (() => { const fra = x.call && x.call._fra && x.call._fra.name; const n = fra || x.herNavn; return n ? fraMerke(n, fra && fra !== x.herNavn ? x.gang : null) : ''; })())
    // NÅR DU MÅ GÅ (v1.218.171), til fots.
    + (!gåStort(x) && x.rekker && !x.innstilt && Number.isFinite(x.gåOm) ? '<span class="at-gaa-om">' + (x.gåOm <= 0 ? 'gå nå' : 'gå om ' + x.gåOm + ' min') + '</span>' : '')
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
      ? '<span class="at-klokke at-klokke-ank"><small class="at-klokke-ord">framme</small>' + esc(clk(x.ank.ms))
        + '<small class="at-klokke-gaar">går ' + esc(clk(x.ms)) + '</small>'
        + (reisetidMin(x.ms, x.ank.ms) ? '<small class="at-klokke-reise">' + esc(reisetidTekst(reisetidMin(x.ms, x.ank.ms))) + '</small>' : '')
        + (rutetid ? '<small class="at-rutetid">rutetid</small>' : '') + '</span>'
      // I en liste der andre rader viser «framme», sier denne «går» (v1.218.286).
      : '<span class="at-klokke">' + (x.klokkeOrd && min < NEDTELLING_MAKS_MIN ? '<small class="at-klokke-ord">går</small>' : '') + (min >= NEDTELLING_MAKS_MIN ? '' : esc(clk(x.ms)))
        + (rutetid ? '<small class="at-rutetid">rutetid</small>' : '') + '</span>')
    + '<span class="at-spor">' + (spor ? '<small>spor</small>' + esc(spor) : '') + '</span>'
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
export function tavleDel(dirs, nå, kanRekke, grense) {
  const alle = tavleUtvalg(dirs, nå, kanRekke, Infinity, Infinity);
  // INNSTILTE HØRER TIL GRUPPEN DU IKKE KAN TA (v1.218.399). Rapportert (skjermbilde): en innstilt avgang du rekker TIDSMESSIG sto som første rad i hovedlista, med «første du rekker»-streken.
  // En innstilt avgang kan ikke tas: samme test som «ikke rekker». Den foldes (ikke kastes, v1.218.126: den som venter på den skal se at den er innstilt).
  const rekker = alle.filter(x => x.rekker && !x.innstilt);
  return { ikke: alle.filter(x => !x.rekker || x.innstilt), rekker: rekker.slice(0, grense),
    tomForLokale: rekker.length <= grense, sisteMs: alle.length ? alle[alle.length - 1].ms : null };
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

/** Fra-stoppet som merke: «⬤ Mortensrud · 12 min å gå». Én definisjon for tavlerad og kombinasjonsrad. Ren. */
export function fraMerke(navn, gangMin, ca = false) {
  return '<span class="at-fra at-fra-stopp"><span class="fra-ikon" aria-hidden="true"></span>fra <b>' + esc(navn) + '</b>'
    + (Number.isFinite(gangMin) ? ' · ' + (ca ? 'ca. ' : '') + gangMin + ' min å gå' : '') + '</span>';
}
