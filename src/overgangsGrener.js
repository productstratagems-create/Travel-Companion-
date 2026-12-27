/**
 * OVERGANGSGRENER (v1.218.629). Skive 2 av om bord-kartet i Reisekort: når du sitter på en tur og neste stopp har overganger, viser kartet HVORDAN de forgreiner seg —
 * en kort strek ut fra stoppet i retningen hver overgang kjører, med lapp («72 · 74 · øst · om 4 min»). Svaret på «hvor kan jeg komme videre herfra?» uten å lese lista.
 *
 * ÉN DEFINISJON AV UTVALGET: radene er de `overganger()` (src/overganger.js) alt har gitt til lista under kartet — maks 3, relevante først, ikke innstilte, ikke de du ikke rekker.
 * Ingen egen overgangsregel her; bare geometri: klipp turens spor ved stoppet, ta de neste GREN_M meter, slå sammen grener som peker omtrent samme vei.
 *
 * Ren: ingen DOM, intet nett, ingen views. Sporene kommer inn som en funksjon (jid → polylinje | undefined).
 */
import { varighetTekst } from './ui/fmt.js';
import { projectOnPath, measurePath, pointAtDistance } from './ui/path.js';
import { retningGrader, kompassOrd } from './stoppFakta.js';

/** Hvor langt grenen går ut fra stoppet. */
export const GREN_M = 600;
/** Grener som peker mindre enn dette fra hverandre er én gren med flere lapper (mot 0°/360°-hoppet). */
export const GREN_VINKEL = 25;
/** Linja må passere så nær stoppet for å regnes som en overgang HER (plattform ≠ stoppunkt, men ikke en annen gate). */
export const GREN_AVVIK_M = 150;

const forskjell = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

/** Grenen til én rad: stedet på sporet nærmest stoppet og de neste GREN_M meterne framover, eller null. */
function enGren(stopp, rad, spor) {
  const m = measurePath(spor);
  const p = m ? projectOnPath(stopp, spor) : null;
  if (!p || p.dist > GREN_AVVIK_M) return null;
  const til = Math.min(p.along + GREN_M, m.total);
  if (til - p.along < 30) return null;                  // linja ender her: ingenting å grene ut til
  const pts = [[p.lat, p.lon]];
  for (let i = p.segIdx + 1; i < spor.length && m.cum[i] < til; i++) pts.push(spor[i]);
  const slutt = pointAtDistance(spor, til);
  pts.push([slutt.lat, slutt.lon]);
  const vinkel = retningGrader({ lat: pts[0][0], lon: pts[0][1] }, { lat: slutt.lat, lon: slutt.lon });
  return Number.isFinite(vinkel) ? { pts, vinkel } : null;
}

/**
 * @param {{lat:number,lon:number}} stopp   stoppet overgangene gjelder (neste stopp)
 * @param {Array} rader  `overganger().rader`: {c:{journeyId, ln:{publicCode, presentation:{colour}}, dest}, mins, rcls}
 * @param {(jid:string)=>Array|null|undefined} spor
 * @returns {Array<{pts:Array, vinkel:number, retning:string, medlemmer:Array<{linje,dest,mins,rcls,farge}>, farge:string|null}>}
 */
export function grenerFra({ stopp, rader, spor } = {}) {
  if (!stopp || !Number.isFinite(stopp.lat) || !Array.isArray(rader) || typeof spor !== 'function') return [];
  const enkelt = [];
  for (const r of rader) {
    const c = r && r.c, sp = c && c.journeyId ? spor(c.journeyId) : null;
    if (!sp || sp.length < 2) continue;
    const g = enGren(stopp, r, sp);
    if (!g) continue;
    const ln = c.ln || {};
    enkelt.push({ ...g, medlem: { linje: ln.publicCode || '', dest: c.dest || '', mins: r.mins, rcls: r.rcls, farge: ln.presentation && ln.presentation.colour ? '#' + String(ln.presentation.colour).replace('#', '') : null } });
  }
  const grupper = [];
  for (const g of enkelt.sort((a, b) => a.medlem.mins - b.medlem.mins)) {
    const hit = grupper.find(x => forskjell(x.vinkel, g.vinkel) <= GREN_VINKEL);
    if (hit) hit.medlemmer.push(g.medlem);
    else grupper.push({ pts: g.pts, vinkel: g.vinkel, retning: kompassOrd(g.vinkel), medlemmer: [g.medlem], farge: g.medlem.farge });
  }
  return grupper;
}

/** Lappen på grenen: linjene (første du rekker først), retning og tid til den første; farge-klassen følger den første. Ren. */
export function grenLapp(g) {
  const m = g.medlemmer, første = m[0];
  return { tekst: m.map(x => x.linje).join(' · ') + ' · ' + g.retning + ' · om ' + varighetTekst(Math.max(0, første.mins)), rcls: første.rcls };
}
