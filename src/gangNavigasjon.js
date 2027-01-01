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
export function navigasjonTilstand({ rute, manøvrer, pos, kurs: kursGrader, stoppNavn }) {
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
  if (best.d > UTENFOR_RUTA_M) return tom('avvik', { restM: Math.round(tilMål) });
  const rest = Math.round(langs(pts, best, pts.length - 1));
  // Valhallas manøvrer først; ellers geometrien.
  const mans = lesManøvrer(manøvrer).filter(x => x.i > best.i);
  if (mans.length) {
    const n = mans[0], m = Math.round(langs(pts, best, n.i));
    const s = { kind: 'sving', side: n.side, skarp: n.skarp, m };
    return { fase: 'sving', pilGrader: n.side === 'høyre' ? (n.skarp ? 135 : 90) : (n.skarp ? -135 : -90), m, tekst: svingTekst(s), gate: n.gate, id: 'm' + n.i, restM: rest };
  }
  const g = nesteSving(pts, pos, kursGrader);
  if (g && g.kind === 'sving') return { fase: 'sving', pilGrader: g.side === 'høyre' ? (g.skarp ? 135 : 90) : (g.skarp ? -135 : -90), m: g.m, tekst: svingTekst(g), gate: '', id: 'g' + g.side + Math.round((rest - g.m) / 25), restM: rest };
  const frem = pts[Math.min(best.i + 1, pts.length - 1)];
  return { fase: 'gå', pilGrader: Number.isFinite(kursGrader) ? Math.round(vri(kursGrader, kurs(pos, frem))) : null, m: null, tekst: '', gate: '', id: null, restM: rest };
}

/** Vibrer én gang per sving, når den er nær. Ren: gir ny «sist vibrert»-id eller null. */
export const VIBRER_M = 25;
export function skalVibrere(tilstand, sist) {
  return tilstand && tilstand.fase === 'sving' && tilstand.id && tilstand.m != null && tilstand.m <= VIBRER_M && tilstand.id !== sist ? tilstand.id : null;
}
