/**
 * ANALYSE AV PAKKERESULTATER (B2). Ren modul: tar ferdige resultater (fra tracer-kjøringer) og svarer på tre spørsmål uten nett:
 *   1. Holder standardgrensene på tvers av datoer? (`sveipGrenser`: hvilke pakker inkluderes/ekskluderes ved alternative grenser)
 *   2. Skjuler kontrollgrensen på lunsjkandidater åpne og gangbare steder? (`kontrollgrenseAnalyse`)
 *   3. Gjentar de positive pakkene seg på tvers av datoer? (`repeterbarhet`)
 * Grensesveipet må få resultater fra en kjøring UTEN grenser (analysemodus): med grensene på avbrytes planleggingen, og senere verdier finnes ikke.
 */
import { valider } from './valider.js';
import { STANDARD_GRENSER, KJEDE } from './konstanter.js';

/** Nøkkelverdiene en pakke har mot grensene (null der etappen ikke er beregnet). */
export function grenseverdier(etapper) {
  const es = etapper || [], ok = e => e && e.status === 'ok' && Number.isFinite(e.start) && Number.isFinite(e.slutt);
  const e1 = es.find(e => e.id === 'E1'), kol = es.filter(e => e.type === 'kollektiv' && ok(e) && e.detalj && Number.isFinite(e.detalj.avgang) && Number.isFinite(e.detalj.klarMs));
  const kjedeFerdig = es.length > 0 && es[es.length - 1].id === 'E3' && ok(es[es.length - 1]), med = es.filter(ok);
  return { utreiseMin: ok(e1) ? (e1.slutt - e1.start) / 60000 : null, ventMaksMin: kol.length ? Math.max(...kol.map(e => (e.detalj.avgang - e.detalj.klarMs) / 60000)) : null,
    totalMin: kjedeFerdig ? (med[med.length - 1].slutt - es[0].start) / 60000 : null, komplett: kjedeFerdig };
}

/** En pakke som flat post: { nøkkel, dato, startNavn, pakke, scenario, nå }. Bygger poster fra tracerens resultat. */
export function poster(kjøringer) {
  const ut = [];
  for (const k of kjøringer) for (const s of k.startpunkter) for (const p of s.pakker)
    ut.push({ nøkkel: `${s.navn}|${p.retning}|${p.stopp.p1.stopId}|${p.stopp.p2.stopId}`, dato: k.dato, ukedag: k.ukedag, modus: k.modus, startNavn: s.navn, pakke: p, scenario: s.scenario, nå: Date.parse(k.kjørt) });
  return ut;
}

/** Ordet pakken får med gitte grenser (samme valideringsfunksjon som ellers; ingen ny regel). */
export function ordMed(post, grenser) {
  const p = post.pakke, s = post.scenario;
  return valider(p.etapper, { nå: post.nå, søkt: post.nå, senest: s.senest, maksGangMin: s.maksGangMin, grenser, kjede: p.kjede || KJEDE[p.variant] || KJEDE.V1, retur: p.retur, avbrutt: null });
}

const TELL = ['GJENNOMFØRBAR', 'USIKKER', 'IKKE GJENNOMFØRBAR', 'KREVER NY KONTROLL'];
const tell = (ps, f) => Object.fromEntries(TELL.map(o => [o, ps.filter(p => f(p) === o).length]));

/**
 * Sveip av én grense om gangen (de andre på standard) + «ingen grenser».
 * @returns [{ navn, grenser, tellinger:{ord:antall}, inkludert:[nøkkel|dato], ekskludert:[nøkkel|dato] }] der inkludert/ekskludert er forskjellen i GJENNOMFØRBARE mot standard.
 */
export function sveipGrenser(ps, standard = STANDARD_GRENSER, sveip = SVEIP) {
  const id = p => `${p.nøkkel}@${p.dato}`, std = new Set(ps.filter(p => ordMed(p, standard).ord === 'GJENNOMFØRBAR').map(id));
  const rader = [{ navn: 'standard', grenser: standard }, { navn: 'ingen grenser', grenser: { maksUtreiseMin: Infinity, maksVentMin: Infinity, maksTotalMin: Infinity } }];
  for (const [felt, verdier] of Object.entries(sveip)) for (const v of verdier) rader.push({ navn: `${felt}=${v}`, grenser: { ...standard, [felt]: v } });
  return rader.map(r => {
    const ord = ps.map(p => [id(p), ordMed(p, r.grenser).ord]);
    const gj = new Set(ord.filter(([, o]) => o === 'GJENNOMFØRBAR').map(([i]) => i));
    return { navn: r.navn, grenser: r.grenser, tellinger: Object.fromEntries(TELL.map(o => [o, ord.filter(([, x]) => x === o).length])),
      inkludert: [...gj].filter(i => !std.has(i)).sort(), ekskludert: [...std].filter(i => !gj.has(i)).sort() };
  });
}
export const SVEIP = Object.freeze({ maksUtreiseMin: [45, 60, 75, 90, 120, 150], maksVentMin: [30, 45, 60, 90, 120], maksTotalMin: [300, 360, 420, 480, 540, 600] });

/** Fordeling av de faktiske verdiene (per dato) for komplette kjeder: hvor ligger brukbare og urealistiske pakker i forhold til standardgrensene? */
export function verdifordeling(ps) {
  return ps.map(p => ({ id: `${p.nøkkel}@${p.dato}`, ...grenseverdier(p.pakke.etapper), ord: p.pakke.kontroll.ord }))
    .map(x => ({ ...x, utreiseMin: x.utreiseMin == null ? null : Math.round(x.utreiseMin), ventMaksMin: x.ventMaksMin == null ? null : Math.round(x.ventMaksMin), totalMin: x.totalMin == null ? null : Math.round(x.totalMin) }));
}

/**
 * Kontrollgrensen for lunsjkandidater (B1: 6). Fra en kjøring med høy grense: hvor i kontrollrekkefølgen (nr) ble første ÅPNE kandidat funnet, og ville en lavere grense
 * ha skjult den? `forsøk[].nr` er kandidatens plass i kontrollrekkefølgen (1 = først kontrollert).
 * @returns { perGrense:[{grense, åpenFunnet, bareUkjent, ingen, skjultÅpen:[id]}], pakker:n }
 */
export function kontrollgrenseAnalyse(ps, grenser = [3, 6, 10, 20]) {
  const med = ps.filter(p => p.pakke.lunsj && p.pakke.lunsj.søkt !== false && (p.pakke.lunsj.forsøk || []).length);
  const førsteÅpen = p => { const f = p.pakke.lunsj.forsøk.filter(x => x.utfall === 'akseptert_åpen'); return f.length ? Math.min(...f.map(x => x.nr)) : null; };
  const førsteUkjent = p => { const f = p.pakke.lunsj.forsøk.filter(x => x.utfall === 'akseptert_åpningstid_ukjent'); return f.length ? Math.min(...f.map(x => x.nr)) : null; };
  const høyeste = Math.max(...grenser);
  return { pakker: med.length, kandidaterIAlt: med.map(p => p.pakke.lunsj.kandidater),
    perGrense: grenser.map(g => ({ grense: g,
      åpenFunnet: med.filter(p => { const n = førsteÅpen(p); return n != null && n <= g; }).length,
      bareUkjent: med.filter(p => { const a = førsteÅpen(p), u = førsteUkjent(p); return !(a != null && a <= g) && u != null && u <= g; }).length,
      ingen: med.filter(p => { const a = førsteÅpen(p), u = førsteUkjent(p); return !(a != null && a <= g) && !(u != null && u <= g); }).length,
      skjultÅpen: med.filter(p => { const a = førsteÅpen(p); return a != null && a > g && a <= høyeste; }).map(p => `${p.nøkkel}@${p.dato}`) })) };
}

/**
 * Repeterbarhet: samme pakke (start · retning · stopp 1 · stopp 2) på tvers av datoer. Positive = GJENNOMFØRBAR minst én gang.
 * @returns [{ nøkkel, datoer:{dato:ord}, gjennomførbare, antallDatoer, alltGjennomførbar }]
 */
export function repeterbarhet(ps) {
  const m = new Map();
  for (const p of ps) { if (!m.has(p.nøkkel)) m.set(p.nøkkel, {}); m.get(p.nøkkel)[p.dato] = p.pakke.kontroll.ord; }
  return [...m.entries()].map(([nøkkel, datoer]) => { const v = Object.values(datoer); return { nøkkel, datoer, antallDatoer: v.length, gjennomførbare: v.filter(o => o === 'GJENNOMFØRBAR').length, alltGjennomførbar: v.length > 0 && v.every(o => o === 'GJENNOMFØRBAR') }; })
    .sort((a, b) => b.gjennomførbare - a.gjennomførbare || a.nøkkel.localeCompare(b.nøkkel));
}

/**
 * Utfallsklasser (B2-kravet), per pakke og per startpunkt/dato:
 *   INGEN_PAKKE                              ingen kombinasjon kunne settes sammen (og ingen kilde feilet)
 *   PAKKE_USIKKER                            komplett kjede, alle ledd dokumentert, men noe er ukjent (f.eks. åpningstid) — ikke bekreftet
 *   GJENNOMFØRBAR                            bekreftet gjennomførbar
 *   MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL    kjeden ble ikke komplett fordi en kilde feilet, svarte tomt eller manglet (årsakskodene sier hvilken)
 *   IKKE_GJENNOMFØRBAR / KREVER_NY_KONTROLL  bekreftet brudd / utløpt søk
 */
export function pakkeKlasse(p) {
  const k = p.kontroll;
  if (k.ord === 'GJENNOMFØRBAR') return 'GJENNOMFØRBAR';
  if (k.ord === 'IKKE GJENNOMFØRBAR') return 'IKKE_GJENNOMFØRBAR';
  if (k.ord === 'KREVER NY KONTROLL') return 'KREVER_NY_KONTROLL';
  return k.ufullstendig || k.feil.length || k.tomt.length ? 'MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL' : 'PAKKE_USIKKER';
}
const PRIORITET = ['GJENNOMFØRBAR', 'PAKKE_USIKKER', 'MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL', 'IKKE_GJENNOMFØRBAR', 'KREVER_NY_KONTROLL'];
export function startKlasse(pakker, forsøk = []) {
  if (!pakker.length) return forsøk.some(f => /^API_FEIL/.test(f.kode)) ? 'MANGLENDE_DATAGRUNNLAG_ELLER_API_FEIL' : 'INGEN_PAKKE';
  return pakker.map(pakkeKlasse).sort((a, b) => PRIORITET.indexOf(a) - PRIORITET.indexOf(b))[0];
}


/**
 * Avkastning av parbudsjettet: hvor mange ULIKE gjennomførbare opplevelsespar finnes blant de k første pakkene per retning (rekkefølgen er byggrekkefølgen, altså
 * nærmest først), og i hvilken byggeposisjon første gjennomførbare kom. Brukes til å begrunne budsjettet, ikke til å velge pakker.
 * @param startpunkter [{ navn, pakker:[{retning, opplevelser:[{navn}], kontroll:{ord}}] }]
 */
export function avkastning(startpunkter, ks = [2, 4, 6, 8, 12]) {
  const perK = Object.fromEntries(ks.map(k => [k, 0])), førsteGjennomførbare = [];
  for (const s of startpunkter) {
    const perRetning = new Map();
    for (const p of s.pakker) (perRetning.get(p.retning) || perRetning.set(p.retning, []).get(p.retning)).push(p);
    for (const [retning, ps] of perRetning) {
      for (const k of ks) perK[k] += new Set(ps.slice(0, k).filter(p => p.kontroll.ord === 'GJENNOMFØRBAR').map(p => p.opplevelser.map(o => o.navn).sort().join('|'))).size;
      const i = ps.findIndex(p => p.kontroll.ord === 'GJENNOMFØRBAR');
      førsteGjennomførbare.push({ start: s.navn, retning, posisjon: i < 0 ? null : i + 1, bygde: ps.length });
    }
  }
  return { perK, førsteGjennomførbare, senesteFørste: Math.max(0, ...førsteGjennomførbare.map(x => x.posisjon || 0)) };
}
