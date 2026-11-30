/**
 * KONSTRUERTE KILDER (verken live eller innspilt) for pakke-tracerens deterministiske tester og `--mock`-kjøring.
 *
 * Alt her er laget for hånd: en Entur-etterligner som gir avganger på et fast rutenett (og et søk som ser fem minutter
 * BAKOVER, slik `tripGQL` gjør), gangruter som luftlinje × 1,25, tre lunsjsteder med ulik åpningstid, og to opplevelser
 * per stopp. Resultater fra disse er derfor ALDRI «reelle API-kjøringer»; de beviser logikken, ikke virkeligheten.
 */
import { metresBetween } from '../../../src/haversine.js';

export const MIN = 60_000;
export const KONSTRUERT_NÅ = Date.parse('2026-12-05T07:00:00Z');   // lørdag 08:00 Oslo

const iso = ms => new Date(ms).toISOString();
const off = (p, dLat, dLon) => ({ lat: p.lat + dLat, lon: p.lon + dLon });

/** Ett Entur-lignende mønster. `fraKoord`/`tilKoord`: Entur legger til en gangetappe (5 min) mot koordinatendepunkt. */
export function mønster({ avgang, varMin, kode = '73', modus = 'bus', fraKoord = false, tilKoord = false, sanntid = true, fra = 'Stopp A', til = 'Stopp B' }) {
  const slutt = avgang + varMin * MIN, legs = [];
  if (fraKoord) legs.push({ mode: 'foot', expectedStartTime: iso(avgang - 5 * MIN), expectedEndTime: iso(avgang), fromPlace: { name: 'Start' }, toPlace: { name: fra }, serviceJourney: null, fromEstimatedCall: null, toEstimatedCall: null });
  legs.push({ mode: modus, expectedStartTime: iso(avgang), expectedEndTime: iso(slutt), aimedStartTime: iso(avgang), aimedEndTime: iso(slutt), fromPlace: { name: fra }, toPlace: { name: til },
    serviceJourney: { id: 'SJ:' + kode + ':' + avgang, line: { id: 'XXX:Line:' + kode, publicCode: kode, presentation: { colour: 'e60000' } } },
    fromEstimatedCall: { expectedDepartureTime: iso(avgang), aimedDepartureTime: iso(avgang), realtime: sanntid, quay: { publicCode: '1' }, destinationDisplay: { frontText: til } },
    toEstimatedCall: { expectedArrivalTime: iso(slutt), aimedArrivalTime: iso(slutt) } });
  if (tilKoord) legs.push({ mode: 'foot', expectedStartTime: iso(slutt), expectedEndTime: iso(slutt + 5 * MIN), fromPlace: { name: til }, toPlace: { name: 'Hjem' }, serviceJourney: null, fromEstimatedCall: null, toEstimatedCall: null });
  return { duration: (varMin + (fraKoord ? 5 : 0) + (tilKoord ? 5 : 0)) * 60, legs };
}

/**
 * @param o  { nå, takt (min), kollektivMin | (fra,til)=>min, kollektiv: 'ok'|'feil'|'tom'|fn, gå: 'ok'|'mangler'|fn,
 *            steder: 'ok'|'feil'|'tom'|array, opplevelser: fn(stopp)->{status,liste}, retninger: 'ok'|'feil'|'tom' }
 */
export function konstruerteKilder(o = {}) {
  const nå = o.nå ?? KONSTRUERT_NÅ, takt = o.takt ?? 15;
  const kall = { kollektiv: [], gå: [], steder: [], opplevelser: [] };
  const varFor = (fra, til) => (typeof o.kollektivMin === 'function' ? o.kollektivMin(fra, til) : o.kollektivMin ?? 20);
  const kilder = {
    kall, nå: () => (typeof o.nå === 'function' ? o.nå() : nå),
    async retninger(start) {
      if (o.retninger === 'feil') return { status: 'feil', feil: 'utforsker feilet (konstruert)' };
      if (o.retninger === 'tom') return { status: 'ok', retninger: [] };
      const stopp = [off(start, -0.06, 0.02), off(start, -0.09, 0.05), off(start, -0.12, 0.03)].map((p, i) => ({ id: 'NSR:StopPlace:90' + (i + 1), navn: 'Sørstopp ' + (i + 1), ...p, m: 6000 + i * 3000 }));
      return { status: 'ok', retninger: [{ navn: 'sør', punkter: stopp }] };
    },
    async opplevelser(stopp) {
      kall.opplevelser.push(stopp.id);
      if (o.opplevelser) return o.opplevelser(stopp);
      const p = off(stopp, 0.002, 0.002);
      return { status: 'ok', liste: [{ navn: 'Turrute ved ' + stopp.navn, ...p, luft: 300, rute: { type: 'Fotrute', betydning: '2' }, kat: [], hoved: ['friluftsliv'], under: ['turrute'], kilder: [{ kilde: 'turrute' }], sitelinks: 0 }] };
    },
    /** Lunsjsøk per søkeområde (A, P1, P2). `o.stederVed` = { A:[…], P1:[…], P2:[…] } eller fn(område); standard: tre kafeer ved A, ingenting ved stoppene. */
    async steder(område, radius) {
      kall.steder.push({ id: område.id, radius });
      if (o.steder === 'feil') return { status: 'feil', feil: 'begge stedskildene feilet (konstruert)', steder: [] };
      if (o.steder === 'tom') return { status: 'tom', steder: [] };
      if (typeof o.stederVed === 'function') return o.stederVed(område, radius);
      if (o.stederVed) { const l = o.stederVed[område.id]; if (l === 'feil') return { status: 'feil', feil: 'feil ved ' + område.id + ' (konstruert)', steder: [] }; return l && l.length ? { status: 'ok', steder: l } : { status: 'tom', steder: [] }; }
      if (område.id !== 'A') return { status: 'tom', steder: [] };
      const p = off(område, 0.001, 0.001);
      return { status: 'ok', steder: [
        { name: 'Kafé Ukjent', ...p, dist: 80, osmId: 'n/1' },                                                // ingen åpningstid i dataene
        { name: 'Restaurant Stengt', ...off(område, 0.0012, 0), dist: 100, rawHours: 'Mo-Su 18:00-23:00', osmId: 'n/2' },
        { name: 'Kafé Åpen', ...off(område, 0, 0.0014), dist: 150, rawHours: 'Mo-Su 08:00-22:00', osmId: 'n/3' } ] };
    },
    async gå(fra, til) {
      kall.gå.push([fra.navn || fra.name, til.navn || til.name]);
      if (o.gå === 'mangler') return { status: 'mangler' };
      if (typeof o.gå === 'function') return o.gå(fra, til);
      const m = metresBetween({ lat: fra.lat, lon: fra.lon }, { lat: til.lat, lon: til.lon }) * 1.25;
      return { status: 'ok', m, polylinje: [[fra.lat, fra.lon], [til.lat, til.lon]] };
    },
    async kollektiv(fra, til, ms, n) {
      kall.kollektiv.push({ fra: fra.navn || fra.name, til: til.navn || til.name, ms });
      if (typeof o.kollektiv === 'function') return o.kollektiv(fra, til, ms, n);
      if (o.kollektiv === 'feil') return { status: 'feil', feil: 'HTTP 503 (konstruert)' };
      if (o.kollektiv === 'tom') return { status: 'ok', mønstre: [] };
      // Søker 5 min BAKOVER (lookback), som tripGQL: første mønster kan gå før `ms`.
      const rutenett = takt * MIN, første = Math.floor((ms - 5 * MIN) / rutenett) * rutenett;
      const v = varFor(fra, til);
      return { status: 'ok', mønstre: Array.from({ length: n || 3 }, (_, i) => mønster({ avgang: første + i * rutenett, varMin: v, fraKoord: !fra.id, tilKoord: !til.id, fra: fra.navn || fra.name, til: til.navn || til.name })) };
    },
  };
  return kilder;
}

/** En fast ramme: lørdag 5.12.2026, tidligst 10:00, senest 20:00 (Oslo). */
export const START = Object.freeze({ navn: 'Teststart', lat: 59.88, lon: 10.86 });
/** Scenarioverdier som overstyres per test; bygges med lagScenario({ start: START, ...RAMME_VERDIER, ...overstyring }). */
export const RAMME_VERDIER = Object.freeze({ dato: '2026-12-05', tidligst: Date.parse('2026-12-05T09:00:00Z'), senest: Date.parse('2026-12-05T19:00:00Z') });
