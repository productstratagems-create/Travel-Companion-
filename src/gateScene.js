/**
 * GATEVISNING: GEOMETRIEN (v1.218.835). Ren (meter og grader, ingen DOM, ingen three.js). Gjør rutepunkter (lat/lon) om til en scene sett fra deg: x = meter til høyre, y = meter FRAMOVER (retningen du peker), slik at ruta alltid går oppover i bildet. three.js tegner bare det denne filen gir.
 * Uten kurs står scenen nord-opp (kurs 0) og `nordOpp` er true: visningen sier det i stedet for å gjette.
 */
import { avstand, avstandTilRute } from './gangSteg.js';
import { lesManøvrer } from './gangNavigasjon.js';

const M_PER_GRAD = 111320;
const ll = p => Array.isArray(p) ? { lat: p[0], lon: p[1] } : p;

/** Meter øst (x) og nord (y) fra `pos` til `punkt` (flat jord, bra nok for noen hundre meter). */
export function tilLokal(pos, punkt) {
  const p = ll(punkt), a = ll(pos);
  return { x: (p.lon - a.lon) * M_PER_GRAD * Math.cos(a.lat * Math.PI / 180), y: (p.lat - a.lat) * M_PER_GRAD };
}
/** Dreier øst/nord-meter slik at `kurs` (grader med klokka fra nord) blir «framover» (+y). */
export function rotérTilKurs(l, kurs) {
  const t = (Number.isFinite(kurs) ? kurs : 0) * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  return { x: l.x * c - l.y * s, y: l.x * s + l.y * c };
}
const sjekk = (rute, pos) => {
  const pts = (rute || []).map(ll).filter(p => p && Number.isFinite(p.lat));
  return pos && pts.length >= 2 ? pts : null;
};

/**
 * Båndet på bakken: ruta fra der du står og LENGDE_M framover (lenger enn stoppet: til stoppet), med venstre/høyre kant.
 * @returns {{senter:{x,y}[], venstre:{x,y}[], høyre:{x,y}[], nordOpp:boolean}|null}
 */
export function båndFra(rute, pos, kurs, { lengdeM = 220, bredde = 6 } = {}) {
  const pts = sjekk(rute, pos);
  if (!pts) return null;
  const best = avstandTilRute(pts, pos);
  if (!best) return null;
  const rot = p => rotérTilKurs(tilLokal(pos, p), kurs);
  const fra = [best.q, ...pts.slice(best.i + 1)];
  const senter = [];
  let sum = 0;
  for (let k = 0; k < fra.length; k++) {
    if (k > 0) {
      const d = avstand(fra[k - 1], fra[k]);
      if (sum + d > lengdeM) {   // klipp siste stykke nøyaktig på lengden
        const f = (lengdeM - sum) / d, a = ll(fra[k - 1]), b = ll(fra[k]);
        senter.push(rot({ lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f }));
        break;
      }
      sum += d;
    }
    senter.push(rot(fra[k]));
  }
  const venstre = [], høyre = [];
  senter.forEach((p, k) => {
    const a = senter[Math.max(0, k - 1)], b = senter[Math.min(senter.length - 1, k + 1)];
    let dx = b.x - a.x, dy = b.y - a.y; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
    venstre.push({ x: p.x - dy * bredde / 2, y: p.y + dx * bredde / 2 });
    høyre.push({ x: p.x + dy * bredde / 2, y: p.y - dx * bredde / 2 });
  });
  return { senter, venstre, høyre, nordOpp: !Number.isFinite(kurs) };
}
/** Svingene foran deg som merker på båndet: [{x,y,side,gate,m}] (bare de som ligger innenfor `lengdeM`). */
export function svingMerker(rute, manøvrer, pos, kurs, { lengdeM = 220 } = {}) {
  const pts = sjekk(rute, pos);
  if (!pts) return [];
  const best = avstandTilRute(pts, pos);
  return lesManøvrer(manøvrer).filter(x => x.i > best.i && x.i < pts.length).map(x => {
    const p = rotérTilKurs(tilLokal(pos, pts[x.i]), kurs);
    return { ...p, side: x.side, skarp: x.skarp, gate: x.gate, m: Math.round(Math.hypot(p.x, p.y)) };
  }).filter(x => x.m <= lengdeM);
}
/** Stoppet: posisjon i scenen og luftlinje; `horisont` er true når det ligger utenfor båndets lengde (tegnes da i kanten). */
export function målMerke(rute, pos, kurs, { lengdeM = 220 } = {}) {
  const pts = sjekk(rute, pos);
  if (!pts) return null;
  const p = rotérTilKurs(tilLokal(pos, pts[pts.length - 1]), kurs), m = Math.round(Math.hypot(p.x, p.y));
  return { ...p, m, horisont: m > lengdeM };
}

/** Båndet som trekanter (x, y framover, z opp): { posisjoner: number[], indekser: number[] }. Tom når båndet har under to punkter. Ren, så three.js bare får ferdige tall. */
export function båndTrekanter(bånd, z = 0.03) {
  const posisjoner = [], indekser = [];
  if (!bånd || bånd.senter.length < 2) return { posisjoner, indekser };
  bånd.senter.forEach((_, k) => {
    posisjoner.push(bånd.venstre[k].x, bånd.venstre[k].y, z, bånd.høyre[k].x, bånd.høyre[k].y, z);
    if (k > 0) { const a = (k - 1) * 2; indekser.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  return { posisjoner, indekser };
}
