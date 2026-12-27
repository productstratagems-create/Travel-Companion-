/**
 * FOKUSVISNING: ETTER AVSTIGNING TIL FRAMME (v1.218.648–649). Fem faser, én definisjon (`etterFase`): bytte (går om N min), ved (du står ved avgangsstedet), gikk (bussen er gått),
 * strekk (siste gange, N min igjen) og framme. Presentasjon av det appen allerede har lagret (`derEtter`) og posisjonen den har — ingen ny regel. Uten posisjon, eller med grå prikk,
 * står bare det appen vet fra reisesøket (opprinnelig gangtid), aldri «ved» eller «framme». Ren.
 */
import { esc, clk, varighetTekst } from './fmt.js';

export const FRAMME_M = 40;       // innen så langt fra målet er du framme
export const VED_M = 120;         // = AT_STOP_M (api/approach.js), bundet av test
export const GIKK_MS = 90_000;    // bussen regnes gått først etter dette: sanntid kan flytte avgangen

/**
 * @param {{etter:object|null, nå:number, pos?:{avstM:number|null, igjenMin:number|null, grå?:boolean}|null}} o  `pos.avstM` = avstand til MÅLET (siste strekk) eller til avgangsstedet (bytte).
 * @returns {'bytte'|'ved'|'gikk'|'strekk'|'framme'|null}
 */
export function etterFase({ etter, nå, pos = null } = {}) {
  if (!etter) return null;
  const ok = pos && !pos.grå && Number.isFinite(pos.avstM);
  if (etter.bytte && etter.bytte.kode) {
    const ms = etter.bytte.ms;
    if (ms != null && nå > ms + GIKK_MS) return 'gikk';
    return ok && pos.avstM <= VED_M ? 'ved' : 'bytte';
  }
  if (etter.slutt && etter.mål && etter.gangMin) return ok && pos.avstM <= FRAMME_M ? 'framme' : 'strekk';
  return null;
}

const ledd = t => '<span class="fh-ledd">' + esc(t) + '</span>';

/** @param {{etter:object|null, nå:number, pos?:object|null}} o */
export function fokusEtterHtml({ etter, nå, pos = null } = {}) {
  if (!etter || !etter.stopp || !etter.stopp.name) return '';
  const fase = etterFase({ etter, nå, pos });
  if (!fase) return '';
  const ok = pos && !pos.grå && Number.isFinite(pos.igjenMin);
  const gang = etter.gangMin ? varighetTekst(etter.gangMin) + ' gange' : '';
  let hvor = 'Du gikk av ved <b>' + esc(etter.stopp.name) + '</b>', hero = '', rad = '', stram = false;
  if (fase === 'framme') { hvor = 'Du er framme'; hero = '<b>' + esc(etter.mål) + '</b>'; }
  else if (fase === 'strekk') {
    const igjen = ok ? Math.max(1, pos.igjenMin) : etter.gangMin;
    hero = '<b>' + igjen + '</b><small>min ' + (ok ? 'igjen' : 'gange') + '</small>'; rad = ledd('til ' + etter.mål);
  } else {
    const b = etter.bytte, min = b.ms != null ? Math.round((b.ms - nå) / 60000) : null;
    if (fase === 'gikk') { hero = '<small>bussen gikk</small><b>' + esc(b.kode) + '</b>'; rad = ledd(b.ms != null ? 'kl. ' + clk(b.ms) : ''); }
    else {
      const gåNå = fase === 'bytte' && ok && min != null && min <= pos.igjenMin;
      stram = gåNå;
      hero = gåNå ? '<b>gå nå</b>' : '<small>bytt til</small><b>' + esc(b.kode) + '</b>' + (b.front ? '<small>mot ' + esc(b.front) + '</small>' : '');
      if (gåNå) rad += ledd('til ' + b.kode + (b.front ? ' mot ' + b.front : ''));
      rad += [b.ms != null ? (fase === 'ved' ? 'du er ved stoppet · går ' : 'går ') + clk(b.ms) + (min != null && min >= 0 ? ' · om ' + varighetTekst(min) : '') : '',
        b.spor ? 'spor ' + b.spor : '', fase === 'ved' ? '' : (ok ? varighetTekst(pos.igjenMin) + ' å gå' : gang)].filter(Boolean).map(ledd).join('');
    }
  }
  return '<section class="fokus-etter fokus-ombord' + '' + '" data-fase="etter" data-etter="' + fase + '" aria-label="Etter avstigning">'
    + '<div class="fh-linje" data-el="hvor"><span class="fh-retning">' + hvor + '</span></div>'
    + '<div class="fh-tall' + (stram ? ' fh-stram' : '') + '" data-el="hero">' + hero + '</div>'
    + (rad ? '<div class="fh-rad" data-el="støtte">' + rad + '</div>' : '') + '</section>';
}
