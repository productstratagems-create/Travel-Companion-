/**
 * KILDENE til opplevelsespakker (søkPakker) i appen: de samme adapterne som B1–B4 målte mot ekte API (scratchpad/tracerPakker.mjs, `liveKilder`),
 * flyttet hit uten endring i hva de kaller. Ingen nye kilder: Entur (reisesøk + utforsker), Valhalla (gangrute), Geoapify/Overpass (lunsjsteder),
 * opplevelseskildene (turrute, Miljødirektoratet, Wikidata). Hver kilde svarer `{ status: 'ok' | 'tom' | 'feil' | 'mangler', … }` — aldri kast.
 * `signal` (valgfritt): avbryter ikke pågående nettverkskall midt i, men gjør at kilden svarer `feil` når den er avbrutt, så et stoppet søk ikke starter nytt arbeid.
 */
import { enturFetch, fetchMedFrist } from './api/http.js';
import { tripGQL } from './api/queries.js';
import { fetchFootRouteEntur } from './api/route.js';
import { lagGangtrapp } from './api/gangtrapp.js';
import config from './config.js';
import { measurePath } from './ui/path.js';
import { fetchNearbyPlaces, PLACE_CATS } from './api/places.js';
import { utforsk } from './nettverksutforsker.js';
import * as ett from './ettBytte.js';
import * as ok from './api/opplevelserKilder.js';

export function lagPakkeKilder({ signal } = {}) {
  const hentEntur = (_n, req) => enturFetch(req.url, { method: req.method, body: req.body, headers: req.body ? { 'Content-Type': 'application/json' } : {} })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const json = url => fetchMedFrist(url, { headers: { Accept: 'application/json' } }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const tekst = url => fetchMedFrist(url).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); });
  const URL = 'https://api.entur.io/journey-planner/v3/graphql';
  const lunsj = PLACE_CATS.find(c => c.label === 'lunsj').amenities;
  const stedCache = new Map();
  const gangtrapp = lagGangtrapp({ signal, entur: (a, b) => fetchFootRouteEntur(enturFetch, config.api.journeyPlanner, a, b) });
  const kilder = {
    nå: () => Date.now(),
    async retninger(start, sc) {
      try {
        const res = await utforsk({ posisjon: { lat: start.lat, lon: start.lon }, tid: new Date(sc.tidligst).toISOString() }, { hent: hentEntur });
        const feilet = ((res && res.rapport && res.rapport.feiledeKall) || []).length > 0;
        const svar = ett.ettByttePer(res, { lat: start.lat, lon: start.lon }, 'retning');
        if (feilet && svar.ingen) return { status: 'feil', feil: 'utforskeren: kall feilet' };
        const rader = (svar.rader || []).slice().sort((a, b) => Math.min(...a.punkter.map(p => p.m ?? Infinity)) - Math.min(...b.punkter.map(p => p.m ?? Infinity)));
        return { status: 'ok', retninger: rader.map(r => ({ navn: r.retningNavn, punkter: r.punkter.filter(p => p.id && Number.isFinite(p.lat)).map(p => ({ id: p.id, navn: p.navn || p.name, lat: p.lat, lon: p.lon, m: p.m })) })).filter(r => r.punkter.length >= 2) };
      } catch (e) { return { status: 'feil', feil: String(e && e.message || e) }; }
    },
    async opplevelser(stopp) {
      try {
        const r = await ok.hentOpplevelser(stopp, { hent: { json, tekst, smil: async () => ({ rader: [], mangler: true }) } });
        if (!r) return { status: 'feil', liste: [] };
        const alleFeil = ['turrute', 'miljodir', 'wikidata'].every(k => r.status && r.status[k] === 'feil');
        return { status: alleFeil ? 'feil' : (r.liste.length ? 'ok' : 'tom'), liste: r.liste, kilder: r.status };
      } catch (e) { return { status: 'feil', liste: [], feil: String(e && e.message || e) }; }
    },
    /** Lunsjsøk rundt ett søkeområde (opplevelse A, stopp 1 eller stopp 2) via fetchNearbyPlaces (Geoapify + Overpass). */
    async steder(område, radius) {
      const k = `${område.lat.toFixed(4)},${område.lon.toFixed(4)},${radius}`;
      if (!stedCache.has(k)) stedCache.set(k, fetchNearbyPlaces(område.lat, område.lon, lunsj, 12, radius).then(s => (s.length ? { status: 'ok', steder: s } : { status: 'tom', steder: [] }), e => ({ status: 'feil', feil: String(e && e.message || e), steder: [] })));
      return stedCache.get(k);
    },
    async gå(fra, til) {
      // Gangtrappen (src/api/gangtrapp.js): Valhalla med samtidighetsgrense og gjentak → snap-radius → Entur → «mangler» MED årsak. Aldri luftlinje.
      const r = await gangtrapp({ lat: fra.lat, lon: fra.lon }, { lat: til.lat, lon: til.lon });
      if (r.status !== 'ok') return { status: 'mangler', årsak: r.årsak };
      const mål = r.polylinje && r.polylinje.length ? measurePath(r.polylinje) : null;
      return mål && Number.isFinite(mål.total) ? { status: 'ok', m: mål.total, polylinje: r.polylinje, kilde: r.kilde } : { status: 'mangler', årsak: 'ANNET' };
    },
    async kollektiv(fra, til, ms, n) {
      // Samme argumentliste som reisesøkGql (src/reisebekreftelse.js): minimal, keepTime, coach, ider.
      const f = fra.id ? fra.id : { lat: fra.lat, lon: fra.lon }, t = til.id ? til.id : { lat: til.lat, lon: til.lon };
      const q = tripGQL(f, t, null, n, 1.3, ms, true, true, true, false, false, false, false, true);
      try {
        const j = await hentEntur('pakker: kollektiv', { url: URL, method: 'POST', body: JSON.stringify({ query: q }) });
        if (j && j.errors && j.errors.length) return { status: 'feil', feil: 'GraphQL: ' + String(j.errors[0].message).slice(0, 160) };
        return { status: 'ok', mønstre: (j && j.data && j.data.trip && j.data.trip.tripPatterns) || [] };
      } catch (e) { return { status: 'feil', feil: String(e && e.message || e) }; }
    },
  };
  if (signal) {
    // Avbrutt søk: kildene svarer uten å røre nettverket (samme form som en feil), så ingen nye kall startes etter avbrudd.
    const avbrutt = { retninger: { status: 'feil', feil: 'avbrutt' }, opplevelser: { status: 'feil', liste: [], feil: 'avbrutt' }, steder: { status: 'feil', steder: [], feil: 'avbrutt' }, gå: { status: 'mangler' }, kollektiv: { status: 'feil', feil: 'avbrutt' } };
    for (const n of Object.keys(avbrutt)) { const f = kilder[n]; kilder[n] = (...a) => (signal.aborted ? Promise.resolve({ ...avbrutt[n] }) : f(...a)); }
  }
  return kilder;
}
