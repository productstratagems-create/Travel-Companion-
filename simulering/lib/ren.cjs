// Rene hjelpere for simuleringen (ingen nettleser, ingen nett). Alt her er testet i tests/simulering.test.js.
const UKER = 3;   // hele uker bakover: samme ukedag og klokkeslett, ingen DST-forskyvning
const ISO = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(\.\d+)?(Z|[+-]\d\d:\d\d)$/;
const M_LAT = 111320;
const mLon = lat => M_LAT * Math.cos(lat * Math.PI / 180);

const simT0 = ref => Math.floor(ref / 1000) * 1000 - UKER * 7 * 86400000;
function parseIso(s) { const m = ISO.exec(s); return m ? { ms: Date.parse(s), frac: m[2] || '', tz: m[3] } : null; }
function fmtIso(ms, o) {
  const tzMin = o.tz === 'Z' ? 0 : (o.tz[0] === '-' ? -1 : 1) * (+o.tz.slice(1, 3) * 60 + +o.tz.slice(4, 6));
  const d = new Date(ms + tzMin * 60000); const p = (n, w = 2) => String(n).padStart(w, '0');
  const base = d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + 'T' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds());
  return base + (o.frac ? '.' + p(d.getUTCMilliseconds(), 3).slice(0, o.frac.length - 1) : '') + o.tz;
}
/** Forskyver alle ISO-tidsstempler i en JSON-verdi med `delta` ms. Alt annet er urørt. */
function skift(v, delta) {
  if (typeof v === 'string') { const o = parseIso(v); return o ? fmtIso(o.ms + delta, o) : v; }
  if (Array.isArray(v)) return v.map(x => skift(x, delta));
  if (v && typeof v === 'object') { const u = {}; for (const k of Object.keys(v)) u[k] = skift(v[k], delta); return u; }
  return v;
}
/** Normalisert oppslagsnøkkel: tid i spørringen fjernes (appen setter den fra simulert nå). */
const nøkkel = k => { if (k.metode === 'GET') return 'GET ' + k.url; let q = k.body || ''; try { q = JSON.parse(q).query; } catch { /* */ } return 'POST ' + k.url + ' ' + q.replace(/startTime:"[^"]*"/g, 'startTime:"<T>"').replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<T>'); };

/** Rebaserer et rått opptak ({opptakStartMs, kall[]}) til simulert tid. Journey-planner-svar får skiftet tidsfelt; REST (administrative datoer) røres ikke. */
function rebaser(raa) {
  const T0 = simT0(raa.opptakStartMs), delta = T0 - Math.floor(raa.opptakStartMs / 1000) * 1000;
  const kall = raa.kall.map(k => {
    let svar = k.svar; const jp = /\/journey-planner\//.test(k.url);
    if (jp) { try { svar = JSON.stringify(skift(JSON.parse(k.svar), delta)); } catch { /* ikke JSON: urørt */ } }
    return { nøkkel: nøkkel(k), status: k.status, metode: k.metode, url: k.url, svar, t: k.mottattMs + delta };
  });
  return { T0, delta, kall };
}

/** Sekvens-replay: per nøkkel, svarene i rekkefølge på rebaset mottakstid. */
function lagReplay(rebasert) {
  const SEKV = new Map();
  for (const k of rebasert.kall) { if (!SEKV.has(k.nøkkel)) SEKV.set(k.nøkkel, []); SEKV.get(k.nøkkel).push(k); }
  for (const v of SEKV.values()) v.sort((a, b) => a.t - b.t);
  const TRIPRE = /^(POST \S+ )\{trip\(from:\{coordinates:\{latitude:([\d.]+),longitude:([\d.]+)\}\}(to:.*)$/;
  const TRIPS = [...SEKV.keys()].map(k => { const m = TRIPRE.exec(k); return m ? { k, pre: m[1], lat: +m[2], lon: +m[3], rest: m[4] } : null; }).filter(Boolean);
  /** Svaret som gjaldt ved simulert tid `nå`: det siste opptaket ≤ nå; før første → første; etter siste → siste. Null for ukjent nøkkel. */
  const velg = (key, nå) => { const v = SEKV.get(key); if (!v) return null; let h = v[0]; for (const e of v) if (e.t <= nå) h = e; return h; };
  /** Ukjent fotrute-oppslag (trip) → nærmeste opptatte med samme mål innenfor maksM. Merket tilnærming. */
  const nærmesteTrip = (key, maksM = 60) => { const m = TRIPRE.exec(key); if (!m) return null; const la = +m[2], lo = +m[3]; let best = null, bd = 1e9;
    for (const t of TRIPS) { if (t.pre !== m[1] || t.rest !== m[4]) continue; const d = Math.hypot((t.lat - la) * M_LAT, (t.lon - lo) * mLon(la)); if (d < bd) { bd = d; best = t; } }
    return best && bd <= maksM ? { k: best.k, d: bd } : null; };
  return { SEKV, velg, nærmesteTrip };
}

/** Konstruert avlysning/forsinkelse (merkes alltid som konstruert): gjelder svar servert fra `v.fraMs`. */
function variantFilter(body, v, nå) {
  if (!v || nå < v.fraMs) return body; let j; try { j = JSON.parse(body); } catch { return body; }
  const sp = j && j.data && j.data.stopPlace; if (!sp || !sp.estimatedCalls) return body; let n = 0;
  for (const c of sp.estimatedCalls) if (c.serviceJourney && c.serviceJourney.id === v.sj) {
    if (v.type === 'innstilt') { c.cancellation = true; n++; }
    if (v.type === 'forsinket') { c.expectedDepartureTime = new Date(Date.parse(c.expectedDepartureTime) + v.minutter * 60000).toISOString().replace(/\.\d+Z$/, '.000Z'); c.realtime = true; n++; }
  }
  return n ? JSON.stringify(j) : body;
}

// ---- geometri ----
/** Google polyline, presisjon 5. */
function dekod(str) { let i = 0, lat = 0, lon = 0; const ut = []; while (i < str.length) { for (const f of [0, 1]) { let r = 0, sh = 0, b; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); const d = (r & 1) ? ~(r >> 1) : (r >> 1); if (f === 0) lat += d; else lon += d; } ut.push({ lat: lat / 1e5, lon: lon / 1e5 }); } return ut; }
/** Alle opptatte turgeometrier: id → [{lat,lon}] (samme trasé appen selv henter). */
function traséer(rebasert) { const ut = new Map(); for (const k of rebasert.kall) { const m = /serviceJourney\(id:"([^"]+)"\)\{pointsOnLink/.exec(k.nøkkel); if (!m || ut.has(m[1])) continue; try { ut.set(m[1], dekod(JSON.parse(k.svar).data.serviceJourney.pointsOnLink.points)); } catch { /* */ } } return ut; }
/** Punkt `avstM` langs ruta, regnet fra toppunktet nærmest `fra`. */
function langs(rute, fra, avstM) {
  const mx = mLon(fra.lat); let bi = 0, bd = 1e12;
  rute.forEach((p, i) => { const d = Math.hypot((p.lat - fra.lat) * M_LAT, (p.lon - fra.lon) * mx); if (d < bd) { bd = d; bi = i; } });
  let rest = avstM, i = bi;
  while (i < rute.length - 1) { const a = rute[i], b = rute[i + 1], seg = Math.hypot((b.lat - a.lat) * M_LAT, (b.lon - a.lon) * mx);
    if (rest <= seg) { const f = rest / seg; return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f, kurs: (Math.atan2((b.lon - a.lon) * mx, (b.lat - a.lat) * M_LAT) * 180 / Math.PI + 360) % 360, avsluttet: false, startAvvikM: bd }; }
    rest -= seg; i++; }
  const l = rute[rute.length - 1]; return { ...l, kurs: 0, avsluttet: true, startAvvikM: bd };
}
/** Korteste avstand (m) fra punkt til polylinje. */
function avstTilRute(rute, p) { const mx = mLon(p.lat); let b = 1e9; for (let i = 0; i < rute.length - 1; i++) { const a = rute[i], c = rute[i + 1]; const ax = (a.lon - p.lon) * mx, ay = (a.lat - p.lat) * M_LAT, cx = (c.lon - p.lon) * mx, cy = (c.lat - p.lat) * M_LAT; const dx = cx - ax, dy = cy - ay; const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))); b = Math.min(b, Math.hypot(ax + t * dx, ay + t * dy)); } return b; }
/** Minste avstand fra punkt til noen av de opptatte traséene. */
const avstTilAlle = (alle, p) => { let b = 1e9; for (const r of alle.values()) b = Math.min(b, avstTilRute(r, p)); return b; };

/**
 * KONTROLLSPOR (negativ kontroll for ombord): finn en forskyvning av ride-sporet slik at ingen del av det kommer nærmere enn `minM`
 * noen opptatt trasé. Gir null når ingen finnes (høres i rapporten — kontrollen er da ikke gyldig). Deterministisk rekkefølge.
 * @param {Array<{lat,lon}>} spor  sporet som skal forskyves (inkl. startposisjon)
 */
function finnKontrollVerset(alle, spor, minM = 300, maks = 4000, steg = 250) {
  const prøv = spor.filter((_, i) => i % 3 === 0);
  for (let d = steg; d <= maks; d += steg) for (const [dn, de] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const n = d * dn / Math.hypot(dn, de), e = d * de / Math.hypot(dn, de); let ok = true;
    for (const p of prøv) { if (avstTilAlle(alle, { lat: p.lat + n / M_LAT, lon: p.lon + e / mLon(p.lat) }) < minM) { ok = false; break; } }
    if (ok) return { nordM: Math.round(n), østM: Math.round(e) };
  }
  return null;
}

module.exports = { UKER, simT0, parseIso, skift, nøkkel, rebaser, lagReplay, variantFilter, dekod, traséer, langs, avstTilRute, avstTilAlle, finnKontrollVerset, M_LAT, mLon };
