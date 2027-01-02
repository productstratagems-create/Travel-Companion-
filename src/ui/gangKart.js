/**
 * GANGKARTET (v1.218.839): MapLibre oppå Leaflet-kartet i Gangruta, så gatenavnene står rett vei når kartet dreier, og kartet kan vises på skrå.
 * Bare her, og lastet FØRST når det trengs (`import('maplibre-gl')`): resten av appen betaler ikke for det. Lar det seg ikke laste eller tegne innen `VENT_MS`, gir `åpneGangkart` null,
 * og Leaflet-kartet under står som det sto. Denne fila tegner bare: hvor du er, kursen, dreiingen, prikken og lappen kommer utenfra, så de to kartene sier det samme.
 */
export const VENT_MS = 8000;
/** Vinkelen når kartet vises på skrå. */
export const SKRÅ_GRADER = 55;
/** Leaflets zoom regnes i 256 px-fliser, MapLibres i 512 px. */
const ZOOM_FORSKJELL = 1;

const punkt = p => Array.isArray(p) ? [p[1], p[0]] : [p.lon, p.lat];
const samling = geometry => ({ type: 'FeatureCollection', features: geometry ? [{ type: 'Feature', properties: {}, geometry }] : [] });
/** Usikkerheten som flate (MapLibre har ingen sirkel i meter). */
export function ringFlate(pos, m) {
  if (!pos || !(m > 0)) return null;
  const k = Math.cos(pos.lat * Math.PI / 180), ring = [];
  for (let i = 0; i <= 48; i++) { const v = i / 48 * 2 * Math.PI; ring.push([pos.lon + Math.sin(v) * m / (111320 * k), pos.lat + Math.cos(v) * m / 111320]); }
  return { type: 'Polygon', coordinates: [ring] };
}
/** Midtpunktet skal ligge der prikken din skal stå: MapLibre flytter det med polstring øverst (eller nederst, når et kort dekker mye). */
export const polstring = (plass, høyde) => ({ top: Math.max(0, Math.round(2 * plass.y - høyde)), bottom: Math.max(0, Math.round(høyde - 2 * plass.y)), left: 0, right: 0 });

async function last() {
  // `?url`, ikke `?worker`: fila er selvstendig og skal kopieres urørt. Vites omskriving av den ga et tomt kart, bare i den bygde utgaven.
  const [m, w] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'), import('maplibre-gl/dist/maplibre-gl.css')]);
  m.setWorkerUrl(w.default);
  return m;
}
const element = klasse => { const e = document.createElement('div'); e.className = klasse; return e; };

/**
 * @param {HTMLElement} boks
 * @param {{stil:string|object, pos:{lat,lon}, zoom:number, dreining:number, plass:{x,y}, farger:{gang:string, kant:string}, vedBrukerTar:()=>void, vedSvikt:()=>void}} o
 */
export async function åpneGangkart(boks, o) {
  let M, kart;
  try {
    M = await last();
    kart = new M.Map({ container: boks, style: o.stil, center: punkt(o.pos), zoom: o.zoom - ZOOM_FORSKJELL, bearing: -o.dreining, attributionControl: false, fadeDuration: 0, maxPitch: 70 });
  } catch { return null; }
  // Nekter kartleverandøren (kvote, tilgang): heller dagens kart enn et tomt, og uten å vente ut tiden.
  // `load` kommer også når alle flisene feilet (dårlig nett). Derfor: klart er først når minst én er tegnet.
  let vedNekt = null, harFlis = false;
  kart.on('sourcedata', e => { if (e && e.tile && e.tile.state === 'loaded') harFlis = true; });
  kart.on('error', e => { if (vedNekt && [401, 402, 403, 429].includes(e && e.error && e.error.status)) vedNekt(); });
  const klar = await new Promise(ok => { const t = setTimeout(() => ok(false), VENT_MS), ferdig = v => { clearTimeout(t); vedNekt = null; ok(v); }; vedNekt = () => ferdig(false); kart.once('load', () => ferdig(harFlis)); });
  if (!klar) { kart.remove(); return null; }

  for (const id of ['ring', 'gang']) kart.addSource(id, { type: 'geojson', data: samling(null) });
  kart.addLayer({ id: 'ring', type: 'fill', source: 'ring', paint: { 'fill-color': o.farger.du, 'fill-opacity': 0.14 } });
  // Runde perler med 10 px mellom, som `drawWalk`: en gang ser lik ut på alle kart. Stiplingen regnes i strekbredder.
  const strek = (id, farge, bredde, opasitet) => kart.addLayer({ id, type: 'line', source: 'gang', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': farge, 'line-width': bredde, 'line-opacity': opasitet, 'line-dasharray': [0, 10 / bredde] } });
  strek('gang-kant', o.farger.kant, 8, 0.55); strek('gang', o.farger.gang, 5, 1);

  const prikk = element('gangkart-prikk'), stopp = element('gangkart-stopp'), lapp = element('map-label gangkart-lapp');
  stopp.append(lapp);
  const mPrikk = new M.Marker({ element: prikk }).setLngLat(punkt(o.pos)).addTo(kart);
  const medZoom = z => Number.isFinite(z) ? { zoom: z - ZOOM_FORSKJELL } : {};
  let mStopp = null, sisteRute = null, sistePrikk = '', sistePos = punkt(o.pos), sisteRing = '', skrå = 0;
  kart.setPadding(polstring(o.plass, boks.clientHeight));

  // Bare brukerens egne bevegelser har en `originalEvent`; våre har ikke.
  for (const h of ['dragstart', 'zoomstart', 'rotatestart', 'pitchstart']) kart.on(h, e => { if (e && e.originalEvent) o.vedBrukerTar(); });
  vedNekt = o.vedSvikt;

  return {
    /** Hva kartet viser: { pos, rute, stopp, lappHtml, prikkHtml, ringM }. Kalles hvert sekund. */
    vis(d) {
      sistePos = punkt(d.pos); mPrikk.setLngLat(sistePos);
      if (d.prikkHtml !== sistePrikk) { sistePrikk = d.prikkHtml; prikk.innerHTML = d.prikkHtml; }
      const ring = sistePos + '|' + d.ringM;   // kalles også for hvert kompassbilde: send bare det som er nytt
      if (ring !== sisteRing) { sisteRing = ring; kart.getSource('ring').setData(samling(ringFlate(d.pos, d.ringM))); }
      const sig = JSON.stringify(d.rute);
      if (sig !== sisteRute) { sisteRute = sig; kart.getSource('gang').setData(samling(d.rute.length > 1 ? { type: 'LineString', coordinates: d.rute.map(punkt) } : null)); }
      if (!d.stopp) { if (mStopp) { mStopp.remove(); mStopp = null; } }
      else {
        if (!mStopp) mStopp = new M.Marker({ element: stopp }).setLngLat(punkt(d.stopp)).addTo(kart); else mStopp.setLngLat(punkt(d.stopp));
        if (lapp.innerHTML !== d.lappHtml) lapp.innerHTML = d.lappHtml;
      }
    },
    /** Bare prikken (v1.218.848); ringen og resten kommer med `vis`. */
    flytt(pos) { sistePos = punkt(pos); mPrikk.setLngLat(sistePos); },
    /** Kjeglen på prikken, direkte (kompasset er raskere enn sekundet). */
    kjegle(grader) { const k = prikk.querySelector('.bruker-kjegle'); if (k && Number.isFinite(grader)) k.style.transform = 'rotate(' + Math.round(grader) + 'deg)'; },
    dreining: () => -kart.getBearing(),
    /** Ett skjermbilde av en dreining, med deg på plassen din. */
    drei(dreining, plass, zoom) { kart.jumpTo({ center: sistePos, ...medZoom(zoom), bearing: -dreining, pitch: skrå, padding: polstring(plass, boks.clientHeight) }); },
    /** Følger deg mellom dreiingene. */
    /** Som `følg`, uten animasjon: for hvert bilde i fart (v1.218.848). */
    hold(plass, zoom) { kart.jumpTo({ center: sistePos, ...medZoom(zoom), pitch: skrå, padding: polstring(plass, boks.clientHeight) }); },
    følg(plass, zoom) { kart.easeTo({ center: sistePos, ...medZoom(zoom), pitch: skrå, padding: polstring(plass, boks.clientHeight), duration: 400 }); },
    settSkrå(på) { skrå = på ? SKRÅ_GRADER : 0; },
    /** Vipper uten å flytte deg: du eier kartet når du har dratt i det. */
    vipp() { kart.easeTo({ pitch: skrå, duration: 400 }); },
    lukk() { vedNekt = null; kart.remove(); },
  };
}
