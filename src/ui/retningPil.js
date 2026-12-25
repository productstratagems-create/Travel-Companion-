/** Pil mot stoppet (v1.218.691): tegnet SVG rotert etter kompassgrader fra deg til stoppet (0 = nord, som kartet; ikke mot telefonens retning). Ingen grader = ingen pil («Si hva du ikke vet»). Ren. */
export const PIL_PATH = 'M12 3L18.5 19L12 15.5L5.5 19Z';
export function retningPilHtml(grader, px = 14) {
  if (!Number.isFinite(grader)) return '';
  const g = ((Math.round(grader) % 360) + 360) % 360;
  return '<svg class="auto-pil" viewBox="0 0 24 24" width="' + px + '" height="' + px + '" fill="currentColor" aria-hidden="true" focusable="false" style="transform:rotate(' + g + 'deg)" data-grader="' + g + '"><path d="' + PIL_PATH + '"/></svg>';
}
