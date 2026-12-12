import L from 'leaflet';
import { ZOOM, ramme } from '../ui/kartRamme.js';
import { setActiveRoute } from './settings.js';
import { createMap, userDot } from '../ui/map.js';
import { state } from '../state.js';
import { besteStoppNå } from '../besteStopp.js';
import { fetchNearbyPlaces, timeCategory, PLACE_CATS } from '../api/places.js';
import { fetchWeather } from '../api/weather.js';
import { saveWeekendMode } from '../geo.js';
import { geocodePlace } from '../api/entur.js';
import config from '../config.js';
import { show, updateHeader } from '../ui/nav.js';
import { bindPlaceInput } from '../ui/suggest.js';
import { esc, venueDetailHtml } from '../ui/fmt.js';
import { hvorErDu } from '../geo.js';  // ett navn for «hvor du er» (v1.218.428)

const HANDEL = { label: 'handel', emoji: '🛍', amenities: 'commercial.clothing,commercial.shoes,commercial.sport,commercial.books,commercial.electronics,commercial.shopping_mall,commercial.department_store,commercial.gift,commercial.jewelry' };
const LEISURE_CATS = [...PLACE_CATS, HANDEL];
const RADII = [500, 1000, 2000, 5000];

let _catIdx    = null;   // null = auto via timeCategory()
let _venues    = null;
let _loading   = false;
let _weather   = null;
let _expanded  = null;   // expanded venue card index
let _locOvr    = null;   // { lat, lon, label } — user-set position override
let _radius    = 1000;   // metres
let _venueReqId = 0;     // guards against stale fetchNearbyPlaces responses
let _anchorKey = '';     // which point the loaded venues are about

// Where this screen is drawn, and what it is drawn ABOUT.
//
// «Utforsk» used to mean this browser, anchored to the GPS dot. It now means
// finding journeys, and the places became a folded section under the answer
// — about the DESTINATION, which is the point a reader who has just found a
// journey to Kongsberg is asking about. Nothing was deleted to make room;
// the browser takes its point from outside instead of reading hvorErDu().gps.
let _mountId = 'v-leisure';
let _embedded = false;
let _anchorLabel = null;
let _anchor = null;      // the point the section is about, decided once

// Map state
let _lMap         = null;
let _leiUserMoved = false;
let _venueMarkers = [];
let _userMarker   = null;

export function renderLeisure(opts) {
  const o = opts || {};
  _mountId = o.mountId || 'v-leisure';
  _embedded = !!o.mountId;
  _anchorLabel = o.label || null;

  const el = document.getElementById(_mountId);
  if (!el) return;

  _destroyLeisureMap();

  const pos = o.pos || _locOvr || hvorErDu().gps;
  _anchor = pos;

  // The anchor moved, so what is loaded is about somewhere else. Showing it
  // under a new heading would be the «relevant, not just right» failure: a
  // true list of cafés, next to the name of a different town.
  const key = pos ? pos.lat.toFixed(4) + ',' + pos.lon.toFixed(4) : '';
  if (key !== _anchorKey) {
    _anchorKey = key;
    _venues = null;
    _weather = null;
    _expanded = null;
  }

  el.innerHTML = _buildHtml(pos);
  _attachListeners(el, pos);
  _initLeisureMap(pos);

  if (pos && !_venues && !_loading) _loadVenues(_activeCat(), pos);
  if (pos && !_weather) {
    fetchWeather(pos.lat, pos.lon)
      .then(w => { _weather = w; _updateWeatherEl(); })
      .catch(() => {});
  }
}

/** The places browser, as a section of another screen, about a given point. */
export function renderPlaces(mountId, pos, label) {
  return renderLeisure({ mountId, pos, label });
}

function _activeCat() {
  if (_catIdx !== null) return LEISURE_CATS[_catIdx];
  const tc = timeCategory();
  return LEISURE_CATS.find(c => c.label === tc.label) || LEISURE_CATS[1];
}

function _locLabel(pos) {
  if (_anchorLabel) return _anchorLabel;
  if (_locOvr) return _locOvr.label;
  if (pos) return (besteStoppNå() && besteStoppNå().name) || 'GPS posisjon';
  return 'søk etter sted';
}

function _buildHtml(pos) {
  const act = _activeCat();
  const label = _locLabel(pos);

  const wHtml = _weather
    ? '<div class="lei-weather" id="lei-weather">'
      + _weather.icon + ' ' + _weather.temp + '°'
      + (_weather.advice ? ' · ' + _weather.advice : '') + '</div>'
    : '<div class="lei-weather" id="lei-weather"></div>';

  const searchOpen = !pos;
  const locHtml = '<div class="lei-loc-bar">'
    + '<span class="lei-loc-dot">📍</span>'
    + '<span class="lei-loc-label" id="lei-loc-label">' + label + '</span>'
    + '<button class="lei-loc-edit-btn" id="lei-loc-edit-btn">endre</button>'
    + '</div>'
    + '<div class="lei-loc-search" id="lei-loc-search"' + (searchOpen ? '' : ' style="display:none"') + '>'
    + '<input id="lei-loc-input" type="text" placeholder="f.eks. Grünerløkka, Oslo"'
    + ' autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">'
    + '<div id="lei-loc-sugg" class="stop-sugg" hidden></div>'
    + '</div>';

  const radiusHtml = '<div class="lei-radius-row">'
    + RADII.map(r => {
        const lbl = r >= 1000 ? (r / 1000) + ' km' : r + ' m';
        return '<button class="lei-radius-btn' + (r === _radius ? ' active' : '') + '" data-r="' + r + '">' + lbl + '</button>';
      }).join('')
    + '</div>';

  const pills = LEISURE_CATS.map((c, i) => {
    const on = _catIdx !== null ? i === _catIdx : c.label === act.label;
    return '<button class="lei-cat-btn' + (on ? ' active' : '') + '" data-idx="' + i + '">'
      + c.emoji + ' ' + c.label + '</button>';
  }).join('');

  let venuesHtml;
  if (!pos) {
    venuesHtml = '<div class="lei-loading">Velg et sted for å se steder i nærheten.</div>';
  } else if (_loading) {
    venuesHtml = '<div class="lei-loading">laster steder…</div>';
  } else if (_venues !== null) {
    venuesHtml = _venues.length
      ? _venues.map((v, i) => _cardHtml(v, i)).join('')
      : '<div class="lei-loading">Ingen steder funnet i nærheten.</div>';
  } else {
    venuesHtml = '<div class="lei-loading">laster steder…</div>';
  }

  const header = _embedded ? '' : ('<div class="lei-header">'
    + '<div class="lei-title">Utforsk</div>'
    // «← pendler» er tatt bort (v1.218.418, bestilt); «← reise» står bare når en reise pågår.
    + (state.jny ? '<button class="lei-mode-btn" id="lei-commute-btn">← reise</button>' : '')
    + '</div>');
  return header
    + wHtml
    + locHtml
    + radiusHtml
    + '<div class="lei-map-wrap"><div id="lei-map"></div></div>'
    + '<div class="lei-cats">' + pills + '</div>'
    + '<div id="lei-venues">' + venuesHtml + '</div>';
}

function _attachListeners(el, pos) {
  const commuteBtn = document.getElementById('lei-commute-btn');
  if (commuteBtn) commuteBtn.addEventListener('click', () => {
    _destroyLeisureMap();
    // Navigation only. This used to clear weekend mode on the way out — and
    // only when no journey was running, so whether leaving this screen
    // changed which screen the app opens on depended on something unrelated.
    // That choice lives in innstillinger under «appen åpner på».
    if (state.jny) {
      show('v-track');
    } else {
      show('v-board');
      window._startBoard && window._startBoard();
    }
  });

  document.getElementById('lei-loc-edit-btn').addEventListener('click', () => {
    const search = document.getElementById('lei-loc-search');
    if (!search) return;
    const open = search.style.display !== 'none';
    search.style.display = open ? 'none' : 'block';
    if (!open) {
      const inp = document.getElementById('lei-loc-input');
      if (inp) { inp.value = ''; inp.focus(); }
    }
  });

  _attachLocInput(el);

  el.querySelectorAll('.lei-radius-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const r = Number(btn.dataset.r);
      if (r === _radius) return;
      _radius = r;
      el.querySelectorAll('.lei-radius-btn').forEach(b =>
        b.classList.toggle('active', Number(b.dataset.r) === r));
      _venues = null;
      _expanded = null;
      const p = _anchor;
      if (p) _loadVenues(_activeCat(), p);
    });
  });

  el.querySelectorAll('.lei-cat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      if (_catIdx === idx) return;
      _catIdx = idx;
      _venues = null;
      _expanded = null;
      el.querySelectorAll('.lei-cat-btn').forEach(b =>
        b.classList.toggle('active', Number(b.dataset.idx) === idx));
      const venEl = document.getElementById('lei-venues');
      if (venEl) venEl.innerHTML = '<div class="lei-loading">laster steder…</div>';
      _clearVenueMarkers();
      const p = _anchor;
      if (p) _loadVenues(LEISURE_CATS[idx], p);
    });
  });

  _attachVenueListeners(el);
}

function _attachLocInput(el) {
  // One suggestion loop, in ui/suggest.js. This function used to hold its
  // own debounce, its own five-result slice and its own blur delay; the
  // route form holds a second copy, and «Utforsk» would have been a third.
  bindPlaceInput(
    document.getElementById('lei-loc-input'),
    document.getElementById('lei-loc-sugg'),
    q => geocodePlace(q),
    r => {
      _locOvr = { lat: r.lat, lon: r.lon, label: r.label };
      _venues = null;
      _weather = null;
      renderLeisure();  // full re-render: new pos, new weather, new venues
    },
  );
}

function _attachVenueListeners(el) {
  const venEl = document.getElementById('lei-venues');
  if (!venEl) return;

  venEl.querySelectorAll('.lei-venue-card').forEach(card => {
    card.addEventListener('click', e => {
      if (e.target.closest('.lei-reis-btn')) return;
      const idx = Number(card.dataset.idx);
      _expanded = (_expanded === idx) ? null : idx;
      _reRenderVenues(el);
      _updateLeisureMarkers(_anchor);
      if (_expanded !== null && _lMap && _venues && _venues[_expanded]) {
        const v = _venues[_expanded];
        _lMap.panTo([v.lat, v.lon]);
      }
    });
  });

  venEl.querySelectorAll('.lei-reis-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const v = _venues && _venues[Number(btn.dataset.idx)];
      if (v) _reisDit(v);
    });
  });
}

function _reRenderVenues(el) {
  const venEl = document.getElementById('lei-venues');
  if (!venEl || !_venues) return;
  venEl.innerHTML = _venues.length
    ? _venues.map((v, i) => _cardHtml(v, i)).join('')
    : '<div class="lei-loading">Ingen steder funnet i nærheten.</div>';
  const root = el || document.getElementById('v-leisure');
  if (root) _attachVenueListeners(root);
}

function _cardHtml(v, i) {
  const dist = v.dist < 1000 ? v.dist + ' m' : (v.dist / 1000).toFixed(1) + ' km';
  const hoursHtml = v.hours
    ? '<span class="lei-venue-hours ' + (v.hours.isOpen ? 'open' : 'closed') + '">'
      + v.hours.label + '</span>'
    : '';
  const expandedHtml = _expanded === i
    ? '<div class="lei-venue-expanded">'
      + '<div class="lei-venue-type">' + v.emoji + ' ' + esc(v.type) + '</div>'
      + venueDetailHtml(v)
      + (v.address ? '<div class="lei-venue-addr">' + esc(v.address) + '</div>' : '')
      + (v.website
        ? '<a class="lei-venue-link" href="' + esc(v.website) + '" target="_blank" rel="noopener noreferrer">nettside →</a>'
        : '')
      + '<button class="lei-reis-btn" data-idx="' + i + '">Reis dit →</button>'
      + '</div>'
    : '';
  const isActive = _expanded === i;
  return '<div class="lei-venue-card' + (isActive ? ' active' : '') + '" data-idx="' + i + '">'
    + '<div class="lei-venue-row">'
    + '<span class="lei-venue-emoji">' + v.emoji + '</span>'
    + '<span class="lei-venue-name">' + esc(v.name) + '</span>'
    + hoursHtml
    + '<span class="lei-venue-dist">' + dist + '</span>'
    + '</div>'
    + expandedHtml
    + '</div>';
}

function _reisDit(venue) {
  const ns = besteStoppNå();
  // DELIBERATELY not `_anchor`. The section may be about the far end of a
  // journey, but «reis dit» plans from where the reader actually is.
  const pos = _locOvr || hvorErDu().gps;
  setActiveRoute({
    key: 'custom-out',
    from: ns ? ns.name : (_locOvr ? _locOvr.label : 'Min posisjon'),
    to: venue.name,
    stopId: null,
    toStopId: null,
    filter: null,
    geo: null,
    toGeo: null,
    line: null,
    _fromLat: ns ? ns.lat : (pos ? pos.lat : null),
    _fromLon: ns ? ns.lon : (pos ? pos.lon : null),
    _toLat: venue.lat,
    _toLon: venue.lon,
  }, { chosen: true });
  updateHeader();
  _destroyLeisureMap();
  saveWeekendMode(false);
  show('v-board');
  window._startBoard && window._startBoard();
}

function _updateWeatherEl() {
  const el = document.getElementById('lei-weather');
  if (!el || !_weather) return;
  el.textContent = _weather.icon + ' ' + _weather.temp + '°'
    + (_weather.advice ? ' · ' + _weather.advice : '');
}

function _loadVenues(cat, pos) {
  _loading = true;
  const reqId = ++_venueReqId;
  const venEl = document.getElementById('lei-venues');
  if (venEl) venEl.innerHTML = '<div class="lei-loading">laster steder…</div>';

  fetchNearbyPlaces(pos.lat, pos.lon, cat.amenities, 8, _radius)
    .then(places => {
      if (reqId !== _venueReqId) return;
      _venues = places;
      _loading = false;
      const el = document.getElementById('v-leisure');
      const vEl = document.getElementById('lei-venues');
      if (!vEl || !el) return;
      vEl.innerHTML = places.length
        ? places.map((v, i) => _cardHtml(v, i)).join('')
        : '<div class="lei-loading">Ingen steder funnet i nærheten.</div>';
      _attachVenueListeners(el);
      _updateLeisureMarkers(pos);
    })
    .catch(() => {
      if (reqId !== _venueReqId) return;
      _loading = false;
      const vEl = document.getElementById('lei-venues');
      if (vEl) vEl.innerHTML = '<div class="lei-loading">Kunne ikke laste steder.</div>';
    });
}

// ── Map helpers ──────────────────────────────────────────────────────────────

function _initLeisureMap(pos) {
  const el = document.getElementById('lei-map');
  if (!el) return;

  _leiUserMoved = false;
  // `zoom: false` sto her, mens linja under lytter på at du drar og kniper og
  // verner om det. Knappene sier nå det samme som koden gjør. Issue #397.
  _lMap = createMap(el);
  _lMap.on('dragstart zoomstart', () => { _leiUserMoved = true; });

  if (pos) {
    _lMap.setView([pos.lat, pos.lon], ZOOM.REISE);
    _userMarker = userDot(_lMap, pos);
  }

  if (_venues && _venues.length) _updateLeisureMarkers(pos);
}

function _clearVenueMarkers() {
  _venueMarkers.forEach(m => { try { m.remove(); } catch (_) {} });
  _venueMarkers = [];
}

function _updateLeisureMarkers(pos) {
  if (!_lMap) return;
  _clearVenueMarkers();

  if (pos) {
    if (_userMarker) {
      _userMarker.setLatLng([pos.lat, pos.lon]);
    } else {
      _userMarker = userDot(_lMap, pos);
    }
  }

  if (!_venues || !_venues.length) return;

  const bounds = pos ? [[pos.lat, pos.lon]] : [];

  _venues.forEach((v, i) => {
    const isExpanded = _expanded === i;
    const isOpen = v.hours ? v.hours.isOpen : null;
    const color = isOpen === false ? '#9ca3af' : '#f5b840';
    const marker = L.circleMarker([v.lat, v.lon], {
      radius: isExpanded ? 10 : 7,
      color,
      fillColor: color,
      fillOpacity: isExpanded ? 1 : 0.7,
      weight: isExpanded ? 3 : 2,
    }).addTo(_lMap);

    marker.bindTooltip(v.name, {
      permanent: false,
      direction: 'top',
      className: 'lei-map-tip',
    });

    marker.on('click', () => {
      _expanded = (_expanded === i) ? null : i;
      const root = document.getElementById('v-leisure');
      _reRenderVenues(root);
      _updateLeisureMarkers(pos);
      if (_expanded !== null) {
        // Scroll the expanded card into view
        setTimeout(() => {
          const card = document.querySelector('#lei-venues [data-idx="' + i + '"]');
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 50);
      }
    });

    _venueMarkers.push(marker);
    bounds.push([v.lat, v.lon]);
  });

  // Samme vakt som tavla og reiseplanen: stedene oppdateres mens du ser på
  // kartet, og uten denne rammet det inn på nytt hver gang.
  if (!_leiUserMoved) {
    if (bounds.length > 1) {
      ramme(_lMap, bounds, ZOOM.NÆRHET);
    } else if (pos) {
      _lMap.setView([pos.lat, pos.lon], ZOOM.REISE);
    }
  }
}

function _destroyLeisureMap() {
  _clearVenueMarkers();
  _userMarker = null;
  if (_lMap) { _lMap.remove(); _lMap = null; }
}

window._renderLeisure = renderLeisure;

// `window._exploreDestination` used to live here, repointing this browser at
// a place. It now sets the JOURNEY SEARCH's destination and opens the places
// under it — the same information, one phase earlier — and lives in
// views/explore.js beside the state it sets.
