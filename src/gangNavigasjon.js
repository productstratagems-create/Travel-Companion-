/**
 * GÅENAVIGASJON (v1.218.826). Bestilt: «på nivå med de beste navigasjonsappene for navigasjon til fots», bygd på det appen har. Ren (meter og grader, ingen DOM): gir tilstanden for en gang du har startet (🚶 Gangruta): hva du skal gjøre nå, hvor langt, og gatenavnet.
 * Gjenbruker `gangSteg.js` (kurs, vri, nesteSving, svingTekst, terskler) og Valhallas manøvrer (`route.js`) når de finnes; uten dem leses svingene av geometrien, uten gatenavn. Én form for begge kilder.
 */
import { kurs, vri, avstand, nesteSving, svingTekst, avstandTilRute, UTENFOR_RUTA_M, FRAMME_M } from './gangSteg.js';

const ll = p => Array.isArray(p) ? { lat: p[0], lon: p[1] } : p;

/** Valhallas manøvretyper som er et valg (ikke start, fortsett, mål). type → { side, skarp }. */
const TYPE = { 9: ['høyre', false], 10: ['høyre', false], 11: ['høyre', true], 12: ['høyre', true], 13: ['venstre', true], 14: ['venstre', true], 15: ['venstre', false], 16: ['venstre', false] };

/** Rå manøvrer → sving vi kan si noe om: [{ i (punktindeks), side, skarp, gate }]. Ren; ukjent form gir []. */
export function lesManøvrer(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(m => m && TYPE[m.type] && Number.isFinite(m.begin_shape_index))
    .map(m => ({ i: m.begin_shape_index, side: TYPE[m.type][0], skarp: TYPE[m.type][1], gate: (m.street_names && m.street_names[0]) || '' }));
}

/** TRINN PER SVING (v1.218.832): tidlig forvarsel, «snart», «nå». Store navigasjonsapper varsler i flere trinn (åpne apper bruker ca. 45 m forvarsel); ett trinn gir enten for sent eller for mye. */
export const FORVARSEL_M = 120, SNART_M = 30, NÅ_M = 10;
export function trinnFor(m) {
  if (!Number.isFinite(m)) return null;
  return m <= NÅ_M ? 'nå' : m <= SNART_M ? 'snart' : m <= FORVARSEL_M ? 'forvarsel' : 'langt';
}
/** AVVIK MED BEKREFTELSE (v1.218.832): én GPS-måling utenfor ruta er støy. Først når du har vært lenger unna enn AVVIK_M i minst AVVIK_S sekunder sier stripa «finner ny vei». Ren: gir neste tilstand. */
export const AVVIK_M = 35, AVVIK_S = 2;
export function avvikSteg(forrige, d, nå) {
  if (!Number.isFinite(d) || d <= AVVIK_M) return { siden: null, bekreftet: false };
  const siden = forrige && forrige.siden != null ? forrige.siden : nå;
  return { siden, bekreftet: nå - siden >= AVVIK_S * 1000 };
}
/** Snudd feil vei: mer enn dette fra ruta sin retning der du er. */
export const SNU_GRADER = 120;
/** «Like ved» (FRAMME_M, 40 m) er ikke «framme»: først her er du ved stoppet (v1.218.837). */
export const NÅDD_M = 20;
/** Rutas retning leses så langt fram, så et punkt en meter unna ikke snur pila. */
const RETNING_M = 15;

/** Meter langs ruta fra nærmeste punkt på den til punkt nr. `til`. */
function langs(pts, best, til) {
  let m = avstand(best.q, pts[best.i + 1]);
  for (let j = best.i + 1; j < til; j++) m += avstand(pts[j], pts[j + 1]);
  return m;
}

/** Punktet `m` meter fram langs ruta (v1.218.847): der neste sving er, til kartet. */
export function punktFramover(rute, pos, m) {
  const pts = (rute || []).map(ll).filter(p => p && Number.isFinite(p.lat)), best = avstandTilRute(pts, pos);
  if (!best || !Number.isFinite(m)) return null;
  let fra = best.q, igjen = m;
  for (let j = best.i + 1; j < pts.length; j++) {
    const d = avstand(fra, pts[j]);
    if (d >= igjen && d > 0) return { lat: fra.lat + (pts[j].lat - fra.lat) * igjen / d, lon: fra.lon + (pts[j].lon - fra.lon) * igjen / d };
    igjen -= d; fra = pts[j];
  }
  return { lat: fra.lat, lon: fra.lon };
}

/**
 * @returns {{fase:'ukjent'|'gå'|'sving'|'avvik'|'nær'|'framme', pilGrader:(number|null), m:(number|null), tekst:string, gate:string, id:(string|null), restM:(number|null)}}
 * pilGrader: pilens retning RELATIVT til kursen din (0 = rett fram, positiv = høyre), null uten kurs.
 */
export function navigasjonTilstand({ rute, manøvrer, pos, kurs: kursGrader, stoppNavn, avvikBekreftet = true, mål: stopp = null }) {
  const tom = (fase, ekstra) => ({ fase, pilGrader: null, m: null, tekst: '', gate: '', id: null, restM: null, ...ekstra });
  const pts = (rute || []).map(ll).filter(p => p && Number.isFinite(p.lat));
  const mål = stopp && Number.isFinite(stopp.lat) ? { lat: stopp.lat, lon: stopp.lon } : pts.length >= 2 ? pts[pts.length - 1] : null;   // stoppet selv, ikke rutas siste punkt
  if (!pos || !mål) return tom('ukjent');
  const tilMål = avstand(pos, mål);
  if (tilMål <= FRAMME_M) {
    const s = nesteSving([pos, mål], pos, kursGrader);
    const side = s && s.kind === 'framme' ? s.side : null;
    const hvor = side ? svingTekst(s, stoppNavn) : (stoppNavn || 'stoppet') + ' er like ved', m = Math.round(tilMål);
    if (tilMål <= NÅDD_M) return tom('framme', { m, restM: m, tekst: 'Du er framme', gate: stoppNavn || '' });
    return tom('nær', { m, restM: m, pilGrader: Number.isFinite(kursGrader) ? Math.round(vri(kursGrader, kurs(pos, mål))) : null, tekst: hvor });
  }
  if (pts.length < 2) return tom('ukjent');
  const best = avstandTilRute(pts, pos);
  if (best.d > UTENFOR_RUTA_M && avvikBekreftet) return tom('avvik', { restM: Math.round(tilMål) });
  const rest = Math.round(langs(pts, best, pts.length - 1));
  // Rutas retning der du er, og om du går motsatt vei. Gjelder også når en sving venter lenger fram: før sa stripa «om 200 m: til høyre» til en som gikk feil vei (v1.218.837).
  let fram = best.i + 1; while (fram < pts.length - 1 && avstand(best.q, pts[fram]) < RETNING_M) fram++;
  const pil = Number.isFinite(kursGrader) && avstand(best.q, pts[fram]) > 1 ? Math.round(vri(kursGrader, kurs(best.q, pts[fram]))) : null;
  const snu = pil != null && Math.abs(pil) > SNU_GRADER;
  const gå = { fase: 'gå', snu, pilGrader: pil, m: null, tekst: snu ? 'snu deg' : '', gate: '', id: null, restM: rest };
  const medSving = s => snu && s.m > SNART_M ? gå : s;
  // Valhallas manøvrer først; ellers geometrien.
  const mans = lesManøvrer(manøvrer).filter(x => x.i > best.i);
  if (mans.length) {
    const n = mans[0], m = Math.round(langs(pts, best, n.i));
    const s = { kind: 'sving', side: n.side, skarp: n.skarp, m };
    return medSving({ fase: 'sving', trinn: trinnFor(m), pilGrader: n.side === 'høyre' ? (n.skarp ? 135 : 90) : (n.skarp ? -135 : -90), m, tekst: svingTekst(s), gate: n.gate, id: 'm' + n.i, restM: rest });
  }
  const g = nesteSving(pts, pos, kursGrader);
  if (g && g.kind === 'sving') return medSving({ fase: 'sving', trinn: trinnFor(g.m), pilGrader: g.side === 'høyre' ? (g.skarp ? 135 : 90) : (g.skarp ? -135 : -90), m: g.m, tekst: svingTekst(g), gate: '', id: 'g' + g.side + Math.round((rest - g.m) / 25), restM: rest });
  return gå;
}

/** ALLE SVINGER (v1.218.833): resten av svingene på ruta, nærmeste først, med avstand fra der du er. Ren; uten posisjon eller manøvrer: []. */
export function svingListe({ rute, manøvrer, pos }) {
  const pts = (rute || []).map(ll).filter(p => p && Number.isFinite(p.lat));
  if (!pos || pts.length < 2) return [];
  const best = avstandTilRute(pts, pos);
  return lesManøvrer(manøvrer).filter(x => x.i > best.i && x.i < pts.length).map(x => {
    const m = Math.round(langs(pts, best, x.i));
    return { m, tekst: svingTekst({ kind: 'sving', side: x.side, skarp: x.skarp, m }), side: x.side, gate: x.gate };
  });
}

/** Er nøkkelen varslet før? `sist` er siste nøkkel eller et Set av alle: GPS som vipper rundt 30 m skal ikke varsle samme sving om igjen. */
export const alt = (sist, nøkkel) => sist instanceof Set ? sist.has(nøkkel) : sist === nøkkel;

/** Vibrasjon per trinn (v1.218.832): «snart» én kort, «nå» to. Ren: gir { nøkkel, mønster } eller null; nøkkelen (sving + trinn) sendes inn igjen som `sist`, så hvert trinn varsler én gang. */
export function varselFor(tilstand, sist) {
  if (!tilstand || tilstand.fase !== 'sving' || !tilstand.id) return null;
  const mønster = tilstand.trinn === 'nå' ? [60, 80, 60] : tilstand.trinn === 'snart' ? [60] : null;
  if (!mønster) return null;
  const nøkkel = tilstand.id + ':' + tilstand.trinn;
  return alt(sist, nøkkel) ? null : { nøkkel, mønster };
}
