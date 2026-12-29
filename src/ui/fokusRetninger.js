/**
 * FOKUS MED «ALLE» RETNINGER (v1.218.770): ett anbefalt kort per retning, med retningschipen nederst til høyre som på de vanlige kortene.
 * Ren (ingen DOM/state): gruppering, rekkefølge, tak og «ingen du rekker» er definert her; auto.js tegner kortene med `fokusHandlingHtml`.
 * Retningen er DEN SAMME dommen som chipen (`x.retningMerkeId`, `retningMerke` i src/retningsvalg.js): kortet og chipen kan ikke være uenige.
 */
import { esc } from './fmt.js';
import { foldAttr } from './fold.js';

export const FOKUS_RETNING_MAKS = 3;

/**
 * @param rekker     avgangene du rekker, hver med `retningMerkeId` ('' = retning ukjent)
 * @param rekkefølge retningsknappenes id-er i rekkefølge (uten «alle»)
 * @param velg       rader → anbefalt ({rad,…}) eller null
 * @param tekstFor   id → chipteksten
 * @returns {{ kort:{id,tekst,a}[], flere:{id,tekst,a}[], tomme:{id,tekst}[] }}
 */
export function anbefalingerPerRetning({ rekker = [], rekkefølge = [], velg, tekstFor = id => id, maks = FOKUS_RETNING_MAKS }) {
  const grupper = new Map();
  for (const x of rekker) { if (!x) continue; const id = x.retningMerkeId || ''; if (!grupper.has(id)) grupper.set(id, []); grupper.get(id).push(x); }
  const ider = [...rekkefølge.filter(id => id && id !== 'alle'), ...[...grupper.keys()].filter(id => id && !rekkefølge.includes(id)), ''];   // ukjent retning sist; filtreres aldri bort
  const alle = [], tomme = [];
  for (const id of ider) {
    const a = grupper.has(id) ? velg(grupper.get(id)) : null;
    if (a && a.rad) alle.push({ id, tekst: id ? tekstFor(id) : '', a });
    else if (id) tomme.push({ id, tekst: tekstFor(id) });
  }
  return { kort: alle.slice(0, maks), flere: alle.slice(maks), tomme };
}

/** Kortene, «N retninger til» (fold, husket) og den dempede linja for retninger uten avgang du rekker. @param tegn (k, indeks) → kortets html */
export function fokusRetningerHtml(r, tegn) {
  if (!r) return '';
  const i0 = r.kort.length;
  return r.kort.map((k, i) => tegn(k, i)).join('')
    + (r.flere.length ? '<details class="fokus-flere"' + foldAttr('fokusRetninger') + '><summary>' + r.flere.length + (r.flere.length === 1 ? ' retning til' : ' retninger til') + '</summary>' + r.flere.map((k, i) => tegn(k, i0 + i)).join('') + '</details>' : '')
    + (r.tomme.length ? '<div class="fokus-ingen">Ingen du rekker: ' + r.tomme.map(t => esc(t.tekst)).join(' · ') + '</div>' : '');
}
