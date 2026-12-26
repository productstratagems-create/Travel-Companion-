import { sammendrag, sammendragTekst, normaliserLogg } from '../anbefalingsregnskap.js';
import { linjeSvarOversikt, glemLinjeSvar, glemLinjeSvarEn } from '../api/linjeSvar.js';
import { ZOOM, ramme } from '../ui/kartRamme.js';
import { nesteSvarOversikt, glemNesteSvar, glemNesteSvarEn } from '../api/nesteSvar.js';
import { profil, vaneMatrise, reiserI, DØGNDELER, DAGTYPER, REISETYPER, avvisSted, svarReise, glemProfil, lesSagt, settSted } from '../profil.js';
import { gyldigFastStopp } from '../fasteStopp.js';
import { søkHjemStopp } from '../hjemover.js';
import { bindPlaceInput } from '../ui/suggest.js';
import { turopptak, turJson, slettTur, glemTuropptak } from '../api/turopptak.js';
import config from '../config.js';
import { stopKey, findStop } from '../stopId.js';
import { enturFetch } from '../api/http.js';
import { recordSmartTrip } from '../api/smart.js';
import { state } from '../state.js';
import { storage, listProfiles, getActiveProfile, createProfile, switchProfile, deleteProfile } from '../storage.js';
import { lastHånd, lagreHånd } from '../haand.js';
import { loadFreq, trackPlace, glemAlleSteder } from '../api/usage.js';
import { noterRuteValg } from '../api/ruteValg.js';
import { logEvent, recentEvents, describeEvent, clearEvents, MEMORY_DAYS } from '../api/eventLog.js';
import { rangering, rangeringTekst, glemKnappebruk } from '../api/knappebruk.js';
import { clearRecentDests } from '../api/recentDests.js';
import { slettFortsett } from '../api/utfluktFortsett.js';
import { loadConsent, saveConsent } from '../api/consent.js';
import { sammendrag as tjenesteSammendrag, somTekst as tjenesteTekst, tøm as tømTjenester } from '../api/tjenestelogg.js';
import { fikstaktRader, fikstaktStatistikk, slettFikstakt, oppdaterFikstaktSamtykke } from '../api/fikstakt.js';
import { driftRader, driftStatistikk, slettDrift, oppdaterDrift } from '../api/driftmaling.js';
import L from 'leaflet';
import { createMap } from '../ui/map.js';
import { tokens } from '../ui/themeTokens.js';
import { loadLeadPref, saveLeadPref, LEAD_AUTO } from '../api/ics.js';
import { haver, walkMinsTo, loadWalkSpeed, saveWalkSpeed, loadWalkBuffer, saveWalkBuffer, loadWalkFrom, saveWalkFrom, clearWalkFrom, startSkjermPref, saveStartSkjerm, focusParam } from '../geo.js';
import { lesOptimalisering, lagreOptimalisering } from '../anbefalingValg.js';
import { loadTheme, setTheme, loadPalette, setPalette } from '../theme.js';
import { lastGangTak, lagreGangTak } from '../gangAlternativ.js';
import { stederVelgerSynlig, settStederVelger } from '../stedsgrupper.js';
import { geocodePlace, geocodeDest, TRANSIT_CAT } from '../api/entur.js';
import { hentTestPos, TEST_STEDER } from '../api/testPos.js';
import { brukTestPos } from '../geo.js';
import { oppdaterTestStripe } from '../ui/testStripe.js';
import { makeSuggBtn, esc, venueDetailHtml, kategorierFor } from '../ui/fmt.js';
import { fetchNearbyPlaces } from '../api/places.js';
import { renderRouteShortcuts, routeShortcuts, loadFavs } from '../ui/favs.js';
import { loadReturn, saveReturn, clearReturn, reverseOf, suggestHHMM, returnWindow, skipToday } from '../api/returnTrip.js';
import { loadSmartHist, glemVaner, vaneOversikt, glemVane, tripCount } from '../api/smart.js';
import { skjulteStrekninger, skjulFraHjem, visPåHjem } from '../api/hjemSkjult.js';
import { strekningsnøkkel } from '../strekningsnøkkel.js';
import { glemFolder } from '../ui/fold.js';
import { VANE_MAKS_DAGER } from '../vane.js';
import { hvorErDu, settValgtSted } from '../geo.js';  // ett navn for «hvor du er» (v1.218.428)

/**
 * How many suggestions to ask for before filtering to stops.
 *
 * Eight was the page, and the category filter ran after it — so eight
 * prominent shops and no stop survived. Same shape as NEAR_SIZE, and the same
 * caveat: headroom, not proof.
 */
export const SUGG_SIZE = 25;

/**
 * The query the suggestion list asks the geocoder.
 *
 * Pulled out so the focus point is testable. It is what makes near results
 * rank first, and a version of this file that dropped it looked identical to
 * one that kept it in any grep over the source.
 */
export function suggestUrl(query) {
  return config.api.geocoder + '?text=' + encodeURIComponent(query)
    + '&size=' + SUGG_SIZE + '&layers=venue' + focusParam();
}

/**
 * Which geocoder hits are offered as stops.
 *
 * NO DISTANCE FILTER. There used to be one — 80 km, first drawn around Oslo S
 * and then around the reader — and both versions did the same damage in the
 * end: reported as «finner ikke stopp i Bergen», typed from Oslo, where every
 * Bergen stop sat 306 km outside the circle. Measured: three suggestions
 * became none.
 *
 * 306 km is not a mistake to be corrected. It is the journey. And the job the
 * radius was meant to do — keeping far-flung hits out of a list of plausible
 * places — is RANKING, not exclusion. The geocoder already does it, from the
 * focus point suggestUrl sends.
 *
 * A pure function because the rule is the whole feature, and greps over this
 * file could not tell a version that filtered from one that did not: two
 * mutants survived that way before this existed.
 */
export function stopSuggestions(features) {
  return ((features) || [])
    .filter(f => (f.properties.category || []).some(c => TRANSIT_CATEGORIES.includes(c)))
    .filter(f => f.geometry && f.geometry.coordinates);
}

const DEST_KEY = 't.dest';
const DEP_KEY = 't.dep';
const VIA_KEY = 't.via';

const TRANSIT_CATEGORIES = TRANSIT_CAT;

const EXPLORE_CATS = [
  { label: 'spise',  emoji: '🍽', amenities: ['catering.restaurant', 'catering.fast_food'] },
  { label: 'kaffe',  emoji: '☕', amenities: ['catering.cafe', 'catering.bakery'] },
  { label: 'kultur', emoji: '🏗', amenities: ['entertainment.museum', 'entertainment.cinema', 'entertainment.theatre', 'entertainment.arts_centre', 'education.library'] },
  { label: 'handel', emoji: '🛍', amenities: ['commercial.clothing', 'commercial.shoes', 'commercial.sport', 'commercial.books', 'commercial.electronics', 'commercial.shopping_mall'] },
  { label: 'drikke', emoji: '🍺', amenities: ['catering.bar', 'catering.pub'] },
];

let _depAbort = null, _arrAbort = null, _viaAbort = null, _wfAbort = null;
let _depTimer = null, _arrTimer = null, _viaTimer = null, _wfTimer = null;
let _destPreviewLL = null;
let _destPreviewCatIdx = 0;

const _depStopIds = new Map();
const _arrStopIds = new Map();
const _viaStopIds = new Map();

function _prependFreqToSugg(sugg, inp, role, query, stopMap, onPick, treff) {
  const all  = loadFreq(role);
  const q    = (query || '').toLowerCase();
  const matches = q.length
    ? all.filter(p => p.name.toLowerCase().includes(q)).slice(0, 3)
    : all.slice(0, 4);
  const added = new Set();
  matches.forEach(p => {
    added.add(p.name.toLowerCase());
    if (p.lat) stopMap.set(p.name, { id: p.stopId || null, lat: p.lat, lon: p.lon });
    const btn = makeSuggBtn(p.name, kategorierFor(p, treff), () => {
      inp.value = p.name;
      sugg.hidden = true; sugg.innerHTML = '';
      syncClear(inp.id, inp.id + '-clear');
      if (onPick) onPick(p);
    });
    btn.classList.add('freq-sugg');
    sugg.appendChild(btn);
  });
  return added;
}

function suggestStops(query, suggId, inputId, clearId, stopMap, getAbort, setAbort, getTimer, setTimer, role) {
  clearTimeout(getTimer());
  const suggEl = document.getElementById(suggId);
  const inp    = document.getElementById(inputId);
  if (!suggEl || !inp) return;

  if (!query.length) {
    suggEl.innerHTML = '';
    const added = _prependFreqToSugg(suggEl, inp, role, '', stopMap, null);
    suggEl.hidden = !added.size;
    return;
  }

  if (query.length < 2) {
    suggEl.hidden = true; suggEl.innerHTML = '';
    return;
  }

  setTimer(setTimeout(() => {
    if (getAbort()) getAbort().abort();
    const ctrl = new AbortController();
    setAbort(ctrl);
    enturFetch(suggestUrl(query), { signal: ctrl.signal })
      .then(r => r.json())
      .then(j => {
        const sugg = document.getElementById(suggId);
        const inp2 = document.getElementById(inputId);
        if (!sugg || !inp2) return;
        const stops = stopSuggestions(j && j.features);
        stopMap.clear();
        sugg.innerHTML = '';
        const freqNames = _prependFreqToSugg(sugg, inp2, role, query, stopMap, null, stops);
        const fresh = stops.filter(f => {
          const name = (f.properties.name || f.properties.label || '').toLowerCase();
          return !freqNames.has(name);
        });
        if (!fresh.length && !freqNames.size) { sugg.hidden = true; return; }
        fresh.forEach(f => {
          const name = f.properties.name || f.properties.label;
          stopMap.set(name, { id: f.properties.id, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] });
          sugg.appendChild(makeSuggBtn(name, f.properties.category || [], () => {
            inp2.value = name;
            sugg.hidden = true; sugg.innerHTML = '';
            syncClear(inputId, clearId);
          }));
        });
        sugg.hidden = false;
      })
      .catch(() => {});
  }, 250));
}

function syncClear(inputId, clearId) {
  const btn = document.getElementById(clearId);
  const inp = document.getElementById(inputId);
  if (btn) btn.style.display = (inp && inp.value) ? 'flex' : 'none';
}

/** «Sted · posisjon» (v1.218.378): status og de to valgene, så byttet alltid finnes (stedslinja i Auto skjules når posisjonen er sikker). */
export function stedStatus(wf) { return wf && wf.label ? 'Du har valgt: ' + wf.label : wf ? 'Du har valgt et sted' : 'Posisjon: GPS (stedet du er)'; }
function _stedPrefs() {
  const wf = hvorErDu().valgt || loadWalkFrom();
  const st = document.getElementById('pref-sted-status'); if (st) st.textContent = stedStatus(wf);
  document.querySelectorAll('#pref-sted .pref-btn').forEach(b => b.classList.toggle('active', (b.dataset.val === 'velg') === !!wf));
}
function _highlightPrefs() {
  { const el = document.getElementById('regnskap-linje'); if (el) { try { const t = sammendragTekst(sammendrag(normaliserLogg(JSON.parse(storage.get('t.anbefalingsregnskap') || '[]')), Date.now())); el.textContent = t || 'Ingen anbefalinger er fulgt opp ennå. Appen logger bare lokalt hva den anbefalte og hva du sannsynligvis gjorde (aldri posisjoner); ingenting forlater telefonen. Utfall er tolkninger, ikke fasit.'; } catch { /* beholder standardteksten */ } } }   // anbefalingsregnskapet (v1.218.602)
  _stedPrefs();
  const spd = loadWalkSpeed();
  document.querySelectorAll('#pref-speed .pref-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.val === spd);
  });
  const buf = String(loadWalkBuffer());
  document.querySelectorAll('#pref-buf .pref-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.val === buf);
  });
  const theme = loadTheme();
  document.querySelectorAll('#pref-theme .pref-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.val === theme);
  });
  const palette = loadPalette();
  document.querySelectorAll('#pref-palette .pref-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.val === palette);
  });
  document.querySelectorAll('#pref-steder .pref-btn').forEach(b => b.classList.toggle('active', (b.dataset.val === 'på') === stederVelgerSynlig()));   // steder ved stoppet (v1.218.577)
  // Gå lenger for færre bytter (v1.218.302): brukerens grense for gangtid.
  const gangTak = String(lastGangTak());
  document.querySelectorAll('#pref-gangalt .pref-btn').forEach(b => { b.classList.toggle('active', b.dataset.val === gangTak); });
  const hånd = lastHånd();
  document.querySelectorAll('#pref-hånd .pref-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.val === hånd);
  });
  const opt = lesOptimalisering();
  document.querySelectorAll('#pref-optimaliser .pref-btn').forEach(b => b.classList.toggle('active', b.dataset.val === opt));
  const landing = startSkjermPref();
  document.querySelectorAll('#pref-landing .pref-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.val === landing);
  });
  // String() so the automatic rule and the numbers compare the same way — the
  // stored value is one list, and `data-val` is always text.
  const lead = String(loadLeadPref());
  document.querySelectorAll('#pref-lead .pref-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.val === lead);
  });
}

function initPrefs() {
  document.querySelectorAll('#pref-speed .pref-btn').forEach(btn => {
    btn.addEventListener('click', () => { saveWalkSpeed(btn.dataset.val); _highlightPrefs(); });
  });
  document.querySelectorAll('#pref-buf .pref-btn').forEach(btn => {
    btn.addEventListener('click', () => { saveWalkBuffer(Number(btn.dataset.val)); _highlightPrefs(); });
  });
  document.querySelectorAll('#pref-theme .pref-btn').forEach(btn => {
    btn.addEventListener('click', () => { setTheme(btn.dataset.val); _highlightPrefs(); });
  });
  document.querySelectorAll('#pref-lead .pref-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.val;
      saveLeadPref(v === LEAD_AUTO ? LEAD_AUTO : Number(v));
      _highlightPrefs();
    });
  });
  document.querySelectorAll('#pref-palette .pref-btn').forEach(btn => {
    btn.addEventListener('click', () => { setPalette(btn.dataset.val); _highlightPrefs(); });
  });
  document.querySelectorAll('#pref-sted .pref-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.val === 'gps') { if (window._brukGps) window._brukGps(); else clearWalkFrom(); if (window.__startPos) window.__startPos(); _highlightPrefs(); }
      else if (window._åpneSted) window._åpneSted();
    });
  });
  const _rs = document.getElementById('regnskap-slett');
  if (_rs && !_rs._bundet) { _rs._bundet = true; _rs.addEventListener('click', () => { storage.remove('t.anbefalingsregnskap'); storage.remove('t.avstigningsregnskap'); storage.remove('t.avstigningsanbefalt'); window.dispatchEvent(new Event('tc:regnskap-slettet')); _highlightPrefs(); }); }   // slett anbefalingsregnskapet (v1.218.602)
  document.querySelectorAll('#pref-steder .pref-btn').forEach(btn => {
    btn.addEventListener('click', () => { settStederVelger(btn.dataset.val === 'på'); _highlightPrefs(); });
  });
  document.querySelectorAll('#pref-gangalt .pref-btn').forEach(btn => {
    btn.addEventListener('click', () => { lagreGangTak(Number(btn.dataset.val)); _highlightPrefs(); });
  });
  // Høyre- eller venstrehendt (v1.218.73): kartknappenes hjørne, på alle kart.
  document.querySelectorAll('#pref-hånd .pref-btn').forEach(btn => {
    btn.addEventListener('click', () => { lagreHånd(btn.dataset.val); _highlightPrefs(); try { if (window._oppdaterNav) window._oppdaterNav(); } catch { /* */ } });
  });
  // The one place that decides which screen the app opens on. It used to be
  // written as a side effect of navigating, from two different buttons, and
  // was visible nowhere.
  document.querySelectorAll('#pref-optimaliser .pref-btn').forEach(btn => {
    btn.addEventListener('click', () => { lagreOptimalisering(btn.dataset.val); _highlightPrefs(); });
  });
  document.querySelectorAll('#pref-landing .pref-btn').forEach(btn => {
    btn.addEventListener('click', () => { saveStartSkjerm(btn.dataset.val); _highlightPrefs(); });
  });
}

const DEST_PEEK_KEY = 't.destPeek';

/**
 * Is the reader interested in what is at the other end?
 *
 * Reported: this section should be collapsed so the reader can decide whether
 * it is relevant. It used to open itself the instant a destination was picked
 * and fetch immediately — so a screen whose whole job is choosing a route
 * spent height on five category chips and, when the places API was
 * unreachable, answered with "Kunne ikke laste steder."
 *
 * The answer is remembered, because being asked to choose the same thing
 * every time is not really choosing. Opening it once is a standing yes.
 */
function _destPeekOn() {
  return storage.get(DEST_PEEK_KEY) === '1';
}
function _setDestPeek(on) {
  if (on) storage.set(DEST_PEEK_KEY, '1'); else storage.remove(DEST_PEEK_KEY);
}

/**
 * A destination now has coordinates: offer the section, or open it if the
 * reader has already said yes once.
 *
 * Nothing is fetched here. `_openDestPreview` is the only thing that reaches
 * the network, and it only runs when someone has asked to see this.
 */
function _showDestPreview(lat, lon) {
  _destPreviewLL = { lat, lon };
  const toggle = document.getElementById('dest-prev-toggle');
  if (toggle) toggle.style.display = _destPeekOn() ? 'none' : 'block';
  if (_destPeekOn()) _openDestPreview();
  else {
    const panel = document.getElementById('dest-preview');
    if (panel) panel.style.display = 'none';
  }
}

function _openDestPreview() {
  const panel = document.getElementById('dest-preview');
  if (!panel || !_destPreviewLL) return;
  panel.style.display = 'block';
  const toggle = document.getElementById('dest-prev-toggle');
  if (toggle) toggle.style.display = 'none';
  _renderDestPills();
  _fetchDestVenues();
}

function _hideDestPreview() {
  const panel = document.getElementById('dest-preview');
  const toggle = document.getElementById('dest-prev-toggle');
  if (panel) panel.style.display = 'none';
  if (toggle) toggle.style.display = _destPreviewLL ? 'block' : 'none';
}

function _renderDestPills() {
  const el = document.getElementById('dest-prev-cats');
  if (!el) return;
  el.innerHTML = EXPLORE_CATS.map((c, i) =>
    '<button class="dest-prev-cat' + (i === _destPreviewCatIdx ? ' active' : '') + '" data-idx="' + i + '">'
    + c.emoji + ' ' + c.label + '</button>'
  ).join('');
  el.querySelectorAll('.dest-prev-cat').forEach(btn => {
    btn.addEventListener('click', () => {
      _destPreviewCatIdx = Number(btn.dataset.idx);
      _renderDestPills();
      _fetchDestVenues();
    });
  });
}

function _fetchDestVenues() {
  // The guard sits at the network call, not at the call sites. "Nothing is
  // fetched until the reader asks" is the property that matters here, and a
  // property enforced by remembering to call things in the right order is a
  // property that lasts until the next caller.
  if (!_destPreviewLL || !_destPeekOn()) return;
  const res = document.getElementById('dest-prev-results');
  if (!res) return;
  res.innerHTML = '<div class="dest-prev-loading">laster steder…</div>';
  const cat = EXPLORE_CATS[_destPreviewCatIdx];
  fetchNearbyPlaces(_destPreviewLL.lat, _destPreviewLL.lon, cat.amenities, 5)
    .then(places => {
      if (!places.length) {
        res.innerHTML = '<div class="dest-prev-empty">Ingen ' + cat.label + 'steder funnet i nærheten.</div>';
        return;
      }
      res.innerHTML = places.map(p => {
        const distTxt = p.dist < 1000 ? p.dist + ' m' : (p.dist / 1000).toFixed(1) + ' km';
        const hoursTxt = p.hours
          ? '<span class="dest-prev-hours' + (p.hours.isOpen ? ' open' : ' closed') + '">'
            + p.hours.label + '</span>'
          : '';
        return '<div class="dest-prev-row">'
          + '<span class="dest-prev-emoji">' + p.emoji + '</span>'
          + '<span class="dest-prev-main">'
          + '<span class="dest-prev-name">' + esc(p.name) + '</span>'
          + venueDetailHtml(p)
          + '</span>'
          + hoursTxt
          + '<span class="dest-prev-dist">' + distTxt + '</span>'
          + '</div>';
      }).join('');
    })
    .catch(() => {
      res.innerHTML = '<div class="dest-prev-empty">Kunne ikke laste steder.</div>';
    });
}

export function initSettings() {
  initMemory();
  const depEl = document.getElementById('set-dep');
  const arrEl = document.getElementById('set-arr');

  function _runDepSugg(q) {
    suggestStops(q, 'dep-sugg', 'set-dep', 'set-dep-clear', _depStopIds,
      () => _depAbort, v => { _depAbort = v; },
      () => _depTimer, v => { _depTimer = v; }, 'dep');
  }

  if (depEl) {
    depEl.addEventListener('input', e => _runDepSugg(e.target.value.trim()));
    depEl.addEventListener('focus', () => { if (!depEl.value.trim()) _runDepSugg(''); });
  }

  function _runArrSugg(q) {
    const suggEl = document.getElementById('arr-sugg');
    const inp    = document.getElementById('set-arr');
    if (!suggEl || !inp) return;

    if (!q.length) {
      suggEl.innerHTML = '';
      const added = _prependFreqToSugg(suggEl, inp, 'arr', '', _arrStopIds, p => {
        if (p.lat && p.lon) _showDestPreview(p.lat, p.lon);
      });
      suggEl.hidden = !added.size;
      return;
    }

    clearTimeout(_arrTimer);
    if (q.length < 2) { suggEl.hidden = true; suggEl.innerHTML = ''; return; }
    _arrTimer = setTimeout(() => {
      if (_arrAbort) _arrAbort.abort();
      _arrAbort = new AbortController();
      geocodeDest(q).then(results => {
        const sugg = document.getElementById('arr-sugg');
        const i    = document.getElementById('set-arr');
        if (!sugg || !i) return;
        _arrStopIds.clear();
        sugg.innerHTML = '';
        const freqNames = _prependFreqToSugg(sugg, i, 'arr', q, _arrStopIds, p => {
          if (p.lat && p.lon) _showDestPreview(p.lat, p.lon);
        }, results);
        const fresh = results.filter(r => !freqNames.has(r.label.toLowerCase()));
        if (!fresh.length && !freqNames.size) { sugg.hidden = true; return; }
        fresh.forEach(r => {
          const existing = _arrStopIds.get(r.label);
          if (!existing || !existing.id) _arrStopIds.set(r.label, { id: r.id, lat: r.lat, lon: r.lon });
          sugg.appendChild(makeSuggBtn(r.label, r.category || [], () => {
            i.value = r.label;
            sugg.hidden = true; sugg.innerHTML = '';
            syncClear('set-arr', 'set-arr-clear');
            if (r.lat && r.lon) _showDestPreview(r.lat, r.lon);
          }));
        });
        sugg.hidden = false;
      }).catch(() => {});
    }, 250);
  }

  if (arrEl) {
    arrEl.addEventListener('input', e => _runArrSugg(e.target.value.trim()));
    arrEl.addEventListener('focus', () => { if (!arrEl.value.trim()) _runArrSugg(''); });
  }

  const viaEl = document.getElementById('set-via');
  if (viaEl) viaEl.addEventListener('input', e =>
    suggestStops(e.target.value.trim(), 'via-sugg', 'set-via', 'set-via-clear', _viaStopIds,
      () => _viaAbort, v => { _viaAbort = v; },
      () => _viaTimer, v => { _viaTimer = v; }, 'via'));

  const quickOslBtn = document.getElementById('set-quick-osl');
  if (quickOslBtn) {
    quickOslBtn.addEventListener('click', () => {
      const inp = document.getElementById('set-arr');
      const sugg = document.getElementById('arr-sugg');
      if (sugg) { sugg.hidden = true; sugg.innerHTML = ''; }
      if (_arrAbort) _arrAbort.abort();
      _arrAbort = new AbortController();
      geocodeDest('Oslo lufthavn').then(results => {
        if (!results.length) return;
        const r = results.find(x => x.id) || results[0];
        _arrStopIds.clear();
        _arrStopIds.set(r.label, { id: r.id, lat: r.lat, lon: r.lon });
        if (inp) inp.value = r.label;
        syncClear('set-arr', 'set-arr-clear');
        if (r.lat && r.lon) _showDestPreview(r.lat, r.lon);
      }).catch(() => {});
    });
  }

  ['dep', 'arr', 'via'].forEach(id => {
    const inp = document.getElementById('set-' + id);
    const btn = document.getElementById('set-' + id + '-clear');
    const sugg = document.getElementById(id + '-sugg');
    if (!inp || !btn) return;
    inp.addEventListener('input', () => {
      btn.style.display = inp.value ? 'flex' : 'none';
    });
    inp.addEventListener('blur', () => {
      setTimeout(() => { if (sugg) { sugg.hidden = true; } }, 150);
    });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Escape' && sugg) { sugg.hidden = true; sugg.innerHTML = ''; }
    });
    if (id === 'via') {
      btn.addEventListener('click', () => {
        inp.value = '';
        btn.style.display = 'none';
        if (sugg) { sugg.hidden = true; sugg.innerHTML = ''; }
        _viaStopIds.clear();
        clearVia();
        const wrap = document.getElementById('set-via-wrap');
        const toggle = document.getElementById('set-via-toggle');
        if (wrap) wrap.style.display = 'none';
        if (toggle) toggle.style.display = 'block';
      });
    } else {
      btn.addEventListener('click', () => {
        inp.value = '';
        btn.style.display = 'none';
        if (sugg) { sugg.hidden = true; sugg.innerHTML = ''; }
        if (id === 'arr') {
          _destPreviewLL = null;
          _hideDestPreview();
        }
        inp.focus();
      });
    }
  });

  const destOpenBtn = document.getElementById('dest-prev-open');
  if (destOpenBtn) {
    destOpenBtn.addEventListener('click', () => { _setDestPeek(true); _openDestPreview(); });
  }
  const destCloseBtn = document.getElementById('dest-prev-close');
  if (destCloseBtn) {
    destCloseBtn.addEventListener('click', () => { _setDestPeek(false); _hideDestPreview(); });
  }

  const viaAddBtn = document.getElementById('set-via-add');
  if (viaAddBtn) {
    viaAddBtn.addEventListener('click', () => {
      const wrap = document.getElementById('set-via-wrap');
      const toggle = document.getElementById('set-via-toggle');
      if (wrap) wrap.style.display = 'block';
      if (toggle) toggle.style.display = 'none';
      const vi = document.getElementById('set-via');
      if (vi) vi.focus();
    });
  }

  const retAddBtn = document.getElementById('set-ret-add');
  if (retAddBtn) {
    retAddBtn.addEventListener('click', () => {
      const wrap = document.getElementById('set-ret-wrap');
      const toggle = document.getElementById('set-ret-toggle');
      if (wrap) wrap.style.display = 'block';
      if (toggle) toggle.style.display = 'none';
      renderReturnSection();
      const t = document.getElementById('set-ret-time');
      if (t) t.focus();
    });
  }

  const retSaveBtn = document.getElementById('set-ret-save');
  if (retSaveBtn) {
    retSaveBtn.addEventListener('click', () => {
      const timeEl = document.getElementById('set-ret-time');
      const noteEl = document.getElementById('set-ret-note');
      const back = _pendingReturnDir();
      const hhmm = timeEl ? timeEl.value : '';
      if (!back || !/^\d{2}:\d{2}$/.test(hhmm)) {
        if (noteEl) noteEl.textContent = 'Sett et klokkeslett for når du går.';
        return;
      }
      saveReturn({ ...back, atHHMM: hhmm });
      renderReturnSection();
      if (noteEl) noteEl.textContent = 'Hjemreisen står klar: ' + back.from + ' → ' + back.to + ' kl. ' + hhmm + '.';
    });
  }

  const retClearBtn = document.getElementById('set-ret-clear');
  if (retClearBtn) {
    retClearBtn.addEventListener('click', () => {
      clearReturn();
      const timeEl = document.getElementById('set-ret-time');
      if (timeEl) timeEl.value = '';
      const wrap = document.getElementById('set-ret-wrap');
      const toggle = document.getElementById('set-ret-toggle');
      if (wrap) wrap.style.display = 'none';
      if (toggle) toggle.style.display = 'block';
      renderReturnSection();
    });
  }

  const wfAddBtn = document.getElementById('set-walkfrom-add');
  if (wfAddBtn) {
    wfAddBtn.addEventListener('click', () => {
      const wrap = document.getElementById('set-walkfrom-wrap');
      const toggle = document.getElementById('set-walkfrom-toggle');
      if (wrap) wrap.style.display = 'block';
      if (toggle) toggle.style.display = 'none';
      const wfi = document.getElementById('set-walkfrom');
      if (wfi) wfi.focus();
    });
  }

  const wfEl = document.getElementById('set-walkfrom');
  if (wfEl) {
    wfEl.addEventListener('input', () => {
      const q = wfEl.value.trim();
      syncClear('set-walkfrom', 'set-walkfrom-clear');
      if (_wfTimer) clearTimeout(_wfTimer);
      if (_wfAbort) { _wfAbort.abort(); _wfAbort = null; }
      const sugg = document.getElementById('walkfrom-sugg');
      if (!sugg) return;
      if (q.length < 2) { sugg.hidden = true; sugg.innerHTML = ''; return; }
      _wfTimer = setTimeout(() => {
        _wfAbort = new AbortController();
        geocodePlace(q).then(results => {
          sugg.innerHTML = '';
          if (!results.length) { sugg.hidden = true; return; }
          results.slice(0, 6).forEach(r => {
            sugg.appendChild(makeSuggBtn(r.label, r.category || [], () => {
              wfEl.value = r.label;
              sugg.hidden = true;
              sugg.innerHTML = '';
              syncClear('set-walkfrom', 'set-walkfrom-clear');
              settValgtSted({ label: r.label, lat: r.lat, lon: r.lon });
              window._logMsg && window._logMsg('gå fra: ' + r.label);
            }));
          });
          sugg.hidden = false;
        }).catch(() => {});
      }, 250);
    });
    wfEl.addEventListener('blur', () => {
      setTimeout(() => {
        const sugg = document.getElementById('walkfrom-sugg');
        if (sugg) sugg.hidden = true;
      }, 150);
    });
    wfEl.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const sugg = document.getElementById('walkfrom-sugg');
        if (sugg) { sugg.hidden = true; sugg.innerHTML = ''; }
      }
    });
  }

  const wfClearBtn = document.getElementById('set-walkfrom-clear');
  if (wfClearBtn) {
    wfClearBtn.addEventListener('click', () => {
      const inp = document.getElementById('set-walkfrom');
      const sugg = document.getElementById('walkfrom-sugg');
      const wrap = document.getElementById('set-walkfrom-wrap');
      const toggle = document.getElementById('set-walkfrom-toggle');
      if (inp) inp.value = '';
      if (sugg) { sugg.hidden = true; sugg.innerHTML = ''; }
      if (wrap) wrap.style.display = 'none';
      if (toggle) toggle.style.display = 'block';
      syncClear('set-walkfrom', 'set-walkfrom-clear');
      clearWalkFrom();
      window._logMsg && window._logMsg('gå fra: tilbakestilt til GPS');
    });
  }

  initPrefs();
}

/**
 * The two routes you actually use, as a shortcut past the whole form.
 *
 * Placed above «fra stasjon» because that is what a shortcut is for — seen
 * before you start filling anything in. Reuses .nearby-btn, the row already
 * standing directly below it, so the page gains no new shape to learn.
 */
function renderFavRouteShortcuts() {
  renderRouteShortcuts('set-fav-routes', 2);
}

/**
 * The trip home, filled in from the route you are setting.
 *
 * Prefilled rather than asked for twice: on a commute the return is the same
 * two places the other way round, and the one thing the app cannot guess is
 * when you leave. It suggests even that, from the reader's own history.
 */
function renderReturnSection() {
  const wrap = document.getElementById('set-ret-wrap');
  const toggle = document.getElementById('set-ret-toggle');
  const routeEl = document.getElementById('set-ret-route');
  const timeEl = document.getElementById('set-ret-time');
  const noteEl = document.getElementById('set-ret-note');
  const clearBtn = document.getElementById('set-ret-clear');
  if (!wrap || !toggle || !routeEl || !timeEl) return;

  const stored = loadReturn();
  const back = _pendingReturnDir();
  if (!back) {
    // Nothing to reverse yet — no route, no trip home.
    toggle.style.display = 'none';
    wrap.style.display = 'none';
    return;
  }
  routeEl.textContent = back.from + ' → ' + back.to;
  if (!timeEl.value) {
    timeEl.value = (stored && stored.atHHMM)
      || suggestHHMM(loadSmartHist(), back.from, back.to);
  }
  if (noteEl) {
    noteEl.textContent = stored
      ? 'Rute viser hjemreisen fra 45 min før, og til halvannen time etter. Velger du en annen rute i mellomtiden, står den ut dagen.'
      : 'Settes nå, så står den klar i ettermiddag.';
  }
  if (clearBtn) clearBtn.style.display = stored ? 'inline-block' : 'none';
  // Open when there is already one, exactly as the via field does.
  wrap.style.display = stored ? 'block' : wrap.style.display;
  toggle.style.display = wrap.style.display === 'block' ? 'none' : 'block';
}

/** The reverse of the route the form is currently describing. */
function _pendingReturnDir() {
  const dir = config.dirs[state.dIdx];
  const from = loadDep() || (dir && dir.from);
  const to = loadDest() || (dir && dir.to);
  if (!from || !to) return null;
  // Prefer the live route object, which carries ids and coordinates; the two
  // names are only a fallback for a form that has not been applied yet.
  const base = (dir && dir.from === from && dir.to === to)
    ? dir
    : { from, to, stopId: null, toStopId: null };
  return reverseOf(base);
}

/**
 * The nearby-stops list, folded.
 *
 * Reported with a screenshot: eight stops between the «fra stasjon» field and
 * the «til stopp eller stasjon» field, so the second half of the form was off
 * the bottom of the phone. The list is useful and it is not the point of the
 * screen — you come here to set a route, and the stop you are standing at is
 * already in the field above.
 *
 * Same shape and the same words as the folded traffic messages
 * (`otherRowHtml`, ui/alerts.js): a count, and «vis»/«skjul». A second
 * vocabulary for «there is more here» is exactly what this codebase keeps
 * taking out.
 *
 * Pure and exported so «what does it say, and does it agree with the list
 * under it» can be tested without a browser.
 */
export function nearbyLabel(n) {
  if (!n) return '';
  return n === 1 ? '1 stopp i nærheten' : n + ' stopp i nærheten';
}

export function nearbyToggleHtml(n, open) {
  if (!n) return '';
  // AUTO-REISE'S CARET, not the alerts row's «vis»/«skjul».
  //
  // v1.111.0 built this on otherRowHtml — a dashed box with the word «VIS» —
  // and the app then had two grammars for one idea: the dashed box in the
  // traffic banner, and «Mortensrud 7 ▾» on auto-reise. Asked to settle on the
  // second. ▾ closed, ▴ open, the count beside it, the same .auto-stop-more
  // rule painting both. A caret needs no verb.
  return '<button type="button" class="nearby-toggle" id="set-nearby-toggle"'
    + ' aria-expanded="' + (open ? 'true' : 'false') + '"'
    + ' aria-controls="set-nearby-list">'
    + '<span class="nearby-toggle-label">' + esc(nearbyLabel(n)) + '</span>'
    + '<span class="auto-stop-more">' + (open ? '\u25b4' : '\u25be') + '</span>'
    + '</button>';
}

/**
 * Closed on every entry to the screen, deliberately.
 *
 * A module variable rather than a stored preference — the auto-reise stop list
 * made exactly this call in v1.83.1, and storage.js still lists the key it
 * stopped writing. Someone who opened the list once to pick a stop has not
 * asked to see eight rows every time they come back to change a destination.
 */
let _nearbyOpen = false;

/** The toggle's markup and its listener, in one place. */
function _renderNearbyToggle(count) {
  const host = document.getElementById('set-nearby-toggle-wrap');
  if (!host) return;
  host.innerHTML = nearbyToggleHtml(count, _nearbyOpen);
  host.style.display = count ? 'block' : 'none';
  const btn = document.getElementById('set-nearby-toggle');
  if (!btn) return;
  btn.addEventListener('click', () => {
    _nearbyOpen = !_nearbyOpen;
    _applyNearbyOpen();
    // Moving focus into the list it just opened, so a keyboard or a screen
    // reader lands on what appeared rather than being left behind it.
    if (_nearbyOpen) {
      const first = document.querySelector('#set-nearby-list .nearby-btn');
      if (first) first.focus();
    }
  });
}

/** One place that knows what «open» looks like, so the two cannot disagree. */
function _applyNearbyOpen() {
  const list = document.getElementById('set-nearby-list');
  const btn = document.getElementById('set-nearby-toggle');
  if (list) list.style.display = _nearbyOpen ? 'block' : 'none';
  if (btn) {
    btn.setAttribute('aria-expanded', _nearbyOpen ? 'true' : 'false');
    const caret = btn.querySelector('.auto-stop-more');
    if (caret) caret.textContent = _nearbyOpen ? '\u25b4' : '\u25be';
  }
}

export function showSettings() {
  const ns = state.nearestStation;
  const depEl = document.getElementById('set-dep');

  if (depEl) {
    const saved = loadDep();
    // The active route first, since favourites and reversing now write it —
    // the field should say where the route starts, not where you happen to
    // stand. Nearest station stays as the fallback for a first run with no
    // route saved: config.dirs[0] is a non-empty neutral placeholder
    // («Jernbanetorget»), so putting it first would always win and no one
    // would ever see their nearest station. The nearby list sits right below
    // the field either way.
    depEl.value = saved || (ns ? ns.name : null) || (config.dirs[state.dIdx] ? config.dirs[state.dIdx].from : '');
    if (ns) _depStopIds.set(ns.name, { id: ns.id, lat: ns.lat, lon: ns.lon });
    syncClear('set-dep', 'set-dep-clear');
  }

  renderFavRouteShortcuts();
  renderReturnSection();

  // Folded again on every visit — see _nearbyOpen.
  _nearbyOpen = false;
  const nearbyList = document.getElementById('set-nearby-list');
  if (nearbyList) {
    const stations = (state.nearestStations && state.nearestStations.length)
      ? state.nearestStations : (ns ? [ns] : []);
    _renderNearbyToggle(stations.length);
    if (stations.length) {
      nearbyList.innerHTML = stations.map(s => {
        // Hastighetstabellen sto INLINET her — de tre tallene `SPEED_MPN`
        // alt er navnet på, tastet inn i en skjerm. Og formelen under den
        // var den fjerde kopien av gangtiden. `walkMinsTo` uten fra-punkt
        // bruker posisjonen din, som er den samme lista her er sortert på.
        const w = (s.lat != null && s.lon != null)
          ? walkMinsTo({ lat: s.lat, lon: s.lon })
          : null;
        const mins = w ? w.mins : null;
        return '<button class="nearby-btn" data-name="' + s.name + '">'
          + '<span class="nearby-name">' + s.name + '</span>'
          + (mins != null ? '<span class="nearby-dist">' + mins + ' min</span>' : '')
          + '</button>';
      }).join('');
      nearbyList.style.display = _nearbyOpen ? 'block' : 'none';
      nearbyList.querySelectorAll('.nearby-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (depEl) { depEl.value = btn.dataset.name; syncClear('set-dep', 'set-dep-clear'); }
          // Picking one is the end of the list's job, so it folds itself away
          // and the field below gets the focus — the same move it already made.
          _nearbyOpen = false;
          _applyNearbyOpen();
          const arrEl = document.getElementById('set-arr');
          if (arrEl) arrEl.focus();
        });
      });
    } else {
      nearbyList.style.display = 'none';
    }
  }

  const arrEl = document.getElementById('set-arr');
  if (arrEl) { arrEl.value = loadDest() || ''; syncClear('set-arr', 'set-arr-clear'); }

  const savedVia = loadVia();
  const viaInput = document.getElementById('set-via');
  const viaWrap = document.getElementById('set-via-wrap');
  const viaToggle = document.getElementById('set-via-toggle');
  if (viaInput) { viaInput.value = savedVia || ''; syncClear('set-via', 'set-via-clear'); }
  const viaOgså = document.getElementById('set-via-ogsa');
  if (viaOgså) viaOgså.checked = !!(config.dirs[state.dIdx] && config.dirs[state.dIdx].viaOgså);
  if (viaWrap) viaWrap.style.display = savedVia ? 'block' : 'none';
  if (viaToggle) viaToggle.style.display = savedVia ? 'none' : 'block';

  const savedWf = loadWalkFrom();
  const wfInput = document.getElementById('set-walkfrom');
  const wfWrap = document.getElementById('set-walkfrom-wrap');
  const wfToggle = document.getElementById('set-walkfrom-toggle');
  if (wfInput) { wfInput.value = savedWf ? savedWf.label : ''; syncClear('set-walkfrom', 'set-walkfrom-clear'); }
  if (wfWrap) wfWrap.style.display = savedWf ? 'block' : 'none';
  if (wfToggle) wfToggle.style.display = savedWf ? 'none' : 'block';

  document.getElementById('set-error').style.display = 'none';
  _highlightPrefs();
  renderProfileSwitcher();

  const prevDir = config.dirs[2];
  if (prevDir && prevDir._toLat && prevDir._toLon && loadDest()) {
    _showDestPreview(prevDir._toLat, prevDir._toLon);
  } else if (!_destPreviewLL) {
    _hideDestPreview();
  }
}

/**
 * «Hva appen husker» — the contents, not a description of the contents.
 *
 * The list and the map ARE the openness. A consent text that says «positions»
 * and a screen that shows nothing is a promise; a screen that renders every
 * stored field, including the coordinates, is a thing the reader can check.
 *
 * Everything drawn here comes from `describeEvent`, which is built from
 * `FIELD_LABELS` — so a field added to the log without a label cannot appear,
 * and `tests/eventLog.test.js` fails if one is stored anyway.
 */
let _memMap = null;
let _memLayer = null;

function _destroyMemMap() {
  if (_memMap) { _memMap.remove(); _memMap = null; }
  _memLayer = null;
}

/**
 * Vanene, som alltid skrives — med eller uten samtykke.
 *
 * FØR DEN TIDLIGE RETUREN UNDER, og det er hele poenget: `renderMemory`
 * returnerte uten å tegne noe når bryteren var av, og da fikk den som aldri
 * sier ja aldri se det appen lagrer om henne uansett.
 */
/** Turopptakene (v1.218.20): dato, linjer, antall punkter, kopier og slett. */
export function turerHtml(liste) {
  if (!liste.length) return '<div class="mem-empty">Ingen turer tatt opp ennå.</div>';
  const kl = ms => new Date(ms).toLocaleString('nb-NO', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return liste.map(t => '<div class="mem-row mem-tur">'
    + '<span class="mem-when">' + esc(kl(t.start)) + '</span>'
    + '<span class="mem-text">' + esc((t.linjer.join(', ') || 'ukjent linje') + ' · ' + t.bilder + ' punkter'
      + (t.hendelser.length ? ' · ' + t.hendelser.join(', ') : '')) + '</span>'
    + '<button type="button" class="kb-btn tur-kopier" data-id="' + esc(t.id) + '">kopier turen</button>'
    + '<button type="button" class="kb-btn tur-slett" data-id="' + esc(t.id) + '">slett</button>'
    + '</div>').join('');
}

function _renderTurer() {
  const el = document.getElementById('mem-turer');
  if (!el) return;
  el.innerHTML = turerHtml(turopptak());
  el.querySelectorAll('.tur-kopier').forEach(b => b.addEventListener('click', () => {
    const json = turJson(b.dataset.id);
    if (!json) return;
    try { navigator.clipboard.writeText(json).then(() => { b.textContent = 'kopiert'; setTimeout(() => { b.textContent = 'kopier turen'; }, 1500); }, () => {}); } catch { /* */ }
  }));
  el.querySelectorAll('.tur-slett').forEach(b => b.addEventListener('click', () => { slettTur(b.dataset.id); _renderTurer(); }));
}

/** TJENESTELOGGEN (v1.218.710): én rad per tjeneste (prikk, sist, antall), trykk åpner de siste kallene. Ren; alt escapes. */
export function tjenesteloggHtml(liste) {
  if (!liste || !liste.length) return '<div class="mem-row"><span class="mem-text">Ingen kall ennå denne økta.</span></div>';
  const kl = ms => new Date(ms).toTimeString().slice(0, 8);
  return liste.map(s => {
    const sist = s.sist, ok = sist && sist.status >= 200 && sist.status < 300;
    return '<details class="tl-rad"><summary><span class="tl-prikk ' + (ok ? 'ok' : 'feil') + '" aria-hidden="true"></span> <b>' + esc(s.navn) + '</b> <span class="mem-text">sist ' + esc(kl(sist.tid)) + ' · ' + esc(String(sist.status || 'ingen svar')) + ' · ' + esc(String(sist.ms)) + ' ms · ' + esc(String(s.ok)) + ' ok · ' + esc(String(s.feil)) + ' feil</span></summary>'
      + s.kall.map(k => '<div class="mem-row"><span class="mem-when">' + esc(kl(k.tid)) + '</span><span class="mem-text">' + esc(k.metode) + ' ' + esc(k.sti) + ' → ' + esc(String(k.status || '–')) + ' · ' + esc(String(k.ms)) + ' ms' + (k.bytes != null ? ' · ' + esc(String(k.bytes)) + ' B' : '') + (k.feil ? ' · ' + esc(k.feil) : '') + (k.utdrag ? ' · «' + esc(k.utdrag) + '»' : '') + '</span></div>').join('') + '</details>';
  }).join('');
}
function _renderTjenester() {
  const el = document.getElementById('tjenestelogg');
  if (!el) return;
  el.innerHTML = tjenesteloggHtml(tjenesteSammendrag());
  const k = document.getElementById('tjenestelogg-kopier'), t = document.getElementById('tjenestelogg-tom');
  if (k) k.onclick = () => { try { navigator.clipboard.writeText(tjenesteTekst()).then(() => { k.textContent = 'kopiert'; setTimeout(() => { k.textContent = 'kopier som tekst'; }, 1500); }, () => {}); } catch { /* */ } };
  if (t) t.onclick = () => { tømTjenester(); _renderTjenester(); };
}
/** GPS-takt, diagnostisk måling (v1.218.333): ALT som lagres vises som en rad; kopier som JSON (uten posisjoner) og slett. */
export function fikstaktHtml(rader) {
  return rader.map(r => '<div class="mem-row"><span class="mem-when">' + esc(r.navn) + '</span><span class="mem-text">' + esc(r.verdi) + '</span></div>').join('');
}
function _renderFikstakt() {
  const el = document.getElementById('mem-fikstakt');
  if (!el) return;
  el.innerHTML = fikstaktHtml(fikstaktRader(Date.now()));
  const k = document.getElementById('fikstakt-kopier'), sl = document.getElementById('fikstakt-slett');
  if (k) k.onclick = () => { try { navigator.clipboard.writeText(JSON.stringify(fikstaktStatistikk(Date.now()), null, 1)).then(() => { k.textContent = 'kopiert'; setTimeout(() => { k.textContent = 'kopier måling'; }, 1500); }, () => {}); } catch { /* ingen utklippstavle */ } };
  if (sl) sl.onclick = () => { slettFikstakt(); _renderFikstakt(); };
}

/** Geografisk drift, diagnostisk måling (v1.218.336): ALT som lagres vises som en rad; kopier som JSON (uten posisjoner) og slett. */
function _renderDrift() {
  const el = document.getElementById('mem-drift');
  if (!el) return;
  el.innerHTML = fikstaktHtml(driftRader(Date.now()));
  const k = document.getElementById('drift-kopier'), sl = document.getElementById('drift-slett');
  if (k) k.onclick = () => { try { navigator.clipboard.writeText(JSON.stringify(driftStatistikk(Date.now()), null, 1)).then(() => { k.textContent = 'kopiert'; setTimeout(() => { k.textContent = 'kopier måling'; }, 1500); }, () => {}); } catch { /* ingen utklippstavle */ } };
  if (sl) sl.onclick = () => { slettDrift(); _renderDrift(); };
}

/* Linjene du har bekreftet eller rettet i auto-reise (v1.218.19). Nivå 1, «det
 * du har sagt»: vises alltid, uavhengig av samtykkebryteren. */
/** HTML for linjesvarene: én rad pr. kontekst (holdeplass · hverdag/helg · tidsrom), hver med «slett» (v1.218.477). Ren. */
export function linjeSvarHtml(rader) {
  return rader.length
    ? rader.map(r => { const hva = r.navn + ' · ' + r.dag + ' ' + String(r.blokk).padStart(2, '0') + '–' + String(r.blokk + 3).padStart(2, '0');
      return '<div class="mem-row">'
        + '<span class="mem-when">' + esc(hva) + '</span>'
        + '<span class="mem-text">' + esc(Object.entries(r.linjer).map(([l, n]) => l + ' ' + (n > 0 ? '+' : '') + n).join(' · '))
        + ' <button type="button" class="mem-slett-linje" data-kx="' + esc(r.nøkkel) + '" aria-label="Slett svaret for ' + esc(hva) + '">slett</button></span>'
        + '</div>'; }).join('')
    : '<div class="mem-empty">Ingen svar ennå. Når auto-reise gjetter linja, kan du si «stemmer» eller «feil linje?».</div>';
}
export function _renderLinjeSvar() {
  const el = document.getElementById('mem-linjesvar');
  if (!el) return;
  el.innerHTML = linjeSvarHtml(linjeSvarOversikt());
  if (!el._slettKoblet) {   // delegert: raden tegnes på nytt etter hver sletting
    el._slettKoblet = true;
    el.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.mem-slett-linje'); if (b) { glemLinjeSvarEn(b.dataset.kx); _renderLinjeSvar(); } });
  }
}

export function _renderNesteSvar() {
  const el = document.getElementById('mem-nestesvar');
  if (!el) return;
  const rader = nesteSvarOversikt();
  el.innerHTML = rader.length
    ? rader.map(r => { const når = (r.helg ? 'helg' : 'hverdag') + ' ' + String(r.bucket * 2).padStart(2, '0') + '–' + String(r.bucket * 2 + 2).padStart(2, '0');
        return '<div class="mem-row"><span class="mem-when">' + esc(når) + '</span><span class="mem-text">' + esc(r.toName + ' ' + (r.n > 0 ? '+' : '') + r.n)
          + ' <button type="button" class="mem-slett-neste" data-kx="' + esc(r.nøkkel) + '" aria-label="Slett svaret for ' + esc(r.toName + ' · ' + når) + '">slett</button></span></div>'; }).join('')
    : '<div class="mem-empty">Ingen svar ennå.</div>';
  if (!el._slettKoblet) {   // delegert: raden tegnes på nytt etter hver sletting
    el._slettKoblet = true;
    el.addEventListener('click', e => { const k = e.target.closest && e.target.closest('.mem-slett-neste'); if (k) { glemNesteSvarEn(k.dataset.kx); _renderNesteSvar(); } });
  }
}

/** MIN PROFIL (v1.218.29): ren, så innholdet kan prøves uten DOM. */
export function profilHtml(p, m) {
  const sted = (rolle, s) => '<div class="mem-row"><span class="mem-when">' + rolle + '</span>'
    + '<span class="mem-text">' + (s
      ? esc(s.navn) + ' · ' + (s.kilde === 'bekreftet' ? 'bekreftet' : 'foreslått')
        + (s.nær && s.nær.length ? ' · ' + s.nær.length + (s.nær.length === 1 ? ' holdeplass' : ' holdeplasser') + ' innen gangavstand' : '')
        + ' <button type="button" class="mem-profil-nei" data-rolle="' + rolle + '">ikke riktig</button>'
        + ' <button type="button" class="mem-profil-velg" data-rolle="' + rolle + '">endre</button>'
      : 'ikke kjent ennå <button type="button" class="mem-profil-velg" data-rolle="' + rolle + '">velg stopp</button>')
    + '</span></div>'
    // Stoppvelgeren (v1.218.380): onboarding sa at dette kan endres her, så det må gå å velge og endre, ikke bare fjerne.
    + '<div class="mem-profil-velger" data-velger="' + rolle + '" hidden><input type="search" class="mem-profil-sok" data-sok="' + rolle + '" autocomplete="off" placeholder="søk etter holdeplass …" aria-label="Søk etter holdeplass for ' + rolle + '"><div class="sugg-list mem-profil-sugg" hidden></div><div class="faste-feil mem-profil-feil" role="alert" hidden></div></div>';
  const celler = [];
  DAGTYPER.forEach(dt => DØGNDELER.forEach(d => {
    const r = reiserI(p, m, dt.id, d.id);
    if (r.length) celler.push('<div class="mem-row"><span class="mem-when">' + esc(dt.navn + ', ' + d.navn) + '</span>'
      + '<span class="mem-text">' + r.map(x => esc(REISETYPER[x.type]) + ' (' + (x.kilde === 'bekreftet' ? 'bekreftet' : x.turer + ' reiser') + ')'
        + ' <button type="button" class="mem-profil-reise-nei" data-celle="' + dt.id + '|' + d.id + '" data-type="' + x.type + '">fjern</button>').join(' · ')
      + '</span></div>');
  }));
  return sted('hjem', p.hjem) + sted('jobb', p.jobb)
    + (celler.length ? celler.join('') : '<div class="mem-empty">Ingen faste reiser ennå. De dukker opp når appen har sett deg reise hjem–jobb eller til sentrum noen ganger.</div>')
    + '<button type="button" class="mem-clear mem-profil-glem">glem profilen</button>';
}

/** Setter hjem/jobb fra en holdeplass fra stoppsøket. Samme regler som onboardingkortet (`gyldigFastStopp`: et stoppested, og ikke den andre rollens stopp). @returns {{ok:boolean, grunn?:string}} */
export function velgFastStopp(rolle, r) {
  const g = gyldigFastStopp(r, lesSagt(), rolle);
  if (!g.ok) return { ok: false, grunn: g.grunn };
  settSted(rolle, { navn: r.name || r.label || r.navn, stopId: g.id, lat: r.lat, lon: r.lon }, []);
  try { if (typeof window !== 'undefined' && window._oppdaterNav) window._oppdaterNav(); } catch { /* menyen (Rute) følger onboarding */ }
  return { ok: true };
}

function _renderProfil() {
  const el = document.getElementById('mem-profil');
  if (!el) return;
  const hist = loadSmartHist();
  const p = profil(hist);
  el.innerHTML = profilHtml(p, vaneMatrise(hist, p));
  el.querySelectorAll('.mem-profil-nei').forEach(b => b.addEventListener('click', () => {
    const s = p[b.dataset.rolle];
    if (s) avvisSted(b.dataset.rolle, s);
    _renderProfil();
  }));
  el.querySelectorAll('.mem-profil-velg').forEach(b => b.addEventListener('click', () => {
    const v = el.querySelector('.mem-profil-velger[data-velger="' + b.dataset.rolle + '"]'); if (!v) return;
    v.hidden = !v.hidden; const inp = v.querySelector('.mem-profil-sok'); if (!v.hidden && inp) inp.focus();
  }));
  el.querySelectorAll('.mem-profil-sok').forEach(inp => {
    const rolle = inp.dataset.sok, v = inp.closest('.mem-profil-velger'), feil = v.querySelector('.mem-profil-feil');
    bindPlaceInput(inp, v.querySelector('.mem-profil-sugg'), q => søkHjemStopp(q).then(l => l.map(x => ({ ...x, label: x.name + (x.sted ? ', ' + x.sted : '') }))), r => {
      const u = velgFastStopp(rolle, r);
      if (!u.ok) { feil.textContent = u.grunn || 'Det stoppet kan ikke velges.'; feil.hidden = false; return; }
      _renderProfil();
    });
  });
  el.querySelectorAll('.mem-profil-reise-nei').forEach(b => b.addEventListener('click', () => {
    svarReise(b.dataset.celle, b.dataset.type, false);
    _renderProfil();
  }));
  const g = el.querySelector('.mem-profil-glem');
  if (g) g.addEventListener('click', () => { glemProfil(); _renderProfil(); });
}

function _renderVaner() {
  _renderLinjeSvar();
  _renderHjemSkjul();
  _renderNesteSvar();
  _renderProfil();
  const el = document.getElementById('mem-vane');
  if (!el) return;
  const d = document.getElementById('mem-vane-dager');
  // Tallet fra kilden, ikke skrevet inn i markupen: to steder som sier hvor
  // lenge appen husker ville før eller siden sagt hvert sitt.
  if (d) d.textContent = String(VANE_MAKS_DAGER);
  const rader = vaneOversikt(Date.now());
  el.innerHTML = rader.length
    ? rader.map(r => '<div class="mem-row">'
        + '<span class="mem-when">' + esc(r.sist) + '</span>'
        // Bekreftet og startet hver for seg (v1.218.105): «på» er ikke å reise.
        + '<span class="mem-kind">' + esc(r.antall ? r.antall + '× reist' : '') + (r.startet ? esc((r.antall ? ' · ' : '') + r.startet + '× startet') : '') + '</span>'
        + '<span class="mem-text">' + esc(r.tekst)
        + (r.nøkkel ? ' <button type="button" class="mem-slett-vane" data-vk="' + esc(r.nøkkel) + '" aria-label="Slett vanen ' + esc(r.tekst) + '">slett</button>' : '') + '</span>'
        + '</div>').join('')
    : '<div class="mem-empty">Ingen vaner ennå. En reise teller når GPS-en '
      + 'har sett den og du har bekreftet den.</div>';
  if (!el._slettKoblet) {   // delegert: lista tegnes på nytt etter hver sletting
    el._slettKoblet = true;
    el.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.mem-slett-vane'); if (b) { glemVane(b.dataset.vk); _renderVaner(); } });
  }
}

/** HTML for «Hjem: skjul strekning»: kandidatene til «Mest brukt» (samme `routeShortcuts` som Hjem) med «skjul», og de skjulte med «vis igjen». Ren. */
export function hjemSkjulHtml(kandidater, skjulte) {
  const skjult = new Set(skjulte.map(x => x.nøkkel));
  const synlige = kandidater.filter(k => !skjult.has(strekningsnøkkel(k.from, k.to)));
  const rad = (fra, til, knapp) => '<div class="mem-row"><span class="mem-text">' + esc(fra + ' → ' + til) + ' ' + knapp + '</span></div>';
  const ut = synlige.map(k => rad(k.from, k.to, '<button type="button" class="mem-hjem-skjul" data-fra="' + esc(k.from) + '" data-til="' + esc(k.to) + '" aria-label="Skjul ' + esc(k.from + ' til ' + k.to) + ' fra Hjem">skjul fra Hjem</button>'))
    .concat(skjulte.map(x => rad(x.fra || x.nøkkel, x.til, '<span class="mem-kind">skjult</span> <button type="button" class="mem-hjem-vis" data-hk="' + esc(x.nøkkel) + '" aria-label="Vis ' + esc(x.fra + ' til ' + x.til) + ' på Hjem igjen">vis igjen</button>')));
  return ut.length ? ut.join('') : '<div class="mem-empty">Ingen strekninger ennå. De dukker opp her når du reiser eller stjernemerker.</div>';
}
export function _renderHjemSkjul() {
  const el = document.getElementById('mem-hjem');
  if (!el) return;
  el.innerHTML = hjemSkjulHtml(routeShortcuts(loadFavs(), loadSmartHist(), tripCount, 50), skjulteStrekninger());
  if (!el._koblet) {
    el._koblet = true;
    el.addEventListener('click', e => {
      const sk = e.target.closest && e.target.closest('.mem-hjem-skjul'), vi = e.target.closest && e.target.closest('.mem-hjem-vis');
      if (sk) { skjulFraHjem(sk.dataset.fra, sk.dataset.til); _renderHjemSkjul(); }
      else if (vi) { visPåHjem(vi.dataset.hk); _renderHjemSkjul(); }
    });
  }
}

export function renderMemory() {
  // Vanene først, uten betingelse. Alt under denne linja handler om loggen.
  _renderVaner();
  const box = document.getElementById('mem-body');
  const cb = document.getElementById('mem-consent');
  if (!box || !cb) return;
  const on = loadConsent();
  // GPS-takt-målingen følger samme samtykke (v1.218.333): tilbaketrekking stopper den og sletter dataene (renderMemory kjøres ved hver endring).
  oppdaterFikstaktSamtykke(); if (!on) slettFikstakt(); oppdaterDrift(); if (!on) slettDrift();
  cb.checked = on;
  box.hidden = !on;
  // Målingene bor i «testing og måling» (v1.218.416), bak samme samtykke; uten samtykke står en forklaring i stedet for tomme lister.
  const maling = document.getElementById('test-maling'), malingAv = document.getElementById('test-maling-av');
  if (maling) maling.hidden = !on; if (malingAv) malingAv.hidden = on;
  if (!on) { _destroyMemMap(); return; }

  const events = recentEvents(Date.now()).map(describeEvent).filter(Boolean);
  const listEl = document.getElementById('mem-list');
  if (listEl) {
    listEl.innerHTML = events.length
      ? events.map(e => '<div class="mem-row">'
          + '<span class="mem-when">' + esc(e.when) + '</span>'
          + '<span class="mem-kind">' + esc(e.kind) + '</span>'
          + '<span class="mem-text">' + esc(e.text) + '</span>'
          + '</div>').join('')
      /* OG HVA DEN ER TIL FOR. Setningen fortalte hva som skjer med loggen
       * og ingenting om hvorfor den finnes — og fram til v1.192.0 var det
       * ærlig: ingen annen del av appen leste den. Nå avgjør den om en vane
       * er fersk, og da skal den si det. */
      : '<div class="mem-empty">Ingenting husket ennå. Loggen fylles etter hvert '
        + 'som du reiser, og tømmes automatisk etter ' + MEMORY_DAYS + ' døgn. '
        + 'Den brukes til å se om vanene dine fortsatt er ferske.</div>';
  }
  // NEXT FRAME, deliberately. `prefs-btn` calls _showPrefs() BEFORE
  // show('v-prefs') (ui/nav.js:534), so at this moment the container is
  // still display:none and Leaflet measures zero — every point then
  // projects off-screen, drawn and invisible. The probe measured «10
  // tegnet, 2 synlige». Deferring one frame lets the layout settle
  // whatever order the caller used, rather than depending on it.
  _renderTurer();
  _renderTjenester();
  _renderFikstakt();
  _renderDrift();
  _renderKnappebruk();
  const pts = events.filter(e => e.pos);
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => _renderMemMap(pts));
  else _renderMemMap(pts);
}

function _renderMemMap(withPos) {
  const el = document.getElementById('mem-map');
  const wrap = document.querySelector('.mem-map-wrap');
  if (!el) return;
  if (!withPos.length) { if (wrap) wrap.style.display = 'none'; _destroyMemMap(); return; }
  if (wrap) wrap.style.display = 'block';
  // `zoom: false` sto her. Minnekartet er der for at du skal KUNNE se hva
  // appen har lagret om deg — «open about it» er poenget — og da skal du
  // kunne zoome inn på et punkt uten å gjette at knipe virker. Issue #397.
  if (!_memMap) _memMap = createMap(el);
  // FRAME BEFORE PROJECTION. This screen is built while #v-prefs is still
  // display:none, so Leaflet measures a container of zero size and every
  // fitBounds after that lands the points off-screen — drawn, reported by
  // the layer, and invisible. The probe measured «10 tegnet, 2 synlige».
  // v1.102.0, v1.116.0 and v1.117.0 each learned this; this is the fourth.
  _memMap.invalidateSize(false);
  if (_memLayer) _memMap.removeLayer(_memLayer);
  _memLayer = L.layerGroup().addTo(_memMap);
  const pts = [];
  for (const e of withPos) {
    const ll = [e.pos.lat, e.pos.lon];
    pts.push(ll);
    L.circleMarker(ll, { radius: 5, color: tokens().accent, weight: 2, fillOpacity: .5 })
      .bindTooltip(e.when, { direction: 'top' })
      .addTo(_memLayer);
    // The accuracy, drawn rather than only written. A point the app is sure
    // of and one it is not look identical as a dot.
    if (Number.isFinite(e.pos.noyaktighet) && e.pos.noyaktighet > 0) {
      L.circle(ll, { radius: e.pos.noyaktighet, color: tokens().accent,
        weight: 1, opacity: .35, fillOpacity: .05 }).addTo(_memLayer);
    }
  }
  ramme(_memMap, L.latLngBounds(pts), ZOOM.REISE);
}

export function initMemory() {
  const cb = document.getElementById('mem-consent');
  if (cb) cb.addEventListener('change', () => {
    saveConsent(cb.checked);
    // Turning it off EMPTIES the log. Leaving it sitting there unused would
    // mean the app still holds a week of positions after being told not to.
    if (!cb.checked) clearEvents();
    // Og turopptakene: de bærer posisjoner, samme regel (v1.218.20).
    if (!cb.checked) glemTuropptak();
    renderMemory();
  });
  /* KNAPPEN SIER «SLETT ALT APPEN HUSKER», OG DET ER ABSOLUTT.
   *
   * Den kalte bare `clearEvents()`, som rører `t.events` alene — så fem
   * destinasjoner ble stående igjen etter at noen hadde bedt appen glemme
   * alt. Destinasjoner er det mest avslørende appen holder på: en rute sier
   * hvor du pleier å reise fra, et gråmal sier hvor du skulle.
   *
   * BRYTEREN over gjør det ikke, og det er med vilje. «Hva appen husker» er
   * den sju døgns loggen; å slå den av tømmer loggen. Denne knappen sier
   * noe bredere, og da skal den gjøre noe bredere. */
  const clr = document.getElementById('mem-clear');
  if (clr) clr.addEventListener('click', () => {
    clearEvents();
    clearRecentDests();
    slettFortsett();   // «fortsett utflukten» (kortlevd) hører også til det appen husker
    /* OG REISEHISTORIKKEN. Den sto igjen.
     *
     * Knappen sier «slett alt appen husker», og `t.freqArr`/`t.freqDep` er
     * nettopp det: hvor du har reist fra og til, og hvor ofte. Den overlevde
     * en knapp som lover det motsatte — funnet da `glemSted` ble skrevet for
     * å kunne fjerne ÉN oppføring, og «alt» viste seg å være mindre enn én.
     *
     * Gjennom `glemAlleSteder`, så nøkkelen fortsatt har én eier: fila den
     * bor i sier selv at to lesere i to filer er feilformen. */
    glemAlleSteder();
    /* OG VANEHISTORIKKEN. Den sto også igjen — tredje gang denne knappen
     * lover mer enn den gjør. `t.smartHist` er det mest avslørende av de
     * tre: destinasjon, avreisested, ukedag, klokkeslett OG koordinater,
     * uten noe vindu i det hele tatt. Loggen ved siden av tømmes etter sju
     * døgn; denne ble aldri tømt av noe annet enn å slette hele profilen. */
    glemVaner();
    glemFolder();
    // Og knappebruken: «alt» betyr alt.
    glemKnappebruk();
    // Og linjene du har bekreftet (v1.218.19).
    glemLinjeSvar();
    glemNesteSvar();
    glemProfil(); slettFikstakt(); slettDrift();
    // Og turopptakene (v1.218.20).
    glemTuropptak();
    renderMemory();
  });
  const kbClr = document.getElementById('kb-clear');
  if (kbClr) kbClr.addEventListener('click', () => { glemKnappebruk(); renderMemory(); });
  const kbCopy = document.getElementById('kb-copy');
  if (kbCopy) kbCopy.addEventListener('click', () => {
    const tekst = rangeringTekst(rangering(Date.now()));
    const ferdig = () => { kbCopy.textContent = 'kopiert'; setTimeout(() => { kbCopy.textContent = 'kopier som tekst'; }, 1500); };
    try { navigator.clipboard.writeText(tekst).then(ferdig, () => {}); } catch { /* ingen utklippstavle */ }
  });
}

/**
 * Knappebruken, rangert fra mest til minst trykket. Hele lista, fordi alt som
 * lagres skal vises. Knapper som er vist men aldri trykket, står for seg:
 * de er kandidatene til å flyttes lenger unna.
 */
export function knappebrukHtml(liste) {
  if (!liste.length) {
    return '<div class="mem-empty">Ingen knapper talt ennå. Hver knapp telles når du trykker '
      + 'på den, og hver gang den står på skjermen du åpner.</div>';
  }
  const brukt = liste.filter(r => r.trykk > 0);
  const aldri = liste.filter(r => r.trykk === 0);
  const pst = r => (r.andel == null ? '—' : Math.round(r.andel * 100) + ' %');
  const rad = (r, i) => '<tr><td class="kb-nr">' + (i + 1) + '</td><td class="kb-knapp">' + esc(r.knapp)
    + '</td><td class="kb-skjerm">' + esc(r.skjerm) + '</td><td class="kb-n">' + r.trykk
    + '</td><td class="kb-n">' + r.vist + '</td><td class="kb-n">' + pst(r) + '</td></tr>';
  const tabell = (rows, start) => '<table class="kb-tab"><thead><tr><th>#</th><th>knapp</th><th>skjerm</th>'
    + '<th>trykk</th><th>vist</th><th>andel</th></tr></thead><tbody>' + rows.map((r, i) => rad(r, i + start)).join('') + '</tbody></table>';
  return '<div class="kb-sub">mest brukt</div>' + (brukt.length ? tabell(brukt, 0) : '<div class="mem-empty">ingen trykk ennå</div>')
    + (aldri.length ? '<div class="kb-sub">vist, men aldri trykket</div>' + tabell(aldri, brukt.length) : '');
}

function _renderKnappebruk() {
  const el = document.getElementById('kb-list');
  const liste = rangering(Date.now());
  if (el) el.innerHTML = knappebrukHtml(liste);
  // Antallet i overskriften, så det synes uten å folde ut (v1.218.34).
  const n = document.getElementById('kb-antall');
  if (n) n.textContent = liste.length ? ' · ' + liste.length + (liste.length === 1 ? ' knapp' : ' knapper') : '';
  // Ingenting å slette: ingen slettknapp.
  const clr = document.getElementById('kb-clear');
  if (clr) clr.hidden = !liste.length;
}

/** Linja om hva som er i bruk (v1.218.46). Ren, så den prøves uten DOM. */
export function testPosStatus(t) {
  return t ? 'I bruk: <b>' + esc(t.navn) + '</b>. GPS er av.' : 'Av. Appen bruker GPS.';
}

let _tpTimer = null;
function _velgTestPos(p) {
  brukTestPos(p);
  oppdaterTestStripe();
  _renderTestPos();
  window._onTestPos && window._onTestPos();
}
function _renderTestPos() {
  const st = document.getElementById('testpos-status');
  if (!st) return;
  const t = hentTestPos();
  st.innerHTML = testPosStatus(t);
  const av = document.getElementById('testpos-av');
  if (av) av.hidden = !t;
  const faste = document.getElementById('testpos-faste');
  if (faste) {
    faste.innerHTML = TEST_STEDER.map((p, i) => '<button type="button" data-i="' + i + '"'
      + (t && t.navn === p.navn ? ' class="aktiv"' : '') + '>' + esc(p.navn) + '</button>').join('');
    faste.querySelectorAll('button').forEach(b => b.addEventListener('click', () => _velgTestPos(TEST_STEDER[+b.dataset.i])));
  }
  if (av && !av._bundet) { av._bundet = true; av.addEventListener('click', () => _velgTestPos(null)); }
  const sok = document.getElementById('testpos-sok');
  if (sok && !sok._bundet) {
    sok._bundet = true;
    sok.addEventListener('input', () => {
      const q = sok.value.trim();
      const sugg = document.getElementById('testpos-sugg');
      if (_tpTimer) clearTimeout(_tpTimer);
      if (!sugg) return;
      if (q.length < 2) { sugg.hidden = true; sugg.innerHTML = ''; return; }
      _tpTimer = setTimeout(() => {
        geocodePlace(q).then(results => {
          sugg.innerHTML = '';
          if (!results.length) { sugg.hidden = true; return; }
          results.slice(0, 6).forEach(r => sugg.appendChild(makeSuggBtn(r.label, r.category || [], () => {
            sok.value = ''; sugg.hidden = true; sugg.innerHTML = '';
            _velgTestPos({ navn: r.label, lat: r.lat, lon: r.lon });
          })));
          sugg.hidden = false;
        }).catch(() => {});
      }, 250);
    });
  }
}

/* INNSTILLINGER SVARER MED EN GANG (v1.218.249). Rapportert: «knappen for
   Innstillinger blitt veldig treg eller ikke responsiv.» Minnet (turer,
   knappebruk, minnekartet) vokser med det som er lagret på telefonen og ble
   tegnet før skjermen kom fram. Nå: valgene først, minnet i neste runde, og
   tiden logges når den er lang — så det kan måles på telefonen. */
export const PREFS_TREG_MS = 150;
export function showPrefs() {
  const t0 = _nå();
  _highlightPrefs();
  _renderTestPos();
  const t1 = _nå();
  setTimeout(() => {
    const t2 = _nå();
    try { renderMemory(); } finally {
      const minne = Math.round(_nå() - t2), valg = Math.round(t1 - t0);
      if (minne + valg > PREFS_TREG_MS && window._logMsg) window._logMsg('innstillinger: valg ' + valg + ' ms · minne ' + minne + ' ms', 'warn');
    }
  }, 0);
}
const _nå = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

export function applyRoute() {
  const ns = state.nearestStation;
  const dep = document.getElementById('set-dep').value.trim();
  const arr = document.getElementById('set-arr').value.trim();
  const errEl = document.getElementById('set-error');
  if (!dep || !arr) {
    errEl.textContent = !dep ? 'Fyll inn avgangssted.' : 'Fyll inn destinasjon.';
    errEl.style.display = 'block';
    return false;
  }
  if (stopKey(dep) === stopKey(arr)) {
    errEl.textContent = 'Fra og til kan ikke være samme stasjon.';
    errEl.style.display = 'block';
    return false;
  }

  // Through stopKey: this asks nearStopMatch's question — «is the stop you
  // typed the one we are standing at» — and asked it with a raw lowercase
  // compare, so «Ryen» typed against «Ryen T» measured from GPS said no and
  // the route was saved without an id at all.
  const depMatchesGps = !!ns && stopKey(ns.name) === stopKey(dep);
  const depNearby = !depMatchesGps
    && findStop(state.nearestStations, { name: dep });
  const depEntry = _depStopIds.get(dep);
  const depId  = depMatchesGps ? ns.id   : (depNearby ? depNearby.id  : (depEntry ? depEntry.id  : null));
  const depLat = depMatchesGps ? ns.lat  : (depNearby ? depNearby.lat : (depEntry ? depEntry.lat : null));
  const depLon = depMatchesGps ? ns.lon  : (depNearby ? depNearby.lon : (depEntry ? depEntry.lon : null));

  const arrEntry = _arrStopIds.get(arr);
  const arrId  = arrEntry ? arrEntry.id  : null;
  const arrLat = arrEntry ? arrEntry.lat : null;
  const arrLon = arrEntry ? arrEntry.lon : null;

  const viaRaw = (document.getElementById('set-via') || {}).value;
  const via = (viaRaw && viaRaw.trim()) || null;
  const viaEntry = via ? _viaStopIds.get(via) : null;
  const viaId = viaEntry ? viaEntry.id : null;

  setActiveRoute({
    key: 'custom-out',
    from: dep,
    to:   arr,
    stopId:   depId,
    toStopId: arrId,
    filter:   null,
    geo:      depId ? null : dep,
    toGeo:    (arrId || arrLat) ? null : arr,
    line:     null,
    via:      via || null,
    viaStopId: viaId || null,
    viaGeo:   (via && !viaId) ? via : null,
    // Bare med et via-stopp: uten via finnes det ingenting å vise «også».
    viaOgså:  !!(via && (document.getElementById('set-via-ogsa') || {}).checked),
    _fromLat: depLat,
    _fromLon: depLon,
    _toLat:   arrLat,
    _toLon:   arrLon,
  }, { chosen: true });
  saveDep(dep);
  saveDest(arr);
  saveVia(via);
  return true;
}

export function applyRouteFromState(arr) {
  const ns = state.nearestStation;
  if (!arr) return false;
  const savedDep = loadDep();
  const dep = savedDep || (ns ? ns.name : null);
  if (!dep) return false;
  // Through stopKey: this asks nearStopMatch's question — «is the stop you
  // typed the one we are standing at» — and asked it with a raw lowercase
  // compare, so «Ryen» typed against «Ryen T» measured from GPS said no and
  // the route was saved without an id at all.
  const depMatchesGps = !!ns && stopKey(ns.name) === stopKey(dep);
  const depNearby = !depMatchesGps
    && findStop(state.nearestStations, { name: dep });
  const depId  = depMatchesGps ? ns.id   : (depNearby ? depNearby.id  : null);
  const depLat = depMatchesGps ? ns.lat  : (depNearby ? depNearby.lat : null);
  const depLon = depMatchesGps ? ns.lon  : (depNearby ? depNearby.lon : null);
  setActiveRoute({
    key: 'custom-out',
    from: dep,
    to:   arr,
    stopId:   depId,
    toStopId: null,
    filter:   null,
    geo:      depId ? null : dep,
    toGeo:    arr,
    line:     null,
    _fromLat: depLat,
    _fromLon: depLon,
    // No `chosen`: this rebuilds an already-chosen route at startup, and
    // trackPlace increments — counting every launch would crown the last
    // route used as the most used.
  });
  return true;
}

// The keys, the store and trackPlace live in api/usage.js — one home, because
// auto-reise now ranks the nearby stops by these same counts. Re-exported so
// the rest of the app keeps importing it from where it always has.
export { trackPlace };

function _renderFreqRow(elId, role) {
  const el = document.getElementById(elId);
  if (!el) return;
  const list = loadFreq(role).slice(0, 4);
  if (!list.length) { el.style.display = 'none'; return; }
  el.style.display = 'flex';
  el.innerHTML = list.map(p =>
    '<button class="freq-pill" data-name="' + esc(p.name) + '" aria-label="' + esc(p.name) + '">'
    + esc(p.name) + '</button>'
  ).join('');
  el.querySelectorAll('.freq-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      const inp = document.getElementById(role === 'dep' ? 'set-dep' : 'set-arr');
      if (inp) {
        inp.value = btn.dataset.name;
        syncClear(inp.id, inp.id + '-clear');
        const entry = list.find(p => p.name === btn.dataset.name);
        if (entry && entry.lat) {
          const map = role === 'dep' ? _depStopIds : _arrStopIds;
          map.set(entry.name, { id: entry.stopId, lat: entry.lat, lon: entry.lon });
          if (role === 'arr' && entry.lat) _showDestPreview(entry.lat, entry.lon);
        }
        const other = document.getElementById(role === 'dep' ? 'set-arr' : 'set-dep');
        if (other && !other.value) other.focus();
      }
    });
  });
}

/**
 * Make the route form agree with the route that is actually running.
 *
 * saveDep/saveDest were written from exactly two places — «bruk rute» and the
 * deep link. Picking a favourite or reversing set config.dirs and started the
 * board, so the live route was right, while t.dep/t.dest still held whatever
 * was last typed. Open «velg rute» after either and the fields showed the old
 * route — and pressing «bruk rute» put it back.
 *
 * Lives here because this file owns the keys.
 */
/**
 * Set the route the board is showing — everywhere, and durably.
 *
 * config.dirs[2] is assigned from six places, and each had to remember the
 * same four things: the route, the index, the form fields, and (now) storing
 * it. Two of them forgot the fields in v1.33.0. Storing would have been
 * forgotten just as reliably, so there is one door instead of six.
 */
export function setActiveRoute(dir, opts) {
  if (!dir) return;
  config.dirs[2] = dir;
  state.dIdx = 2;
  storage.set(config.storage.dir, '2');
  saveActiveRoute(dir);
  syncRouteFields(dir);
  if (opts && opts.chosen) {
    _recordChoice(dir);
    // A route the reader picked themselves stands for the rest of the day.
    // An automatic switch that overrides a deliberate choice is worse than no
    // automatic switch — so the one door that knows a choice happened is the
    // one place to say so.
    const r = loadReturn();
    if (r && returnWindow(r, Date.now()).active) skipToday(Date.now());
  }
}

/**
 * A human just picked this route, so it counts as use.
 *
 * trackPlace feeds the autocomplete's frequent places and recordSmartTrip
 * feeds the prediction engine. They were two parallel mechanisms with
 * different holes: favourites recorded only the second, and «reis dit» and
 * the ⇄ swap recorded neither. Autocomplete therefore never learned anything
 * from the routes people reach for most.
 *
 * Opt-in rather than automatic, because three callers must NOT count:
 * restoring at startup and applyRouteFromState are the same already-chosen
 * route arriving again — and trackPlace increments a counter, so counting
 * every launch would crown whatever you used last as your "most used". The
 * smart engine applying its own prediction must not count either, or the
 * prediction feeds itself.
 *
 * Arguments come off the route rather than being reassembled per call site.
 * That reassembly is how the two drifted apart in the first place.
 */
function _recordChoice(dir) {
  noterRuteValg(dir);   // ruteparet, for Hjems «Nylige» (egen logg, merket «åpnet»; ikke en reise)
  trackPlace('dep', dir.from, { lat: dir._fromLat, lon: dir._fromLon, stopId: dir.stopId || null });
  trackPlace('arr', dir.to,   { lat: dir._toLat,   lon: dir._toLon,   stopId: dir.toStopId || null });
  /* ET VALG ER IKKE EN REISE (v1.202.0). Her sto `recordSmartTrip` og
   * `logEvent('reise')`, så hvert trykk som åpnet tavla ble talt som en tur
   * — «tatt 28 ganger» om noe du hadde SETT 28 ganger. Begge bor nå i
   * `registrerReise`, kalt der en reise faktisk starter. Stedene du velger
   * telles fortsatt over: det er et annet faktum, med et annet navn. */
}

/**
 * The whole route, kept.
 *
 * Only t.dep/t.dest were stored, so applyRouteFromState rebuilt the route
 * from two names on every start: toStopId was always dropped, coordinates
 * with it, and stopId survived only if the name happened to match your
 * nearest station. Measured against a favourite pointing at a venue, the
 * destination came back as different coordinates under the same label — the
 * app planned somewhere else and said nothing. It also cost four geocoder
 * requests per cold start to re-derive what was already known.
 *
 * `filter` is null on every dirs[2] assignment, so this serialises cleanly;
 * the RegExp fields config.js warns about belong to the two neutral dirs.
 */
export function saveActiveRoute(dir) {
  try { storage.set(config.storage.route, JSON.stringify(dir)); } catch { /* ignore */ }
}

export function loadActiveRoute() {
  try {
    const v = storage.get(config.storage.route);
    if (!v) return null;
    const d = JSON.parse(v);
    // A route without both ends cannot be shown; fall back rather than throw
    // a half-route at the board.
    return (d && d.from && d.to) ? d : null;
  } catch { return null; }
}

export function syncRouteFields(dir) {
  if (!dir) return;
  if (dir.from) saveDep(dir.from);
  if (dir.to) saveDest(dir.to);
  // favToDir carries no via, so an old one would otherwise stay behind and
  // reappear the next time the form is used.
  saveVia(dir.via || null);
}

export function loadDest() {
  return storage.get(DEST_KEY) || null;
}

export function saveDest(arr) {
  storage.set(DEST_KEY, arr);
}

export function loadDep() {
  return storage.get(DEP_KEY) || null;
}

export function saveDep(name) {
  storage.set(DEP_KEY, name);
}

export function loadVia() {
  return storage.get(VIA_KEY) || null;
}

function saveVia(v) {
  if (v) storage.set(VIA_KEY, v); else storage.remove(VIA_KEY);
}

function clearVia() {
  storage.remove(VIA_KEY);
}

function _renderProfileSwitcherInto(el, addInputId, addOkId, newWrapId) {
  if (!el) return;
  const profiles = listProfiles();
  const active   = getActiveProfile();

  el.innerHTML = '<div class="profile-row">'
    + profiles.map(p =>
        '<button class="profile-pill' + (p === active ? ' active' : '') + '" data-profile="' + p + '">'
        + p
        + (p !== 'default' && p !== active
          ? ' <span class="profile-del" data-del="' + p + '">&times;</span>'
          : '')
        + '</button>'
      ).join('')
    + '<button class="profile-pill profile-add" data-add="1">+ ny</button>'
    + '</div>'
    + '<div id="' + newWrapId + '" style="display:none;margin-top:8px">'
    + '<input id="' + addInputId + '" class="set-input" placeholder="profilnavn" maxlength="20" style="width:140px">'
    + '<button class="pref-btn" id="' + addOkId + '" style="margin-left:8px">OK</button>'
    + '</div>';

  el.querySelectorAll('.profile-pill[data-profile]').forEach(btn => {
    btn.addEventListener('click', e => {
      if (e.target.dataset.del) return;
      if (btn.dataset.profile !== active) switchProfile(btn.dataset.profile);
    });
  });

  el.querySelectorAll('.profile-del').forEach(span => {
    span.addEventListener('click', e => {
      e.stopPropagation();
      deleteProfile(span.dataset.del);
    });
  });

  el.querySelector('[data-add]').addEventListener('click', () => {
    const wrap = document.getElementById(newWrapId);
    if (wrap) { wrap.style.display = 'block'; document.getElementById(addInputId).focus(); }
  });

  document.getElementById(addOkId).addEventListener('click', () => {
    const inp = document.getElementById(addInputId);
    const name = (inp && inp.value.trim().replace(/[^a-zA-Z0-9_-]/g, '')) || '';
    if (!name) return;
    createProfile(name);
    switchProfile(name);
  });
}

export function renderProfileSwitcher() {
  _renderProfileSwitcherInto(
    document.getElementById('profile-switcher'),
    'profile-new-input', 'profile-new-ok', 'profile-new-wrap',
  );
}

export function renderBoardProfileSwitcher() {
  _renderProfileSwitcherInto(
    document.getElementById('board-profile-switcher'),
    'board-profile-new-input', 'board-profile-new-ok', 'board-profile-new-wrap',
  );
}

export function loadCustomRoute() {}
