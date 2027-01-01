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
/** Ute av ruta og snudd feil vei: mer enn dette fra retningen du skal. */
export const SNU_GRADER = 120;

/** Meter langs ruta fra nærmeste punkt på den til punkt nr. `til`. */
function langs(pts, best, til) {
  let m = avstand(best.q, pts[best.i + 1]);
  for (let j = best.i + 1; j < til; j++) m += avstand(pts[j], pts[j + 1]);
  return m;
}

/**
 * @returns {{fase:'ukjent'|'gå'|'sving'|'avvik'|'framme', pilGrader:(number|null), m:(number|null), tekst:string, gate:string, id:(string|null), restM:(number|null)}}
 * pilGrader: pilens retning RELATIVT til kursen din (0 = rett fram, positiv = høyre), null uten kurs.
 */
export function navigasjonTilstand({ rute, manøvrer, pos, kurs: kursGrader, stoppNavn, avvikBekreftet = true }) {
  const tom = (fase, ekstra) => ({ fase, pilGrader: null, m: null, tekst: '', gate: '', id: null, restM: null, ...ekstra });
  const pts = (rute || []).map(ll).filter(p => p && Number.isFinite(p.lat));
  if (!pos || pts.length < 2) return tom('ukjent');
  const mål = pts[pts.length - 1];
  const tilMål = avstand(pos, mål);
  const best = avstandTilRute(pts, pos);
  if (tilMål <= FRAMME_M) {
    const s = nesteSving(pts, pos, kursGrader);
    const side = s && s.kind === 'framme' ? s.side : null;
    return tom('framme', { m: Math.round(tilMål), restM: Math.round(tilMål), pilGrader: Number.isFinite(kursGrader) ? Math.round(vri(kursGrader, kurs(pos, mål))) : null, tekst: side ? svingTekst(s, stoppNavn) : (stoppNavn || 'stoppet') + ' er like ved' });
  }
  if (best.d > UTENFOR_RUTA_M && avvikBekreftet) return tom('avvik', { restM: Math.round(tilMål) });
  const rest = Math.round(langs(pts, best, pts.length - 1));
  // Valhallas manøvrer først; ellers geometrien.
  const mans = lesManøvrer(manøvrer).filter(x => x.i > best.i);
  if (mans.length) {
    const n = mans[0], m = Math.round(langs(pts, best, n.i));
    const s = { kind: 'sving', side: n.side, skarp: n.skarp, m };
    return { fase: 'sving', trinn: trinnFor(m), pilGrader: n.side === 'høyre' ? (n.skarp ? 135 : 90) : (n.skarp ? -135 : -90), m, tekst: svingTekst(s), gate: n.gate, id: 'm' + n.i, restM: rest };
  }
  const g = nesteSving(pts, pos, kursGrader);
  if (g && g.kind === 'sving') return { fase: 'sving', trinn: trinnFor(g.m), pilGrader: g.side === 'høyre' ? (g.skarp ? 135 : 90) : (g.skarp ? -135 : -90), m: g.m, tekst: svingTekst(g), gate: '', id: 'g' + g.side + Math.round((rest - g.m) / 25), restM: rest };
  const frem = pts[Math.min(best.i + 1, pts.length - 1)];
  const pil = Number.isFinite(kursGrader) ? Math.round(vri(kursGrader, kurs(pos, frem))) : null;
  const snu = pil != null && Math.abs(pil) > SNU_GRADER;   // snudd feil vei (ofte ved start): si det
  return { fase: 'gå', snu, pilGrader: pil, m: null, tekst: snu ? 'snu deg' : '', gate: '', id: null, restM: rest };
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

/** Vibrasjon per trinn (v1.218.832): «snart» én kort, «nå» to. Ren: gir { nøkkel, mønster } eller null; nøkkelen (sving + trinn) sendes inn igjen som `sist`, så hvert trinn varsler én gang. */
export function varselFor(tilstand, sist) {
  if (!tilstand || tilstand.fase !== 'sving' || !tilstand.id) return null;
  const mønster = tilstand.trinn === 'nå' ? [60, 80, 60] : tilstand.trinn === 'snart' ? [60] : null;
  if (!mønster) return null;
  const nøkkel = tilstand.id + ':' + tilstand.trinn;
  return nøkkel !== sist ? { nøkkel, mønster } : null;
}
