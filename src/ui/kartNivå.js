/**
 * SYMBOLNIVÅ: ÉN DEFINISJON FOR ALLE KARTSYMBOLER (v1.218.401). Spurt (skjermbilde fra Reisekort, zoomet langt ut: store etiketter som overlapper):
 * «hvordan etablere et nivå som er proven, som skalerer bra med zoomnivåer og kartets evne til å være tilpasset ledig skjermområde?»
 * Proven (Google, Apple, Citymapper, Mapbox symbol layers): (1) detaljnivå per zoom, (2) prioritert kollisjonsrydding (lappPlass.js), (3) et budsjett av LEDIG flate.
 * Beinlappene hadde 1 og 3 (`nivåTak`, `lappNivåer`); stoppsymbolene (Reise-etikettene) hadde ingen. Denne modulen er trappa for begge: samme zoomtrinn, samme budsjettmetode,
 * og samme `ledigFlate` (kartet MINUS bunnkortet og kontrollene — ikke hele boksen). Ren.
 */

/** Høyeste beinlapp-nivå zoomen tillater (1–4). Flyttet hit fra auto.js: én tabell. */
export function nivåTak(zoom) {
  if (!Number.isFinite(zoom)) return 3;
  return zoom < 12 ? 1 : zoom < 14 ? 2 : zoom < 16 ? 3 : 4;
}

/**
 * Stoppsymbolets former: 0 glyf alene · 1 glyf + gåtid · 2 + beste avgang · 3 + opptil tre avganger (full, som Reise).
 * Samme zoomtrinn som beinlappene: taket for symboler er `nivåTak - 1`.
 */
export const SYMBOL_NIVÅER = 4;
export function symbolTak(zoom) { return nivåTak(zoom) - 1; }

/**
 * STOPPNAVNET (v1.218.486; «må gjelde alle kart»): navnet står fra SAMME trinn som den første lappen som hører til stoppet — gåtid (symbolnivå 1) — og aldri senere.
 * «Hvor» kommer før «når»: en lapp som sier «gå om 6 min» uten å si hvilket stopp er ikke til å stole på. Én definisjon; alle kart som tegner stoppnavn leser den
 * (symbolet i Reise og Reisekort/Auto-kort, Auto-tavlas stopplapp via `NAVN_FRA_ZOOM`). Revisjonen per kart står i docs/kartregler.md («Stoppnavn og lapper»).
 */
export const NAVN_FRA_NIVÅ = 1;
export const stoppNavnSynlig = nivå => nivå == null || nivå >= NAVN_FRA_NIVÅ;
/** Laveste zoom der symbolene når `NAVN_FRA_NIVÅ` (12 i dag) — avledet av trappa, ikke et eget tall. */
export const NAVN_FRA_ZOOM = (() => { for (let z = 0; z <= 22; z++) if (symbolTak(z) >= NAVN_FRA_NIVÅ) return z; return 22; })();

/** Anslått flate (px²) per nivå, målt på 390 px bredde: glyf 26², + navn og gåtid, + én brikke, + tre brikker. */
export const SYMBOL_FLATE = [700, 4900, 7500, 12000];   // + navnelinja (≈110×14 px² ≈ 1500) fra nivå 1 (v1.218.486)
/** Andelen av den ledige flaten symbolene får dekke (beinlappene har 0,15 av samme flate). */
export const SYMBOL_ANDEL = 0.12;
/** Kontrollsøylen (◎, lag) tar plass på kartet: anslått flate. */
export const KONTROLL_FLATE = 46 * 100;

/**
 * Kartets LEDIGE flate: boksen minus bunnkortet (`kortBunn`, px av høyden) minus kontrollene. Aldri negativ.
 * @param størrelse { x, y } (Leaflet `getSize()`) eller { bredde, høyde }
 */
export function ledigFlate(størrelse, { kortBunn = 0, kontroller = KONTROLL_FLATE } = {}) {
  const b = Number(størrelse && (størrelse.x ?? størrelse.bredde)), h = Number(størrelse && (størrelse.y ?? størrelse.høyde));
  if (!Number.isFinite(b) || !Number.isFinite(h)) return 0;
  const synlig = Math.max(0, h - Math.max(0, kortBunn || 0));
  return Math.max(0, b * synlig - (synlig > 0 ? kontroller : 0));
}

/**
 * Nivå per symbol. Alle starter på taket fra zoom; er summen av flatene over budsjettet, senkes det MINST viktige ett nivå om gangen
 * (helt til gulvet før det neste røres), som `lappNivåer`. Prioritet: lavere tall er viktigere (anbefalt først, så nærmeste per transportmiddel).
 * @param symboler [{ id, prio, gulv? }]  gulv: laveste nivå (standard 0); det viktigste symbolet bør ha gulv 1 (gåtid står alltid)
 * @returns Map id → nivå
 */
export function symbolNivå({ zoom, flate, symboler }) {
  const tak = Math.max(0, Math.min(SYMBOL_NIVÅER - 1, symbolTak(zoom)));
  const liste = [...(symboler || [])].sort((a, b) => a.prio - b.prio);
  const nivå = new Map(liste.map(s => [s.id, tak]));
  const budsjett = Math.max(0, flate || 0) * SYMBOL_ANDEL;
  const gulv = s => Math.min(tak, s.gulv || 0);
  const sum = () => liste.reduce((t, s) => t + SYMBOL_FLATE[nivå.get(s.id)], 0);
  while (sum() > budsjett) {
    let i = liste.length - 1;
    while (i >= 0 && nivå.get(liste[i].id) <= gulv(liste[i])) i--;
    if (i < 0) break;
    nivå.set(liste[i].id, nivå.get(liste[i].id) - 1);
  }
  return nivå;
}
