/** SAMMENSETNING (ren): velger opplevelse A og B ved ulike stopp, og søkeområdene for lunsj. Gjenbruker velgVisning/utenMat/erSynlig; ingen ny rangering. */
import { velgVisning, erSynlig } from '../opplevelser.js';
import { utenMat, erMat } from '../opplevelserScore.js';

/** Kombinasjoner (p1,p2) i én retning: A ved p1 og B ved p2 (ulike stopp ⇒ kollektiv mellom dem). */
export function kombinasjoner(stopper, opplevelserVed, maks = 2) {
  const kandidat = id => utenMat(((opplevelserVed.get(id) && opplevelserVed.get(id).liste) || []).filter(o => !erMat(o) && erSynlig(o)));
  const ut = [];
  for (let i = 0; i < stopper.length; i++) for (let j = 0; j < stopper.length; j++) {
    if (i === j) continue;
    const a = velgVisning(kandidat(stopper[i].id), 1, null)[0];
    const b = velgVisning(kandidat(stopper[j].id).filter(o => !a || o.navn !== a.navn), 1, null)[0];
    if (a && b) ut.push({ p1: stopper[i], p2: stopper[j], A: a, B: b });
    if (ut.length >= maks) return ut;
  }
  return ut;
}

/** Lunsjsøkeområdene (scenarioets `lunsj.områder`): rundt opplevelse A, rundt stopp 1 og rundt stopp 2. */
export function lunsjOmråder({ p1, p2, A }, scenario) {
  const alle = { opplevelse: { id: 'A', type: 'opplevelse', navn: A.navn, lat: A.lat, lon: A.lon }, holdeplass1: { id: 'P1', type: 'holdeplass1', navn: p1.navn, lat: p1.lat, lon: p1.lon },
    holdeplass2: { id: 'P2', type: 'holdeplass2', navn: p2.navn, lat: p2.lat, lon: p2.lon } };
  return scenario.lunsj.områder.map(t => alle[t]);
}
