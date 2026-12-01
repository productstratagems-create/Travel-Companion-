/** SAMMENSETNING (ren): velger opplevelse A og B ved ulike stopp, og søkeområdene for lunsj. Gjenbruker velgVisning/utenMat/erSynlig; ingen ny rangering. */
import { velgVisning, erSynlig } from '../opplevelser.js';
import { utenMat, erMat } from '../opplevelserScore.js';

/** Opplevelsene som kan brukes i en pakke ved et stopp (ikke mat, synlige). */
const kandidatVed = (opplevelserVed, id) => utenMat(((opplevelserVed.get(id) && opplevelserVed.get(id).liste) || []).filter(o => !erMat(o) && erSynlig(o)));

/** Nøkkelen for «samme attraksjon» på tvers av stopp (navnet; samme sted ligger ofte nær flere stopp). */
export const opplevelseNøkkel = o => String((o && o.navn) || '').trim().toLowerCase();
/** To enkle typegrupper fra opplevelsens egne kategorier: kultur/severdighet/attraksjon → «kultur»; alt annet (natur, friluftsliv, bading, park, ukjent) → «natur». Ingen ny kategorimotor. */
export const typeGruppe = o => ((o && o.kat) || []).some(t => ['kultur', 'severdighet', 'attraksjon'].includes(t.k)) ? 'kultur' : 'natur';

/**
 * ÉN kombinasjon for et ordnet par (p1,p2): A ved p1 og B ved p2 (ulike navn). `null` når paret ikke kan lage to ulike opplevelser (strukturelt umulig).
 * `vindu` 1 (standard) = toppvalget ved hvert stopp, som før. `vindu` N > 1 = VARIASJON (valgfri, utvalg.variasjonVindu): velg blant de N beste ved stoppet
 *   (1) en attraksjon som IKKE alt er brukt i retningen (`brukt`: sett av opplevelseNøkkel), ellers toppvalget; for B i tillegg (2) en annen typegruppe enn A; (3) beste rang.
 * Rekkefølgen er stabil og kjent; ingen tilfeldighet, ingen ny rangering (rangen er velgVisning sin).
 */
export function parKombinasjon(p1, p2, opplevelserVed, { vindu = 1, brukt = null } = {}) {
  if (!(vindu > 1)) {
    const a = velgVisning(kandidatVed(opplevelserVed, p1.id), 1, null)[0];
    const b = velgVisning(kandidatVed(opplevelserVed, p2.id).filter(o => !a || o.navn !== a.navn), 1, null)[0];
    return a && b ? { p1, p2, A: a, B: b } : null;
  }
  const bruktSett = brukt || new Set(), erBrukt = o => bruktSett.has(opplevelseNøkkel(o));
  const vA = velgVisning(kandidatVed(opplevelserVed, p1.id), vindu, null), a = vA.find(o => !erBrukt(o)) || vA[0];
  if (!a) return null;
  const vB = velgVisning(kandidatVed(opplevelserVed, p2.id).filter(o => o.navn !== a.navn), vindu, null);
  const rang = vB.map((o, i) => ({ o, i, brukt: erBrukt(o) ? 1 : 0, lik: typeGruppe(o) === typeGruppe(a) ? 1 : 0 })).sort((x, y) => x.brukt - y.brukt || x.lik - y.lik || x.i - y.i);
  return rang.length ? { p1, p2, A: a, B: rang[0].o } : null;
}

/**
 * TUR (leveranse 3): én kombinasjon for n = 1–3 ordnede stopp. n = 2 er parKombinasjon uendret. n = 1: A ved stoppet. n = 3: (A,B) som for par, så C ved stopp 3
 * (ikke A eller B; med vindu > 1 helst ikke brukt i retningen og av en annen typegruppe enn B). Gir { stopper, opplevelser, p1, p2?, p3?, A, B?, C? } eller null.
 */
export function turKombinasjon(stopper, opplevelserVed, { vindu = 1, brukt = null } = {}) {
  const n = stopper.length, ut = (o) => ({ stopper, opplevelser: o, p1: stopper[0], ...(stopper[1] ? { p2: stopper[1] } : {}), ...(stopper[2] ? { p3: stopper[2] } : {}), A: o[0], ...(o[1] ? { B: o[1] } : {}), ...(o[2] ? { C: o[2] } : {}) });
  if (n === 2 || n === 3) {
    const par = parKombinasjon(stopper[0], stopper[1], opplevelserVed, { vindu, brukt }); if (!par) return null;
    if (n === 2) return ut([par.A, par.B]);
    const bruktSett = brukt || new Set(), navn = new Set([par.A.navn, par.B.navn]), v = velgVisning(kandidatVed(opplevelserVed, stopper[2].id).filter(o => !navn.has(o.navn)), Math.max(1, vindu), null);
    if (!v.length) return null;
    const c = vindu > 1 ? v.map((o, i) => ({ o, i, brukt: bruktSett.has(opplevelseNøkkel(o)) ? 1 : 0, lik: typeGruppe(o) === typeGruppe(par.B) ? 1 : 0 })).sort((x, y) => x.brukt - y.brukt || x.lik - y.lik || x.i - y.i)[0].o : v[0];
    return ut([par.A, par.B, c]);
  }
  if (n === 1) {
    const v = velgVisning(kandidatVed(opplevelserVed, stopper[0].id), Math.max(1, vindu), null), bruktSett = brukt || new Set(), a = vindu > 1 ? (v.find(o => !bruktSett.has(opplevelseNøkkel(o))) || v[0]) : v[0];
    return a ? ut([a]) : null;
  }
  return null;
}

/** Kombinasjoner (p1,p2) i én retning: A ved p1 og B ved p2 (ulike stopp ⇒ kollektiv mellom dem). Første `maks` i rekkefølgen i, j (B2-oppførsel, beholdt). */
export function kombinasjoner(stopper, opplevelserVed, maks = 2) {
  const ut = [];
  for (let i = 0; i < stopper.length; i++) for (let j = 0; j < stopper.length; j++) {
    if (i === j) continue;
    const k = parKombinasjon(stopper[i], stopper[j], opplevelserVed);
    if (k) ut.push(k);
    if (ut.length >= maks) return ut;
  }
  return ut;
}

/** Lunsjsøkeområdene (scenarioets `lunsj.områder`): rundt opplevelse A, rundt stopp 1 og rundt stopp 2. */
export function lunsjOmråder({ p1, p2, A }, scenario) {   // områder uten punkt (stopp 2 ved én opplevelse) utelates
  const alle = { opplevelse: { id: 'A', type: 'opplevelse', navn: A.navn, lat: A.lat, lon: A.lon }, holdeplass1: { id: 'P1', type: 'holdeplass1', navn: p1.navn, lat: p1.lat, lon: p1.lon },
    holdeplass2: p2 ? { id: 'P2', type: 'holdeplass2', navn: p2.navn, lat: p2.lat, lon: p2.lon } : null };
  return scenario.lunsj.områder.map(t => alle[t]).filter(o => o && Number.isFinite(o.lat) && Number.isFinite(o.lon));
}
