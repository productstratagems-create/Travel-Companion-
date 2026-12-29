/**
 * FOKUS MED «ALLE» RETNINGER (v1.218.770): ett anbefalt kort per retning, med retningschipen nederst til høyre som på de vanlige kortene.
 * Ren (ingen DOM/state): gruppering, rekkefølge, tak og «ingen du rekker» er definert her; auto.js tegner kortene med `fokusHandlingHtml`.
 * Retningen er DEN SAMME dommen som chipen (`x.retningMerkeId`, `retningMerke` i src/retningsvalg.js): kortet og chipen kan ikke være uenige.
 */
import { esc } from './fmt.js';

/**
 * @param rekker     avgangene du rekker, hver med `retningMerkeId` ('' = retning ukjent)
 * @param rekkefølge retningsknappenes id-er i rekkefølge (uten «alle»)
 * @param velg       rader → anbefalt ({rad,…}) eller null
 * @param tekstFor   id → chipteksten
 * @returns {{ kort:{id,tekst,a}[], tomme:{id,tekst}[] }}   (v1.218.771: ingen tak — hver retning har sitt kort; ruller du, ruller du)
 */
export function anbefalingerPerRetning({ rekker = [], rekkefølge = [], velg, tekstFor = id => id }) {
  const grupper = new Map();
  for (const x of rekker) { if (!x) continue; const id = x.retningMerkeId || ''; if (!grupper.has(id)) grupper.set(id, []); grupper.get(id).push(x); }
  const ider = [...rekkefølge.filter(id => id && id !== 'alle'), ...[...grupper.keys()].filter(id => id && !rekkefølge.includes(id)), ''];   // ukjent retning sist; filtreres aldri bort
  const alle = [], tomme = [];
  for (const id of ider) {
    const a = grupper.has(id) ? velg(grupper.get(id)) : null;
    if (a && a.rad) alle.push({ id, tekst: id ? tekstFor(id) : '', a });
    else if (id) tomme.push({ id, tekst: tekstFor(id) });
  }
  return { kort: alle, tomme };
}

/** Kortene og den dempede linja for retninger uten avgang du rekker. @param tegn (k, indeks) → kortets html */
export function fokusRetningerHtml(r, tegn) {
  if (!r) return '';
  return r.kort.map((k, i) => tegn(k, i)).join('')
    + (r.tomme.length ? '<div class="fokus-ingen">Ingen du rekker: ' + r.tomme.map(t => esc(t.tekst)).join(' · ') + '</div>' : '');
}
