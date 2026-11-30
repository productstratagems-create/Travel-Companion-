/**
 * ÅPNINGSTID FOR OPPLEVELSESPAKKER (B1). Ren, isolert utvidelse: den globale `parseOpeningHours()` (src/api/places.js) er IKKE endret
 * og brukes ikke her. Den kjenner bare «;» mellom regler og ukedager, og ga «ukjent» på månedsområder og komma-skilte regelgrupper i
 * B0-kjøringen.
 *
 * Støtter en AVGRENSET delmengde av OSM opening_hours, og sier ukjent om alt annet — aldri «åpent» på gjetning:
 *   24/7 · månedsområder (Jan-Apr, Nov-Mar, Jun,Aug) · ukedager (Mo-Fr, Sa,Su, Fr-Mo) · flere tidsintervaller (08:00-12:00,13:00-18:00)
 *   · tid over midnatt (18:00-02:00, 00:00-24:00) · off/closed · regler med «;» og regelgrupper med komma («Mo-Fr 11:00-22:00, Sa-Su 13:00-23:00»)
 * Ukjent (ikke tolkbart): helligdager (PH/SH), sunrise/sunset, ukenummer, dato («Dec 24»), «+» (åpen slutt), «open» uten tid, kommentarer, hakeparenteser, …
 *
 * SEMANTIKK: senere regel overstyrer tidligere for dagene den treffer (OSM). En dag ingen regel treffer er stengt — men bare når HELE uttrykket er
 * forstått; er noe av det ikke forstått, er svaret ukjent. Vurderingen gjelder hele måltidet (ankomst → ankomst + varighet), ikke bare ankomsten.
 *
 * @returns { status:'åpen'|'stengt'|'stenger-for-tidlig'|'ukjent', årsak?:'MANGLER'|'FORMAT', rå, normalisert?, label, vurdert, tolket?, ukjentUttrykk? }
 */
import { MIN, osloDeler, osloKlokke, osloMs } from './tid.js';

const DAGER = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MND = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TID = String.raw`\d{1,2}:\d{2}-\d{1,2}:\d{2}`;
const RE_TIDER = new RegExp(`^${TID}(,${TID})*$`);
const RE_DAGER = /^(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?(?:,(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)*$/;
const RE_MND = /^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:-(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?(?:,(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:-(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?)*$/;

/**
 * OSM skriver ofte regelgrupper med komma: «Mo-Fr 11:00-22:00, Sa-Su 13:00-23:00». Komma rett etter et klokkeslett (eller off/closed) og FØR en ny
 * ukedags- eller månedsvelger er en ny regel: skrives om til «;». Komma mellom tidsintervaller og mellom ukedager røres ikke.
 */
export function normaliserÅpning(raw) {
  if (raw == null) return raw;
  return String(raw).replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim()
    .replace(/(\d{1,2}:\d{2}|off|closed),\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b)/gi, '$1; ');
}

const liste = (tok, navn) => {
  const ut = new Set();
  for (const del of tok.split(',')) {
    const [a, b] = del.split('-'), i = navn.indexOf(a), j = b == null ? i : navn.indexOf(b);
    if (i < 0 || j < 0) return null;
    for (let k = i; ; k = (k + 1) % navn.length) { ut.add(k); if (k === j) break; }   // Fr-Mo og Nov-Mar går rundt
  }
  return ut;
};
const minutter = s => { const [h, m] = s.split(':').map(Number); return m > 59 || h > 24 ? NaN : h * 60 + m; };

/**
 * Hvorfor et uttrykk ikke kan tolkes, maskinlesbart (for en senere visning): helligdagsregler (PH/SH) er egen grunn, fordi svaret er «ukjent
 * på helligdager» og ikke «ukjent format». HELLIGDAGER BEKREFTES ALDRI: vi har ingen pålitelig kalender, så en streng med PH/SH er ukjent for
 * HELE strengen — også på en dato som tilfeldigvis ikke er helligdag.
 */
export function ukjentGrunn(uttrykk) {
  if (/\b(PH|SH)\b/.test(uttrykk || '')) return 'HELLIGDAGSREGEL';
  if (/sunrise|sunset|dawn|dusk/i.test(uttrykk || '')) return 'SOLSTAND';
  return 'ANNET_FORMAT';
}

/** Tolker ett uttrykk til regler, eller peker ut det som ikke kan tolkes. Ren. */
export function tolkÅpning(raw) {
  const norm = normaliserÅpning(raw);
  if (!norm) return { ok: false, årsak: 'MANGLER' };
  if (norm === '24/7') return { ok: true, norm, regler: [{ mnd: null, dag: null, tid: [{ fra: 0, til: 1440 }] }] };
  const regler = [];
  for (const rå of norm.split(';').map(x => x.trim()).filter(Boolean)) {
    const tok = rå.split(' ');
    let i = 0, mnd = null, dag = null;
    if (tok[i] && RE_MND.test(tok[i])) mnd = liste(tok[i++], MND);
    if (tok[i] && RE_DAGER.test(tok[i])) dag = liste(tok[i++], DAGER);
    const rest = tok.slice(i).join(' ');
    let tid;
    if (/^(off|closed)$/i.test(rest)) tid = 'off';
    else if (RE_TIDER.test(rest)) {
      tid = [];
      for (const sp of rest.split(',')) {
        const [a, b] = sp.split('-'), fra = minutter(a); let til = minutter(b);
        if (!Number.isFinite(fra) || !Number.isFinite(til) || fra > 1440 || til > 1440 || a === b) return { ok: false, årsak: 'FORMAT', uttrykk: rå, norm };
        if (til <= fra) til += 1440;                       // 18:00-02:00 går over midnatt
        tid.push({ fra, til });
      }
    } else return { ok: false, årsak: 'FORMAT', uttrykk: rå, norm };
    regler.push({ mnd, dag, tid });
  }
  if (!regler.length) return { ok: false, årsak: 'FORMAT', uttrykk: norm, norm };
  return { ok: true, norm, regler };
}

/** Intervallene (absolutt ms) en dag har, etter «siste regel som treffer vinner». */
function dagensIntervaller(regler, y, m, d, ukedag) {
  const start = osloMs(y, m, d, 0, 0);
  let treff = null;
  for (const r of regler) if ((!r.mnd || r.mnd.has(m - 1)) && (!r.dag || r.dag.has(ukedag))) treff = r;
  if (!treff || treff.tid === 'off') return [];
  return treff.tid.map(t => ({ fra: start + t.fra * MIN, til: start + t.til * MIN }));
}
const slåSammen = iv => { const s = iv.slice().sort((a, b) => a.fra - b.fra), ut = []; for (const x of s) { const l = ut[ut.length - 1]; if (l && x.fra <= l.til) l.til = Math.max(l.til, x.til); else ut.push({ ...x }); } return ut; };

/**
 * Er stedet åpent GJENNOM hele måltidet? Ukjent format blir aldri «åpent».
 * @param raw        original åpningstidstekst (OSM opening_hours), eller mangler
 * @param ankomstMs  forventet ankomst
 * @param varighetMin hvor lenge måltidet varer
 */
export function åpningVedMåltid(raw, ankomstMs, varighetMin) {
  const a = ankomstMs, b = ankomstMs + varighetMin * MIN, vurdert = { fra: a, til: b };
  const t = tolkÅpning(raw);
  if (!t.ok) return { status: 'ukjent', årsak: t.årsak, rå: raw ?? null, ...(t.uttrykk ? { ukjentUttrykk: t.uttrykk, ukjentGrunn: ukjentGrunn(t.uttrykk) } : {}), ...(t.norm && t.norm !== raw ? { normalisert: t.norm } : {}),
    label: t.årsak === 'MANGLER' ? 'åpningstid ukjent' : 'åpningstid kunne ikke tolkes: ' + raw, vurdert };
  const d = osloDeler(a), iv = [];
  for (const off of [-1, 0, 1]) {
    const dd = new Date(Date.UTC(d.år, d.mnd - 1, d.dag + off));          // kalenderdag, uten tidssone
    iv.push(...dagensIntervaller(t.regler, dd.getUTCFullYear(), dd.getUTCMonth() + 1, dd.getUTCDate(), (dd.getUTCDay() + 6) % 7));
  }
  const m = slåSammen(iv), omslutter = m.find(x => x.fra <= a && a < x.til);
  const ekstra = { rå: raw, ...(t.norm !== raw ? { normalisert: t.norm } : {}), tolket: { regler: t.regler.length }, vurdert };
  if (!omslutter) {
    const neste = m.find(x => x.fra > a && x.fra - a < 24 * 60 * MIN);
    return { status: 'stengt', label: neste ? 'åpner ' + osloKlokke(neste.fra) : 'stengt', ...(neste ? { åpnerMs: neste.fra } : {}), ...ekstra };
  }
  if (omslutter.til < b) return { status: 'stenger-for-tidlig', stengerMs: omslutter.til, label: `stenger ${osloKlokke(omslutter.til)} (${Math.round((omslutter.til - a) / MIN)} min igjen, ${varighetMin} trengs)`, ...ekstra };
  return { status: 'åpen', åpenTilMs: omslutter.til, label: 'åpent til ' + osloKlokke(omslutter.til), ...ekstra };
}
