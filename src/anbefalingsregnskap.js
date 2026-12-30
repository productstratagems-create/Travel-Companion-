/**
 * ANBEFALINGSREGNSKAP v1 (v1.218.602) — et MÅLEINSTRUMENT, ikke en læringsmotor. Produktstrategien: motoren er først et konkurransefortrinn når den gir merkbart bedre beslutninger i faktiske
 * reisesituasjoner. Dette regnskapet observerer hva appen anbefalte og hva brukeren SANNSYNLIGVIS gjorde — det endrer, påvirker eller kalibrerer ingenting (ingen terskler, vekter eller rangering leser det).
 *
 * TRE HENDELSER holdes adskilt: anbefalt (appen presenterte), valgt (ingen observerbar i dag — brukeren trykker ikke «velg»), gjennomført (utledet av ombord-tolkningen, aldri bevist av GPS).
 * Derfor fire utfall, hver med kilde, konfidens og begrunnelse (aldri «tok du»):
 *   fulgt-sannsynlig · annet-sannsynlig · anbefalingen-ugjennomførbar · ukjent
 * «Anbefalingen ble ugjennomførbar» er en observasjon om ANBEFALINGEN (den ble umulig å rekke mens vi hadde god posisjon rundt avgangen og ingen ombord-signal) — den sier ikke at brukeren ikke gjennomførte reisen:
 * brukeren kan ha rukket den, tatt et annet stopp eller kommet seg ombord uten at GPS fanget det. Manglende GPS/ombord-signal er `ukjent`, aldri en mislykket anbefaling.
 *
 * IDENTITET: én anbefaling = én tur (`turId`). Endrer sanntidsavgangen seg, er det en OPPDATERING av samme anbefaling (teller `oppdateringer`), ikke en ny. En annen tur som tar over = den forrige er `erstattet`.
 * Ren: ingen state/DOM/lagring. Ingen koordinater eller posisjonsspor lagres. Poster eldre enn LAGRING_DAGER slettes.
 */
export const MAKS_POSTER = 200;
export const LAGRING_DAGER = 90;
export const VIST_MIN_MS = 10_000;          // aktiv så lenge før den regnes som en anbefaling brukeren kan ha sett (§2: 10 s alene er ikke bevis for at den er sett — derfor logges også varighet)
export const UTFALL_VENT_MS = 3 * 60_000;   // etter avgang: så lenge venter vi på ombord-signal før utfallet settes
export const TOK_VINDU_MS = 10 * 60_000;    // en annen ombord-tur innen så lang tid etter avgang regnes som «valgte annet»
export const GPS_VINDU_MS = 2 * 60_000;     // «god posisjon rundt avgang» = en fersk, brukbar fiks i [avgang − 2 min, avgang + 1 min]
export const UTFALL = Object.freeze(['fulgt-sannsynlig', 'annet-sannsynlig', 'anbefalingen-ugjennomførbar', 'ukjent']);
/** Gammelt navn (v1.218.602) → nytt: utfallet beskriver ANBEFALINGEN («ble ugjennomførbar»), ikke hva brukeren gjorde. Brukes når lagrede poster leses. */
export const GAMMELT_UTFALLSNAVN = Object.freeze({ 'ikke-gjennomført-sannsynlig': 'anbefalingen-ugjennomførbar' });
export function normaliserLogg(logg) {
  let endret = false;
  const ut = (Array.isArray(logg) ? logg : []).map(p => { const n = p && p.utfall && GAMMELT_UTFALLSNAVN[p.utfall.kategori]; if (!n) return p; endret = true; return { ...p, utfall: { ...p.utfall, kategori: n } }; });
  return endret ? ut : logg;
}

/** Ny aktiv anbefaling (ennå ikke lagret). Ren. */
export function startAktiv({ turId, avgangMs, nå, info = {} }) {
  if (!turId || !Number.isFinite(avgangMs)) return null;
  return { turId, avgangMs, startMs: nå, sistMs: nå, oppdateringer: 0, gjennomførbarSist: info.gjennomførbar !== false, info, grunnlag: info.grunnlag || null, gjennomførbarhet: { start: info.gjennomførbarhet || null, sist: info.gjennomførbarhet || null, avgangsstatus: info.avgangsstatus || null }, gpsVedAvgang: false, lagret: false };
}

/**
 * Ett tikk. `aktiv` = forrige aktive (eller null), `nå` = klokke, `anb` = {turId, avgangMs, info} (eller null: ingen anbefaling nå), `gpsOk` = brukbar posisjon nå.
 * Returnerer { aktiv, logg, endret }: ny aktiv, ny logg, og om loggen må lagres.
 *  - samme turId → oppdatering (avgangMs/margin endret teller som oppdatering, ikke ny anbefaling)
 *  - annen turId (eller ingen) → forrige stenges: lagres hvis den var aktiv ≥ VIST_MIN_MS, med `erstattetAv`
 */
/** ERSTATNINGSÅRSAK (S1): bare det radene kan dokumentere ved tikket, gjensidig utelukkende i fast rekkefølge. Motivet for rangeringen er IKKE logget i dag og konstrueres ikke («bedre avgang» sies aldri). Ren. */
export function erstatningFor(a, anb, nå, radStatus, grå) {
  const annetStopp = !!(anb && anb.info && a.info && anb.info.fraStopp !== a.info.fraStopp);
  const r = typeof radStatus === 'function' ? radStatus(a.turId) : null;
  let årsak;
  if (nå >= a.avgangMs) årsak = 'forrige-gikk';
  else if (!r) årsak = 'ukjent-årsak';
  else if (r.finnes && r.innstilt) årsak = 'forrige-innstilt';
  else if (r.finnes && r.rekker === false && !grå) årsak = 'forrige-rekker-ikke';
  else if (grå) årsak = 'posisjon-ble-grå';
  else if (!r.finnes) årsak = 'forrige-ikke-i-lista';
  else årsak = anb ? 'annen-først-forrige-rekker-fortsatt' : 'ingen-ny-anbefaling';
  return { årsak, annetStopp };
}

export function tikkAktiv({ aktiv, logg, nå, anb, gpsOk = false, radStatus = null, grå = false }) {
  let l = Array.isArray(logg) ? logg : [], endret = false;
  const lagre = (a, avslutt = {}) => {
    if (!a || nå - a.startMs < VIST_MIN_MS) return;   // en kortvarig anbefaling (< 10 s) telles ikke
    const post = { id: a.turId + '|' + a.startMs, turId: a.turId, avgangMs: a.avgangMs, vistMs: a.startMs, aktivMs: a.sistMs - a.startMs, oppdateringer: a.oppdateringer,
      info: a.info, gjennomførbarSist: a.gjennomførbarSist, grunnlag: a.grunnlag || null, gjennomførbarhet: a.gjennomførbarhet || null, gpsVedAvgang: a.gpsVedAvgang, erstattetAv: avslutt.erstattetAv || null, erstatning: avslutt.erstatning || null, utfall: null };
    const i = l.findIndex(p => p.id === post.id);
    l = i >= 0 ? l.map((p, k) => (k === i ? { ...post, utfall: p.utfall } : p)) : [...l, post].slice(-MAKS_POSTER);
    endret = true;
  };
  let a = aktiv;
  if (a && anb && anb.turId === a.turId) {
    const endr = anb.avgangMs !== a.avgangMs || (anb.info && a.info && (anb.info.gåOm !== a.info.gåOm || anb.info.gangMin !== a.info.gangMin));
    a = { ...a, avgangMs: Number.isFinite(anb.avgangMs) ? anb.avgangMs : a.avgangMs, sistMs: nå, oppdateringer: a.oppdateringer + (endr ? 1 : 0), info: { ...a.info, ...(anb.info || {}) },
      gjennomførbarSist: !(anb.info && anb.info.gjennomførbar === false),
      gjennomførbarhet: { ...(a.gjennomførbarhet || {}), sist: (anb.info && anb.info.gjennomførbarhet) || (a.gjennomførbarhet || {}).sist || null, avgangsstatus: (anb.info && anb.info.avgangsstatus) || (a.gjennomførbarhet || {}).avgangsstatus || null } };
    if (gpsOk && nå >= a.avgangMs - GPS_VINDU_MS && nå <= a.avgangMs + 60_000) a.gpsVedAvgang = true;
    // Lagres første gang etter VIST_MIN_MS, så oppfriskes varigheten høyst hvert 30. sekund (ingen skriving per tikk).
    if (nå - a.startMs >= VIST_MIN_MS && (!a.lagret || nå - (a.sistLagretMs || 0) >= 30_000)) { a.lagret = true; a.sistLagretMs = nå; lagre(a); }
    return { aktiv: a, logg: l, endret };
  }
  if (a) { lagre(a, { erstattetAv: anb ? anb.turId : null, erstatning: erstatningFor(a, anb, nå, radStatus, grå) }); }
  a = anb ? startAktiv({ turId: anb.turId, avgangMs: anb.avgangMs, nå, info: anb.info || {} }) : null;
  return { aktiv: a, logg: l, endret };
}

/**
 * Setter utfall på åpne poster når avgang + UTFALL_VENT_MS er passert. Ren.
 * @param {Array<{turId:string, tid:number, kilde:'sikker'|'valgt'|'reise'|'tolket'}>} ombordSett  turer brukeren sannsynligvis var ombord på
 */
export function avgjørUtfall(logg, { nå, ombordSett = [] }) {
  let endret = false;
  const ut = (logg || []).map(p => {
    if (p.utfall || nå < p.avgangMs + UTFALL_VENT_MS) return p;
    const egen = ombordSett.find(o => o.turId === p.turId);
    const annen = ombordSett.find(o => o.turId !== p.turId && o.tid >= p.avgangMs - UTFALL_VENT_MS && o.tid <= p.avgangMs + TOK_VINDU_MS);
    let utfall;
    if (egen) utfall = { kategori: 'fulgt-sannsynlig', kilde: 'ombord-tolkning:' + egen.kilde, konfidens: egen.kilde === 'tolket' ? 'middels' : 'høy', begrunnelse: 'Ombord-tolkningen så deg på denne turen.' };
    else if (annen) utfall = { kategori: 'annet-sannsynlig', kilde: 'ombord-tolkning:' + annen.kilde, konfidens: annen.kilde === 'tolket' ? 'lav' : 'middels', begrunnelse: 'Ombord-tolkningen så deg på en annen tur rundt avgangen.' };
    else if (p.gpsVedAvgang && p.gjennomførbarSist === false) utfall = { kategori: 'anbefalingen-ugjennomførbar', kilde: 'gjennomførbarhet+posisjon', konfidens: 'lav', begrunnelse: 'Anbefalingen ble ugjennomførbar (rakk ikke) mens posisjonen var god, og det kom ingen ombord-signal. Sier ikke hva du gjorde.' };
    else utfall = { kategori: 'ukjent', kilde: p.gpsVedAvgang ? 'ingen-ombord-signal' : 'manglende-posisjon', konfidens: 'ingen', begrunnelse: p.gpsVedAvgang ? 'Ingen ombord-signal; vi kan ikke si om du tok den.' : 'Ingen brukbar posisjon rundt avgangen (GPS-bortfall, bakgrunn eller gammel posisjon).' };
    endret = true;
    return { ...p, utfall };
  });
  return endret ? ut : logg;
}

/** Fjerner poster eldre enn LAGRING_DAGER. Ren. */
export function rydd(logg, nå) { const fra = nå - LAGRING_DAGER * 86_400_000; const l = (logg || []).filter(p => p.avgangMs >= fra); return l.length === (logg || []).length ? logg : l; }

/** Sammendrag for siste `dager` døgn; ukjent holdes utenfor «negative». Ren. */
export function sammendrag(logg, nå, dager = 30) {
  const fra = nå - dager * 86_400_000;
  const l = (logg || []).filter(p => p.avgangMs >= fra && p.utfall);
  const tell = k => l.filter(p => p.utfall.kategori === k).length;
  // Fokus på/av da anbefalingen sto der (v1.218.785). Poster uten feltet (eldre) hører til ingen gruppe. Samme «fulgt»-definisjon.
  const gruppe = på => { const g = l.filter(p => p.info && p.info.fokus === på); return { antall: g.length, fulgt: g.filter(p => p.utfall.kategori === 'fulgt-sannsynlig').length }; };
  return { antall: l.length, fulgt: tell('fulgt-sannsynlig'), annet: tell('annet-sannsynlig'), ikke: tell('anbefalingen-ugjennomførbar'), ukjent: tell('ukjent'), medFokus: gruppe(true), utenFokus: gruppe(false) };
}

/** Minste antall poster i HVER gruppe før sammenligningen vises; små tall leses som fakta. */
export const FOKUS_MIN = 5;
/** Én dempet linje: Fokus på mot av. Null under terskel. Sier ikke at Fokus gir mer fulgt — bare hva som skjedde. Ren. */
export function fokusTekst(s) {
  if (!s || !s.medFokus || !s.utenFokus || s.medFokus.antall < FOKUS_MIN || s.utenFokus.antall < FOKUS_MIN) return null;
  return 'Med Fokus: ' + s.medFokus.fulgt + ' av ' + s.medFokus.antall + ' sannsynligvis fulgt · uten: ' + s.utenFokus.fulgt + ' av ' + s.utenFokus.antall + '. Tolkninger fra GPS, ikke fasit; Fokus er ikke nødvendigvis årsaken.';
}

/** Én dempet linje, eller null når det ikke finnes noe regnskap ennå (ingen tom påstand). */
export function sammendragTekst(s, dager = 30) {
  if (!s || !s.antall) return null;
  return 'Siste ' + dager + ' dager: ' + s.antall + (s.antall === 1 ? ' anbefaling' : ' anbefalinger') + ' · ' + s.fulgt + ' sannsynligvis fulgt · ' + s.annet + (s.annet === 1 ? ' annet valg' : ' andre valg')
    + (s.ikke ? ' · ' + s.ikke + (s.ikke === 1 ? ' anbefaling ble ugjennomførbar' : ' anbefalinger ble ugjennomførbare') : '') + ' · ' + s.ukjent + ' ukjent' + (s.ukjent === 1 ? '' : 'e') + '.';
}
