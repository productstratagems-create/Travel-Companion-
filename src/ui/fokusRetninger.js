/**
 * FOKUS MED «ALLE» RETNINGER (v1.218.770): ett anbefalt kort per retning, med retningschipen øverst til høyre som på de vanlige kortene. Kortene står i tidsrekkefølge (v1.218.778).
 * Ren (ingen DOM/state): gruppering, rekkefølge, tak og «ingen du rekker» er definert her; auto.js tegner kortene med `fokusHandlingHtml`.
 * Retningen er DEN SAMME dommen som chipen (`x.retningMerkeId`, `retningMerke` i src/retningsvalg.js): kortet og chipen kan ikke være uenige.
 */
import { esc, clk, varighetTekst } from './fmt.js';
import { avgangMs } from './tavleRad.js';

/**
 * @param rekker     avgangene du rekker, hver med `retningMerkeId` ('' = retning ukjent)
 * @param rekkefølge retningsknappenes id-er i rekkefølge (uten «alle»)
 * @param velg       rader → anbefalt ({rad,…}) eller null
 * @param tekstFor   id → chipteksten
 * @param ikke       avgangene du IKKE rekker ({retningMerkeId, ms, gåOm, innstilt}): skiller «for sent» fra «ingenting går» (v1.218.775)
 * @param nå          klokka; endret avgangssted (`rekk`) regnes mot den, som kortet
 * @param forklarIngen id → egen forklaring når ingenting går (f.eks. «ingen herfra når hjem-stoppene dine nå»), ellers standardteksten
 * @returns {{ kort:{id,tekst,a}[], tomme:{id,tekst,grunn:'forSent'|'ingen',nesteMs?,forSentMin?,forklaring?}[] }}   (v1.218.771: ingen tak — hver retning har sitt kort; ruller du, ruller du)
 */
export function anbefalingerPerRetning({ rekker = [], rekkefølge = [], velg, tekstFor = id => id, ikke = [], forklarIngen = () => '', nå = Date.now() }) {
  const grupper = new Map();
  for (const x of rekker) { if (!x) continue; const id = x.retningMerkeId || ''; if (!grupper.has(id)) grupper.set(id, []); grupper.get(id).push(x); }
  const ider = [...rekkefølge.filter(id => id && id !== 'alle'), ...[...grupper.keys()].filter(id => id && !rekkefølge.includes(id)), ''];   // ukjent retning sist; filtreres aldri bort
  const alle = [], tomme = [];
  for (const id of ider) {
    const a = grupper.has(id) ? velg(grupper.get(id)) : null;
    if (a && a.rad) alle.push({ id, tekst: id ? tekstFor(id) : '', a });
    else if (id) {
      const sene = (ikke || []).filter(x => x && !x.innstilt && (x.retningMerkeId || '') === id && Number.isFinite(x.ms)).sort((a, b) => a.ms - b.ms);
      if (sene.length) { const x = sene[0]; tomme.push({ id, tekst: tekstFor(id), grunn: 'forSent', nesteMs: x.ms, forSentMin: Number.isFinite(x.gåOm) && x.gåOm < 0 ? Math.ceil(-x.gåOm) : null }); }
      else tomme.push({ id, tekst: tekstFor(id), grunn: 'ingen', forklaring: forklarIngen(id) || '' });
    }
  }
  // SORTERT PÅ TID (v1.218.778, bestilt): det som går først står øverst (stigende). Stabil: like tider beholder knappenes rekkefølge. Kortene og kartet leser denne ene rekkefølgen.
  const tid = k => { const m = k.a.rad ? avgangMs(k.a.rad, nå) : NaN; return Number.isFinite(m) ? m : Infinity; };   // SAMME tid som kortet viser (v1.218.781): endret avgangssted teller
  alle.sort((p, q) => tid(p) - tid(q));
  return { kort: alle, tomme };
}

/** Én linje per retning uten kort: sier om det er FOR SENT eller om INGENTING GÅR (v1.218.775). Én definisjon, bundet av test. */
export function ingenTekst(t) {
  const hode = String(t.tekst || '').charAt(0).toUpperCase() + String(t.tekst || '').slice(1);
  if (t.grunn === 'forSent') return hode + ': neste går ' + clk(t.nesteMs) + ' — du rekker den ikke' + (t.forSentMin ? ' (' + varighetTekst(t.forSentMin) + ' for sent)' : '');
  return hode + ': ' + (t.forklaring || 'ingen avganger herfra nå');
}

/** Kortene og de dempede linjene (én per retning) for retninger uten avgang du rekker. @param tegn (k, indeks) → kortets html */
export function fokusRetningerHtml(r, tegn) {
  if (!r) return '';
  return r.kort.map((k, i) => tegn(k, i)).join('')
    + r.tomme.map(t => '<div class="fokus-ingen">' + esc(ingenTekst(t)) + '</div>').join('');
}
