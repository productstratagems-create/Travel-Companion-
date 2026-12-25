/**
 * OPPLEVELSENE PÅ KARTET (v1.218.686): ett ikon per sted med koordinat, etter type (`ikonFor`), med valgfri ring i smilefjesfarge. Delt av avgangsdetaljene (selected.js) og Reisekort/Auto-tavla (auto.js):
 * én definisjon av markørene, ikke to. Kartet rammes inn ÉN gang per `ramNøkkel` (brukeren eier kartet etterpå). Laget følger kartet: kalles på nytt med ny kartinstans, tegnes det på nytt.
 */
import L from 'leaflet';
import { ikon } from '../views/utflukt/ikoner.js';
import { ramme, ZOOM } from './kartRamme.js';

export const nyIkonTilstand = () => ({ lag: null, sig: '', rammet: '' });

export function fjernOppIkoner(t, { glemRamme = true } = {}) {
  if (t.lag) { try { t.lag.remove(); } catch { /* */ } t.lag = null; }
  t.sig = ''; if (glemRamme) t.rammet = '';
}

/**
 * @param map      Leaflet-kartet (eller null: laget glemmes, kartet er revet)
 * @param t        tilstand fra `nyIkonTilstand()`
 * @param punkter  `oppKartPunkter(rader)`
 * @param o        { valgt, onKlikk(i), ramNøkkel, mål: [lat, lon]|null }
 */
export function tegnOppIkoner(map, t, punkter, { valgt = -1, onKlikk = null, ramNøkkel = '', mål = null } = {}) {
  if (!map) { t.lag = null; t.sig = ''; return; }
  if (!punkter || !punkter.length) { fjernOppIkoner(t); return; }
  const sig = punkter.map(x => x.i + x.ikon + x.lat + x.lon).join('|') + '#' + valgt + '#' + (map._leaflet_id || '');
  if (sig === t.sig && t.lag) return;
  fjernOppIkoner(t, { glemRamme: false }); t.sig = sig; t.lag = L.layerGroup().addTo(map);
  punkter.forEach(x => {
    const svg = ikon(document, x.ikon).outerHTML;
    const m = L.marker([x.lat, x.lon], { icon: L.divIcon({ className: 'sv-opp-mark' + (x.i === valgt ? ' valgt' : ''), html: '<span' + (x.ring ? ' style="--ring:' + x.ring + '"' : '') + '>' + svg + '</span>', iconSize: [30, 30], iconAnchor: [15, 15] }), title: x.navn, keyboard: true, zIndexOffset: x.i === valgt ? 800 : 400 });
    if (onKlikk) m.on('click', () => onKlikk(x.i));
    m.addTo(t.lag);
  });
  if (t.rammet !== ramNøkkel) { t.rammet = ramNøkkel; ramme(map, [...(mål ? [mål] : []), ...punkter.map(x => [x.lat, x.lon])], ZOOM.NÆRHET, { animer: true }); }
}
