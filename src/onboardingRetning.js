/**
 * ONBOARDING SIDE 3: «HVOR SKAL DU NÅ?» (v1.218.650). Etter samtykke til posisjon og «Hvor reiser du fra?» får brukeren velge retning med ekte avganger fra posisjonen sin — appens styrke ved første anbefaling.
 * Ren presentasjon av det tavla allerede regner (reisesøket mot sentrum: `besteFraReiser`, søket hjem: `raskest`); ingen ny søke- eller rangeringsregel. En retning uten svar får ikke noe kort.
 * Sammensettingen (hvilke søk, hvilken posisjon) står i src/views/auto.js — ikke her (arkitekturregelen).
 */
import { esc, clk } from './ui/fmt.js';
import { legLinjeKode } from './legKode.js';

export const RETNING_SETT_KEY = 't.onbRetningSett';

/** Siden vises bare for en bruker som nettopp svarte på side 2 med GPS-posisjon (ikke valgt sted), og bare én gang. Ren. */
export function visRetningsside({ gps, besvart, sett, side2Vist }) { return !!gps && !!besvart && !sett && !!side2Vist; }

const ms = t => Date.parse(t);
/** Første kollektivetappe og ankomst på reisen som er tidligst framme blant de du rekker (samme kriterium som `besteFraReiser`). Ren. */
export function førsteRad(tps, nå) {
  let best = null;
  for (const tp of Array.isArray(tps) ? tps : []) {
    const legs = (tp && tp.legs) || [], kol = legs.find(l => l && l.mode && l.mode !== 'foot');
    if (!kol) continue;
    const gå = ms(kol.expectedStartTime || kol.aimedStartTime), ank = ms(tp.expectedEndTime || tp.aimedEndTime || (legs[legs.length - 1] || {}).expectedEndTime);
    if (!Number.isFinite(gå) || !Number.isFinite(ank) || gå < nå - 60000) continue;
    if (!best || ank < best.ank) best = { kol, gå, ank };
  }
  if (!best) return null;
  const ec = best.kol.fromEstimatedCall || {};
  return { kode: legLinjeKode(best.kol), front: (ec.destinationDisplay && ec.destinationDisplay.frontText) || '', fra: (best.kol.fromPlace && best.kol.fromPlace.name) || '', gå: best.gå, ank: best.ank };
}

/** Radteksten, i tavlas eget språk: «3 mot Kolsås fra Mortensrud · går 12:15 · framme 12:40». Ren. */
export function radTekst(r) {
  if (!r) return '';
  const linje = [r.kode, r.front ? 'mot ' + r.front : ''].filter(Boolean).join(' ');
  return [linje + (r.fra ? ' fra ' + r.fra : ''), 'går ' + clk(r.gå), 'framme ' + clk(r.ank)].filter(s => s.trim()).join(' · ');
}

/**
 * Kortene: bare retninger appen har svar for. `mot`: reisene mot sentrum (kv.tps), `hjem`: søket hjem (`raskest`: {kode, går, fraNavn, framme}). Ren.
 * @returns {{id:string, tittel:string, rad:string}[]}
 */
export function retningsKort({ mot = null, motTittel = 'Mot sentrum', hjem = null, nå = Date.now() } = {}) {
  const ut = [];
  const m = førsteRad(mot, nå);
  if (m) ut.push({ id: 'mot', tittel: motTittel.charAt(0).toUpperCase() + motTittel.slice(1), rad: radTekst(m) });
  if (hjem && hjem.kode && Number.isFinite(hjem.går) && hjem.går >= nå - 60000) {
    ut.push({ id: 'hjem', tittel: 'Hjemover', rad: ['linje ' + hjem.kode + (hjem.fraNavn ? ' fra ' + hjem.fraNavn : ''), 'går ' + clk(hjem.går), Number.isFinite(hjem.framme) ? 'framme ' + clk(hjem.framme) : ''].filter(Boolean).join(' · ') });
  }
  return ut;
}

/** Siden. «Vis alt» (alle) står alltid; «hopp over» er det samme valget uten å lagre noe. Ren. */
export function retningssideHtml(kort) {
  return '<div class="profil-q faste-stopp faste-hero retning-side"><div class="set-label">første anbefaling</div>'
    + '<h2 class="faste-overskrift">Hvor skal du <span>nå?</span></h2>'
    + '<div class="faste-tekst">Velg retning, så ser du riktig avgang først.</div>'
    + kort.map(k => '<button type="button" class="faste-rad faste-kort retning-kort" data-ret-valg="' + esc(k.id) + '"><b>' + esc(k.tittel) + '</b><span class="retning-rad">' + esc(k.rad) + '</span></button>').join('')
    + '<div class="neste-svar faste-bunn"><button type="button" class="neste-nei faste-hopp" data-ret-valg="alle">Vis alt</button></div></div>';
}
