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

const tall = x => (Number.isFinite(x) ? x : null);

/**
 * @param o.stopper     stoppene som kartet kjenner: {id, name, lat, lon, distM?}
 * @param o.dirs        Auto-tavlas retninger: {frontText, nextMs, lines[{code,id,colour,mode}], calls:[{ms, call, innstilt}]}
 * @param o.tavleStopp  tavlas eget stopp (radene uten `_fra` går herfra)
 * @param o.gangMinFor  (stopp) => gangminutter | null
 * @param o.posisjon    Reises posisjonstilstand ({usable, grå, kind}) — «vet ikke» når den er grå
 * @returns Array<{navn, id, lat, lon, avg, tilbud?, anbefalt, nøytral}> i samme form som Reises `kartFakta.stopp`
 */
export function reisekortStopp({ stopper, dirs, tavleStopp, gangMinFor, posisjon, nå, nøytraleMaks = NØYTRALE_MAKS }) {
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
      if (!c || c.innstilt || !Number.isFinite(c.ms)) continue;
      const sid = (c.call && c.call._fra && c.call._fra.id) || (tavleStopp && tavleStopp.id);
      if (!sid || sett.has(sid) || !stopp.has(sid)) continue;
      sett.add(sid);   // første (tidligste) avgang per retning og stopp, som Reise
      stopp.get(sid).rader.push(tilRad({ ...d, nextMs: c.ms, call: c.call }, sid));
    }
  }
  const alle = [...stopp.values()];
  const tb = tilbudPerModus(alle, { posisjon, nå });
  const lagBrikke = (r, s, anbefalt) => ({ linje: (r.linje && r.linje.code) || '', min: Math.floor((r.nesteMs - nå) / 60000), radId: r.id,
    rekker: rekker({ avgangMs: r.nesteMs, gangMin: s.gangMin, posisjon, nå }), gåOm: Number.isFinite(s.gangMin) ? Math.floor((r.nesteMs - s.gangMin * 60000 - nå) / 60000) : null, anbefalt });
  // ANBEFALT = første avgang du rekker (samme regel som lista). Ukjent posisjon: ingen anbefaling.
  let anb = null;
  for (const s of alle) for (const r of s.rader) { if (Number.isFinite(r.nesteMs) && rekker({ avgangMs: r.nesteMs, gangMin: s.gangMin, posisjon, nå }) === 'rekker' && (!anb || r.nesteMs < anb.r.nesteMs)) anb = { r, s }; }
  const perStopp = new Map();
  tb.forEach(t => perStopp.set(t.stoppId, [...(perStopp.get(t.stoppId) || []), t]));
  let nøytrale = 0;
  const ut = [];
  for (const s of alle) {
    const t = perStopp.get(s.id);
    const anbHer = anb && anb.s === s ? anb.r : null;
    if (t || anbHer) {
      const brikker = (t || []).map(x => ({ linje: x.linje, min: x.min, radId: x.radId, rekker: x.rekker, gåOm: x.gåOm, anbefalt: !!anbHer && anbHer.id === x.radId }));
      if (anbHer && !brikker.some(b => b.radId === anbHer.id)) brikker.push(lagBrikke(anbHer, s, true));
      const avg = brikker.sort((a, b) => a.min - b.min).slice(0, 3);
      ut.push({ navn: s.navn, id: s.id, lat: s.lat, lon: s.lon, avg, tilbud: t ? t.map(x => ({ modus: x.modus, gangMin: x.gangMin })) : undefined, anbefalt: avg.some(a => a.anbefalt), nøytral: false });
    } else {
      ut.push({ navn: s.navn, id: s.id, lat: s.lat, lon: s.lon, avg: [], anbefalt: false, nøytral: nøytrale++ < nøytraleMaks });
    }
  }
  return ut.filter(s => s.tilbud || s.anbefalt || s.nøytral);
}
