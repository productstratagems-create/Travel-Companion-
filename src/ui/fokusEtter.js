/**
 * FOKUSVISNING: ETTER AVSTIGNING (v1.218.648). Du har gått av, appen vet hvilket stopp (målt på sporet) og at det er stoppet den anbefalte → hva som skjer nå:
 * bytte (linje, retning, når den går, fra hvilket spor, gange mellom) eller siste strekk (gange til målet). Samme tre plasser som de andre kortene: hvor / hero / støtte.
 * Presentasjon av det appen allerede har lagret (`t.avstigningsanbefalt`, `derEtter`) — ingen ny regel. Ren.
 */
import { esc, clk } from './fmt.js';

/** @param {{etter:{stopp:{name:string}, gangMin:number|null, bytte:{kode:string,front:string,ms:number|null,spor:string|null}|null, slutt:boolean, mål:string|null}|null, nå:number}} o */
export function fokusEtterHtml({ etter, nå } = {}) {
  if (!etter || !etter.stopp || !etter.stopp.name) return '';
  const gang = etter.gangMin ? etter.gangMin + ' min gange' : '';
  let hero = '', rad = '';
  if (etter.bytte && etter.bytte.kode) {
    const b = etter.bytte, min = b.ms != null ? Math.round((b.ms - nå) / 60000) : null;
    hero = '<small>bytt til</small><b>' + esc(b.kode) + '</b>' + (b.front ? '<small>mot ' + esc(b.front) + '</small>' : '');
    const ledd = [b.ms != null ? 'går ' + clk(b.ms) + (min != null && min >= 0 ? ' · om ' + min + ' min' : '') : '', b.spor ? 'spor ' + b.spor : '', gang];
    rad = ledd.filter(Boolean).map(t => '<span class="fh-ledd">' + esc(t) + '</span>').join('');
  } else if (etter.slutt && gang && etter.mål) {
    hero = '<b>' + etter.gangMin + '</b><small>min gange</small>';
    rad = '<span class="fh-ledd">til ' + esc(etter.mål) + '</span>';
  } else return '';
  return '<section class="fokus-etter fokus-ombord" data-fase="etter" aria-label="Etter avstigning">'
    + '<div class="fh-linje" data-el="hvor"><span class="fh-retning">Du gikk av ved <b>' + esc(etter.stopp.name) + '</b></span></div>'
    + '<div class="fh-tall" data-el="hero">' + hero + '</div>'
    + '<div class="fh-rad" data-el="støtte">' + rad + '</div></section>';
}
