/**
 * STOPPESTEDETS FYSISKE TYPE (v1.218.800). Enturs `stopPlaceType` (NSR, OpenAPI-enum med 15 verdier) som ett ord til brukeren — bare når ordet sier noe.
 * Standardverdien (`ONSTREET_BUS`: 94 % av landets 58 121 stopp), `OTHER` og alt ukjent gir ingen tekst: «holdeplass» på alle ville vært støy, og
 * «ikke slått opp» er ikke «vanlig holdeplass». Ordvalget følger Enturs egne stedsnavn («ferjekai», «T-banestasjon»). docs/stoppested-standarder.md §3/§8.
 * Ren: ingen DOM, intet nett.
 */
export const STOPP_TYPER = Object.freeze({
  ONSTREET_BUS: null,                       // standard: vises ikke
  ONSTREET_TRAM: 'trikkeholdeplass',
  AIRPORT: 'lufthavn',
  RAIL_STATION: 'jernbanestasjon',
  METRO_STATION: 'T-banestasjon',
  BUS_STATION: 'busstasjon',
  COACH_STATION: 'rutebilstasjon',
  TRAM_STATION: 'trikkestasjon',
  HARBOUR_PORT: 'havn',
  FERRY_PORT: 'ferjeleie',
  FERRY_STOP: 'ferjekai',
  LIFT_STATION: 'kabelbane/heis',
  VEHICLE_RAIL_INTERCHANGE: 'biltog',
  TAXI_RANK: 'drosjeholdeplass',
  OTHER: null,                              // «annet» sier ingenting
});

/** Registerets verdi som enum-navn: streng eller `{value}`, store/små bokstaver og camelCase (`railStation`) tåles. null når tom. Ren. */
export function normaliserStoppType(x) {
  const v = x && typeof x === 'object' && 'value' in x ? x.value : x;
  if (typeof v !== 'string' || !v.trim()) return null;
  return v.trim().replace(/([a-z])([A-Z])/g, '$1_$2').replace(/[\s-]+/g, '_').toUpperCase();
}

/** Ordet for stedet, eller null (standard, annet, ukjent, ikke spurt). Ren. */
export function stoppTypeEtikett(type) {
  const t = normaliserStoppType(type);
  return t && Object.prototype.hasOwnProperty.call(STOPP_TYPER, t) ? STOPP_TYPER[t] : null;
}

/** Kjernen i ordet («jernbanestasjon» → «stasjon»): navnet sier typen selv når et ord i det ender på kjernen («Måløy ferjekai», «Stjørdal Stasjon»). */
const KJERNE = /(stasjon|kai|leie|lufthavn|havn|holdeplass)$/;
/** Sier navnet allerede det ordet ville sagt? Da er ordet støy. Ren. */
export function navnetSierTypen(etikett, navn) {
  const m = etikett && KJERNE.exec(String(etikett).toLowerCase()); if (!m) return false;
  return new RegExp(m[1] + '($|[\\s,.)/-])').test(String(navn || '').toLowerCase());
}

/** Dempet merke til faktalinja under stoppnavnet, eller tom streng (også når navnet allerede sier det). Eget element (ikke skilt med midtpunkt): kan ikke deles av et annet faktum. Ren. */
export function stoppTypeHtml(type, navn) {
  const e = stoppTypeEtikett(type);
  return e && !navnetSierTypen(e, navn) ? '<span class="auto-stop-type">' + e.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>' : '';
}
