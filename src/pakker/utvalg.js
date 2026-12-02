/**
 * UTVALG OG DEKNING (ren). Et søk etter opplevelsespakker undersøker aldri alt; dette er modulen som sier HVOR MYE, og hvorfor ikke resten.
 *
 * MULIGHETSROMMET (definisjon, én): alle ORDNEDE par (stopp 1, stopp 2) av to ulike stopp i samme retning, slik kilden `retninger()` leverer dem
 * (alle steder, ikke et utvalg). Et par er ett mulig dagsprogram (A ved stopp 1, B ved stopp 2). Hvert par havner i NØYAKTIG én kategori:
 *   undersøkt                  en pakke er bygget og vurdert (utfallet telles: gjennomførbar / usikker / ikke gjennomførbar / manglende datagrunnlag / API-feil)
 *   bevistAvvistViaStopp       avgjort uten å bygge: utreisen til stopp 1 er bevist for lang (E1 brøt grensen for et annet par med samme stopp 1)
 *   utenKombinasjon            avgjort: paret kan ikke gi to ulike opplevelser (ingen opplevelse ved ett av stoppene, eller samme eneste)
 *   ikkeUndersøkt + årsak      BUDSJETT_RETNING · BUDSJETT_STOPP · KILDE_FEILET · BUDSJETT_PAR · MÅL_NÅDD · GRENSE_KALL · GRENSE_TID · GRENSE_KANDIDATER (B4: søket stoppet av en
 *                              ressursgrense) · SØK_PÅGÅR (kun i øyeblikksbilder mens søket pågår)
 * Dekningsgrad = avgjorte par / identifiserte par. DEKNINGEN ER UTTØMT bare når ingen par er «ikke undersøkt», ingen kilde feilet under identifiseringen,
 * og minst ett par er identifisert. Ellers er søket UFULLSTENDIG, og «ingen gjennomførbar pakke» kan IKKE sies.
 */
export const IKKE_UNDERSØKT_ÅRSAKER = Object.freeze(['BUDSJETT_RETNING', 'BUDSJETT_STOPP', 'KILDE_FEILET', 'BUDSJETT_PAR', 'MÅL_NÅDD', 'GRENSE_KALL', 'GRENSE_TID', 'GRENSE_KANDIDATER', 'SØK_PÅGÅR']);
export const UTFALL = Object.freeze(['GJENNOMFØRBAR', 'PAKKE_USIKKER', 'IKKE_GJENNOMFØRBAR', 'MANGLENDE_DATAGRUNNLAG', 'API_FEIL', 'KREVER_NY_KONTROLL']);
/** Resultattilstand for et helt søk (aldri slått sammen): */
export const TILSTANDER = Object.freeze(['GJENNOMFØRBARE_FUNNET', 'KUN_USIKRE_PAKKER', 'API_FEIL', 'MANGLENDE_DATAGRUNNLAG', 'INGEN_GJENNOMFØRBAR_PAKKE', 'SØK_UFULLSTENDIG']);
export const DEKNINGSREGEL = 'UTTØMT når minst ett par er identifisert, ingen par er «ikke undersøkt» og ingen kilde feilet under identifiseringen; ellers UFULLSTENDIG.';

export const STANDARD_UTVALG = Object.freeze({
  maksRetninger: 4,                 // retninger som undersøkes (nærmeste først)
  maksStoppPerRetning: 8,           // stopp som slås opp (opplevelser), nærmeste først
  maksParPerRetning: 12,            // par som bygges til pakke per retning
  maksKall: 400,                    // GRENSE (B4): nettverkskall (cache-treff teller ikke); kontrolleres mellom pakker/oppslag, overskridelse ≤ én pakke
  maksTidMs: 120000,                 // GRENSE (B4): vegg-tid for søket
  samtidighet: 4,                   // GRENSE (B4): antall retninger som søkes samtidig (kall i parallell mot Entur/Valhalla/Overpass)
  maksKandidater: 48,               // GRENSE (B4): antall pakker (kandidater) som bygges
  målGjennomførbarePerRetning: 4,   // når så mange gjennomførbare med ULIKE opplevelsespar er funnet i en retning, ikke bygg flere i den
  variasjonVindu: 1,                // VARIASJON (valgfri): 1 = toppvalget ved hvert stopp (som før). N > 1 = velg blant de N beste en ubrukt attraksjon og en annen typegruppe (sammensetning.js)
});

/** Ordnede par blant n elementer (indekser), nærmest først: stigende i+j, så i. Rekkefølgen er stabil og kjent, ikke tilfeldig. */
export function parRekkefølge(n) {
  const ut = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) ut.push([i, j]);
  return ut.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]) || a[0] - b[0]);
}

/** Antall ordnede k-tupler (alle ulike) blant n elementer: n·(n−1)·…; for k = 2 er det n·(n−1) som før. */
export const permTall = (n, k) => { let p = 1; for (let i = 0; i < k; i++) p *= Math.max(0, n - i); return p + 0; };
/** Rekkefølgen turene (ordnede k-tupler av stopp-indekser) avgjøres i: k = 2 gir nøyaktig parRekkefølge (bundet av test); stigende indekssum (nærmest først), så leksikografisk. k = 1: [0],[1],… */
export function turRekkefølge(n, k = 2) {
  let ut = [[]];
  for (let d = 0; d < k; d++) ut = ut.flatMap(t => Array.from({ length: n }, (_, i) => i).filter(i => !t.includes(i)).map(i => [...t, i]));
  const sum = t => t.reduce((a, b) => a + b, 0);
  return ut.sort((a, b) => sum(a) - sum(b) || cmp(a, b));
}
const cmp = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
/** Antall ordnede par (a,b), a≠b, blant n stopp med u ikke slått opp, f der oppslaget feilet og resten ok. Forrang: budsjett → kildefeil → (begge ok). */
export function parTelling(n, u, f) {
  const o = n - u - f, alle = n * (n - 1), blantSlåttOpp = (n - u) * (n - u - 1);
  return { identifisert: alle + 0, budsjettStopp: alle - blantSlåttOpp + 0, kildeFeil: blantSlåttOpp - o * (o - 1) + 0, begge_ok: o * (o - 1) + 0 };   // + 0: n = 0 gir -0
}

export function nyDekning() {
  return { regel: DEKNINGSREGEL, status: 'UFULLSTENDIG', grad: null,
    retninger: { identifisert: 0, undersøkt: 0, ikkeUndersøkt: 0 }, stopp: { identifisert: 0, oppslått: 0, ikkeOppslått: 0, kildeFeil: 0 },
    par: { identifisert: 0, undersøkt: 0, bevistAvvistViaStopp: 0, utenKombinasjon: 0, ikkeUndersøkt: 0 },
    omfang: { identifisertMaksM: 0, oppslåttMaksM: 0 },   // hvor langt (luftlinje fra start) de identifiserte og de oppslåtte stoppene strekker seg: «alle stopp innen X km er slått opp»
    utfall: Object.fromEntries(UTFALL.map(k => [k, 0])), ikkeUndersøkt: Object.fromEntries(IKKE_UNDERSØKT_ÅRSAKER.map(k => [k, 0])), grunnlagsfeil: [] };
}

/** Lukker dekningen: summerer, avleder grad og status. Kalles én gang når søket er ferdig. */
export function lukkDekning(d) {
  d.par.ikkeUndersøkt = IKKE_UNDERSØKT_ÅRSAKER.reduce((a, k) => a + (d.ikkeUndersøkt[k] || 0), 0);
  const avgjort = d.par.undersøkt + d.par.bevistAvvistViaStopp + d.par.utenKombinasjon;
  d.grad = d.par.identifisert ? Math.round((avgjort / d.par.identifisert) * 1000) / 1000 : null;
  d.status = d.par.identifisert > 0 && d.par.ikkeUndersøkt === 0 && d.grunnlagsfeil.length === 0 && !d.pågår ? 'UTTØMT' : 'UFULLSTENDIG';   // et søk som pågår er aldri uttømt
  return d;
}

/** Konsistensfeil i en dekning (tom liste = konsistent). Brukes av tester og av søkemodellens validering. */
export function dekningFeil(d) {
  const f = [], p = d.par, u = d.utfall, sum = a => a.reduce((x, y) => x + y, 0);
  if (p.identifisert !== p.undersøkt + p.bevistAvvistViaStopp + p.utenKombinasjon + p.ikkeUndersøkt) f.push('par: identifisert ≠ undersøkt + bevist + utenKombinasjon + ikkeUndersøkt');
  if (p.undersøkt !== sum(UTFALL.map(k => u[k]))) f.push('par.undersøkt ≠ sum av utfall');
  if (p.ikkeUndersøkt !== sum(IKKE_UNDERSØKT_ÅRSAKER.map(k => d.ikkeUndersøkt[k] || 0))) f.push('par.ikkeUndersøkt ≠ sum av årsaker');
  if (d.retninger.identifisert !== d.retninger.undersøkt + d.retninger.ikkeUndersøkt) f.push('retninger: identifisert ≠ undersøkt + ikkeUndersøkt');
  if (d.stopp.identifisert !== d.stopp.oppslått + d.stopp.ikkeOppslått + d.stopp.kildeFeil) f.push('stopp: identifisert ≠ oppslått + ikkeOppslått + kildeFeil');
  const uttømt = p.identifisert > 0 && p.ikkeUndersøkt === 0 && d.grunnlagsfeil.length === 0 && !d.pågår;
  if ((d.status === 'UTTØMT') !== uttømt) f.push('status følger ikke regelen for uttømt dekning');
  return f;
}

/** Klasse for én pakke i tellingen — manglende datagrunnlag og API-feil holdes adskilt. */
export function utfallKlasse(p) {
  const k = p.kontroll;
  if (k.ord === 'GJENNOMFØRBAR') return 'GJENNOMFØRBAR';
  if (k.ord === 'IKKE GJENNOMFØRBAR') return 'IKKE_GJENNOMFØRBAR';
  if (k.ord === 'KREVER NY KONTROLL') return 'KREVER_NY_KONTROLL';
  if (k.feil.length) return 'API_FEIL';
  return k.ufullstendig || k.tomt.length ? 'MANGLENDE_DATAGRUNNLAG' : 'PAKKE_USIKKER';
}

/**
 * Resultattilstand (én definisjon). Funn teller først; «ingen gjennomførbar pakke» bare med UTTØMT dekning og uten usikre/manglende/feil.
 */
export function avledTilstand(utfall, dekning) {
  if (utfall.GJENNOMFØRBAR > 0) return 'GJENNOMFØRBARE_FUNNET';
  if (utfall.PAKKE_USIKKER > 0) return 'KUN_USIKRE_PAKKER';
  if (utfall.API_FEIL > 0 || dekning.grunnlagsfeil.some(g => g.klasse === 'feil')) return 'API_FEIL';
  if (utfall.MANGLENDE_DATAGRUNNLAG > 0 || utfall.KREVER_NY_KONTROLL > 0 || dekning.grunnlagsfeil.length || dekning.par.identifisert === 0) return 'MANGLENDE_DATAGRUNNLAG';
  return dekning.status === 'UTTØMT' ? 'INGEN_GJENNOMFØRBAR_PAKKE' : 'SØK_UFULLSTENDIG';
}
