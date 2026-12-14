/**
 * HJEM (v1.218.474): oversiktsflate med fire rader. Eneste fil i hjem/ som rører lagring/state; modellen (`modell.js`) er ren.
 * Rader: profil + modus-chips · Mest brukt · Dine reiser (flere etapper) · Nylige. Pågående reise vises av den vanlige stripa over menyen (ui/chip.js) — Hjem leser samme `state.jny`.
 */
import { hjemModell } from './modell.js';
import { ruteTittelHtml, sistTekst } from './ruteTittel.js';
import { reiseDir } from './reiseDir.js';
import { lesRuteValg } from '../../api/ruteValg.js';
import { loadFavs, histToDir } from '../../ui/favs.js';
import { loadSmartHist, tripCount } from '../../api/smart.js';

import { gjentakTekst } from '../../api/gjentak.js';
import { skjulFraHjem, visPåHjem, skjulReiseFraHjem, reiseNøkkel } from '../../api/hjemSkjult.js';
import { strekningsnøkkel } from '../../strekningsnøkkel.js';
import { slettReise, loadPlanAlt, reiser } from '../../api/plan.js';
import { holdGest, bunnark, angreLinje } from './holdMeny.js';
import { storage } from '../../storage.js';
import { state } from '../../state.js';
import { posGråNå } from '../../geo.js';
import { skjulteNøkler } from '../../api/hjemSkjult.js';
import { linjemerke } from '../../ui/linjemerke.js';
import { modusBrikke, modusKjede, kollektivKlynge } from '../../ui/modusIkon.js';
import { LINJE_FARGE } from '../../ui/linjemerke.js';

/** Stripa i kortkanten: første kjente transportmiddels farge (Linjes), ellers appens aksent. Samme språk som tavleradene (aksentstripe til venstre). */
const stripe = modi => { const m = (modi || []).find(x => LINJE_FARGE[x]); return m ? LINJE_FARGE[m] : 'var(--accent)'; };
import { esc, clk } from '../../ui/fmt.js';


/** Flis i «Mest brukt»: Enturs ikon(er) for transportmidlene (kombinasjon hvis flere; kollektiv-klynge når modus er ukjent), ★ over hjørnet for lagrede. */
function flis(r) {
  return '<button type="button" class="hj-flis" data-nokkel="' + esc(r.nøkkel) + '" style="--stripe:' + stripe(r.modi) + '">'
    + '<span class="hj-flis-ikon">' + modusKjede(r.modi, { px: 17 }) + (r.lagret ? '<span class="hj-stjerne" aria-label="lagret" title="lagret">★</span>' : '') + '</span>'
    + '<span class="hj-flis-tekst"><strong>' + ruteTittelHtml(r.fra, r.til) + '</strong>' + (r.grunn ? '<small class="hj-flis-grunn">' + esc(r.grunn) + '</small>' : '') + '</span></button>';
}
/** «direkte» / «1 bytte · Bogerud» / «2 bytter» — det brukeren trenger å vite om reisen (ikke hvor mange etapper som ble lagret). Ren. */
/** Teksten under et «Dine reiser»-kort: bytter · (generisk | klokkeslett [· ↻ dager]). Én definisjon for tegning og oppdatering på stedet. */
export function reiseEkstra(r) {
  return byttTekst(r) + (r.type === 'generisk' ? ' · generisk' : ' · ' + clk(r.avgangMs) + (r.gjentak ? ' · ↻ ' + gjentakTekst(r.gjentak) : ''));
}
export function byttTekst(r) {
  const n = (r && r.bytter) || 0;
  return n ? n + (n === 1 ? ' bytte' : ' bytter') + (r.byttesteder && r.byttesteder.length ? ' · ' + r.byttesteder.join(', ') : '') : 'direkte';
}
/** Kort i karusellene: bildet er kjeden av transportmidler (store brikker); for flere etapper også linjemerkene under. */
function kort(r, ekstra) {
  const merker = r.linjer && r.linjer.length ? '<span class="hj-kort-merker">' + r.linjer.slice(0, 4).map(l => l.kode ? linjemerke({ kode: l.kode, farge: l.farge, modus: l.modus }) : '').join('') + '</span>' : '';
  return '<button type="button" class="hj-kort" data-nokkel="' + esc(r.nøkkel || r.id) + '" style="--stripe:' + stripe(r.modi) + '">'
    + '<span class="hj-kort-bilde">' + modusKjede(r.modi, { px: 30 }) + merker + '</span>'
    + '<strong class="hj-kort-tittel">' + ruteTittelHtml(r.fra, r.til) + '</strong><small class="hj-kort-under">' + esc(ekstra || '') + '</small>'   // samme «Fra → Til» som flisene; under: det som er særegent for raden
    + '</button>';
}

export function monterHjem(opt = {}) {
  const doc = opt.doc || document, rot = opt.rot || doc.getElementById('v-hjem');
  if (!rot) return null;
  const L = { modus: 'alle', m: null };
  const handlinger = opt.handlinger || {
    bruk: (dir, favId) => { if (typeof window._useRouteDir === 'function') window._useRouteDir(dir, favId); },
    velgRute: () => import('../../ui/nav.js').then(n => n.navTo('v-settings')),   // neste steg fra en tom Hjem: «Velg rute» (fra/til)
    innstillinger: () => import('../../ui/nav.js').then(n => n.navTo('v-prefs')),
    // Trykk = første mulige reise (hurtigsvar); «Åpne og endre» fra hold-menyen = hele panelet (v1.218.510).
    reise: id => visBoks(id, 'hurtig'),
    // ENKELT TRYKK (v1.218.533): Auto-rute med reisens start og mål ferdig utfylt og avgangene på plass. «Første mulige reise» (viewet med Åpne / Lagre / Flere) ligger i hold-menyen.
    reiseTrykk: id => {
      const gr = reiser(loadPlanAlt()).find(x => x.id === id), dir = gr ? reiseDir(gr.legs) : null;
      if (dir && typeof window._useRouteDir === 'function') window._useRouteDir(dir, null);
      else visBoks(id, 'hurtig');   // uten start og mål å fylle ut: hurtigsvaret som før
    },
    reiseÅpne: id => visBoks(id, 'panel'),
    visAlt: () => import('../../ui/nav.js').then(n => n.navTo('v-saved')),
  };

  /** Boksen under «Dine reiser»: hurtigsvar (ett trykk) eller hele sjekk-panelet (hold → Åpne og endre). Samme kort igjen = lukk. */
  function visBoks(id, modus) {
    return Promise.all([import('../reiseSjekkPanel.js'), import('../../api/plan.js'), import('../../geo.js')]).then(([p, pl, geo]) => {
      const g = pl.reiser(pl.loadPlanAlt()).find(r => r.id === id); if (!g) return;
      let boks = rot.querySelector('.hj-spill');
      if (boks && boks.dataset.id === id && modus === 'hurtig') { boks.remove(); return; }   // trykk på samme kort igjen = lukk
      if (!boks) { boks = doc.createElement('div'); boks.className = 'hj-spill'; const rad = rot.querySelector('.hj-reiser'); if (rad) rad.append(boks); else return; }
      boks.dataset.id = id; boks.dataset.modus = modus;
      const kortKnapp = rot.querySelector('.hj-reiser .hj-kort[data-nokkel="' + id + '"]');
      const lukk = () => { boks.remove(); if (kortKnapp && kortKnapp.focus) kortKnapp.focus(); tegn(); };   // fokus tilbake til kortet
      const åpnePanel = () => { boks.dataset.modus = 'panel'; p.monterSjekkPanel(doc, boks, g.legs, { autoSøk: true, lukk, lagret: () => {}, endret: () => oppdaterKort(id) }); const pn = boks.querySelector('.sjekk-panel'); if (pn && pn.focus) pn.focus({ preventScroll: true }); };
      if (modus === 'panel') åpnePanel();
      else {
        const gangMin = krav => { const f = krav && krav.fra; try { const w = f && Number.isFinite(f.lat) && Number.isFinite(f.lon) ? geo.walkMinsTo({ lat: f.lat, lon: f.lon }) : null; return w ? w.mins : null; } catch { return null; } };
        p.monterHurtig(doc, boks, g.legs, { gangMin, posGrå: () => { try { return geo.posGråNå(); } catch { return true; } }, lukk, åpnePanel, lagret: () => {} });
      }
      boks.scrollIntoView && boks.scrollIntoView({ block: 'nearest' });
    });
  }

  /** Navn (små bokstaver) på stoppene i nærheten av deg — til «Mest brukt». Tom ved grå/ukjent posisjon eller ingen GPS. */
  const nærStopp = () => {
    try { if (opt.nær) return opt.nær(); if (posGråNå()) return new Set(); return new Set(((state.nearestStations || []).map(s => s && s.name).filter(Boolean)).map(n => String(n).trim().toLowerCase())); } catch { return new Set(); }
  };

  const HINT = 't.hjemHoldSett';
  const hintSynlig = m => { try { return !storage.get(HINT) && (m.mestBrukt.length || m.reiser.length || m.nylige.length); } catch { return false; } };
  function fjernMeny(knapp, slag) {
    try { storage.set(HINT, '1'); } catch { /* */ }
    const m = L.m, n = knapp.dataset.nokkel;
    const r = slag === 'mest' ? m.mestBrukt.find(x => x.nøkkel === n) : slag === 'reise' ? m.reiser.find(x => x.id === n) : m.nylige.find(x => x.nøkkel === n);
    if (!r) return;
    const navn = slag === 'nylig' ? r.til : (r.fra + ' → ' + r.til), fra = r.fra, til = r.til;
    const nøkkel = slag === 'reise' ? reiseNøkkel(r.id) : strekningsnøkkel(fra, til);
    const fjern = () => { if (slag === 'reise') skjulReiseFraHjem(r.id, fra, til); else skjulFraHjem(fra, til); tegn(); angreLinje(doc, 'Fjernet «' + navn + '» fra Hjem', () => { visPåHjem(nøkkel); tegn(); }); };
    bunnark(doc, {
      tittel: navn, tilbake: knapp,
      tekst: slag === 'reise' ? 'Se første mulige reise nå, åpne og endre tid, type og ukedager — eller fjern den fra Hjem (reisen ligger fortsatt i Lagret).' : 'Vanene og favorittene dine røres ikke.',
      valg: (slag === 'reise' ? [{ id: 'første', tekst: 'Første mulige reise' }, { id: 'åpne', tekst: 'Åpne og endre' }] : []).concat([{ id: 'fjern', tekst: 'Fjern fra Hjem' }]).concat(slag === 'reise' ? [{ id: 'slett', tekst: 'Slett reisen helt…', fare: true }] : []),
      onValg: id => {
        if (id === 'første') { if (handlinger.reise) handlinger.reise(r.id); return null; }
        if (id === 'åpne') { if (handlinger.reiseÅpne) handlinger.reiseÅpne(r.id); return null; }
        if (id === 'fjern') { fjern(); return null; }
        if (id === 'slett') return { tittel: 'Slette «' + navn + '» helt?', tekst: 'Etappene fjernes også fra Lagret. Det kan ikke angres.', valg: [{ id: 'slett-ja', tekst: 'Ja, slett reisen', fare: true }] };
        if (id === 'slett-ja') { slettReise(r.id); tegn(); return null; }
        return null;
      },
    });
  }

  /** Oppdater BARE kortet til reisen (v1.218.505), så panelet under står åpent mens kortet følger valget: generisk / gjentakende / tid. */
  function oppdaterKort(id) {
    try {
      const m2 = hjemModell({ favs: loadFavs(), hist: loadSmartHist(), tripCount, plan: loadPlanAlt(), modus: 'alle', skjult: skjulteNøkler(), nå: opt.nå ? opt.nå() : Date.now() });
      const r = m2.reiser.find(x => x.id === id), k = rot.querySelector('.hj-reiser .hj-kort[data-nokkel="' + id + '"]');
      const u = k && k.querySelector('.hj-kort-under'); if (r && u) u.textContent = reiseEkstra(r);
    } catch { /* kortet oppdateres ved neste tegning */ }
  }

  function tegn() {
    try { tegnUtenFeil(); } catch (e) {
      // En feil skal aldri gi en tom skjerm uten forklaring («si hva du ikke vet»): vis det, med en vei videre.
      rot.innerHTML = '<div class="hj" id="hj-rot"><div class="hj-merke">Reisefølge</div><p class="hj-tom" role="alert">Hjem kunne ikke tegnes akkurat nå. <button type="button" class="hj-visalt" id="hj-pånytt">Prøv igjen</button></p></div>';
      const b = rot.querySelector('#hj-pånytt'); if (b) b.addEventListener('click', () => tegn());
      try { console.error('Hjem:', e && e.message); } catch { /* */ }
    }
  }
  function tegnUtenFeil() {
    const m = L.m = hjemModell({ favs: loadFavs(), hist: loadSmartHist(), tripCount, plan: loadPlanAlt(), modus: L.modus, skjult: skjulteNøkler(), nå: opt.nå ? opt.nå() : Date.now(), nær: nærStopp(), valg: lesRuteValg() });
    const tomt = !m.mestBrukt.length && !m.reiser.length && !m.nylige.length;
    rot.innerHTML = '<div class="hj" id="hj-rot">'
      + '<div class="hj-merke">Reisefølge</div>'
      + '<header class="hj-topp"><button type="button" class="hj-profil" id="hj-profil" aria-label="Innstillinger og profil">👤</button>'
      + '<div class="hj-chips" role="group" aria-label="Transportmiddel">' + m.chips.map(c => '<button type="button" class="hj-chip' + (c.aktiv ? ' hj-chip--på' : '') + '" data-modus="' + c.id + '" aria-pressed="' + c.aktiv + '">' + (c.id === 'alle' ? kollektivKlynge(13) : modusBrikke(c.id, 18)) + '<span>' + esc(c.tekst) + '</span></button>').join('') + '</div></header>'
      + (hintSynlig(m) ? '<p class="hj-hint">Hold inne for å fjerne noe herfra.</p>' : '')
      + (m.mestBrukt.length ? '<section class="hj-rad hj-mest" aria-label="Mest brukt"><h2 class="hj-h">Mest brukt</h2><div class="hj-rutenett">' + m.mestBrukt.map(flis).join('') + '</div></section>' : '')
      + (m.reiser.length ? '<section class="hj-rad hj-reiser" aria-label="Dine reiser"><h2 class="hj-h">Dine reiser</h2><div class="hj-karusell">' + m.reiser.map(r => kort(r, reiseEkstra(r))).join('') + '</div></section>' : '')
      + (m.nylige.length ? '<section class="hj-rad hj-nylige" aria-label="Nylige"><div class="hj-h-rad"><h2 class="hj-h">Nylige</h2><button type="button" class="hj-visalt" id="hj-visalt">Vis alt</button></div><div class="hj-karusell">' + m.nylige.map(r => kort(r, ((r.kilde === 'åpnet' ? 'åpnet ' : 'reist ') + sistTekst(r.sistMs, m.nå)).trim())).join('') + '</div></section>' : '')
      + (m.skjultUkjent ? '<p class="hj-merknad" role="status">' + kollektivKlynge(13) + ' ' + m.skjultUkjent + (m.skjultUkjent === 1 ? ' strekning' : ' strekninger') + ' uten kjent transportmiddel er skjult. De vises under «Alle».</p>' : '')
      + (tomt && L.modus === 'alle' ? '<p class="hj-tom">Strekningene du reiser oftest dukker opp her — appen husker dem etter hvert som du reiser. <button type="button" class="hj-visalt" id="hj-velgrute">Velg en rute</button></p>' : '')
      + '</div>';
    rot.querySelectorAll('.hj-chip').forEach(b => b.addEventListener('click', () => { L.modus = b.dataset.modus; tegn(); }));
    const profil = rot.querySelector('#hj-profil'); if (profil) profil.addEventListener('click', () => handlinger.innstillinger());
    const vr = rot.querySelector('#hj-velgrute'); if (vr) vr.addEventListener('click', () => handlinger.velgRute());
    const va = rot.querySelector('#hj-visalt'); if (va) va.addEventListener('click', () => handlinger.visAlt());
    // Hold inne for å fjerne: bindes FØR klikk-handlerne (så et langt trykk ikke også åpner elementet).
    rot.querySelectorAll('.hj-mest .hj-flis').forEach(b => holdGest(b, () => fjernMeny(b, 'mest')));
    rot.querySelectorAll('.hj-reiser .hj-kort').forEach(b => holdGest(b, () => fjernMeny(b, 'reise')));
    rot.querySelectorAll('.hj-nylige .hj-kort').forEach(b => holdGest(b, () => fjernMeny(b, 'nylig')));
    rot.querySelectorAll('.hj-mest .hj-flis').forEach(b => b.addEventListener('click', () => { const r = m.mestBrukt.find(x => x.nøkkel === b.dataset.nokkel); if (r) handlinger.bruk(r.dir, r.favId); }));
    rot.querySelectorAll('.hj-reiser .hj-kort').forEach(b => b.addEventListener('click', () => (handlinger.reiseTrykk || handlinger.reise)(b.dataset.nokkel)));
    rot.querySelectorAll('.hj-nylige .hj-kort').forEach(b => b.addEventListener('click', () => { const r = m.nylige.find(x => x.nøkkel === b.dataset.nokkel); if (r) handlinger.bruk(histToDir(r.hist), null); }));
  }
  const api = { start: tegn, tegn, oppdaterKort, modell: () => L.m, sett: modus => { L.modus = modus; tegn(); } };
  if (!opt.tving) { window._startHjem = api.start; window._hjem = api; }
  return api;
}
