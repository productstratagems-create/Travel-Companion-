/**
 * REISEKORT-KARTET: SAMME SYMBOLIKK SOM REISE (v1.218.398). Bestilt: «Bruk samme symbolikk med mer i Reisekort kartet som i Reise.»
 * Reise tegner «tilbudet rundt deg»: modusglyf for det NÆRMESTE stoppet per transportmiddel, «gåtid: N min» og avgangsbrikker («73 · 2 min»), og små stille prikker
 * for resten. Reisekort har Auto-tavlas data (retninger med `calls`, knutepunktets nabostopp med `call._fra`); denne modulen gjør dem om til Reises form og DELEGERER
 * til Reises egne funksjoner (`tilRad`, `tilbudPerModus`, `rekker`): én definisjon, ikke en kopi. Ren: alt sendes inn. «Med mer» = Auto-tavlas lag (bein, plattformer,
 * gangrute, filter) tegnes ved siden av, uendret.
 */
import { tilbudPerModus } from './reise/tilbud.js';
import { rekker } from './reise/situasjon.js';
import { tilRad, NØYTRALE_MAKS } from './reise/inngang.js';
import { erInnstilt } from '../innstilt.js';
import { stoppForKall } from '../stoppModi.js';

const tall = x => (Number.isFinite(x) ? x : null);

/**
 * @param o.stopper     stoppene som kartet kjenner: {id, name, lat, lon, distM?}
 * @param o.dirs        Auto-tavlas retninger: {frontText, nextMs, lines[{code,id,colour,mode}], calls:[{ms, call, innstilt}]}
 * @param o.tavleStopp  tavlas eget stopp (radene uten `_fra` går herfra)
 * @param o.gangMinFor  (stopp) => gangminutter | null
 * @param o.anbefalt    KORTETS anbefalte avgang `{stoppId, ms}` (v1.218.545, én definisjon med anbefalt-kortet); `null` = ingen anbefaling; utelatt = første avgang du rekker
 * @param o.posisjon    Reises posisjonstilstand ({usable, grå, kind}) — «vet ikke» når den er grå
 * @returns Array<{navn, id, lat, lon, avg, tilbud?, anbefalt, nøytral}> i samme form som Reises `kartFakta.stopp`
 */
export function reisekortStopp({ stopper, dirs, tavleStopp, gangMinFor, posisjon, nå, nøytraleMaks = NØYTRALE_MAKS, anbefalt }) {
  const stopp = new Map();
  for (const s of stopper || []) {
    if (!s || !s.id || !Number.isFinite(s.lat) || !Number.isFinite(s.lon)) continue;
    const g = gangMinFor ? gangMinFor(s) : null;
    stopp.set(s.id, { id: s.id, navn: s.name || s.navn || '', lat: s.lat, lon: s.lon, gangMin: tall(g), gangM: tall(s.distM), rader: [] });
  }
  // Raden hører til stoppet den går fra: nabostoppets rader (`call._fra`) står IKKE på tavlas stopp (T-bane 3 hører til Mortensrud, ikke bussstoppet Stenbråten, v1.218.393).
  for (const d of dirs || []) {
    const sett = new Set();
    for (const c of (d && d.calls) || []) {
      if (!c || c.innstilt || erInnstilt(c.call) || !Number.isFinite(c.ms)) continue;   // v1.218.559: innstilt slik resten av appen leser den (serviceJourney.cancellation)
      // Avgangen hører til stoppet dens EGET kall sier (src/stoppModi.js), ikke til ankeret den tilfeldigvis ble hentet for (v1.218.580: «Olasrudveien er ikke T-banestopp»).
      const hit = stoppForKall(c.call, stopp, tavleStopp && tavleStopp.id), sid = hit && hit.id;
      if (!sid || sett.has(sid)) continue;
      sett.add(sid);   // første (tidligste) avgang per retning og stopp, som Reise
      stopp.get(sid).rader.push(tilRad({ ...d, nextMs: c.ms, call: c.call }, sid));
    }
  }
  const alle = [...stopp.values()];
  const tb = tilbudPerModus(alle, { posisjon, nå });
  const lagBrikke = (r, s, anbefalt) => ({ linje: (r.linje && r.linje.code) || '', min: Math.floor((r.nesteMs - nå) / 60000), ms: r.nesteMs, radId: r.id,
    rekker: rekker({ avgangMs: r.nesteMs, gangMin: s.gangMin, posisjon, nå }), gåOm: Number.isFinite(s.gangMin) ? Math.floor((r.nesteMs - s.gangMin * 60000 - nå) / 60000) : null, anbefalt });
  // ANBEFALT = KORTETS anbefalte avgang (v1.218.545: kartet støtter anbefalingen, ikke en egen regel). Utelatt parameter = første avgang du rekker (som lista). Ukjent posisjon: ingen anbefaling.
  let anb = null, anbStopp = null;
  if (anbefalt === undefined) {
    for (const s of alle) for (const r of s.rader) { if (Number.isFinite(r.nesteMs) && rekker({ avgangMs: r.nesteMs, gangMin: s.gangMin, posisjon, nå }) === 'rekker' && (!anb || r.nesteMs < anb.r.nesteMs)) anb = { r, s }; }
    if (anb) anbStopp = anb.s;
  } else if (anbefalt && stopp.has(anbefalt.stoppId)) {
    const s = stopp.get(anbefalt.stoppId); anbStopp = s;
    const r = s.rader.find(x => Number.isFinite(x.nesteMs) && Number.isFinite(anbefalt.ms) && Math.abs(x.nesteMs - anbefalt.ms) < 30000);
    if (r) anb = { r, s };
  }
  const perStopp = new Map();
  tb.forEach(t => perStopp.set(t.stoppId, [...(perStopp.get(t.stoppId) || []), t]));
  let nøytrale = 0;
  const ut = [];
  for (const s of alle) {
    const t = perStopp.get(s.id);
    const anbHer = anb && anb.s === s ? anb.r : null, erAnb = anbStopp === s;
    if (t || anbHer || erAnb) {
      // Andre stopp tones ned når en anbefaling finnes: «gå om» står bare der du skal gå (v1.218.545).
      const brikker = (t || []).map(x => ({ linje: x.linje, min: x.min, ms: x.ms, radId: x.radId, rekker: x.rekker, gåOm: x.gåOm, anbefalt: !!anbHer && anbHer.id === x.radId, ...(anbStopp && !erAnb ? { dempet: true } : {}) }));
      if (anbHer && !brikker.some(b => b.radId === anbHer.id)) brikker.push(lagBrikke(anbHer, s, true));
      const avg = brikker.sort((a, b) => a.min - b.min).slice(0, 3);
      ut.push({ navn: s.navn, id: s.id, lat: s.lat, lon: s.lon, avg, tilbud: t ? t.map(x => ({ modus: x.modus, gangMin: x.gangMin })) : undefined, anbefalt: erAnb || avg.some(a => a.anbefalt), nøytral: false });
    } else {
      ut.push({ navn: s.navn, id: s.id, lat: s.lat, lon: s.lon, avg: [], anbefalt: false, nøytral: nøytrale++ < nøytraleMaks });
    }
  }
  return ut.filter(s => s.tilbud || s.anbefalt || s.nøytral);
}
