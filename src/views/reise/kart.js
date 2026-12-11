/**
 * REISE: ETT GJENNOMGÅENDE KART (Leaflet via appens createMap). Følger docs/kartregler.md:
 *  • innramming bare når TEMAET endres (`kart.tema`), aldri av en posisjonsfiks (posisjonen er ikke med i nøkkelen);
 *  • når brukeren har rørt kartet (dra/zoom), eier hen det til neste tema;
 *  • alle innrammingene går via ramme() med de navngitte zoomtrinnene (ingen egne maxZoom eller px-marginer);
 *  • prikken FLYTTES (setLatLng, tikker selv til grå), den tegnes ikke på nytt; geometrien tegnes bare på nytt når den faktisk endres.
 */
import L from 'leaflet';
import { createMap, drawRoute, drawWalk, userDot } from '../../ui/map.js';
import { ramme, marg, ZOOM } from '../../ui/kartRamme.js';
import { makeStoppEtikettIcon } from '../../ui/mapIcons.js';

const TRINN = { oversikt: ZOOM.GANG, gå: ZOOM.GANG, reise: ZOOM.REISE, bytte: ZOOM.GANG, framme: ZOOM.GANG };
/** Flater som ligger OVER kartet: statuspillene øverst og stoppetikettene som henger til høyre for prikken. Innrammingen romme dem, ellers havner stopp og deg under pillene/utenfor kanten. */
const OVERLAGG_TOPP = 90, ETIKETT_BREDDE = 150;
/** LESBART UTSNITT (v1.218.386): bestilt «kartet må være zoomet inn slik at elementene er lesbare». Rammen skal aldri zoome lenger ut enn `min`: da droppes det fjerneste punktet til resten får plass på `min` (deg + nærmeste stopp blir alltid igjen). Ren; `zoomFor(pts)` er trinnet rammen ville gitt. */
export function lesbareKartpunkter(pts, zoomFor, min) {
  const liste = pts.filter(Boolean); if (liste.length <= 2 || typeof zoomFor !== 'function') return liste;
  const [a, ...rest] = liste, d = q => (q[0] - a[0]) ** 2 + ((q[1] - a[1]) * Math.cos(a[0] * Math.PI / 180)) ** 2;
  const sortert = rest.sort((x, y) => d(x) - d(y));
  while (sortert.length > 1 && zoomFor([a, ...sortert]) < min) sortert.pop();
  return [a, ...sortert];
}
const ll = p => (p && Number.isFinite(p.lat) && Number.isFinite(p.lon) ? [p.lat, p.lon] : null);
const r4 = x => Math.round(x * 1e4) / 1e4;

/** Punktene temaet skal rommes av (ren; testes). `du` er med bare der det er en del av temaet. */
export function rammePunkter(fokus, f) {
  const du = ll(f.du), stopp = (f.stopp || []).map(ll), fra = ll(f.fra), mål = ll(f.mål);
  switch (fokus) {
    case 'gå': return [du, fra].filter(Boolean).length >= 1 ? [du, fra].filter(Boolean) : stopp.filter(Boolean).slice(0, 1);
    case 'reise': { const p = (f.formler || []).flat(); return p.length ? [p[0], p[p.length - 1]].concat(mål ? [mål] : []) : [fra, mål].filter(Boolean); }
    case 'bytte': return [fra, du].filter(Boolean);
    case 'framme': return [du, mål].filter(Boolean);
    default: return [du, ...stopp].filter(Boolean);
  }
}
/** Geometriens signatur: endres bare når stopp, rute, gange eller mål faktisk endres (ikke ved posisjonsfiks). */
export function geometriSignatur(f) { return JSON.stringify([(f.stopp || []).map(s => [r4(s.lat), r4(s.lon), (s.avg || []).map(a => [a.linje, a.min, a.radId, a.rekker || null, a.gåOm ?? null, !!a.anbefalt]), !!s.foran, !!s.mål, !!s.anbefalt, !!s.nøytral, (s.tilbud || []).map(t => [t.modus, t.gangMin ?? null])]), f.gange ? [f.gange.length, f.gange[0]] : null, (f.formler || []).map(x => x.length), f.fra ? [r4(f.fra.lat), r4(f.fra.lon)] : null, f.mål ? [r4(f.mål.lat), r4(f.mål.lon), f.mål.lapp || null] : null]); }

/** @param opt { onVelg(radId), onForan(stoppId), bunn() = høyden (px) på flaten som dekker kartets nedre del } — klikk på en stoppmarkør med avgang velger den første avgangen (ikke et temaskifte: kartet rammes ikke inn av klikket). */
export function lagReiseKart(el, opt = {}) {
  const map = createMap(el, { expandable: false, spor: false });
  const geo = L.layerGroup().addTo(map);
  let dot = null, tema = null, sig = null, eier = false, prog = false, ventRamme = false;   // ventRamme: temaet er nytt og venter på punkter å romme
  map.on('dragstart zoomstart', () => { if (!prog) eier = true; });
  const innram = (fokus, f) => { let pts = rammePunkter(fokus, f); if (fokus === 'oversikt' && map.getBoundsZoom) pts = lesbareKartpunkter(pts, q => map.getBoundsZoom(q, false, L.point ? L.point(2 * marg(map) + ETIKETT_BREDDE, 2 * marg(map) + OVERLAGG_TOPP) : undefined), ZOOM.NÆRHET); if (!pts.length) return false; prog = true; ramme(map, pts, TRINN[fokus] || ZOOM.NÆRHET, { ettPunkt: TRINN[fokus], topp: OVERLAGG_TOPP, høyre: fokus === 'oversikt' || fokus === 'gå' ? ETIKETT_BREDDE : 0, bunn: opt.bunn ? Math.max(0, opt.bunn()) : 0 }); setTimeout(() => { prog = false; }, 600); return true; };
  return {
    map,
    /** @param f kartfakta (inngang.kartFakta)  @param kart { tema, fokus } fra modellen */
    oppdater(f, kart) {
      const d = ll(f.du);
      if (d) { if (!dot) dot = userDot(map, { lat: d[0], lon: d[1] }); else dot.setLatLng({ lat: d[0], lon: d[1] }); } else if (dot) { map.removeLayer(dot); dot = null; }
      const s = geometriSignatur(f);
      if (s !== sig) {
        sig = s; geo.clearLayers();
        for (const r of f.formler || []) drawRoute(geo, r, { color: '#2563eb' });
        if (f.gange) drawWalk(geo, f.gange);
        for (const p of f.stopp || []) {
          if (!ll(p)) continue;
          if (p.nøytral) { L.circleMarker(ll(p), { radius: 4, weight: 1.5, color: '#fff', fillColor: '#64748b', fillOpacity: .85 }).bindTooltip(p.navn || '', { className: 'map-label' }).addTo(geo); continue; }   // stille stopp: ingen brikker, ingen symbol
          if (p.avg && p.avg.length) {
            const mk = L.marker(ll(p), { icon: makeStoppEtikettIcon(p), keyboard: true, title: `${p.navn || 'Stopp'}: ${p.avg.map(a => a.linje).join(', ')}` });
            if (opt.onVelg && p.avg.some(a => a.radId)) mk.on('click', e => { const b = e && e.originalEvent && e.originalEvent.target && e.originalEvent.target.closest ? e.originalEvent.target.closest('[data-rad]') : null; opt.onVelg((b && b.dataset.rad) || p.avg.find(a => a.radId).radId); });   // trykk på en brikke velger NETTOPP den avgangen; trykk ellers på stoppet velger den første
            else if (p.foran && opt.onForan) mk.on('click', () => opt.onForan(p.id));   // stopp foran på turen: åpner stoppets muligheter i flaten (ikke et temaskifte)
            mk.addTo(geo);
          } else L.circleMarker(ll(p), { radius: 6, weight: 2, color: '#fff', fillColor: '#0f766e', fillOpacity: 1 }).bindTooltip(p.navn || '', { className: 'map-label' }).addTo(geo);
        }
        if (f.fra && ll(f.fra)) L.circleMarker(ll(f.fra), { radius: 8, weight: 3, color: '#fff', fillColor: '#2563eb', fillOpacity: 1 }).bindTooltip(f.fra.navn || 'Påstigning', { className: 'map-label' }).addTo(geo);
        if (f.mål && ll(f.mål)) L.circleMarker(ll(f.mål), { radius: 8, weight: 3, color: '#fff', fillColor: '#dc2626', fillOpacity: 1 }).bindTooltip(f.mål.lapp ? (f.mål.navn || 'Mål') + ' · ' + f.mål.lapp : (f.mål.navn || 'Mål'), f.mål.lapp ? { className: 'map-label', permanent: true, direction: 'top' } : { className: 'map-label' }).addTo(geo);
      }
      if (kart.tema !== tema) { tema = kart.tema; eier = false; ventRamme = true; }
      // Innramming bare for et NYTT tema (første gang det finnes punkter å romme) og aldri over en bruker som har rørt kartet. En posisjonsfiks er ikke et tema.
      if (ventRamme && !eier && innram(kart.fokus, f)) ventRamme = false;
    },
    /** Brukeren trykket «sentrer»: eierskapet gis tilbake og kartet rammes inn igjen. */
    sentrer(f, kart) { eier = false; ventRamme = !innram(kart.fokus, f); },
    eier: () => eier,
    invalider() { setTimeout(() => map.invalidateSize(), 0); },
    fjern() { map.remove(); },
  };
}
