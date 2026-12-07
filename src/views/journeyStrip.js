import { esc } from '../ui/fmt.js';
import { stoppIgjenTekst } from '../ui/stoppOrd.js';
import { haver } from '../geo.js';
import { projectOnSegment } from '../ui/corridor.js';
import { SRC_LABEL } from './trainPosition.js';
import { callPlace } from '../api/place.js';
import { erFramme } from '../api/alight.js';

/**
 * The journey progress strip on the "underveis" screen.
 *
 * Deliberately not the board's strip. That one shows many trains at one point
 * in space — the axis is minutes until each reaches your stop. This shows one
 * train across many points in space — the axis is the stop sequence of the leg
 * being ridden. They share a visual family and nothing else.
 *
 * It exists because the screen answers "when" twice over (a countdown and an
 * arrival clock) and never answers "where". The map cannot: at that zoom the
 * vehicle marker crosses about 0.7 px a second, so a correct position still
 * reads as frozen. Stops move in steps a person can see.
 */

/**
 * GJENNOM ÉTT NAVN. `callPlace` kjenner både den rå quay-innpakkede formen og
 * den lagrede — og en reise hentet fra lagringen har den siste. Leste denne
 * bare `call.quay.stopPlace`, forsvant hele stripen etter en oppfriskning
 * uten nett, som er nøyaktig tilfellet den er mest verdt i.
 */
function _time(call, arrival) {
  const p = callPlace(call) || {};
  return arrival ? (p.arr || p.dep) : (p.dep || p.arr);
}

/** The calls reduced to what the strip needs, or null if they cannot carry it. */
function _points(calls) {
  if (!Array.isArray(calls) || calls.length < 2) return null;
  const pts = calls.map(c => {
    const sp = callPlace(c);
    const arr = _time(c, true), dep = _time(c, false);
    if (!arr || !dep) return null;
    const at = new Date(arr).getTime(), dt = new Date(dep).getTime();
    if (!at || isNaN(at) || !dt || isNaN(dt)) return null;
    return {
      name: (sp && sp.name) || null,
      lat: sp && sp.lat != null ? sp.lat : null,
      lon: sp && sp.lon != null ? sp.lon : null,
      arr: at, dep: dt,
    };
  }).filter(Boolean);
  return pts.length >= 2 ? pts : null;
}

/**
 * Project a measured position onto the stop sequence, as the same fractional
 * index the timetable path produces — so the renderer never has to know which
 * source a number came from.
 */
function _fracFromPosition(pts, pos) {
  const usable = pts.every(p => p.lat != null && p.lon != null);
  if (!usable) return null;
  let best = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = [pts[i].lat, pts[i].lon], b = [pts[i + 1].lat, pts[i + 1].lon];
    const proj = projectOnSegment(pos, a, b);
    const dist = haver(pos.lat, pos.lon, proj.lat, proj.lon);
    if (best && dist >= best.dist) continue;
    const span = haver(a[0], a[1], b[0], b[1]);
    // A zero-length segment (two stops sharing a quay coordinate) has no
    // meaningful ratio along it; treat the train as standing at its start.
    const along = span > 0 ? haver(a[0], a[1], proj.lat, proj.lon) / span : 0;
    best = { dist, frac: i + Math.max(0, Math.min(1, along)) };
  }
  return best ? best.frac : null;
}

/**
 * Where the train is on this leg, as a fraction of the stop sequence.
 *
 * Generalises _stopsAway in board.js from an integer to a fraction: an integer
 * is enough to write "3 stopp unna" but not to place a glyph that moves.
 *
 * A measured position wins while it is fresh — livePosition applies the same
 * 60-second staleness rule used everywhere else, so a feed that stopped falls
 * back to the timetable rather than drifting silently.
 *
 * @returns {{frac:number, idx:number, atStop:boolean, at:string|null,
 *            next:string|null, left:number, live:boolean}|null}
 */
export function _journeyProgress(calls, now, live) {
  const pts = _points(calls);
  if (!pts) return null;
  const last = pts.length - 1;

  let frac = null;
  let liveUsed = false;
  if (live && live.lat != null && live.lon != null) {
    const f = _fracFromPosition(pts, live);
    if (f != null) { frac = f; liveUsed = true; }
  }

  if (frac == null) {
    if (now <= pts[0].dep) frac = 0;
    else if (now >= pts[last].arr) frac = last;
    else {
      for (let i = 0; i < pts.length; i++) {
        if (now >= pts[i].arr && now <= pts[i].dep) { frac = i; break; }
        const next = pts[i + 1];
        if (next && now > pts[i].dep && now < next.arr) {
          const span = next.arr - pts[i].dep;
          frac = i + (span > 0 ? (now - pts[i].dep) / span : 0);
          break;
        }
      }
      if (frac == null) return null;
    }
  }

  // No clamp needed: projectOnSegment bounds the live path to a real segment,
  // and every timetable branch already yields 0..last.
  const idx = Math.round(frac);
  // Within a tenth of a stop reads as standing at it — below that the glyph
  // and the tick are the same pixel anyway.
  const atStop = Math.abs(frac - idx) < 0.1;
  // Standing at stop i leaves the stops after it; between i and i+1 leaves the
  // same set, since i+1 has not been reached either.
  const behind = atStop ? idx : Math.floor(frac);
  return {
    frac, idx, atStop,
    at: atStop ? pts[idx].name : null,
    next: behind >= last ? null : pts[behind + 1].name,
    // The INDEX of that stop, derived from the same `behind` the name is.
    // The strip needs both — the name to print and the position to print it
    // at — and recomputing the index in the renderer would be two things that
    // must agree. The drift would be a name under the wrong dot, which looks
    // entirely correct. Note Math.round(frac) is NOT the same thing: standing
    // at a stop, idx is that stop, and next is the one after it.
    nextIdx: behind >= last ? null : behind + 1,
    left: Math.max(0, last - behind),
    /* ÉN DOM OM «FRAMME» — DEN SAMME AVSTIGNINGSKORTET FELLER.
     *
     * Rapportert fra en ekte tur: stripen sa «1 STOPP IGJEN» mens kortet rett
     * under sa «GÅ AV NÅ». Begge var riktige hver for seg — det ene stoppet
     * foran ER ditt — men lest sammen er de en motsetning.
     *
     * `left` teller stopp; klokka sier når du skal reise deg. Når de er
     * uenige, slår klokka, nøyaktig som `alightEyebrow` sier at den skal.
     * Det stedet som avgjør det er `erFramme`, og det finnes bare ett. */
    framme: erFramme(pts[last].arr, now) || last - behind <= 0,
    live: liveUsed,
    total: last,
    from: pts[0].name,
    to: pts[last].name,
  };
}

/**
 * Draw it. Ticks are evenly spaced because this is a schematic — position is
 * by stop index, not by distance, exactly as on the board's strip.
 */
/**
 * Where a label anchored at a percentage should actually sit.
 *
 * Centring on the dot's own percent is right in the middle and wrong at the
 * ends: the first tick is at 5% and the last at 95%, so half the name would
 * hang off the rail. Pure and exported, because «does it fit» is decided by
 * arithmetic and should be testable without a browser.
 */
export const LABEL_EDGE_PCT = 15;

export function _labelAnchor(pct) {
  if (!Number.isFinite(pct)) return 'mid';
  if (pct <= LABEL_EDGE_PCT) return 'left';
  if (pct >= 100 - LABEL_EDGE_PCT) return 'right';
  return 'mid';
}

/** The inline style that anchor implies. One place, so the three agree. */
export function _labelStyle(pct) {
  const a = _labelAnchor(pct);
  if (a === 'left') return 'left:0;text-align:left';
  if (a === 'right') return 'right:0;text-align:right';
  return 'left:' + pct.toFixed(2) + '%;transform:translateX(-50%)';
}

export function renderJourneyStrip(el, calls, now, pos, tider = null) {
  if (!el) return null;
  // The same resolved position the map marker uses, so the two pictures of
  // one train cannot disagree.
  const p = _journeyProgress(calls, now, pos && pos.src !== 'rutetid' ? pos : null);
  if (!p) { el.style.display = 'none'; return null; }
  // '' OG IKKE 'block' — la stilarket bestemme HVORDAN, og la denne linja
  // bare bestemme OM.
  //
  // Den sto på 'block', og en inline-stil slår stilarket. Da stripen ble en
  // flex-boks for å få merket i kanten, var `display:flex` i bunten og
  // `display:block` på elementet — så pillen la seg under innholdet i
  // stedet for ved siden av. Bygget var riktig og skjermen var feil.
  el.style.display = '';

  // Inset so the end glyphs are not half off the rail, matching the board.
  const INSET = 0.05;
  const pct = (f) => 100 * (INSET + (f / p.total) * (1 - 2 * INSET));

  let ticks = '';
  for (let i = 0; i <= p.total; i++) {
    const cls = 'js-tick' + (i < p.frac - 0.05 ? ' js-past' : '')
      + (i === 0 || i === p.total ? ' js-end' : '');
    ticks += '<span class="' + cls + '" style="left:' + pct(i).toFixed(2) + '%"></span>';
  }

  // The glyph carries no number. It used to show the stops remaining, which
  // read as a line code — a bare integer in a pill, directly below a line
  // badge of the same shape, in the exact visual language the board's strip
  // spends on minutes. Three meanings, one shape.
  //
  // The caption says it instead, with its unit, and names the sensor that
  // placed the train. There are three now — your own fix while you are
  // aboard, the operator's feed, and the timetable — and they are not equally
  // good, so the reader is told which one this is. ("stopp" does not inflect,
  // so there is no plural branch to get wrong.)
  const src = (pos && pos.src) || 'rutetid';
  const caption = (p.framme ? 'framme' : stoppIgjenTekst(p.left))
    + ' \u00b7 ' + SRC_LABEL[src];
  const title = (p.framme ? 'framme' : p.at ? 'ved ' + p.at : p.next ? 'neste stopp ' + p.next : 'framme')
    + ' \u00b7 ' + SRC_LABEL[src];

  // Null when there is nothing to say: arrived, or the next stop is the one
  // already named at the right-hand end.
  const nextPct = (p.next && p.nextIdx != null && p.next !== p.to)
    ? pct(p.nextIdx) : null;

  /* HELE STRIPEN ER KNAPPEN.
   *
   * Den var en egen mikroknapp, «⤢ KART», i 11 px versaler i en rad som
   * ellers er ren tekst. Reiseloggen fra den første ekte turen ga null
   * kartåpninger, og leseren svarte: «så ikke knappen nei».
   *
   * DIAGNOSEN ER IKKE «FOR LITEN». Trykkflaten var 44 px via ::after — den
   * var stor nok. Ingenting SÅ UT som noe å trykke på. Feilen var visuell,
   * ikke geometrisk, og en større usynlig flate ville ikke hjulpet.
   *
   * Så trykkflaten flyttes til noe som allerede er synlig og stort: stripen
   * selv, 61 px høy og i full bredde. Den svarer alt på «hvor er jeg på
   * linja»; nå åpner den terrenget bak det samme svaret.
   *
   * ── OG SÅ GJORDE JEG DET VERRE (rapportert fra en ekte tur) ─────────────
   *
   * Første utgave lot bare tegnet ⤢ stå igjen, uten ordet. Leseren meldte:
   * «Knappen til kartet er blitt borte.» Den var der — men et 11 px tegn
   * uten ord er ikke en knapp, det er en flekk.
   *
   * Og det brøt regelen jeg skrev i SAMME utgivelse, for ankomstfolden: en
   * affordans skal si MED ORD hva som er bak. «⤢» er ikke et ord.
   *
   * Ordet er tilbake. Stripen er fortsatt hele trykkflaten; merkelappen er
   * det som forteller at den er det. */
  if (UNDERVEIS_KART_ALLTID) { el.removeAttribute('tabindex'); el.onclick = null; el.onkeydown = null; } else {
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  el.setAttribute('aria-label', 'Vis kartet over reisen');
  el.onclick = () => { window._toggleTrackMap && window._toggleTrackMap(); };
  el.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      window._toggleTrackMap && window._toggleTrackMap();
    }
  };
  }

  /* PILLEN HØRER TIL HELE STRIPEN, IKKE TIL CAPTION-RADEN.
   *
   * Den sto inne i .js-caps, og den raden fikk `justify-content:center` for
   * å få plass til den. Da ble tekst og knapp sentrert som ÉN gruppe:
   *
   *     14 STOPP IGJEN · ETTER RUTETID  [⤢ KART]
   *
   * Opplysning og handling på samme linje, begge skjøvet ut av balanse. Og
   * en synlig knapp INNE I et større usynlig mål lærer leseren at knappen er
   * målet — mens hele stripen er trykkflaten.
   *
   * Nå er de fire radene pakket i .js-body, og pillen er søsken av den. Det
   * er måten en listerad sier «jeg åpner noe» på: merket står utenfor
   * innholdet, i kanten, og hører til blokka.
   *
   * Trygt fordi hver rad alt er position:relative med absolutt plasserte
   * barn (board.css:670-729) — en innpakning endrer ingen containing block,
   * og skinnas prosenter er fortsatt relative til .js-rail. */
  el.innerHTML =
    '<div class="js-body">'
    + '<div class="js-caps"><span class="js-cap">' + esc(caption) + '</span>'
    + '</div>'
    + '<div class="js-rail">'
    + '<span class="js-done" style="width:' + pct(p.frac).toFixed(2) + '%"></span>'
    + ticks
    + '<span class="js-train' + (src !== 'rutetid' ? ' js-live' : '') + (p.atStop ? ' js-at' : '') + '"'
    + ' style="left:' + pct(p.frac).toFixed(2) + '%"'
    + ' title="' + esc(title) + '"></span>'
    + '</div>'
    // NESTE STASJON, UNDER SIN EGEN PRIKK.
    //
    // Its own row rather than a third label inside .js-ends: the two end
    // labels are absolutely positioned at left:0 and right:0 with max-width
    // 46% each, so a third one would collide the moment the next stop is near
    // either end — and at 9px on a 390px screen that is the ordinary case,
    // not an edge. A row of its own cannot collide, by structure rather than
    // by a rule that has to keep holding.
    //
    // Directly under the rail, above the ends, because it is the most
    // immediate fact on the strip.
    //
    // Not written when the next stop IS the destination: it already stands at
    // the right, and the caption says «1 stopp igjen». The screen-reader text
    // has made exactly that distinction all along (_journeySummary, «Siste
    // stopp.»), so this is the visible strip catching up with what the app
    // already said.
    + (nextPct != null
      ? '<div class="js-next"><span class="js-next-name" style="' + _labelStyle(nextPct) + '">'
        + esc(p.next) + '</span></div>'
      : '')
    + '<div class="js-ends">'
    + '<span class="js-end-from">' + esc(p.from || '') + '</span>'
    + '<span class="js-end-to">' + esc(p.to || '') + '</span>'
    + '</div>'
    // Tidene ved start og mål (v1.218.307), som på stripen for hele reisen.
    + (tider && (tider.fra || tider.til) ? '<div class="js-ends js-tider"><span class="js-end-from">' + esc(tider.fra || '') + '</span><span class="js-end-to">' + esc(tider.til || '') + '</span></div>' : '')
    + '</div>'
    + (UNDERVEIS_KART_ALLTID ? '' : '<span class="js-map-hint" aria-hidden="true">⤢ kart</span>');

  el.setAttribute('aria-label', _journeySummary(p, src));
  return p;
}

/** What the strip says, in words. Pure, so the Norwegian is tested. */
export function _journeySummary(p, src) {
  if (!p) return '';
  const how = src ? ' Posisjon: ' + SRC_LABEL[src] + '.' : '';
  const where = p.at ? 'Ved ' + p.at : p.next ? 'Neste stopp ' + p.next : 'Framme';
  if (p.framme) return where + '. Du er framme.' + how;
  // Naming the destination twice in one breath — "Neste stopp Jernbanetorget.
  // 1 stopp igjen til Jernbanetorget." — is what the last stop produces if the
  // two halves are written independently.
  if (p.next && p.to && p.next === p.to) return where + '. Siste stopp.' + how;
  return where + '. ' + p.left + ' stopp igjen til ' + (p.to || 'endestasjonen') + '.' + how;
}

/** Kartet på Underveis står alltid (v1.218.154); stripen åpner det ikke lenger. */
export const UNDERVEIS_KART_ALLTID = true;

/* ── HELE REISEN (v1.218.307) ────────────────────────────────────────────
 * Bestilt med skjermbilde fra Underveis (74 → VY190): «Skal indikere hele
 * reisen inkludert bytter. Kanskje indikere noen tidspunkter også?»
 *
 * Stripen viste bare etappen du sitter på. Nå får hver etappe sitt stykke,
 * lengde etter hvor lang tid den tar (med et gulv, så en kort etappe kan
 * leses), og byttet er en stiplet luke for ventetiden. Tidene står ved start,
 * ved byttet («ank 19:52 · går 20:05») og ved målet. Lengden følger
 * kvadratroten av tiden: fire timer buss skal være lengst, men ikke klemme
 * etappen du sitter på til en flekk (sett i nettleseren: 74 ble 14 %). Prikken er den samme
 * posisjonen som før (`_journeyProgress`) — på etappen du sitter på, eller i
 * luka mens du venter på byttet. Mangler stoppene for en etappe, står den som
 * et helt stykke uten prikker: ingen stopp appen ikke kjenner.
 */
export const REISE_MIN_ETAPPE = 20;   // % av skinna, minst, per etappe
export const REISE_MIN_BYTTE = 5;     // % av skinna, minst, per bytte
/** Flere bytter enn dette: bare neste bytte får navn og tider. */
export const REISE_BYTTER_MED_TEKST = 2;
/** Minste avstand mellom stopp-prikker, i % av skinna. */
export const REISE_MIN_STOPP_AVSTAND = 1.5;
const _INSET = 5, _SPENN = 90;

/** Fordel `sum` på verdiene i forhold, men ingen under sitt gulv. Ren. */
export function _fordel(verdier, gulv, sum) {
  const n = verdier.length, ut = new Array(n).fill(null);
  for (let runde = 0; runde <= n; runde++) {
    const fri = verdier.map((v, i) => i).filter(i => ut[i] == null);
    const låst = ut.reduce((s, x) => s + (x || 0), 0);
    const vSum = fri.reduce((s, i) => s + Math.max(0, verdier[i]), 0);
    const skala = vSum > 0 ? (sum - låst) / vSum : 0;
    const under = fri.filter(i => Math.max(0, verdier[i]) * skala < gulv[i]);
    if (!under.length) { fri.forEach(i => { ut[i] = vSum > 0 ? Math.max(0, verdier[i]) * skala : (sum - låst) / fri.length; }); break; }
    under.forEach(i => { ut[i] = gulv[i]; });
  }
  return ut.map(x => x || 0);
}

const _ms = t => (t && t.time ? new Date(t.time).getTime() : NaN);

/**
 * Oppsettet for hele reisen. Ren, så tallene kan testes uten nettleser.
 * @param legs  [{ calls, lineCode, lineBg, lineFg, fromStation, toStation, depTime, arrTime }]
 * @param cs    { phase: 'riding'|'platform'|'arrived', i }
 * @param pos   målt posisjon for etappen du sitter på, eller null
 */
export function _reiseOppsett(legs, cs, now, pos) {
  if (!Array.isArray(legs) || legs.length < 2) return null;
  const et = legs.map(l => {
    const pts = _points(l.calls);
    const dep = Number.isFinite(_ms(l.depTime)) ? _ms(l.depTime) : (pts ? pts[0].dep : NaN);
    const arr = Number.isFinite(_ms(l.arrTime)) ? _ms(l.arrTime) : (pts ? pts[pts.length - 1].arr : NaN);
    return { l, pts, dep, arr };
  });
  if (et.some(e => !Number.isFinite(e.dep) || !Number.isFinite(e.arr))) return null;
  // Etappe, bytte, etappe, …: varighetene i rekkefølge, med gulv.
  const verdier = [], gulv = [];
  et.forEach((e, k) => {
    verdier.push(Math.sqrt(Math.max(60_000, e.arr - e.dep))); gulv.push(REISE_MIN_ETAPPE);
    if (k < et.length - 1) { verdier.push(Math.sqrt(Math.max(0, et[k + 1].dep - e.arr))); gulv.push(REISE_MIN_BYTTE); }
  });
  const bredder = _fordel(verdier, gulv, _SPENN);
  let x = _INSET;
  const deler = bredder.map(b => { const d = { a: x, b: x + b }; x += b; return d; });
  const seg = et.map((e, k) => ({ ...deler[2 * k], e }));
  const luker = et.slice(0, -1).map((e, k) => ({ ...deler[2 * k + 1], arr: e.arr, dep: et[k + 1].dep, sted: e.l.toStation || '' }));
  const tid = (a, b, t0, t1, t) => a + (t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 0) * (b - a);

  let pct, p = null;
  const i = Math.min(Math.max(0, cs && Number.isFinite(cs.i) ? cs.i : 0), et.length - 1);
  if (!cs || cs.phase === 'arrived') pct = _INSET + _SPENN;
  else if (cs.phase === 'platform' && luker[i]) { const g = luker[i]; pct = tid(g.a, g.b, g.arr, g.dep, now); }
  else {
    const s = seg[i];
    p = s.e.pts ? _journeyProgress(s.e.l.calls, now, pos) : null;
    pct = p ? s.a + (p.frac / p.total) * (s.b - s.a) : tid(s.a, s.b, s.e.dep, s.e.arr, now);
  }
  return { seg, luker, pct, p, cs: cs || { phase: 'arrived', i }, i, framme: et[et.length - 1].l.arrTime || null };
}

/** Overskriften over stripen. Ren. */
export function _reiseTekst(o, src) {
  if (!o) return '';
  const sist = o.seg.length - 1, kilde = ' · ' + SRC_LABEL[src || 'rutetid'];
  const framme = o.framme && o.framme.clk ? ' · framme ' + o.framme.clk : '';
  if (o.cs.phase === 'arrived' || (o.i === sist && o.p && o.p.framme)) return 'framme';
  if (o.cs.phase === 'platform') {
    const neste = o.seg[o.i + 1] && o.seg[o.i + 1].e.l;
    return 'bytte på ' + (o.luker[o.i] ? o.luker[o.i].sted : '') + (neste && neste.depTime ? ' · går ' + neste.depTime.clk : '') + framme;
  }
  const stopp = o.p ? o.p.left + (o.i < sist ? ' stopp til bytte' : ' stopp igjen') : (o.i < sist ? 'til bytte på ' + o.luker[o.i].sted : 'siste etappe');
  return stopp + framme + kilde;
}

export function renderReiseStrip(el, legs, cs, now, pos) {
  if (!el) return null;
  const src = (pos && pos.src) || 'rutetid';
  const o = _reiseOppsett(legs, cs, now, pos && pos.src !== 'rutetid' ? pos : null);
  if (!o) { el.style.display = 'none'; return null; }
  el.style.display = '';
  el.removeAttribute('tabindex'); el.onclick = null; el.onkeydown = null;
  const f = n => n.toFixed(2) + '%';
  const sist = o.seg.length - 1;
  // Med mange bytter får bare det neste navn og tider; de andre er et merke.
  const nesteBytte = o.cs.phase === 'platform' ? o.i : o.i;
  const medTekst = k => o.luker.length <= REISE_BYTTER_MED_TEKST || k === nesteBytte;
  let linjer = '', skinne = '', navn = '';
  o.seg.forEach((s, k) => {
    const l = s.e.l, midt = (s.a + s.b) / 2;
    linjer += '<span class="js-linje" style="left:' + f(midt) + ';background:' + esc(l.lineBg || 'var(--accent)') + ';color:' + esc(l.lineFg || '#fff') + '">' + esc(l.lineCode || '') + '</span>';
    skinne += '<span class="js-seg" style="left:' + f(s.a) + ';width:' + f(s.b - s.a) + ';background:' + esc(l.lineBg || 'var(--accent)') + '"></span>';
    if (s.e.pts) {
      const n = s.e.pts.length - 1;
      // For tett til å skilles (under ~1,5 % per stopp): bare endene. Antallet står i teksten.
      const tett = (s.b - s.a) / n < REISE_MIN_STOPP_AVSTAND;
      for (let t = 0; t <= n; t++) {
        if (tett && t !== 0 && t !== n) continue;
        const x = s.a + (t / n) * (s.b - s.a);
        skinne += '<span class="js-tick' + (x < o.pct - 0.3 ? ' js-past' : '') + (t === 0 || t === n ? ' js-end' : '') + '" style="left:' + f(x) + '"></span>';
      }
    }
  });
  o.luker.forEach((g, k) => {
    skinne += '<span class="js-gap" style="left:' + f(g.a) + ';width:' + f(g.b - g.a) + '"></span>';
    const midt = (g.a + g.b) / 2;
    if (medTekst(k)) {
      // Én rad per bytte, under endene: tre navn på én rad kolliderte (sett i nettleseren).
      const ank = o.seg[k].e.l.arrTime, går = o.seg[k + 1].e.l.depTime;
      // Tekst i flyt, mot den siden luka står: en absolutt plassert lapp stakk utenfor kanten.
      const side = midt < 40 ? 'left' : midt > 60 ? 'right' : 'center';
      navn += '<div class="js-bytte" style="text-align:' + side + '"><b>bytt ' + esc(g.sted) + '</b> '
        + esc((ank ? 'ank ' + ank.clk : '') + (går ? ' · går ' + går.clk : '')) + '</div>';
    } else skinne += '<span class="js-bytte-merke" style="left:' + f(midt) + '"></span>';
  });
  const første = o.seg[0].e.l, siste = o.seg[sist].e.l;
  el.innerHTML = '<div class="js-body js-reise">'
    + '<div class="js-caps"><span class="js-cap">' + esc(_reiseTekst(o, src)) + '</span></div>'
    + '<div class="js-linjer">' + linjer + '</div>'
    + '<div class="js-rail js-rail-reise">'
    + '<span class="js-done" style="width:' + f(o.pct) + '"></span>' + skinne
    + '<span class="js-train' + (src !== 'rutetid' && o.cs.phase === 'riding' ? ' js-live' : '') + '" style="left:' + f(o.pct) + '"></span>'
    + '</div>'
    + '<div class="js-ends js-ends-reise"><span class="js-end-from">' + esc(første.fromStation || '') + '</span><span class="js-end-to">' + esc(siste.toStation || '') + '</span></div>'
    + '<div class="js-ends js-tider"><span class="js-end-from">' + esc(første.depTime ? første.depTime.clk : '') + '</span><span class="js-end-to">' + esc(siste.arrTime ? siste.arrTime.clk : '') + '</span></div>'
    + navn
    + '</div>';
  el.setAttribute('aria-label', 'Hele reisen: ' + o.seg.map(s => (s.e.l.lineCode || '') + ' fra ' + (s.e.l.fromStation || '') + ' til ' + (s.e.l.toStation || '')).join(', bytte, ') + '. ' + _reiseTekst(o, src) + '.');
  return o;
}
