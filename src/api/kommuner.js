/**
 * Kommune og fylke fra Enturs geocoder — én definisjon for «ett bytte»
 * (kommunene på kortene) og «hvor langt» (v1.218.308, src/rekkevidde.js).
 * `place` i biter på KOMMUNE_BIT (målt: 50 treff per kall), og `reverse` for
 * der du står. Feiler stille per bit: et sted uten svar mangler bare i kartet.
 */
import { enturFetch } from './http.js';

export const GEO = 'https://api.entur.io/geocoder/v1';
export const KOMMUNE_BIT = 50;
export const geoJson = url => enturFetch(url).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });

/** Nummeret bakerst i en gid (`…:TopographicPlace:0301` → «0301»): kommune- og fylkesnummer, stabile der navnene ikke er det. */
export const nummerAv = gid => { const m = /:(\d+)$/.exec(String(gid || '')); return m ? m[1] : null; };

/** Stopp-id → kommune og → fylke (navn og nummer). */
export async function hentStedsinfo(ider) {
  const kommuneAv = new Map(), fylkeAv = new Map(), kommuneNrAv = new Map(), fylkeNrAv = new Map();
  for (let i = 0; i < (ider || []).length; i += KOMMUNE_BIT) {
    const j = await geoJson(GEO + '/place?ids=' + ider.slice(i, i + KOMMUNE_BIT).map(encodeURIComponent).join(','));
    for (const f of (j && j.features) || []) {
      const p = f.properties || {};
      if (p.id && p.locality) kommuneAv.set(p.id, p.locality);
      if (p.id && p.county) fylkeAv.set(p.id, p.county);
      if (p.id && nummerAv(p.locality_gid)) kommuneNrAv.set(p.id, nummerAv(p.locality_gid));
      if (p.id && nummerAv(p.county_gid)) fylkeNrAv.set(p.id, nummerAv(p.county_gid));
    }
  }
  return { kommuneAv, fylkeAv, kommuneNrAv, fylkeNrAv };
}

/** Kommunen og fylket du står i. */
export async function hentHerInfo(pos) {
  const her = await geoJson(GEO + '/reverse?point.lat=' + pos.lat + '&point.lon=' + pos.lon + '&size=1&boundary.circle.radius=2');
  const p = (her && her.features && her.features[0] && her.features[0].properties) || {};
  return { kommune: p.locality || null, fylke: p.county || null, kommuneNr: nummerAv(p.locality_gid), fylkeNr: nummerAv(p.county_gid) };
}
